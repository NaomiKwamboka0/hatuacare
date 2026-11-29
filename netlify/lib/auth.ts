// Sign in with a one-time code. Port of hatuacare/auth.py for Netlify.
// Staff list = Users tab in the sheet. Code: 6 digits, works once, 60 seconds.
// Three wrong codes → blocked; the sheet's Apps Script emails the admin a Yes / No card.
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto"

import { linked, post, readTab } from "./sheet"
import { del, getJSON, setJSON } from "./store"

export const CODE_TTL = 60
export const MAX_TRIES = 3
const RESEND_GAP = 20
export const SESSION_TTL = 12 * 3600
type R = Record<string, unknown>

const key = () => process.env.HATUA_SESSION_KEY || process.env.HATUA_SHEET_SECRET || "hatuacare-dev-only"
const admin = () => process.env.HATUA_ADMIN_EMAIL || "ateidiana@gmail.com"
const hmac = (s: string) => createHmac("sha256", key()).update(s).digest("hex")
const now = () => Date.now() / 1000

export function normPhone(p: string): string {
  let d = String(p || "").replace(/\D/g, "")
  if (d.startsWith("0") && d.length === 10) d = "254" + d.slice(1)
  if (d.length === 9 && "71".includes(d[0])) d = "254" + d
  return d ? "+" + d : ""
}

async function findUser(phone: string): Promise<R | null> {
  phone = normPhone(phone)
  if (!linked()) {
    const demo = process.env.HATUA_DEMO_PHONE
    return demo && normPhone(demo) === phone
      ? { Name: "Admin", Phone: phone, Email: admin(), Role: "Admin", Status: (await getJSON(`demo-status:${phone}`, "Active")), "Code by": "Email" }
      : null
  }
  const users = await readTab("Users")
  return users.find((u) => normPhone(String(u.Phone || "")) === phone) || null
}

const isBlocked = (u: R) => String(u.Status || "").toLowerCase() === "blocked"

async function sendSms(phone: string, text: string): Promise<boolean> {
  const user = process.env.AT_USERNAME, apiKey = process.env.AT_API_KEY
  if (!user || !apiKey) return false
  const host = user === "sandbox" ? "api.sandbox.africastalking.com" : "api.africastalking.com"
  const body = new URLSearchParams({ username: user, to: phone, message: text })
  if (process.env.AT_SENDER_ID) body.set("from", process.env.AT_SENDER_ID)
  try {
    const r = await fetch(`https://${host}/version1/messaging`, { method: "POST", body, headers: { apiKey, Accept: "application/json" } })
    return r.ok
  } catch {
    return false
  }
}

function mask(u: R, via: string) {
  if (via === "SMS") { const p = normPhone(String(u.Phone)); return `${p.slice(0, 4)} *** ${p.slice(-3)}` }
  const e = String(u.Email || "")
  if (via === "email" && e.includes("@")) { const [n, d] = e.split("@"); return `${n.slice(0, 2)}***@${d}` }
  return ""
}

export async function requestCode(phoneIn: string) {
  const phone = normPhone(phoneIn)
  const u = await findUser(phone)
  if (!u) return { ok: false, reason: "unknown", message: "This number isn't on the staff list. Ask your ward in-charge to add you." }
  if (isBlocked(u)) return { ok: false, reason: "blocked", message: "You're blocked. The admin has been asked to let you back in." }
  const prev = await getJSON<{ sent_at: number } | null>(`code:${phone}`, null)
  if (prev && now() - prev.sent_at < RESEND_GAP)
    return { ok: false, reason: "wait", wait: Math.ceil(RESEND_GAP - (now() - prev.sent_at)), message: "A code was just sent. Wait a few seconds." }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
  await setJSON(`code:${phone}`, { hash: hmac(`${phone}:${code}`), expires: now() + CODE_TTL, sent_at: now() })
  const text = `HatuaCare sign-in code: ${code}. It works once and expires in 60 seconds. Don't share it.`
  let via = ""
  if (String(u["Code by"] || "").toLowerCase() === "sms" && (await sendSms(phone, text))) via = "SMS"
  else if (u.Email && linked()) {
    try { await post({ action: "send_code", email: u.Email, name: u.Name || "", code }); via = "email" } catch { /* fall through */ }
  }
  const tries = await getJSON<number>(`tries:${phone}`, 0)
  const out: R = { ok: true, expires_in: CODE_TTL, via: via || "device", to: mask(u, via), tries_left: MAX_TRIES - tries }
  if (!via || process.env.HATUA_DEV_CODES === "1") {
    console.log(`[HatuaCare] code for ${phone}: ${code}`)
    if (process.env.HATUA_DEV_CODES === "1") out.dev_code = code
  }
  return out
}

export async function verify(phoneIn: string, codeIn: string) {
  const phone = normPhone(phoneIn)
  const u = await findUser(phone)
  if (!u) return { ok: false, reason: "unknown", message: "This number isn't on the staff list." }
  if (isBlocked(u)) return { ok: false, reason: "blocked", message: "You're blocked. The admin has been asked to let you back in." }
  const p = await getJSON<{ hash: string; expires: number } | null>(`code:${phone}`, null)
  const tries = await getJSON<number>(`tries:${phone}`, 0)
  if (!p || now() > p.expires) {
    await del(`code:${phone}`)
    return { ok: false, reason: "expired", message: "That code has expired. Ask for a new one.", tries_left: MAX_TRIES - tries }
  }
  const given = hmac(`${phone}:${String(codeIn).replace(/\D/g, "")}`)
  if (timingSafeEqual(Buffer.from(given), Buffer.from(p.hash))) {
    await del(`code:${phone}`); await del(`tries:${phone}`)
    return { ok: true, session: makeSession(u), name: String(u.Name || ""), role: String(u.Role || "") }
  }
  const t = tries + 1
  const left = MAX_TRIES - t
  if (left > 0) {
    await setJSON(`tries:${phone}`, t)
    return { ok: false, reason: "wrong", tries_left: left, message: `That code is wrong. ${left} ${left === 1 ? "try" : "tries"} left.` }
  }
  await del(`code:${phone}`); await del(`tries:${phone}`)
  await block(u)
  return { ok: false, reason: "blocked", tries_left: 0,
           message: "Three wrong codes, so you're blocked for now. We've emailed the admin to let you back in." }
}

async function block(u: R) {
  const phone = normPhone(String(u.Phone))
  const token = randomBytes(18).toString("base64url")
  if (!linked()) { await setJSON(`demo-status:${phone}`, "Blocked"); await setJSON(`demo-token:${token}`, phone); return }
  try {
    await post({ action: "ask_admin", admin: admin(), phone, name: u.Name || "", role: u.Role || "", token,
      at: new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 16).replace("T", " ") })
  } catch (e) {
    console.error("[HatuaCare] couldn't ask the admin:", e)
  }
}

export async function demoDecide(token: string, choice: string) {
  const phone = await getJSON<string | null>(`demo-token:${token}`, null)
  if (!phone) return null
  await del(`demo-token:${token}`)
  await setJSON(`demo-status:${phone}`, choice === "yes" ? "Active" : "Blocked")
  return phone
}

export async function status(phone: string) {
  const u = await findUser(phone)
  return u ? String(u.Status || "Active") : "Unknown"
}

export function makeSession(u: R) {
  const body = `${normPhone(String(u.Phone || ""))}|${u.Name || ""}|${u.Role || ""}|${Math.floor(now()) + SESSION_TTL}`
  return `${body}|${hmac(body).slice(0, 32)}`
}

export function readSession(token: string | undefined) {
  if (!token) return null
  const parts = decodeURIComponent(token).split("|")
  if (parts.length !== 5) return null
  const [phone, name, role, exp, sig] = parts
  const good = hmac(`${phone}|${name}|${role}|${exp}`).slice(0, 32)
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good)) || now() > Number(exp)) return null
  return { phone, name, role }
}
