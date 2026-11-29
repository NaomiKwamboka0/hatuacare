// Working with no internet.
// 1. Reading a note: the same rules the server uses (netlify/lib), run here on the phone.
// 2. Saving: an approved note goes into an outbox on this phone, and is sent once the network is back.
import { extract, nowLocal, toRow } from "@shared/extract"
import { patientToSheet, supplyToSheet } from "@shared/schema"
import { extractSupplies, loadCatalogue } from "@shared/supplies"

type Row = Record<string, unknown>
const OUTBOX = "hatuacare-outbox"
const VITALS = ["bed", "patient_ref", "temp_c", "bp_systolic", "pulse_bpm", "resp_rate", "spo2_pct", "fetal_heart_bpm",
  "cervix_cm", "pain_score", "blood_sugar_mmol", "urine_ml"]

/** True when the request never reached the server (no signal, no Wi-Fi). */
export const isNetworkError = (e: unknown) => !navigator.onLine || e instanceof TypeError

/** The /api/extract answer, worked out on the phone. */
export function extractOnPhone(transcript: string, ward: string): Row {
  const now = nowLocal()
  const row = toRow(extract(transcript, ward, now)) as Row
  const supplies = extractSupplies(transcript, loadCatalogue(null), ward, now)
  const isNote = VITALS.some((k) => row[k] !== null && row[k] !== "") || row.event !== "observation"
  row.facility = ""
  row.is_patient_note = isNote || !supplies.length
  row.supplies = supplies
  row.next_rows = null
  row.sheet_preview = { Patients: patientToSheet(row), Supplies: supplies.map((x) => supplyToSheet({ ...x })) }
  row.offline = true
  return row
}

function read(): Row[] {
  try { return JSON.parse(localStorage.getItem(OUTBOX) ?? "[]") as Row[] } catch { return [] }
}
function write(rows: Row[]) {
  try { localStorage.setItem(OUTBOX, JSON.stringify(rows)) } catch { /* storage full or private mode */ }
  window.dispatchEvent(new CustomEvent("hatuacare-outbox", { detail: rows.length }))
}

export const waiting = () => read().length

export function keepForLater(row: Row): number {
  const rows = read()
  rows.push({ ...row, queued_at: nowLocal() })
  write(rows)
  return rows.length
}

let sending = false
/** Sends what is waiting, oldest first. Stops at the first failure and keeps the rest. */
export async function sendWaiting(): Promise<number> {
  if (sending || !navigator.onLine) return 0
  sending = true
  let sent = 0
  try {
    let rows = read()
    while (rows.length) {
      const { queued_at: _q, offline: _o, ...row } = rows[0]
      const r = await fetch("/api/approve", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ row }),
      })
      if (!r.ok) break
      rows = rows.slice(1)
      write(rows)
      sent++
    }
  } catch { /* still offline: try again later */ } finally {
    sending = false
  }
  return sent
}
