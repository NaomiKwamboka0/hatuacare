// "Talk it through": the nurse talks to HatuaCare like to a colleague, and it asks for the columns that are still empty,
// one or two at a time, until the Patients row is complete. Then she checks the boxes and approves, as always.
//
// Safety: the model only *understands* what she said. Every number it hands back must appear in her own words, or it is
// dropped. The warning score and danger flags come from the same fixed rules as the normal note (extract.ts).
// With no model key, or if the model fails, HatuaCare asks fixed questions instead.
import { config } from "./advisor"
import { extract, rescore, toRow, withoutName, type Entry } from "./extract"
import { wordsToDigits } from "./numwords"

export type Msg = { role: "user" | "assistant"; content: string }
/** skipped: columns she said she doesn't have. asked: the column just asked for. warned: danger signs already said.
 *  labels: for each of her answers, the column it answered when she gave a bare value ("two" after "Which bed?"). */
export interface TalkState { skipped: string[]; asked: string; warned: string[]; labels: string[]; lang: string }
type Lang = "en" | "sw"
type R = Record<string, unknown>

// The columns HatuaCare asks for, in order. bp stands for both BP numbers.
// word: put in front of a bare answer so the fixed rules can read it. eg: how to say it, for "I didn't catch that".
const QUESTIONS: Record<string, { en: string; sw: string; label: string; word: string; eg: [string, string] }> = {
  bed: { en: "Which bed is this?", sw: "Ni kitanda gani?", label: "bed", word: "bed", eg: ["bed 4", "kitanda 4"] },
  patient_ref: { en: "And the IP number?", sw: "Na namba ya IP?", label: "IP number", word: "IP", eg: ["IP 20231", "IP 20231"] },
  bp: { en: "What's the blood pressure?", sw: "Presha ni ngapi?", label: "BP", word: "BP", eg: ["150 over 90", "150 juu ya 90"] },
  pulse_bpm: { en: "And the pulse?", sw: "Na mapigo ya moyo?", label: "pulse", word: "pulse", eg: ["pulse 88", "mapigo 88"] },
  temp_c: { en: "What's the temperature?", sw: "Joto ni ngapi?", label: "temperature", word: "temp", eg: ["37.2", "37.2"] },
  spo2_pct: { en: "What are the sats?", sw: "Oksijeni, yaani SpO2, ni ngapi?", label: "SpO2", word: "SpO2", eg: ["96", "96"] },
  resp_rate: { en: "How fast is the breathing, per minute?", sw: "Anapumua mara ngapi kwa dakika?", label: "breathing rate", word: "breathing", eg: ["18", "18"] },
  alert: { en: "Is the patient alert, or confused or drowsy?", sw: "Mgonjwa anajitambua, au amechanganyikiwa?", label: "alert or confused", word: "", eg: ["alert", "anajitambua"] },
  fetal_heart_bpm: { en: "What's the fetal heart rate?", sw: "Moyo wa mtoto unapiga mara ngapi?", label: "fetal heart", word: "fetal heart", eg: ["140", "140"] },
  medications: { en: "Was any medicine given? You can say none.", sw: "Amepewa dawa yoyote? Unaweza kusema hakuna.", label: "medicine given", word: "given", eg: ["paracetamol 1 gram", "paracetamol gramu 1"] },
}
const ACK: Record<Lang, string[]> = { en: ["Got it", "Okay", "Thanks", "Noted"], sw: ["Sawa", "Asante", "Nimeandika", "Poa"] }
const SORRY: Record<Lang, string[]> = {
  en: ["Sorry, I didn't catch that.", "Sorry, I missed that one."],
  sw: ["Samahani, sijasikia vizuri.", "Samahani, sijaelewa hiyo."],
}
const SKIPPED: Record<Lang, string> = { en: "No problem, we'll leave that one.", sw: "Sawa, tutaruka hiyo." }
const LEAVING = new Set(["death", "discharge", "transfer", "ready_for_discharge"])
const EVENTS = ["observation", "admission", "ready_for_discharge", "discharge", "transfer", "death"]
const NUMBER_KEYS = ["bp_systolic", "bp_diastolic", "pulse_bpm", "temp_c", "resp_rate", "spo2_pct", "pain_score",
  "blood_sugar_mmol", "urine_ml", "fetal_heart_bpm", "cervix_cm", "contractions_per_10min"] as const

const GREETING: Record<Lang, string> = {
  en: "Hi! I'm listening. Which bed is this, and the IP number? Type her name on the check screen.",
  sw: "Habari! Nakusikiliza. Ni kitanda gani, na namba ya IP? Andika jina lake kwenye ukurasa wa kukagua.",
}
const SAYS_SKIP = /\b(skip|don'?t have|not taken|no idea|none|nothing|sina|sijui|hakuna|haijapimwa|ruka)\b/i
const SAYS_DONE = /\b(that'?s all|that is all|done|finish(ed)?|save it|basi|imetosha|maliza|nimemaliza)\b/i

// a bare answer: starts with a number, maybe after "it's", "about", "ni", "namba"…
const BARE = /^\s*(?:(?:it'?s|it is|is|about|around|the|number|no\.?|ni|kama|namba|yake|ya)\s+)*\d/i
const YES = /^\s*(?:yes|yeah|yep|she is|he is|ndio|ndiyo|eeh?|anajitambua|yuko sawa)\b/i
const SW_WORDS = /\b(kitanda|namba|presha|joto|mapigo|kupumua|amepewa|dawa|sina|sijui|hakuna|ndio|ndiyo|basi|mbili|tatu|nne|tano|sita|saba|nane|tisa|kumi|mia|juu ya|nukta|anajitambua|mgonjwa|ni)\b/gi
const EN_WORDS = /\b(bed|number|pressure|bp|pulse|temp|temperature|breathing|given|none|yes|over|point|the|is|and)\b/gi

/** Kiswahili or English, from her own words; with no clear sign, keep the language used so far. */
function guessLang(text: string, before: string): Lang {
  const sw = (text.match(SW_WORDS) || []).length, en = (text.match(EN_WORDS) || []).length
  if (sw > en) return "sw"
  if (en > sw) return "en"
  return before === "sw" ? "sw" : "en"
}

const anything = (e: Entry) => Boolean(e.bed || e.patient_ref || e.alert !== null || e.medications.length ||
  NUMBER_KEYS.some((k) => e[k] !== null))

/** Which column a bare answer belongs to: "two" after "Which bed?" is bed 2. "" when it isn't a bare answer. */
function labelFor(answer: string, asked: string): string {
  if (!asked || SAYS_SKIP.test(answer) || SAYS_DONE.test(answer)) return ""
  if (asked === "alert") return YES.test(answer) ? "alert" : ""
  if (asked === "medications") return extract(answer).medications.length ? "" : "medications"
  if (!BARE.test(answer)) return ""
  return QUESTIONS[asked] ? asked : ""
}

/** Her answers as the fixed rules can read them: number words as digits, bare answers with their column in front. */
function readable(messages: Msg[], labels: string[]) {
  return messages.filter((m) => m.role === "user").map((m, i) => {
    const t = wordsToDigits(m.content)
    const l = labels[i]
    if (l === "alert") return `${t}, alert`
    return l && QUESTIONS[l] ? `${QUESTIONS[l].word} ${t.replace(/^\s*(?:(?:it'?s|it is|is|about|around|the|number|no\.?|ni|kama|namba|yake|ya)\s+)*/i, "")}` : t
  })
}

/** What was newly caught this turn, said back briefly: "bed 2", "BP 168 over 112". */
function caught(before: Entry, now: Entry, lang: Lang): string[] {
  const sw = lang === "sw", out: string[] = []
  if (now.bed && now.bed !== before.bed) out.push(`${sw ? "kitanda" : "bed"} ${now.bed}`)
  if (now.patient_ref && now.patient_ref !== before.patient_ref) out.push(`IP ${now.patient_ref}`)
  if (now.bp_systolic && now.bp_systolic !== before.bp_systolic) out.push(`${sw ? "presha" : "BP"} ${now.bp_systolic} ${sw ? "juu ya" : "over"} ${now.bp_diastolic ?? "?"}`)
  for (const [k, en, swl] of [["pulse_bpm", "pulse", "mapigo"], ["temp_c", "temp", "joto"], ["spo2_pct", "SpO2", "SpO2"],
    ["resp_rate", "breathing", "kupumua"], ["fetal_heart_bpm", "fetal heart", "moyo wa mtoto"]] as const)
    if (now[k] != null && now[k] !== before[k]) out.push(`${sw ? swl : en} ${now[k]}`)
  if (now.alert !== null && now.alert !== before.alert) out.push(now.alert ? (sw ? "anajitambua" : "alert") : (sw ? "amechanganyikiwa" : "confused"))
  if (now.medications.length > before.medications.length) out.push(`${sw ? "dawa" : "given"} ${now.medications.slice(before.medications.length).join(", ")}`)
  return out
}

const CONTROL_ONLY = new RegExp(`^\\s*(?:${SAYS_SKIP.source}|${SAYS_DONE.source}|\\s|[.,!])*\\s*$`, "i")
const has = (x: unknown) => x !== null && x !== undefined && x !== "" && !(Array.isArray(x) && !x.length)

/** Columns still empty, in the order HatuaCare asks for them. */
export function missing(e: Entry, ward: string, skipped: string[]): string[] {
  const keys = LEAVING.has(e.event) ? ["bed", "patient_ref"]
    : ["bed", "patient_ref", "bp", "pulse_bpm", "temp_c", "spo2_pct", "resp_rate", "alert",
       ...(/matern|labou?r|leba|uzazi/i.test(ward) ? ["fetal_heart_bpm"] : []), "medications"]
  return keys.filter((k) => !skipped.includes(k) && !has(k === "bp" ? e.bp_systolic : (e as unknown as R)[k]))
}

/** Numbers and words the nurse actually said, to check the model's answer against. */
function heard(nurseText: string) {
  const numbers = new Set((nurseText.match(/\d+(?:[.,]\d+)?/g) || []).map((n) => parseFloat(n.replace(",", "."))))
  const squashed = nurseText.toUpperCase().replace(/[^A-Z0-9]/g, "")
  return { numbers, squashed, lower: nurseText.toLowerCase() }
}

/** Takes from the model only what the nurse really said; anything else is dropped. */
export function acceptFields(fields: unknown, nurseText: string): Partial<Entry> {
  const f = (fields && typeof fields === "object" ? fields : {}) as R
  const h = heard(nurseText)
  const out: Partial<Entry> = {}
  for (const k of NUMBER_KEYS) {
    const n = Number(f[k])
    if (f[k] !== null && f[k] !== undefined && f[k] !== "" && Number.isFinite(n) && h.numbers.has(n)) (out as R)[k] = n
  }
  for (const k of ["bed", "patient_ref"] as const) {
    const s = String(f[k] ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20)
    if (s && h.squashed.includes(s)) out[k] = s
  }
  if (EVENTS.includes(String(f.event))) out.event = String(f.event)
  if (typeof f.alert === "boolean") out.alert = f.alert
  if (Array.isArray(f.medications)) {
    const meds = f.medications.map((m) => String(m).trim().slice(0, 60))
      .filter((m) => m && h.lower.includes(m.toLowerCase().split(/\s+/)[0]))
    if (meds.length) out.medications = meds.slice(0, 10)
  }
  if (typeof f.notes === "string" && f.notes.trim()) out.notes = f.notes.trim().slice(0, 400)
  return out
}

function readBack(e: Entry, lang: Lang) {
  const sw = lang === "sw"
  const parts: string[] = []
  if (e.bed) parts.push(`${sw ? "kitanda" : "bed"} ${e.bed}`)
  if (e.patient_ref) parts.push(`IP ${e.patient_ref}`)
  if (e.bp_systolic) parts.push(`${sw ? "presha" : "BP"} ${e.bp_systolic} ${sw ? "juu ya" : "over"} ${e.bp_diastolic ?? "?"}`)
  if (e.pulse_bpm != null) parts.push(`${sw ? "mapigo" : "pulse"} ${e.pulse_bpm}`)
  if (e.temp_c != null) parts.push(`${sw ? "joto" : "temp"} ${e.temp_c}`)
  if (e.spo2_pct != null) parts.push(`SpO2 ${e.spo2_pct}`)
  if (e.resp_rate != null) parts.push(`${sw ? "kupumua" : "breathing"} ${e.resp_rate}`)
  if (e.fetal_heart_bpm != null) parts.push(`${sw ? "moyo wa mtoto" : "fetal heart"} ${e.fetal_heart_bpm}`)
  if (e.medications.length) parts.push(`${sw ? "dawa" : "given"} ${e.medications.join(", ")}`)
  return (sw ? "Nimeandika: " : "Here's what I have: ") + (parts.join(", ") || (sw ? "hakuna vipimo" : "no readings")) +
    (sw ? ". Tafadhali kagua visanduku kisha uidhinishe." : ". Please check the boxes, then approve.")
}

const SYSTEM = `You are HatuaCare's charting helper. A nurse or midwife in a Kenyan hospital is talking to you to fill ONE row of the ward's Kardex sheet. Talk like a kind, quick colleague at the nurses' station.

Return JSON only: {"fields": {...}, "skipped": [...], "say": "...", "done": false}

fields: every value the nurse actually said in this whole conversation, with these keys only: bed, patient_ref, event (observation | admission | ready_for_discharge | discharge | transfer | death), bp_systolic, bp_diastolic, pulse_bpm, temp_c, resp_rate, spo2_pct, pain_score, blood_sugar_mmol, urine_ml, fetal_heart_bpm, cervix_cm, contractions_per_10min, medications (list of strings), alert (true if alert or oriented, false if confused, drowsy or unresponsive), notes (one short Kardex sentence from her words). Numbers as digits. If she corrects a value, use the corrected one. NEVER guess or fill in a value she did not say.
skipped: keys from the missing list that she said she doesn't have, didn't take, or that don't apply ("none", "sina", "hakuna"). Use "bp" for blood pressure.
say: what you say next, spoken aloud: one or two short sentences. Ask for the next one or two columns from the missing list, in order. Don't read back every number. If a reading sounds impossible (temp 83, SpO2 104, pulse 900), ask her to say it again.
done: true when the missing list is empty, or she says that's all, basi or imetosha.

Rules:
- Reply in the language she uses: English, Kiswahili or a mix.
- Never ask for or repeat a patient's name. The nurse types the name on the check screen, and it is hidden from you as [name]. If you see [name], leave it out of fields.
- Don't give a diagnosis or a drug dose. HatuaCare shows the warnings itself.`

async function askModel(messages: Msg[], ward: string, have: Entry, still: string[]): Promise<(R & { model: string }) | null> {
  const c = config()
  if (!c.key) return null
  const filled = Object.entries(toRow(have)).filter(([k, x]) => has(x) && !["transcript", "recorded_at", "flags", "news_score", "notes", "patient_name"].includes(k))
    .map(([k, x]) => `${k}=${x}`).join(", ")
  try {
    const r = await fetch(`${c.url}/chat/completions`, {
      method: "POST", headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model: c.model, temperature: 0.2, response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM },
          // the patient's name never goes to the AI service
          ...messages.map((m) => ({ ...m, content: withoutName(m.content) })),
          { role: "system", content: `Ward: ${ward || "not said"}. Filled so far: ${filled || "nothing"}. Still missing, in order: ${still.map((k) => QUESTIONS[k].label).join(", ") || "nothing"}. Keys for the missing list: ${still.join(", ") || "none"}.` },
        ],
      }),
    })
    if (!r.ok) return null
    const d = (await r.json()) as { choices?: { message?: { content?: string } }[] }
    const text = d.choices?.[0]?.message?.content || ""
    const out = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as R
    return { ...out, model: c.model } as R & { model: string }
  } catch {
    return null
  }
}

/** One turn of the conversation. Stateless: the browser sends the whole conversation and `state` back each time. */
export async function turn(messages: Msg[], ward: string, langIn: string, stateIn: Partial<TalkState>) {
  const userMsgs = messages.filter((m) => m.role === "user")
  const state: TalkState = {
    skipped: (stateIn.skipped || []).filter((k) => k in QUESTIONS),
    asked: stateIn.asked && stateIn.asked in QUESTIONS ? stateIn.asked : "",
    warned: (stateIn.warned || []).map(String).slice(0, 20),
    labels: (Array.isArray(stateIn.labels) ? stateIn.labels : []).map((l) => (String(l) in QUESTIONS ? String(l) : "")).slice(0, userMsgs.length),
    lang: stateIn.lang === "sw" ? "sw" : "en",
  }
  const last = userMsgs.at(-1)?.content || ""
  const lang: Lang = langIn === "sw" || langIn === "en" ? langIn : guessLang(userMsgs.map((x) => x.content).join(" "), state.lang)
  state.lang = lang
  if (!userMsgs.length) {
    return { say: GREETING[lang], done: false, row: null, missing: [QUESTIONS.bed.label, QUESTIONS.patient_ref.label],
             state: { ...state, asked: "bed" }, ai: false, lang, voice: Boolean(config().key) }
  }
  // 1. her words as the fixed rules can read them, and the row they give
  while (state.labels.length < userMsgs.length - 1) state.labels.push("")
  state.labels[userMsgs.length - 1] = labelFor(wordsToDigits(last), state.asked)
  const said = readable(messages, state.labels)
  const nurseText = said.join(". ")
  const before = extract(said.slice(0, -1).join(". "), ward)
  const e = extract(nurseText, ward)
  let still = missing(e, ward, state.skipped)

  // 2. the model understands the conversation and words the next question
  let ui = 0
  const forModel = messages.map((m) => (m.role === "user" ? { role: m.role, content: said[ui++] } : m))
  const m = await askModel(forModel, ward, e, still)
  let say = "", done = false
  const skippedNow = state.asked && SAYS_SKIP.test(last) && !state.skipped.includes(state.asked)
  if (m) {
    Object.assign(e, acceptFields(m.fields, nurseText))
    for (const k of Array.isArray(m.skipped) ? m.skipped.map(String) : []) if (k in QUESTIONS && !state.skipped.includes(k)) state.skipped.push(k)
    say = String(m.say || "").slice(0, 400)
    done = m.done === true
  } else if (skippedNow) {
    state.skipped.push(state.asked)   // no model: "sina" / "none" skips the column just asked for
  }
  // the Kardex note: her own words, without the "sina" / "basi" answers that only steer the conversation
  if (!e.notes) e.notes = userMsgs.filter((x) => !CONTROL_ONLY.test(x.content)).map((x) => x.content).join(". ").slice(0, 400)
  rescore(e)
  still = missing(e, ward, state.skipped)
  if (!still.length || SAYS_DONE.test(last)) done = true

  // 3. danger signs are said first, every time a new one appears
  const fresh = e.flags.filter((f) => !state.warned.includes(f))
  state.warned.push(...fresh)
  const warning = fresh.length ? `${lang === "sw" ? "Tahadhari" : "Warning"}: ${fresh.join(". ")}. ` : ""

  if (done) say = readBack(e, lang)
  else if (!say) {
    // no model: answer like a person. Say back what was caught, or say it wasn't heard, then ask the next thing.
    const n = userMsgs.length
    const got = caught(before, e, lang)
    const next = QUESTIONS[still[0]]
    const ask = next[lang]
    if (got.length) say = `${ACK[lang][n % ACK[lang].length]}, ${got.join(", ")}. ${ask}`
    else if (skippedNow) say = `${SKIPPED[lang]} ${ask}`
    else if (state.asked === still[0]) say = `${SORRY[lang][n % 2]} ${ask} ${lang === "sw" ? "Kwa mfano" : "For example"}, "${next.eg[lang === "sw" ? 1 : 0]}".`
    else say = ask
  }
  state.asked = done ? "" : still[0] || ""
  return { say: warning + say, done, row: toRow(e), missing: still.map((k) => QUESTIONS[k].label), state, ai: Boolean(m),
           model: m?.model || "", lang, voice: Boolean(config().key) }
}

/** A natural voice for HatuaCare's English replies: Groq's Orpheus (same GROQ_API_KEY). At most 200 characters a call.
 *  Kiswahili isn't supported there, so the phone's own voice says those. Returns WAV audio, or null. */
export async function speech(text: string): Promise<ArrayBuffer | null> {
  const c = config()
  const input = text.trim().slice(0, 200)
  if (!c.key || !input) return null
  try {
    const r = await fetch(`${c.url}/audio/speech`, {
      method: "POST", headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ model: process.env.TTS_MODEL || "canopylabs/orpheus-v1-english", voice: process.env.TTS_VOICE || "hannah",
                             input, response_format: "wav" }),
    })
    if (!r.ok) { console.error("[HatuaCare] voice:", r.status, (await r.text()).slice(0, 200)); return null }
    return await r.arrayBuffer()
  } catch {
    return null
  }
}

/** Keeps only well-formed messages, and not too many or too long. */
export function cleanMessages(input: unknown): Msg[] {
  return (Array.isArray(input) ? input : [])
    .filter((m): m is Msg => !!m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }))
    .slice(-30)
}
