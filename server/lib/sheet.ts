// The Google Sheet (through its Apps Script) is the live database. Every read goes to the sheet,
// so an edit made in Google Sheets shows in the app on the next refresh, and the other way round.
// Until the sheet is linked, rows are kept in the server store so the app still works ("Saving on device").
import { curWs } from "./ctx"
import { examplePatients } from "./kardex"
import { getJSON, setJSON } from "./store"

type R = Record<string, unknown>
const KEEP = 3000

// Example ward data, the same as the Google Sheet template: two weeks of counts and use, so stock maths has something to work on.
const NAME: Record<string, string> = { gloves: "Examination gloves", syringe_5ml: "Syringe 5 ml", giving_set: "Giving set",
  oxytocin: "Oxytocin 10 IU", delivery_pack: "Delivery pack", cannula: "IV cannula", saline_500: "Normal saline 500 ml", paracetamol: "Paracetamol 500 mg" }
const OPENING: Record<string, Record<string, number>> = {
  Maternity: { gloves: 3000, syringe_5ml: 300, giving_set: 70, oxytocin: 60, delivery_pack: 45, cannula: 70, saline_500: 60, paracetamol: 600 },
  "Female Medical": { gloves: 120, syringe_5ml: 350, giving_set: 70, cannula: 60, saline_500: 45, paracetamol: 900 },
}
const DAILY: Record<string, Record<string, number>> = {
  Maternity: { gloves: 10, syringe_5ml: 6, giving_set: 2, oxytocin: 3, delivery_pack: 2, cannula: 2, saline_500: 2, paracetamol: 12 },
  "Female Medical": { gloves: 18, syringe_5ml: 9, giving_set: 3, cannula: 2, saline_500: 2, paracetamol: 25 },
}
const stamp = (d: Date) => new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 16).replace("T", " ")
function exampleSupplies(): R[] {
  const day0 = new Date(Date.now() - 14 * 86400_000); day0.setUTCHours(4, 30, 0, 0)
  const at = (d: number, h = 0, m = 0) => new Date(day0.getTime() + d * 86400_000 + h * 3600_000 + m * 60_000)
  const row = (t: Date, ward: string, id: string, what: string, qty: number, said: string, exp = "") =>
    ({ Time: stamp(t), Ward: ward, Item: NAME[id], "What happened": what, Qty: qty, "Expiry date": exp, "What was said": said })
  const out: R[] = []
  for (const [w, st] of Object.entries(OPENING)) for (const [id, q] of Object.entries(st)) out.push(row(at(0), w, id, "Counted", q, `Tuna ${NAME[id].toLowerCase()} ${q}`))
  for (let d = 0; d < 14; d++) for (const [w, use] of Object.entries(DAILY)) Object.entries(use).forEach(([id, q], j) =>
    out.push(row(at(d, 6, j), w, id, "Used", q, `Tumetumia ${NAME[id].toLowerCase()} ${q}`)))
  const soon = stamp(new Date(Date.now() + 16 * 86400_000)).slice(0, 10)
  out.push(row(at(4, 5, 30), "Maternity", "oxytocin", "Received", 60, "Received 60 oxytocin", soon))
  out.push(row(at(6, 4, 30), "Female Medical", "paracetamol", "Received", 1000, "Tumepokea paracetamol 1000", "2027-06-01"))
  out.push(row(at(8, 3), "Maternity", "oxytocin", "Expired", 8, "Oxytocin 8 zimeexpire"))
  out.push(row(at(9, 8), "Female Medical", "saline_500", "Wasted", 2, "2 bags of saline broken"))
  return out.sort((a, b) => String(a.Time).localeCompare(String(b.Time)))
}
// Example rows for the demo ward and for a facility that asked for example data. Made-up patients only.
const SEEDS: Record<string, () => R[]> = {
  Supplies: exampleSupplies,
  "Patient list": () => examplePatients(stamp(new Date())).patients,
  "Shift notes": () => examplePatients(stamp(new Date())).notes,
}
// A facility that signed up keeps its own rows (ws:<id>:…). The shared demo keeps the old keys.
const pre = () => { const w = curWs(); return w ? `ws:${w.id}:` : "" }
async function localRows(tab: string): Promise<R[]> {
  const rows = await getJSON<R[]>(`${pre()}tab:${tab}`, [])
  const w = curWs()
  const seed = SEEDS[tab]
  if (seed && (!w || w.sample) && !(await getJSON<boolean>(`${pre()}seeded:${tab}`, false))) {
    const all = [...seed(), ...rows]
    await setJSON(`${pre()}tab:${tab}`, all); await setJSON(`${pre()}seeded:${tab}`, true)
    return all
  }
  return rows
}

const env = (k: string) => {
  const w = curWs()
  if (w) return k === "HATUA_SHEET_WEBHOOK" ? w.webhook : k === "HATUA_SHEET_SECRET" ? w.secret : k === "HATUA_SHEET_URL" ? w.sheetUrl : ""
  return process.env[k] || ""
}
export const linked = () => Boolean(env("HATUA_SHEET_WEBHOOK") && env("HATUA_SHEET_SECRET"))

export async function readTab(tab: string): Promise<R[]> {
  if (!linked()) {
    const rows = await localRows(tab)
    return rows.map((r, i) => ({ ...r, _row: i + 2 }))
  }
  const url = `${env("HATUA_SHEET_WEBHOOK")}?${new URLSearchParams({ secret: env("HATUA_SHEET_SECRET"), tab })}`
  const r = await fetch(url, { redirect: "follow" })
  const d = (await r.json()) as { ok: boolean; rows?: R[]; error?: string }
  if (!d.ok) throw new Error(d.error || `Couldn't read ${tab}`)
  return d.rows || []
}

export async function tabIds(): Promise<Record<string, number>> {
  if (!linked()) return {}
  try {
    const url = `${env("HATUA_SHEET_WEBHOOK")}?${new URLSearchParams({ secret: env("HATUA_SHEET_SECRET"), tab: "_meta" })}`
    const d = (await (await fetch(url, { redirect: "follow" })).json()) as { ok: boolean; tabs?: { name: string; gid: number }[] }
    return Object.fromEntries((d.tabs || []).map((t) => [t.name, t.gid]))
  } catch {
    return {}
  }
}

export async function post(body: R): Promise<R> {
  if (!linked()) throw new Error("The Google Sheet isn't linked yet (HATUA_SHEET_WEBHOOK).")
  const r = await fetch(env("HATUA_SHEET_WEBHOOK"), {
    method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ secret: env("HATUA_SHEET_SECRET"), ...body }),
  })
  const d = (await r.json()) as R
  if (d.ok !== true) throw new Error(String(d.error || "The sheet refused the write"))
  return d
}

export async function append(tab: string, columns: string[], rows: R[]) {
  if (!linked()) {
    const old = await localRows(tab)
    const add = rows.map((r) => Object.fromEntries(columns.map((c) => [c, r[c] ?? ""])))
    const all = [...old, ...add].slice(-KEEP)
    await setJSON(`${pre()}tab:${tab}`, all)
    return { ok: true, first: all.length - add.length + 2 }
  }
  return post({ tab, columns, rows: rows.map((r) => columns.map((c) => r[c] ?? "")) })
}

export function sheetUrl(): string {
  if (curWs()) return env("HATUA_SHEET_URL")
  return env("HATUA_SHEET_URL") || "https://docs.google.com/spreadsheets/d/14GtRP6fJD1zoI8F5Q1l8C848re3KuyqFECK5wtj7Ou0/edit"
}
