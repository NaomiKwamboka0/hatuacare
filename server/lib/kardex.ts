// The Kardex: who each patient is (Patient list) and what each shift did for them (Shift notes).
// Each shift note asks the three KARDEX questions (github.com/NaomiKwamboka0/kardex), which cover what Kenyan
// kardex audits check: assessment, care given, the patient's response, next-shift instructions, and who wrote it.
// Both tabs only ever get new rows. A changed patient detail is a new Patient list row (the newest
// row for a Patient ID wins). A wrong note is never overwritten: a correction is a new note linked to it.
import { newPatientId } from "./schema"

type R = Record<string, unknown>

export const PATIENT_LIST_COLS = ["Updated", "Patient ID", "Patient name", "Age", "Sex", "Ward", "Bed", "IP No.", "Admitted",
  "Diagnosis", "Allergies", "Safety flags", "Diet", "Activity", "Resus status", "Next of kin phone", "Status", "Updated by"]
export const NOTE_COLS = ["Note ID", "Time", "Shift date", "Shift", "Patient ID", "Patient name", "Ward", "Bed", "Found",
  "Did and response", "Next nurse", "Vitals", "Condition", "Corrects note", "Late entry", "Written by", "Role"]

export const SEXES = ["Female", "Male"]
export const STATUSES = ["Admitted", "Discharged", "Transferred", "Died"]
export const SHIFTS = ["Morning", "Afternoon", "Night"]
export const CONDITIONS = ["Stable", "Watch closely", "Unstable"]
export const SAFETY_FLAGS = ["Fall risk", "Nil by mouth", "Isolation", "Pressure sores risk", "Seizure precautions", "Oxygen", "Catheter", "IV line"]
export const NO_ALLERGIES = "No known allergies"

/** Clean text: one line, no angle brackets, at most n characters. Also stops a cell being read as a formula. */
const txt = (x: unknown, n = 300) => {
  const s = String(x ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n)
  return /^[=+\-@]/.test(s) ? "'" + s : s
}
const pick = (x: unknown, list: string[]) => list.find((o) => o.toLowerCase() === String(x ?? "").trim().toLowerCase()) || ""

/** Which shift a time falls in: Morning 07:00–13:59, Afternoon 14:00–20:59, Night 21:00–06:59 (counted from the evening it started). */
export function shiftAt(now: string): { date: string; shift: string } {
  const [d, t = "00:00"] = now.replace("T", " ").split(" ")
  const h = Number(t.slice(0, 2))
  if (h >= 7 && h < 14) return { date: d, shift: "Morning" }
  if (h >= 14 && h < 21) return { date: d, shift: "Afternoon" }
  if (h >= 21) return { date: d, shift: "Night" }
  const prev = new Date(`${d}T00:00:00Z`); prev.setUTCDate(prev.getUTCDate() - 1)
  return { date: prev.toISOString().slice(0, 10), shift: "Night" }
}

export class KardexError extends Error {}

/** One Patient list row from what the nurse typed. A new patient gets a Patient ID; an update keeps hers. */
export function patientRow(b: R, who: string, now: string, known: R[]): R {
  const id = txt(b.patient_id, 40).toUpperCase()
  const before = id ? known.find((p) => String(p["Patient ID"]).toUpperCase() === id) : undefined
  const get = (k: string, col: string) => (k in b ? b[k] : before?.[col])
  const row: R = {
    Updated: now.replace("T", " "),
    "Patient ID": id || newPatientId(),
    "Patient name": txt(get("name", "Patient name"), 80),
    Age: txt(get("age", "Age"), 12),
    Sex: pick(get("sex", "Sex"), SEXES),
    Ward: txt(get("ward", "Ward"), 40),
    Bed: txt(get("bed", "Bed"), 10),
    "IP No.": txt(get("ip", "IP No."), 30),
    Admitted: txt(get("admitted", "Admitted"), 10) || now.slice(0, 10),
    Diagnosis: txt(get("diagnosis", "Diagnosis"), 200),
    Allergies: txt(get("allergies", "Allergies"), 200),
    "Safety flags": (Array.isArray(get("flags", "Safety flags")) ? (get("flags", "Safety flags") as unknown[]) : String(get("flags", "Safety flags") || "").split(","))
      .map((f) => pick(f, SAFETY_FLAGS)).filter(Boolean).join(", "),
    Diet: txt(get("diet", "Diet"), 80),
    Activity: txt(get("activity", "Activity"), 80),
    "Resus status": txt(get("resus", "Resus status"), 40),
    "Next of kin phone": txt(get("kin_phone", "Next of kin phone"), 20).replace(/^'/, ""),
    Status: pick(get("status", "Status"), STATUSES) || "Admitted",
    "Updated by": txt(who, 80),
  }
  const missing = [["Patient name", "full name"], ["Age", "age"], ["Sex", "sex"], ["Ward", "ward"], ["Diagnosis", "diagnosis"],
    ["Allergies", `allergies (or "${NO_ALLERGIES}")`]].filter(([c]) => !row[c]).map(([, l]) => l)
  if (missing.length) throw new KardexError(`Please fill in: ${missing.join(", ")}.`)
  if (row["Next of kin phone"] && !/^\+?[\d\s]{9,15}$/.test(String(row["Next of kin phone"]))) throw new KardexError("Next of kin phone should be a phone number, like 0712 345 678.")
  return row
}

/** The newest row for each Patient ID: that is the patient's Kardex card now. */
export function latestPatients(rows: R[]): R[] {
  const by = new Map<string, R>()
  for (const r of rows) {
    const id = String(r["Patient ID"] || "").toUpperCase()
    if (id) by.set(id, r)
  }
  return [...by.values()].sort((a, b) => String(a.Ward).localeCompare(String(b.Ward)) || String(a.Bed).localeCompare(String(b.Bed), "en", { numeric: true }))
}

/** A note ID that sorts by time and is short enough to say aloud: N-2612061430-7K3. */
export function newNoteId(now: string): string {
  const stamp = now.replace(/\D/g, "").slice(2, 12)
  return `N-${stamp}-${newPatientId().slice(3, 6)}`
}

/** One Shift notes row. Name, ward and bed come from the Patient list; time, writer and late-entry flag are filled in here. */
export function noteRow(b: R, me: { name: string; role: string }, now: string, patients: R[], notes: R[]): R {
  const id = txt(b.patient_id, 40).toUpperCase()
  const p = patients.find((x) => String(x["Patient ID"]).toUpperCase() === id)
  if (!p) throw new KardexError("Choose a patient from the list first.")
  const cur = shiftAt(now)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.shift_date || "")) ? String(b.shift_date) : cur.date
  const shift = pick(b.shift, SHIFTS) || cur.shift
  const corrects = txt(b.corrects, 30)
  if (corrects) {
    const old = notes.find((n) => n["Note ID"] === corrects)
    if (!old) throw new KardexError(`There is no note ${corrects} to correct.`)
    if (String(old["Patient ID"]).toUpperCase() !== id) throw new KardexError("A correction must be for the same patient as the note it corrects.")
  }
  const row: R = {
    "Note ID": newNoteId(now),
    Time: now.replace("T", " "),
    "Shift date": date,
    Shift: shift,
    "Patient ID": p["Patient ID"],
    "Patient name": p["Patient name"],
    Ward: p.Ward,
    Bed: p.Bed,
    // the three KARDEX questions: what did you find, what did you do and how did she respond, what must the next nurse do
    Found: txt(b.found, 1000),
    "Did and response": txt(b.did, 1000),
    "Next nurse": txt(b.next, 1000),
    Vitals: txt(b.vitals, 200),
    Condition: pick(b.condition, CONDITIONS),
    "Corrects note": corrects,
    // written for a shift that has already ended: the time it was really written stays on the row, and it is marked
    "Late entry": date !== cur.date || shift !== cur.shift ? "Yes" : "",
    "Written by": txt(me.name, 80) || "Nurse",
    Role: txt(me.role, 40),
  }
  const missing = [["Found", "what you found"], ["Did and response", "what you did and how she responded"],
    ["Next nurse", "what the next nurse must do"]].filter(([c]) => !row[c]).map(([, l]) => l)
  if (missing.length) throw new KardexError(`Please fill in: ${missing.join(", ")}.`)
  return row
}

/** Made-up patients for the demo and for a ward that asked for example data. Never real people. */
export function examplePatients(now: string): { patients: R[]; notes: R[] } {
  const day = now.slice(0, 10)
  const prev = new Date(`${day}T00:00:00Z`); prev.setUTCDate(prev.getUTCDate() - 1)
  const y = prev.toISOString().slice(0, 10)
  const P = (id: string, name: string, age: string, sex: string, ward: string, bed: string, ip: string, dx: string, allergies: string, flags: string, diet: string, activity: string) =>
    ({ Updated: `${y} 08:10`, "Patient ID": id, "Patient name": name, Age: age, Sex: sex, Ward: ward, Bed: bed, "IP No.": ip, Admitted: y,
      Diagnosis: dx, Allergies: allergies, "Safety flags": flags, Diet: diet, Activity: activity, "Resus status": "For full resuscitation",
      "Next of kin phone": "", Status: "Admitted", "Updated by": "Example data" })
  const patients = [
    P("HC-EX4MPL", "Example Patient One", "27", "Female", "Maternity", "4", "EX-1001", "Pre-eclampsia at 36 weeks", NO_ALLERGIES, "Seizure precautions, IV line", "Normal diet", "Bed rest"),
    P("HC-EX7DMO", "Example Patient Two", "64", "Female", "Female Medical", "9", "EX-1002", "Type 2 diabetes, foot ulcer", "Penicillin (rash)", "Fall risk", "Diabetic diet", "Walks with help"),
    P("HC-EX9TST", "Example Patient Three", "41", "Female", "Female Medical", "12", "EX-1003", "Pneumonia", NO_ALLERGIES, "Oxygen", "Soft diet", "Up in chair"),
  ]
  const N = (n: string, t: string, date: string, shift: string, p: R, a: string, c: string, next: string, vitals: string, cond: string) =>
    ({ "Note ID": n, Time: t, "Shift date": date, Shift: shift, "Patient ID": p["Patient ID"], "Patient name": p["Patient name"], Ward: p.Ward, Bed: p.Bed,
      Found: a, "Did and response": c, "Next nurse": next, Vitals: vitals, Condition: cond, "Corrects note": "", "Late entry": "",
      "Written by": "Example nurse", Role: "Nurse" })
  const notes = [
    N("N-EX01", `${y} 13:20`, y, "Morning", patients[0], "Headache since morning, BP 158/104, no visual changes, fetal heart 140.",
      "Gave nifedipine as prescribed, informed the doctor, started 4-hourly BP checks. Headache eased by 13:00, BP 148/96.",
      "BP 4-hourly. Call the doctor if BP is 160/110 or more, or if she has a fit, visual changes or pain under the ribs.", "BP 148/96, pulse 88", "Watch closely"),
    N("N-EX02", `${y} 20:40`, y, "Afternoon", patients[1], "Foot ulcer dressing wet, random blood sugar 14.2 mmol/L before supper.",
      "Changed dressing with normal saline, gave insulin as charted. Sugar 9.8 at 20:00, dressing dry and intact.",
      "Check sugar before breakfast. She needs help to the toilet: fall risk.", "RBS 9.8", "Stable"),
    N("N-EX03", `${day} 06:30`, y, "Night", patients[2], "Slept well, SpO2 93% on 2 litres of oxygen, coughing less.",
      "Kept oxygen at 2 litres, gave IV antibiotics at 06:00. Comfortable, no breathing difficulty.",
      "Try her off oxygen after the ward round if SpO2 stays above 94%.", "SpO2 93% on 2 L, RR 20", "Stable"),
  ]
  return { patients, notes }
}
