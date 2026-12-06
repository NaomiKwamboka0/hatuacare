// How the Google Sheet looks to a nurse, and how the API reads it. Port of hatuacare/sheet_schema.py.
type R = Record<string, unknown>

export const PATIENT_COLS = ["Time", "Ward", "Bed", "IP No.", "Patient name", "Patient ID", "What happened", "BP", "Pulse", "Temp °C", "SpO2 %",
  "Other readings", "Warning", "Medicine given", "Note", "Approved by"]
export const SUPPLY_COLS = ["Time", "Ward", "Item", "What happened", "Qty", "Expiry date", "What was said"]
export const ITEM_COLS = ["Item", "Unit", "Price (KSh)", "Days to deliver", "Weight per unit (kg)", "Waste type", "Other names"]

export const PATIENT_EVENT: Record<string, string> = {
  observation: "Check", admission: "Admitted", ready_for_discharge: "Ready to go home",
  discharge: "Discharged", transfer: "Transferred", death: "Died",
}
export const SUPPLY_EVENT: Record<string, string> = { use: "Used", receive: "Received", count: "Counted", expire: "Expired", waste: "Wasted" }
const PE = Object.fromEntries(Object.entries(PATIENT_EVENT).map(([k, v]) => [v.toLowerCase(), k]))
const SE = Object.fromEntries(Object.entries(SUPPLY_EVENT).map(([k, v]) => [v.toLowerCase(), k]))

const OTHER: [string, string, string][] = [
  ["resp_rate", "RR", ""], ["pain_score", "Pain", "/10"], ["blood_sugar_mmol", "Sugar", " mmol/L"],
  ["urine_ml", "Urine", " ml"], ["fetal_heart_bpm", "FHR", ""], ["cervix_cm", "Cervix", " cm"],
  ["contractions_per_10min", "Contractions", "/10min"], ["weight_kg", "Weight", " kg"], ["news_score", "NEWS", ""],
]
const v = (x: unknown) => (x === null || x === undefined ? "" : x)
const num = (x: unknown) => {
  const n = parseFloat(String(x ?? "").replace(/,/g, ""))
  return isNaN(n) ? null : n
}

export function patientToSheet(r: R): R {
  const bp = r.bp_systolic != null && r.bp_systolic !== "" ? `${r.bp_systolic}/${r.bp_diastolic || "?"}` : ""
  const other = OTHER.filter(([k]) => r[k] != null && r[k] !== "").map(([k, lab, u]) => `${lab} ${r[k]}${u}`).join(" · ")
  return {
    Time: String(r.recorded_at || "").replace("T", " "), Ward: v(r.ward), Bed: v(r.bed), "IP No.": v(r.patient_ref),
    "Patient name": v(r.patient_name), "Patient ID": v(r.patient_id),
    "What happened": PATIENT_EVENT[String(r.event || "observation")] || r.event, BP: bp, Pulse: v(r.pulse_bpm),
    "Temp °C": v(r.temp_c), "SpO2 %": v(r.spo2_pct), "Other readings": other, Warning: v(r.flags),
    "Medicine given": v(r.medications), Note: v(r.notes) || v(r.transcript), "Approved by": v(r.approved_by_role),
  }
}

export function supplyToSheet(r: R): R {
  return { Time: String(r.recorded_at || "").replace("T", " "), Ward: v(r.ward), Item: v(r.item),
    "What happened": SUPPLY_EVENT[String(r.event)] || r.event, Qty: r.qty, "Expiry date": v(r.batch_expiry),
    "What was said": v(r.transcript) }
}

export function patientFromSheet(r: R): R {
  const out: R = {
    recorded_at: r.Time || "", ward: r.Ward || "", bed: r.Bed || "", patient_ref: r["IP No."] || "", patient_name: r["Patient name"] || "", patient_id: r["Patient ID"] || "",
    event: PE[String(r["What happened"] || "").toLowerCase()] || "observation",
    pulse_bpm: num(r.Pulse), temp_c: num(r["Temp °C"]), spo2_pct: num(r["SpO2 %"]), flags: r.Warning || "",
    medications: r["Medicine given"] || "", notes: r.Note || "", transcript: r.Note || "",
    approved_by_role: r["Approved by"] || "", _row: r._row,
  }
  const m = String(r.BP || "").match(/^\s*(\d+)\s*\/\s*(\d+)/)
  if (m) { out.bp_systolic = +m[1]; out.bp_diastolic = +m[2] }
  const other = String(r["Other readings"] || "")
  for (const [k, lab] of OTHER) {
    const mm = other.match(new RegExp(`\\b${lab}\\s+([\\d.]+)`))
    if (mm) out[k] = num(mm[1])
  }
  return out
}

export function supplyFromSheet(r: R): R {
  const what = String(r["What happened"] || "").toLowerCase()
  return { recorded_at: r.Time || "", ward: r.Ward || "", item: r.Item || "", event: SE[what] || what,
    qty: num(r.Qty) || 0, batch_expiry: r["Expiry date"] || "", transcript: r["What was said"] || "", _row: r._row }
}

export function itemFromSheet(r: R): R {
  const name = String(r.Item || "").trim()
  return { item: name, unit: r.Unit || "", aliases: String(r["Other names"] || ""), lead_time_days: r["Days to deliver"] || 7,
    unit_cost_ksh: r["Price (KSh)"] || 0, unit_weight_kg: r["Weight per unit (kg)"] || 0, waste_stream: r["Waste type"] || "general" }
}

const ID_LETTERS = "23456789ABCDEFGHJKMNPQRSTVWXYZ"   // no 0/O, 1/I/L, U: easy to read aloud and copy by hand

/** A new HatuaCare Patient ID, like HC-7K3P9Q. Used only when the hospital has no number of its own for her. */
export function newPatientId(): string {
  const b = new Uint8Array(6)
  crypto.getRandomValues(b)
  return "HC-" + [...b].map((x) => ID_LETTERS[x % ID_LETTERS.length]).join("")
}

/**
 * Give the note a Patient ID. Keeps the one the nurse typed (SHA / Client Registry or facility number).
 * Otherwise reuses the ID already on an earlier note with the same IP number, so one person keeps one ID,
 * and only then makes a new one.
 */
export function assignPatientId(row: R, earlier: R[]): R {
  if (String(row.patient_id || "").trim()) return { ...row, patient_id: String(row.patient_id).trim().toUpperCase() }
  if (!row.patient_ref && !row.patient_name) return row
  const ref = String(row.patient_ref || "").toUpperCase()
  const same = ref ? [...earlier].reverse().find((r) => String(r.patient_ref || "").toUpperCase() === ref && r.patient_id) : undefined
  return { ...row, patient_id: same ? same.patient_id : newPatientId() }
}
