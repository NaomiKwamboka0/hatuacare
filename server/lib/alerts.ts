// What the team should do now, who should do it, and why. Port of hatuacare/alerts.py.
import { createHash } from "node:crypto"

import { nowLocal, wall } from "./extract"
import { capacity } from "./reports"
import { curWs } from "./ctx"
import { append, linked } from "./sheet"
import { getJSON, setJSON } from "./store"
import { stockStatus, type Item } from "./supplies"

type R = Record<string, unknown>
const READY_HOURS = 4, URGENT_HOURS = 12, WARNING_HOURS = 6
const id = (...p: unknown[]) => createHash("sha1").update(p.map(String).join("|")).digest("hex").slice(0, 12)

export interface Alert {
  id: string; level: "urgent" | "action" | "info"; kind: string; title: string; who: string; do: string[]; why: string
  goto: { tab: string; filters: Record<string, string> }
}

export async function build(notes: R[], ledger: R[], cat: Item[], now = nowLocal()): Promise<Alert[]> {
  const out: Alert[] = []
  for (const w of capacity(notes, now).waiting) {
    if (w.waiting_hours < READY_HOURS) continue
    out.push({
      id: id("bed", w.ward, w.bed), level: w.waiting_hours >= URGENT_HOURS ? "urgent" : "action", kind: "Beds",
      title: `Free bed ${w.bed} in ${w.ward || "the ward"}: ready to go home ${Math.round(w.waiting_hours)} h ago`,
      who: "Ward in-charge, billing / records office",
      do: ["Finish the discharge summary and medicines to take home",
           "Clear the bill, or start the waiver or SHA claim if the family can't pay today",
           "Tell admissions the bed is free as soon as the patient leaves"],
      why: "Marked 'Ready to go home' in Patients with no 'Discharged' row after it.",
      goto: { tab: "Patients", filters: { Bed: w.bed } },
    })
  }
  for (const r of notes) {
    if (!r.flags) continue
    const t = wall(String(r.recorded_at))
    if (isNaN(t) || wall(now) - t > WARNING_HOURS * 3_600_000) continue
    out.push({
      id: id("warn", r.ward, r.bed, r.recorded_at), level: "urgent", kind: "Patients",
      title: `Review bed ${r.bed || "?"} in ${r.ward || "the ward"} now`,
      who: "Nurse in charge of the bed, doctor or clinical officer on call",
      do: [`Warning: ${r.flags}`, "Repeat the observations", "Call the doctor and write down what was done"],
      why: `Note approved at ${String(r.recorded_at).slice(11, 16)}.`,
      goto: { tab: "Patients", filters: { Bed: String(r.bed || "") } },
    })
  }
  for (const s of stockStatus(ledger, cat, now.slice(0, 10))) {
    const where = { tab: "Stock", filters: { Ward: s.ward, Item: s.item } }
    if (s.action.startsWith("Stock-out")) {
      const steps = [Number(s.suggested_order) > 0 ? `Request ${s.suggested_order} ${s.unit}s from stores today` : "Request a fresh supply from stores today"]
      if (s.transfer) steps.unshift(s.transfer)
      out.push({ id: id("out", s.ward, s.item_id), level: "urgent", kind: "Stock", title: `${s.item} is out in ${s.ward}`,
        who: "Ward in-charge, pharmacy / stores", do: steps, why: Number(s.daily_use) > 0 ? `Uses about ${s.daily_use} a day; the count has reached zero.` : "The count has reached zero.", goto: where })
    } else if (s.action.startsWith("Order")) {
      out.push({ id: id("order", s.ward, s.item_id), level: "action", kind: "Stock", title: `Order ${s.suggested_order} ${s.item} for ${s.ward}`,
        who: "Ward in-charge", do: [`About ${s.days_of_cover} days left. Send the request now so it arrives in time`],
        why: "Fewer days left than twice the delivery time.", goto: where })
    }
    if (s.excess_value_ksh >= 1000) {
      const steps = ["Don't order this item until the stock comes down"]
      if (s.transfer) steps.push(s.transfer)
      out.push({ id: id("over", s.ward, s.item_id), level: "info", kind: "Stock",
        title: `Too much ${s.item} in ${s.ward}: KSh ${s.excess_value_ksh.toLocaleString("en-KE")} on the shelf`,
        who: "Ward in-charge, pharmacy", do: steps, why: "More than 60 days of stock at the current rate of use.", goto: where })
    }
    if (s.expiry_risk_units > 0) {
      out.push({ id: id("exp", s.ward, s.item_id), level: "action", kind: "Stock",
        title: `${s.expiry_risk_units} ${s.item} may expire before use in ${s.ward}`, who: "Ward in-charge, pharmacy",
        do: ["Use the oldest batch first", "Offer the extra to a busier ward before it expires"],
        why: "A received batch expires sooner than the ward can use it.",
        goto: { tab: "Supplies", filters: { Ward: s.ward, Item: s.item } } })
    }
  }
  const done = await getJSON<Record<string, unknown>>(stateKey("alerts-done"), {})
  const order = { urgent: 0, action: 1, info: 2 }
  return out.filter((a) => !(a.id in done)).sort((a, b) => order[a.level] - order[b.level])
}

// "Done" and "emailed" are kept per facility (ws:<id>:…), the same way sheet.ts keeps rows: alert ids are the same in
// every facility (same ward and item), so one shared list let one facility hide another facility's alerts.
const stateKey = (name: string) => { const w = curWs(); return w ? `ws:${w.id}:${name}` : name }
const KEEP_STATE = 500
const newest = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).slice(-KEEP_STATE))

export async function markDone(alertId: string, by: string) {
  if (!/^[\w-]{1,64}$/.test(alertId)) return
  const done = await getJSON<Record<string, unknown>>(stateKey("alerts-done"), {})
  done[alertId] = { by, at: nowLocal() }
  await setJSON(stateKey("alerts-done"), newest(done))
}

/** Urgent alerts the team hasn't heard about: logged in the sheet's Alerts tab, which emails TEAM_EMAILS. */
export async function notifyTeam(alerts: Alert[]) {
  const sent = await getJSON<Record<string, string>>(stateKey("alerts-sent"), {})
  const fresh = alerts.filter((a) => a.level === "urgent" && !(a.id in sent))
  if (!fresh.length) return { notified: 0 }
  if (!linked()) return { notified: 0, pending: fresh.length }
  const cols = ["Time", "Level", "Alert", "Who", "What to do", "Why"]
  try {
    await append("Alerts", cols, fresh.map((a) => ({ Time: nowLocal().replace("T", " "), Level: a.level, Alert: a.title,
      Who: a.who, "What to do": a.do.join(" / "), Why: a.why })))
    for (const a of fresh) sent[a.id] = nowLocal()
    await setJSON(stateKey("alerts-sent"), newest(sent))
    return { notified: fresh.length }
  } catch {
    return { notified: 0, pending: fresh.length }
  }
}
