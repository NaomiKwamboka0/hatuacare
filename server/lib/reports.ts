// Beds (capacity) and SBAR handover. Port of hatuacare/reports.py.
import { wall } from "./extract"
type R = Record<string, unknown>

export function capacity(rows: R[], now: string) {
  const per = new Map<string, R>()
  for (const r of [...rows].sort((a, b) => String(a.recorded_at).localeCompare(String(b.recorded_at)))) {
    const ev = String(r.event)
    if (!["admission", "ready_for_discharge", "discharge", "transfer", "death"].includes(ev)) continue
    const key = `${r.ward || ""}|${r.patient_ref || r.bed || ""}`
    const p = per.get(key) || {}
    if (!(ev in p)) p[ev] = r.recorded_at
    p.bed = r.bed || r.patient_ref || "?"; p.ward = r.ward || ""
    per.set(key, p)
  }
  const stays: number[] = [], delays: number[] = []
  const waiting: { ward: string; bed: string; waiting_hours: number }[] = []
  for (const p of per.values()) {
    const end = (p.discharge || p.transfer || p.death) as string | undefined
    if (p.admission && end) stays.push((wall(end) - wall(String(p.admission))) / 86_400_000)
    if (p.ready_for_discharge) {
      const ready = wall(String(p.ready_for_discharge))
      if (end) delays.push(Math.max(0, (wall(end) - ready) / 3_600_000))
      else waiting.push({ ward: String(p.ward), bed: String(p.bed), waiting_hours: Math.round(Math.max(0, (wall(now) - ready) / 3_600_000) * 10) / 10 })
    }
  }
  waiting.sort((a, b) => b.waiting_hours - a.waiting_hours)
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null)
  return {
    avg_length_of_stay_days: avg(stays), discharges_measured: stays.length, avg_discharge_delay_hours: avg(delays),
    beds_blocked_now: waiting.length, bed_hours_lost_now: Math.round(waiting.reduce((t, w) => t + w.waiting_hours, 0) * 10) / 10,
    waiting,
  }
}

function vitals(r: R) {
  const bits: string[] = []
  if (r.bp_systolic) bits.push(`BP ${r.bp_systolic}/${r.bp_diastolic || "?"}`)
  for (const [k, lab, u] of [["temp_c", "T", "°C"], ["pulse_bpm", "P", ""], ["resp_rate", "RR", ""], ["spo2_pct", "SpO2", "%"],
    ["fetal_heart_bpm", "FHR", ""], ["cervix_cm", "Cx", "cm"]] as const) {
    if (r[k] !== null && r[k] !== undefined && r[k] !== "") bits.push(`${lab} ${r[k]}${u}`)
  }
  return bits.join(", ") || "no vitals recorded"
}

export function handover(rows: R[]) {
  const latest = new Map<string, R>()
  for (const r of rows) {
    const key = `${r.ward || ""}|${r.bed || r.patient_ref || "unknown"}`
    const cur = latest.get(key)
    if (!cur || String(r.recorded_at) >= String(cur.recorded_at)) latest.set(key, r)
  }
  const cards = []
  for (const r of latest.values()) {
    if (["discharge", "death", "transfer"].includes(String(r.event))) continue
    cards.push({
      bed: String(r.bed || r.patient_ref || "?"), ward: String(r.ward || ""),
      name: String(r.patient_name || ""), patient_id: String(r.patient_id || ""), ip: String(r.patient_ref || ""),
      situation: String(r.flags || "") || "Stable on last check",
      background: String(r.notes || "") || String(r.transcript || "").slice(0, 160),
      assessment: vitals(r) + (r.news_score !== null && r.news_score !== undefined && r.news_score !== "" ? `; NEWS ${r.news_score}` : ""),
      recommendation: r.flags ? "Review now" : "Continue care plan",
      last_check: String(r.recorded_at || ""),
    })
  }
  cards.sort((a, b) => Number(a.situation === "Stable on last check") - Number(b.situation === "Stable on last check")
    || a.ward.localeCompare(b.ward) || a.bed.localeCompare(b.bed))
  return cards
}
