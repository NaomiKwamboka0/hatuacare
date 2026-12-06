// Approved Kenyan guidelines for the Advisor. Finds the cards that match a question (BM25 over
// short summaries, with Kiswahili words mapped to English), and keeps the Advisor honest:
// a clinical answer must cite at least one of the cards it was given, or it is replaced.
// The same rules are in hatuacare/guidelines.py, and both are checked against evals/advisor_eval.json.
import data from "../../hatuacare/data/guidelines.json"

export type Card = { id: string; source: string; page: string; topic: string; text: string; keywords: string[] }
export type Source = { id: string; title: string; issuer: string; year: number; url: string; terms: string }
export type Link = { title: string; issuer: string; page: string; url: string; card?: string }

const CARDS = data.cards as Card[]
const SOURCES = data.sources as Record<string, Omit<Source, "id">>
const SYN = data.synonyms as Record<string, string[]>
const STOP = new Set("a an and are as at be by can do does for from has have he her his how i if in is it its me my of on or our she should so that the their them then there they this to was we what when where which who why will with you your".split(" "))

export const K = 4
export const MIN_SCORE = 4.0

const stem = (t: string) => (t.length > 3 && t.endsWith("s") && !t.endsWith("ss") && !t.endsWith("sis") ? t.slice(0, -1) : t)
const CLINICAL = new Set(data.clinical_words.map(stem))

/** Lowercase words, Kiswahili mapped to English, a plain plural "s" removed. Numbers are kept. */
export function tokens(text: string): string[] {
  const out: string[] = []
  for (const raw of text.toLowerCase().replace(/[^a-z0-9\-/]+/g, " ").split(/\s+/)) {
    for (const part of raw.split("/")) {
      const w = part.replace(/^-+|-+$/g, "")
      if (!w || STOP.has(w)) continue
      for (const t of [w, ...(SYN[w] || [])]) out.push(stem(t))
    }
  }
  return out
}

const DOCS = CARDS.map((c) => tokens(`${c.topic} ${c.text} ${c.keywords.join(" ")}`))
const AVG = DOCS.reduce((s, d) => s + d.length, 0) / DOCS.length
const DF = new Map<string, number>()
for (const d of DOCS) for (const t of new Set(d)) DF.set(t, (DF.get(t) || 0) + 1)

function bm25(q: string[], i: number): number {
  const d = DOCS[i], n = CARDS.length
  let s = 0
  for (const t of new Set(q)) {
    const f = d.filter((x) => x === t).length
    if (!f) continue
    const idf = Math.log(1 + (n - DF.get(t)! + 0.5) / (DF.get(t)! + 0.5))
    s += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * d.length / AVG))
  }
  return s
}

/** The best-matching cards for a question, best first. Empty when nothing matches well enough. */
export function retrieve(question: string, k = K): (Card & { score: number })[] {
  const q = tokens(question)
  return CARDS.map((c, i) => ({ ...c, score: Math.round(bm25(q, i) * 1000) / 1000 }))
    .filter((c) => c.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, k)
}

/** True when the question is about a patient's care, so it needs an approved source. */
export function isClinical(question: string): boolean {
  if (/\b\d{2,3}\s*\/\s*\d{2,3}\b/.test(question)) return true
  return tokens(question).some((t) => CLINICAL.has(t))
}

function link(c: Card): Link {
  const s = SOURCES[c.source]
  return { title: s.title, issuer: s.issuer, page: c.page, url: s.url, card: c.id }
}

/** The laws and DHA pages every answer links to. */
export function policyLinks(): Link[] {
  return data.policy.map((id) => ({ title: SOURCES[id].title, issuer: SOURCES[id].issuer, page: "", url: SOURCES[id].url }))
}

/** The cards as the model sees them. */
export function forPrompt(cards: Card[]): string {
  if (!cards.length) return "No approved source matched this question."
  return cards.map((c) => `[${c.id}] ${SOURCES[c.source].title}, page ${c.page}. ${c.topic}: ${c.text}`).join("\n")
}

export const NOT_FOUND =
  "I can't find this in the approved guidelines HatuaCare carries, so I won't guess. Check your hospital's protocol or the Ministry of Health guideline, and ask the doctor or clinical officer. If she has danger signs (fits, heavy bleeding, BP 160/110 or more, unconscious, hard breathing), call for help now."

/** Fixed answer when there is no approved source. */
export function notFound(model?: string) {
  return { type: "answer", steps: [], answer: NOT_FOUND, do_now: "", check: "Your facility protocol and the clinician on duty.",
    confidence: "low", used: [], cites: [], sources: [], policy: policyLinks(), grounded: false, model }
}

/**
 * Keep only citations to cards the model was actually given, turn them into links,
 * and refuse a clinical answer that cites nothing. Every answer carries the policy links.
 */
export function guard(out: Record<string, unknown>, given: Card[], clinical: boolean, model?: string) {
  const ids = new Set(given.map((c) => c.id))
  const cites = [...new Set(((out.cites as unknown[]) || []).map(String))].filter((id) => ids.has(id))
  if (clinical && !cites.length) return notFound(model)
  const seen = new Set<string>()
  const sources = cites.map((id) => link(given.find((c) => c.id === id)!)).filter((l) => {
    const key = `${l.url}#${l.page}`
    return seen.has(key) ? false : (seen.add(key), true)
  })
  return { ...out, cites, sources, policy: policyLinks(), grounded: cites.length > 0, model }
}
