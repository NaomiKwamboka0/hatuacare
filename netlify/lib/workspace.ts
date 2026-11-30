// Sign-up and set-up: a new facility registers, gets a workspace, adds its wards, links its own Google Sheet and invites its team.
import { randomBytes } from "node:crypto"

import type { Ward, Ws } from "./ctx"
import { del, getJSON, setJSON } from "./store"

type R = Record<string, unknown>
export const ROLES = ["Nurse", "Nurse in-charge", "Pharmacist / store", "Facility admin"]
export const LEVELS = ["Level 2 dispensary", "Level 3 health centre", "Level 4 sub-county hospital", "Level 5 county referral", "Level 6 national referral", "Private clinic or hospital"]
export const COUNTIES = ["Baringo", "Bomet", "Bungoma", "Busia", "Elgeyo-Marakwet", "Embu", "Garissa", "Homa Bay", "Isiolo", "Kajiado", "Kakamega", "Kericho", "Kiambu", "Kilifi", "Kirinyaga", "Kisii", "Kisumu", "Kitui", "Kwale", "Laikipia", "Lamu", "Machakos", "Makueni", "Mandera", "Marsabit", "Meru", "Migori", "Mombasa", "Murang'a", "Nairobi", "Nakuru", "Nandi", "Narok", "Nyamira", "Nyandarua", "Nyeri", "Samburu", "Siaya", "Taita-Taveta", "Tana River", "Tharaka-Nithi", "Trans Nzoia", "Turkana", "Uasin Gishu", "Vihiga", "Wajir", "West Pokot"]
export const NEEDED_TABS = ["Patients", "Supplies", "Items"]

const em = (e: string) => String(e || "").trim().toLowerCase()
const clean = (s: unknown, n = 80) => String(s ?? "").replace(/[<>]/g, "").trim().slice(0, n)

export interface Reg { name: string; role: string; ws: string }
export const getReg = (email: string) => getJSON<Reg | null>(`reg:${em(email)}`, null)

export async function wsForEmail(email: string): Promise<Ws | null> {
  const id = await getJSON<string | null>(`uws:${em(email)}`, null)
  return id ? getJSON<Ws | null>(`ws:${id}`, null) : null
}
export const saveWs = (ws: Ws) => setJSON(`ws:${ws.id}`, ws)

export async function register(b: R): Promise<{ ok: boolean; message?: string }> {
  const email = em(String(b.email))
  const name = clean(b.name, 60), facility = clean(b.facility, 80)
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, message: "Type a valid email address." }
  if (name.length < 2) return { ok: false, message: "Type your name." }
  if (facility.length < 2) return { ok: false, message: "Type the name of your hospital or clinic." }
  const role = ROLES.includes(String(b.role)) ? String(b.role) : "Nurse in-charge"
  const county = COUNTIES.includes(String(b.county)) ? String(b.county) : ""
  const level = LEVELS.includes(String(b.level)) ? String(b.level) : ""
  const id = randomBytes(6).toString("hex")
  const ws: Ws = { id, owner: email, facility, county, level, wards: [], webhook: "", secret: "", sheetUrl: "", sample: false,
    steps: { facility: true, wards: false, sheet: false, team: false, note: false } }
  await saveWs(ws)
  await setJSON(`uws:${email}`, id)
  await setJSON(`reg:${email}`, { name, role, ws: id } satisfies Reg)
  return { ok: true }
}

export async function addStaff(ws: Ws, people: R[]) {
  const added: string[] = []
  for (const p of people.slice(0, 30)) {
    const email = em(String(p.email))
    if (!/^\S+@\S+\.\S+$/.test(email) || email === ws.owner) continue
    if (await getReg(email)) continue          // already has an account somewhere
    await setJSON(`reg:${email}`, { name: clean(p.name, 60) || email.split("@")[0], role: ROLES.includes(String(p.role)) ? String(p.role) : "Nurse", ws: ws.id } satisfies Reg)
    await setJSON(`uws:${email}`, ws.id)
    const list = await getJSON<string[]>(`staff:${ws.id}`, [])
    await setJSON(`staff:${ws.id}`, [...list, email])
    added.push(email)
  }
  return added
}
export async function staffOf(ws: Ws) {
  const list = await getJSON<string[]>(`staff:${ws.id}`, [])
  return Promise.all(list.map(async (e) => ({ email: e, ...(await getReg(e)) })))
}

export function cleanWards(input: unknown): Ward[] {
  const seen = new Set<string>()
  return (Array.isArray(input) ? input : []).map((w: R) => ({ name: clean(w?.name, 40), beds: Math.max(0, Math.min(500, Number(w?.beds) || 0)) }))
    .filter((w) => w.name && !seen.has(w.name.toLowerCase()) && seen.add(w.name.toLowerCase())).slice(0, 30)
}

/** Only a Google Apps Script web app link is accepted, so this site can't be pointed at other servers. */
export const validSheetLink = (u: string) => /^https:\/\/script\.google\.com\/(a\/macros\/[A-Za-z0-9.-]+\/)?macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(u.trim())
export const validSheetUrl = (u: string) => /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[A-Za-z0-9_-]+/.test(u.trim())

/** Asks the script for its tab list. Tells the nurse in plain words what is wrong. */
export async function testSheet(link: string, secret: string): Promise<{ ok: boolean; tabs?: string[]; message?: string }> {
  link = link.trim(); secret = secret.trim()
  if (!validSheetLink(link)) return { ok: false, message: "That doesn't look like a web app link. It starts with https://script.google.com/macros/s/ and ends with /exec." }
  if (secret.length < 12) return { ok: false, message: "Paste the secret from Script properties (HATUA_SECRET). It is a long text." }
  try {
    const r = await fetch(`${link}?${new URLSearchParams({ secret, tab: "_meta" })}`, { redirect: "follow", signal: AbortSignal.timeout(15000) })
    const text = await r.text()
    let d: { ok?: boolean; error?: string; tabs?: { name: string }[] }
    try { d = JSON.parse(text) } catch { return { ok: false, message: "Google answered with a page, not data. In Deploy, set Who has access to Anyone, then use the new link." } }
    if (d.error === "bad secret") return { ok: false, message: "The link works, but the secret is wrong. Copy HATUA_SECRET again from Script properties." }
    if (!d.ok) return { ok: false, message: d.error || "The script didn't answer." }
    const tabs = (d.tabs || []).map((t) => t.name)
    const missing = NEEDED_TABS.filter((t) => !tabs.includes(t))
    if (missing.length) return { ok: false, tabs, message: `Connected, but the sheet has no ${missing.join(", ")} tab. Use the HatuaCare starter sheet so the tabs are there.` }
    return { ok: true, tabs }
  } catch {
    return { ok: false, message: "Couldn't reach Google. Check the link and try again." }
  }
}

export async function clearLocal(ws: Ws) {
  for (const t of ["Patients", "Supplies", "Items", "Alerts"]) await del(`ws:${ws.id}:tab:${t}`)
  await del(`ws:${ws.id}:seeded:Supplies`)
}

export const publicWs = (ws: Ws) => ({ facility: ws.facility, county: ws.county, level: ws.level, wards: ws.wards, sheet_connected: Boolean(ws.webhook && ws.secret),
  sheet_url: ws.sheetUrl, sample: ws.sample, steps: ws.steps, owner: ws.owner })
