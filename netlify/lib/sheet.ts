// The Google Sheet (through its Apps Script) is the live database. Every read goes to the sheet,
// so an edit made in Google Sheets shows in the app on the next refresh, and the other way round.
type R = Record<string, unknown>

const env = (k: string) => process.env[k] || ""
export const linked = () => Boolean(env("HATUA_SHEET_WEBHOOK") && env("HATUA_SHEET_SECRET"))

export async function readTab(tab: string): Promise<R[]> {
  if (!linked()) throw new Error("The Google Sheet isn't linked yet (HATUA_SHEET_WEBHOOK).")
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
  return post({ tab, columns, rows: rows.map((r) => columns.map((c) => r[c] ?? "")) })
}

export function sheetUrl(): string {
  return env("HATUA_SHEET_URL") || "https://docs.google.com/spreadsheets/d/14GtRP6fJD1zoI8F5Q1l8C848re3KuyqFECK5wtj7Ou0/edit"
}
