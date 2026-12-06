// The Kardex: patient list rows, shift notes with the six things a Kenyan kardex audit checks, and corrections.
import assert from "node:assert/strict"
import { test } from "node:test"
import { NO_ALLERGIES, examplePatients, latestPatients, noteRow, patientRow, shiftAt } from "../lib/kardex"
import { getJSON } from "../lib/store"

const me = { name: "Wanjiru", role: "Nurse" }
const amina = { name: "Amina Test", age: "27", sex: "female", ward: "Maternity", bed: "4", diagnosis: "Pre-eclampsia", allergies: NO_ALLERGIES }
const note = { assessment: "BP 158/104, headache", care: "Gave nifedipine, told the doctor", response: "BP 148/96", next: "BP 4-hourly" }

test("a new patient gets a Patient ID; missing details are named", () => {
  const p = patientRow(amina, "Wanjiru", "2026-12-06T09:00", [])
  assert.match(String(p["Patient ID"]), /^HC-[2-9A-Z]{6}$/)
  assert.equal(p.Sex, "Female")
  assert.equal(p.Status, "Admitted")
  assert.equal(p.Admitted, "2026-12-06")
  assert.throws(() => patientRow({ name: "X" }, "W", "2026-12-06T09:00", []), /age, sex, ward, diagnosis, allergies/)
})

test("an update is a new row, keeps what wasn't changed, and the newest row wins", () => {
  const p = patientRow(amina, "Wanjiru", "2026-12-06T09:00", [])
  const moved = patientRow({ patient_id: p["Patient ID"], bed: "7" }, "Otieno", "2026-12-06T11:00", [p])
  assert.equal(moved.Diagnosis, "Pre-eclampsia")
  assert.equal(moved.Bed, "7")
  const list = latestPatients([p, moved])
  assert.equal(list.length, 1)
  assert.equal(list[0].Bed, "7")
})

test("text that looks like a formula is kept as text", () => {
  const p = patientRow({ ...amina, diagnosis: "=IMPORTXML(\"http://x\")" }, "W", "2026-12-06T09:00", [])
  assert.equal(String(p.Diagnosis)[0], "'")
})

test("shifts: morning, afternoon, and a night that started the evening before", () => {
  assert.deepEqual(shiftAt("2026-12-06T09:00"), { date: "2026-12-06", shift: "Morning" })
  assert.deepEqual(shiftAt("2026-12-06 15:30"), { date: "2026-12-06", shift: "Afternoon" })
  assert.deepEqual(shiftAt("2026-12-06T22:10"), { date: "2026-12-06", shift: "Night" })
  assert.deepEqual(shiftAt("2026-12-06T04:30"), { date: "2026-12-05", shift: "Night" })
})

test("a shift note needs all four parts and is signed and timed by HatuaCare", () => {
  const p = patientRow(amina, "Wanjiru", "2026-12-06T09:00", [])
  const n = noteRow({ ...note, patient_id: p["Patient ID"] }, me, "2026-12-06T10:15", [p], [])
  assert.equal(n["Patient name"], "Amina Test")
  assert.equal(n.Time, "2026-12-06 10:15")
  assert.equal(n.Shift, "Morning")
  assert.equal(n["Written by"], "Wanjiru")
  assert.equal(n["Late entry"], "")
  assert.match(String(n["Note ID"]), /^N-2612061015-/)
  assert.throws(() => noteRow({ patient_id: p["Patient ID"], assessment: "ok" }, me, "2026-12-06T10:15", [p], []), /care given, patient's response, next-shift instructions/)
  assert.throws(() => noteRow({ ...note, patient_id: "HC-NOPE00" }, me, "2026-12-06T10:15", [p], []), /Choose a patient/)
})

test("a note for an earlier shift is marked late", () => {
  const p = patientRow(amina, "Wanjiru", "2026-12-06T09:00", [])
  const n = noteRow({ ...note, patient_id: p["Patient ID"], shift_date: "2026-12-05", shift: "Night" }, me, "2026-12-06T10:15", [p], [])
  assert.equal(n["Late entry"], "Yes")
})

test("a correction links to an earlier note of the same patient", () => {
  const a = patientRow(amina, "W", "2026-12-06T09:00", [])
  const b = patientRow({ ...amina, name: "Other Test" }, "W", "2026-12-06T09:00", [])
  const first = noteRow({ ...note, patient_id: a["Patient ID"] }, me, "2026-12-06T10:15", [a, b], [])
  const fix = noteRow({ ...note, patient_id: a["Patient ID"], corrects: first["Note ID"] }, me, "2026-12-06T10:30", [a, b], [first])
  assert.equal(fix["Corrects note"], first["Note ID"])
  assert.throws(() => noteRow({ ...note, patient_id: b["Patient ID"], corrects: first["Note ID"] }, me, "2026-12-06T10:30", [a, b], [first]), /same patient/)
  assert.throws(() => noteRow({ ...note, patient_id: a["Patient ID"], corrects: "N-NOPE" }, me, "2026-12-06T10:30", [a, b], [first]), /no note/)
})

test("example patients are made up and complete", () => {
  const { patients, notes } = examplePatients("2026-12-06 09:00")
  assert.equal(patients.length, 3)
  assert.ok(patients.every((p) => String(p["Patient name"]).startsWith("Example")))
  assert.ok(notes.every((n) => n.Assessment && n["Care given"] && n.Response && n["Next shift"]))
})

test("the API saves a patient and a note, and refuses an incomplete note", async () => {
  process.env.HATUA_AUTH = "off"
  delete process.env.HATUA_SHEET_WEBHOOK
  const api = (await import("../api.mts")).default as (r: Request) => Promise<Response>
  const call = async (path: string, body?: unknown) => {
    const r = await api(new Request(`http://local/api${path}`, { method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }))
    return { status: r.status, data: (await r.json()) as Record<string, unknown> }
  }
  const before = await call("/kardex")
  assert.equal((before.data.patients as unknown[]).length, 3)   // the example ward
  const p = await call("/kardex/patient", amina)
  assert.equal(p.data.ok, true)
  const id = (p.data.patient as Record<string, string>)["Patient ID"]
  const bad = await call("/kardex/note", { patient_id: id, assessment: "ok" })
  assert.equal(bad.status, 400)
  const good = await call("/kardex/note", { ...note, patient_id: id })
  assert.equal(good.data.ok, true)
  const after = await call("/kardex")
  assert.equal((after.data.patients as unknown[]).length, 4)
  assert.equal(((after.data.notes as Record<string, string>[])[0])["Patient ID"], id)   // newest note first
  assert.ok(await getJSON("tab:Shift notes", null))
  delete process.env.HATUA_AUTH
})
