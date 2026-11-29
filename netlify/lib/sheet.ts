// The Google Sheet (through its Apps Script) is the live database. Every read goes to the sheet,
// so an edit made in Google Sheets shows in the app on the next refresh, and the other way round.
// Until the sheet is linked, rows are kept in Netlify Blobs so the app still works ("Saving on device").
import { getJSON, setJSON } from "./store"

type R = Record<string, unknown>
const KEEP = 3000

const env = (k: string) => process.env[k] || ""
export const linked = () => Boolean(env("HATUA_SHEET_WEBHOOK") && env("HATUA_SHEET_SECRET"))

export async function readTab(tab: string): Promise<R[]> {
  if (!linked()) {
    const rows = await getJSON<R[]>(`tab:${tab}`, [])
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
    const old = await getJSON<R[]>(`tab:${tab}`, [])
    const add = rows.map((r) => Object.fromEntries(columns.map((c) => [c, r[c] ?? ""])))
    const all = [...old, ...add].slice(-KEEP)
    await setJSON(`tab:${tab}`, all)
    return { ok: true, first: all.length - add.length + 2 }
  }
  return post({ tab, columns, rows: rows.map((r) => columns.map((c) => r[c] ?? "")) })
}

export function sheetUrl(): string {
  return env("HATUA_SHEET_URL") || "https://docs.google.com/spreadsheets/d/14GtRP6fJD1zoI8F5Q1l8C848re3KuyqFECK5wtj7Ou0/edit"
}
