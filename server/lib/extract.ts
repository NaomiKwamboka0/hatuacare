// Spoken nursing note → structured Kardex entry. Port of hatuacare/extract.py (keep the two in step).

export interface Entry {
  transcript: string
  recorded_at: string
  ward: string
  bed: string
  patient_ref: string
  patient_name: string
  patient_id: string
  event: string
  temp_c: number | null
  bp_systolic: number | null
  bp_diastolic: number | null
  pulse_bpm: number | null
  resp_rate: number | null
  spo2_pct: number | null
  pain_score: number | null
  blood_sugar_mmol: number | null
  weight_kg: number | null
  urine_ml: number | null
  fetal_heart_bpm: number | null
  cervix_cm: number | null
  contractions_per_10min: number | null
  medications: string[]
  alert: boolean | null
  news_score: number | null
  flags: string[]
  notes: string
}

const NUM = String.raw`(\d{1,3}(?:[.,]\d{1,2})?)`
const f = (x: string) => parseFloat(x.replace(",", "."))

const PATTERNS: [keyof Entry, RegExp, "int" | "float"][] = [
  ["temp_c", new RegExp(String.raw`(?:temp(?:erature)?|joto)\D{0,15}?` + NUM, "i"), "float"],
  ["pulse_bpm", /(?:pulse|heart rate|\bhr\b|mapigo ya moyo|mapigo)\D{0,15}?(\d{2,3})/i, "int"],
  ["resp_rate", /(?:resp(?:iration|iratory)?(?: rate)?|\brr\b|breathing|kupumua)\D{0,15}?(\d{1,2})/i, "int"],
  ["spo2_pct", /(?:spo2|sp o2|sats?|saturation|oxygen|oksijeni)\D{0,15}?(\d{2,3})/i, "int"],
  ["pain_score", /(?:pain(?: score)?|maumivu)\D{0,12}?(\d{1,2})(?:\s*(?:\/|over|out of|kati ya)\s*10)?/i, "int"],
  ["blood_sugar_mmol", new RegExp(String.raw`(?:blood sugar|\brbs\b|glucose|sukari)\D{0,15}?` + NUM, "i"), "float"],
  ["weight_kg", new RegExp(String.raw`(?:weight|uzito)\D{0,12}?` + NUM, "i"), "float"],
  ["urine_ml", /(?:urine(?: output)?|mkojo)\D{0,15}?(\d{2,4})/i, "int"],
  ["fetal_heart_bpm", /(?:fetal heart|\bfhr\b|foetal heart|moyo wa mtoto)\D{0,15}?(\d{2,3})/i, "int"],
  ["cervix_cm", new RegExp(String.raw`(?:cervix|cervical|dilat\w*|njia ya uzazi)\D{0,20}?` + NUM + String.raw`\s*(?:cm|sentimita|centimet)`, "i"), "float"],
  ["contractions_per_10min", /(\d{1,2})\s*(?:contractions?|uchungu)/i, "int"],
]

const BP = /(?:bp|blood pressure|presha|pressure|shinikizo la damu)\D{0,15}?(\d{2,3})\s*(?:\/|over|juu ya|on)\s*(\d{2,3})/i
const BED = /(?:bed|kitanda)\s*(?:number|no\.?|namba)?\s*([a-z]?\d{1,3}[a-z]?)/i
const WARD = /(?:ward|wodi)\s+([a-z0-9]+(?: ward)?)/i
const REF = /(?:ip|in-?patient|hospital|file|op)\s*(?:number|no\.?|namba)?\s*([a-z]{0,3}\d{3,})/i

const EVENTS: [string, RegExp][] = [
  ["ready_for_discharge", /\b(?:ready for discharge|fit for discharge|cleared for discharge|awaiting (?:the )?bill|waiting for (?:the )?bill|tayari kuruhusiwa|anasubiri bili|amekwama kwa bili)\b/i],
  ["death", /\b(?:died|passed away|deceased|amefariki|amekufa)\b/i],
  ["discharge", /\b(?:discharged|discharge home|ameruhusiwa|amerudi nyumbani)\b/i],
  ["transfer", /\b(?:transferred|transfer(?:red)? to|referred to|amehamishwa|amepelekwa)\b/i],
  ["admission", /\b(?:admitted|new admission|admission|amelazwa)\b/i],
]
const CONFUSED = /\b(?:confused|drowsy|unresponsive|not alert|amechanganyikiwa|hajitambui)\b/i
const ALERT = /\b(?:alert|conscious|oriented|anajitambua)\b/i
const MEDS = /(?:given|gave|administered|amepewa|nimempa)\s+([a-z][a-z0-9 .\-]{2,40}?)(?=(?:,|\.|;| and | na |$))/gi

/** Nairobi wall-clock time as "YYYY-MM-DDTHH:MM" (the sheet and the app both use Nairobi time). */
export function nowLocal(): string {
  return new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 16)
}

/** Parse "YYYY-MM-DD HH:MM" or "YYYY-MM-DDTHH:MM" as a comparable number (minutes, wall clock). */
export function wall(s: string): number {
  const t = Date.parse(String(s).slice(0, 16).replace(" ", "T") + ":00Z")
  return isNaN(t) ? NaN : t
}

export function news2(e: Entry): number | null {
  const p: number[] = []
  if (e.resp_rate != null) { const r = e.resp_rate; p.push(r <= 8 ? 3 : r <= 11 ? 1 : r <= 20 ? 0 : r <= 24 ? 2 : 3) }
  if (e.spo2_pct != null) { const s = e.spo2_pct; p.push(s <= 91 ? 3 : s <= 93 ? 2 : s <= 95 ? 1 : 0) }
  if (e.temp_c != null) { const t = e.temp_c; p.push(t <= 35 ? 3 : t <= 36 ? 1 : t <= 38 ? 0 : t <= 39 ? 1 : 2) }
  if (e.bp_systolic != null) { const b = e.bp_systolic; p.push(b <= 90 ? 3 : b <= 100 ? 2 : b <= 110 ? 1 : b <= 219 ? 0 : 3) }
  if (e.pulse_bpm != null) { const q = e.pulse_bpm; p.push(q <= 40 ? 3 : q <= 50 ? 1 : q <= 90 ? 0 : q <= 110 ? 1 : q <= 130 ? 2 : 3) }
  if (e.alert != null) p.push(e.alert ? 0 : 3)
  return p.length < 3 ? null : p.reduce((a, b) => a + b, 0)
}

function flags(e: Entry): string[] {
  const out: string[] = []
  if (e.news_score != null) {
    if (e.news_score >= 7) out.push(`NEWS ${e.news_score}: emergency review`)
    else if (e.news_score >= 5) out.push(`NEWS ${e.news_score}: urgent review`)
  }
  if (e.bp_systolic && e.bp_diastolic && (e.bp_systolic >= 160 || e.bp_diastolic >= 110))
    out.push("Severe hypertension (check for pre-eclampsia if pregnant)")
  if (e.fetal_heart_bpm != null && !(e.fetal_heart_bpm >= 110 && e.fetal_heart_bpm <= 160))
    out.push(`Fetal heart ${e.fetal_heart_bpm} outside 110-160`)
  if (e.blood_sugar_mmol != null && e.blood_sugar_mmol < 4) out.push("Low blood sugar")
  if (e.spo2_pct != null && e.spo2_pct < 92) out.push("SpO2 below 92%")
  if (e.temp_c != null && !(e.temp_c >= 30 && e.temp_c <= 43)) out.push(`Check temperature ${e.temp_c} (misheard?)`)
  if (e.pulse_bpm != null && !(e.pulse_bpm >= 25 && e.pulse_bpm <= 220)) out.push(`Check pulse ${e.pulse_bpm} (misheard?)`)
  if (e.spo2_pct != null && e.spo2_pct > 100) out.push(`Check SpO2 ${e.spo2_pct} (misheard?)`)
  return out
}

const NAME = /(?:\bpatient'?s?\s+name|\bname|\bjina(?:\s+lake|\s+la\s+mgonjwa)?)\s*(?:is\s+|ni\s+|:\s*)?([A-Za-z][A-Za-z'-]+(?:\s+[A-Za-z][A-Za-z'-]+){0,3})/i
const NAME_STOP = new Set("bed kitanda ip in-patient inpatient hospital file op age umri bp presha pulse temp joto na and ward wodi id patient admitted amelazwa".split(" "))
const PID = /(?:patient\s*id|sha\s*(?:number|no\.?)|cr\s*(?:number|no\.?)|client\s*registry(?:\s*(?:number|no\.?))?)\s*(?:is\s+|ni\s+|:\s*)?([a-z0-9][a-z0-9-]{3,})/i

/** The name said after "name is" / "jina lake ni", up to the next word that starts another field. */
export function spokenName(text: string): string {
  const m = text.match(NAME)
  if (!m) return ""
  const words: string[] = []
  for (const w of m[1].split(/\s+/)) { if (NAME_STOP.has(w.toLowerCase())) break; words.push(w) }
  return words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(" ")
}

/** The same text with any spoken name replaced, so it can go to an AI service. */
export function withoutName(text: string): string {
  const n = spokenName(text)
  if (!n) return text
  return text.replace(new RegExp(n.split(" ").map((w) => w.replace(/[-']/g, "\\$&")).join("\\s+"), "i"), "[name]")
}

export function extract(transcript: string, ward = "", now = nowLocal()): Entry {
  const text = transcript.split(/\s+/).filter(Boolean).join(" ")
  const e: Entry = {
    transcript: text, recorded_at: now, ward, bed: "", patient_ref: "", patient_name: "", patient_id: "", event: "observation",
    temp_c: null, bp_systolic: null, bp_diastolic: null, pulse_bpm: null, resp_rate: null, spo2_pct: null,
    pain_score: null, blood_sugar_mmol: null, weight_kg: null, urine_ml: null, fetal_heart_bpm: null,
    cervix_cm: null, contractions_per_10min: null, medications: [], alert: null, news_score: null, flags: [], notes: "",
  }
  const bp = text.match(BP)
  if (bp) { e.bp_systolic = parseInt(bp[1]); e.bp_diastolic = parseInt(bp[2]) }
  const rest = text.replace(new RegExp(BP.source, "gi"), " ")
  for (const [k, re, kind] of PATTERNS) {
    const m = rest.match(re)
    if (m) (e as unknown as Record<string, number>)[k] = kind === "int" ? Math.trunc(f(m[1])) : f(m[1])
  }
  const bed = text.match(BED); if (bed) e.bed = bed[1].toUpperCase()
  if (!e.ward) { const w = text.match(WARD); if (w) e.ward = w[1].replace(/\b\w/g, (c) => c.toUpperCase()) }
  const ref = text.match(REF); if (ref) e.patient_ref = ref[1].toUpperCase()
  e.patient_name = spokenName(text)
  const pid = text.match(PID); if (pid) e.patient_id = pid[1].toUpperCase()
  for (const [ev, re] of EVENTS) if (re.test(text)) { e.event = ev; break }
  if (CONFUSED.test(text)) e.alert = false
  else if (ALERT.test(text)) e.alert = true
  e.medications = [...text.matchAll(MEDS)].map((m) => m[1].trim())
  e.news_score = news2(e)
  e.flags = flags(e)
  return e
}

/** Scores an entry again after its readings changed (used by the talk-it-through mode). */
export function rescore(e: Entry): Entry {
  e.news_score = news2(e)
  e.flags = flags(e)
  return e
}

export function toRow(e: Entry): Record<string, unknown> {
  return { ...e, medications: e.medications.join("; "), flags: e.flags.join("; ") }
}
