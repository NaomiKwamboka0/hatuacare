// Talk it through: HatuaCare asks for the empty columns until the row is complete.
import assert from "node:assert/strict"
import { test } from "node:test"

import { acceptFields, turn, type Msg } from "../lib/talk"

const user = (content: string): Msg => ({ role: "user", content })
const bot = (content: string): Msg => ({ role: "assistant", content })

test("with no model key, it greets, then asks fixed questions for the empty columns", async () => {
  delete process.env.GROQ_API_KEY; delete process.env.ADVISOR_API_KEY
  const hi = await turn([], "Female Medical", "", {})
  assert.match(hi.say, /Which bed/)
  const t1 = await turn([bot(hi.say), user("bed 4, IP 20231")], "Female Medical", "", hi.state)
  assert.equal(t1.done, false)
  assert.equal((t1.row as any).bed, "4")
  assert.match(t1.say, /blood pressure/)
  assert.equal(t1.state.asked, "bp")
  const t2 = await turn([bot(hi.say), user("bed 4, IP 20231"), bot(t1.say), user("sina")], "Female Medical", "", t1.state)
  assert.ok(t2.state.skipped.includes("bp"))   // "sina" skips the column just asked for
  assert.match(t2.say, /pulse/)
})

test("Kiswahili questions, a warning said first, and a read-back when she says basi", async () => {
  delete process.env.GROQ_API_KEY
  const msgs = [user("kitanda 7, IP 5512, presha 170 juu ya 115")]
  const t = await turn(msgs, "Maternity", "sw", {})
  assert.match(t.say, /^Tahadhari: Severe hypertension/)
  assert.match(t.say, /mapigo/)
  const again = await turn([...msgs, bot(t.say), user("mapigo 88")], "Maternity", "sw", t.state)
  assert.doesNotMatch(again.say, /Tahadhari/)   // the same warning isn't repeated every turn
  const end = await turn([...msgs, bot(t.say), user("mapigo 88"), bot(again.say), user("basi")], "Maternity", "sw", again.state)
  assert.equal(end.done, true)
  assert.match(end.say, /^Nimeandika: kitanda 7, IP 5512, presha 170 juu ya 115, mapigo 88/)
})

test("the model's numbers are kept only when the nurse said them", () => {
  const said = "bed 4 IP 20231 pressure is one fifty over a hundred, pulse 112, sorry pulse 98, temp 38.6"
  const got = acceptFields({ bed: "4", patient_ref: "IP20231", pulse_bpm: 98, temp_c: 38.6, spo2_pct: 95, bp_systolic: 150, medications: ["morphine"] }, said)
  assert.equal(got.pulse_bpm, 98)          // the correction
  assert.equal(got.temp_c, 38.6)
  assert.equal(got.patient_ref, "IP20231")
  assert.equal(got.spo2_pct, undefined)     // never said: dropped
  assert.equal(got.bp_systolic, undefined)  // said in words, not digits: dropped, she is asked again
  assert.equal(got.medications, undefined)  // never said: dropped
})

test("with a model, it uses the model's question and takes the corrected value", async () => {
  process.env.GROQ_API_KEY = "test"
  const realFetch = globalThis.fetch
  globalThis.fetch = (async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({
    fields: { bed: "4", patient_ref: "20231", pulse_bpm: 98, spo2_pct: 91 }, skipped: [],
    say: "Thanks. What's her BP and temperature?", done: false }) } }] }))) as typeof fetch
  try {
    const t = await turn([user("bed 4 IP 20231 pulse 112, no sorry, pulse 98")], "Female Medical", "", {})
    assert.equal(t.ai, true)
    assert.equal(t.say, "Thanks. What's her BP and temperature?")
    assert.equal((t.row as any).pulse_bpm, 98)
    assert.equal((t.row as any).spo2_pct, null)   // the model made up 91: dropped
  } finally {
    globalThis.fetch = realFetch
    delete process.env.GROQ_API_KEY
  }
})

test("when the model fails, it falls back to fixed questions", async () => {
  process.env.GROQ_API_KEY = "test"
  const realFetch = globalThis.fetch
  globalThis.fetch = (async () => new Response("busy", { status: 429 })) as typeof fetch
  try {
    const t = await turn([user("bed 2, IP 9001")], "", "", {})
    assert.equal(t.ai, false)
    assert.match(t.say, /blood pressure/)
  } finally {
    globalThis.fetch = realFetch
    delete process.env.GROQ_API_KEY
  }
})

test("the Kardex note leaves out answers that only steer the conversation", async () => {
  delete process.env.GROQ_API_KEY
  const t = await turn([user("bed 3, IP 7001, pulse 80"), bot("And the temperature?"), user("sina"), bot("..."), user("basi")], "", "", { asked: "temp_c" })
  assert.equal((t.row as any).notes, "bed 3, IP 7001, pulse 80")
  assert.deepEqual((await turn([], "", "", {})).missing, ["bed", "IP number"])
})

test("your screenshot: number words and bare answers are understood, with a friendly reply", async () => {
  delete process.env.GROQ_API_KEY
  const hi = await turn([], "", "", {})
  const a = await turn([bot(hi.say), user("Bed number two")], "", "", hi.state)
  assert.equal((a.row as any).bed, "2")
  assert.match(a.say, /^(Got it|Okay|Thanks|Noted), bed 2\. And the IP number\?$/)
  const b = await turn([bot(hi.say), user("the number two")], "", "", hi.state)    // a bare answer to "Which bed?"
  assert.equal((b.row as any).bed, "2")
  const c = await turn([bot(hi.say), user("two")], "", "", hi.state)
  assert.equal((c.row as any).bed, "2")
  const ip = await turn([bot(hi.say), user("two"), bot(c.say), user("two zero two three one")], "", "", c.state)
  assert.equal((ip.row as any).patient_ref, "20231")
  const bp = await turn([bot(hi.say), user("two"), bot(c.say), user("two zero two three one"), bot(ip.say), user("one sixty eight over one twelve")], "", "", ip.state)
  assert.equal((bp.row as any).bp_systolic, 168); assert.equal((bp.row as any).bp_diastolic, 112)
  assert.match(bp.say, /^Warning: Severe hypertension.*BP 168 over 112\. And the pulse\?$/)
})

test("when nothing is understood it says so and gives an example, not the same question again", async () => {
  delete process.env.GROQ_API_KEY
  const t = await turn([bot("Which bed is this?"), user("hmm wait")], "", "", { asked: "bed" })
  assert.match(t.say, /^Sorry, .* Which bed is this\? For example, "bed 4"\.$/)
})

test("Kiswahili is picked up from her words, numbers and all", async () => {
  delete process.env.GROQ_API_KEY
  const t = await turn([user("kitanda nne, namba ya IP 5512, presha mia moja ishirini juu ya themanini")], "", "", {})
  assert.equal(t.lang, "sw")
  assert.equal((t.row as any).bed, "4"); assert.equal((t.row as any).bp_systolic, 120)
  assert.match(t.say, /^(Sawa|Asante|Nimeandika|Poa), kitanda 4, IP 5512, presha 120 juu ya 80\. Na mapigo ya moyo\?$/)
  const temp = await turn([user("kitanda nne, IP 5512, presha 120 juu ya 80, mapigo 80"), bot("Joto ni ngapi?"), user("thelathini na saba nukta mbili")], "", "", { ...t.state, asked: "temp_c" })
  assert.equal((temp.row as any).temp_c, 37.2)
})
