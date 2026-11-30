// Sign in with a one-time code. Port of hatuacare/auth.py for Netlify.
// Staff list = Users tab in the sheet; people sign in with their email. Code: 6 digits, works once, 60 seconds.
// Three wrong codes → blocked; the admin gets a Yes / No email (Brevo / Resend free tier, or the sheet's Gmail).
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto"

import { siteUrl } from "./env"
import { adminMail, codeMail, mailReady, sendMail } from "./mailer"
import { linked, post, readTab } from "./sheet"
import { del, getJSON, setJSON } from "./store"
import { getReg, register, saveWs, wsForEmail } from "./workspace"

export const CODE_TTL = 60
export const MAX_TRIES = 3
const RESEND_GAP = 20
export const SESSION_TTL = 12 * 3600
type R = Record<string, unknown>

const key = () => process.env.HATUA_SESSION_KEY || process.env.HATUA_SHEET_SECRET || "hatuacare-dev-only"
const admin = () => process.env.HATUA_ADMIN_EMAIL || "ateidiana@gmail.com"
const hmac = (s: string) => createHmac("sha256", key()).update(s).digest("hex")
const now = () => Date.now() / 1000

/** A public demo account for judges and visitors: strangers@gmail.com, code 000000. Example data only, no real patients. */
export const DEMO_EMAIL = (process.env.HATUA_DEMO_EMAIL || "strangers@gmail.com").trim().toLowerCase()
export const DEMO_CODE = "000000"
const isDemo = (e: string) => e.trim().toLowerCase() === DEMO_EMAIL

async function ensureDemo() {
  if (await getReg(DEMO_EMAIL)) return
  const r = await register({ email: DEMO_EMAIL, name: "Demo nurse", role: "Nurse in-charge", facility: "Demo Hospital (example data)", county: "Machakos", level: "Level 5 county referral" })
  if (!r.ok) return
  const ws = await wsForEmail(DEMO_EMAIL)
  if (!ws) return
  ws.wards = [{ name: "Maternity", beds: 20 }, { name: "Female Medical", beds: 24 }, { name: "Paediatrics", beds: 20 }]
  ws.sample = true
  ws.steps = { facility: true, wards: true, sheet: true, team: true, note: false }
  await saveWs(ws)
}

export function normEmail(e: string): string {
  return String(e || "").trim().toLowerCase()
}

export function normPhone(p: string): string {
  let d = String(p || "").replace(/\D/g, "")
  if (d.startsWith("0") && d.length === 10) d = "254" + d.slice(1)
  if (d.length === 9 && "71".includes(d[0])) d = "254" + d
  return d ? "+" + d : ""
}

/** Emails that can always sign in: the admin, plus HATUA_ALLOWED_EMAILS (comma separated). */
function alwaysAllowed(): string[] {
  return [admin(), ...(process.env.HATUA_ALLOWED_EMAILS || "").split(","), process.env.HATUA_DEMO_EMAIL || ""]
    .map(normEmail).filter((e) => e.includes("@"))
}

// Users are found by email: that's what they sign in with, and where the code goes.
async function findUser(email: string): Promise<R | null> {
  email = normEmail(email)
  if (!email.includes("@")) return null
  if (isDemo(email)) { await ensureDemo(); return { Name: "Demo nurse", Email: email, Role: "Nurse in-charge", Status: "Active", "Code by": "Email", _builtin: true } }
  if (linked()) {
    const users = await readTab("Users")
    const row = users.find((u) => normEmail(String(u.Email || "")) === email)
    if (row) return row
  }
  if (alwaysAllowed().includes(email)) {
    return { Name: email === admin() ? "Admin" : email.split("@")[0], Email: email, Role: email === admin() ? "Admin" : "Nurse",
             Status: await getJSON(`status:${email}`, "Active"), "Code by": "Email", _builtin: true }
  }
  const reg = await getReg(email)   // someone who signed up in the app, or was invited by their in-charge
  if (reg) return { Name: reg.name, Email: email, Role: reg.role, Status: await getJSON(`status:${email}`, "Active"), "Code by": "Email", _builtin: true }
  return null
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
  if (via === "email" && e.includes("@")) return e
  return ""
}

export async function requestCode(emailIn: string) {
  const key = normEmail(emailIn)  // codes and tries are kept per email
  const u = await findUser(key)
  if (!u) return { ok: false, reason: "unknown", message: "There's no account for this email yet. Choose Create account, or ask your in-charge to invite you." }
  if (isBlocked(u)) return { ok: false, reason: "blocked", message: "You're blocked. The admin has been asked to let you back in." }
  if (isDemo(key)) return { ok: true, expires_in: CODE_TTL, via: "device", to: "", tries_left: MAX_TRIES, dev_code: DEMO_CODE, demo: true }
  const prev = await getJSON<{ sent_at: number } | null>(`code:${key}`, null)
  if (prev && now() - prev.sent_at < RESEND_GAP)
    return { ok: false, reason: "wait", wait: Math.ceil(RESEND_GAP - (now() - prev.sent_at)), message: "A code was just sent. Wait a few seconds." }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
  await setJSON(`code:${key}`, { hash: hmac(`${key}:${code}`), expires: now() + CODE_TTL, sent_at: now() })
  const text = `HatuaCare sign-in code: ${code}. It works once and expires in 60 seconds. Don't share it.`
  let via = ""
  if (String(u["Code by"] || "").toLowerCase() === "sms" && u.Phone && (await sendSms(normPhone(String(u.Phone)), text))) via = "SMS"
  else if (u.Email) {
    // a free email service first (Brevo / Resend), then the sheet's own Gmail
    if (mailReady() && (await sendMail(codeMail(String(u.Email), String(u.Name || ""), code)))) via = "email"
    else if (linked()) {
      try { await post({ action: "send_code", email: u.Email, name: u.Name || "", code }); via = "email" } catch { /* fall through */ }
    }
  }
  const tries = await getJSON<number>(`tries:${key}`, 0)
  const out: R = { ok: true, expires_in: CODE_TTL, via: via || "device", to: mask(u, via), tries_left: MAX_TRIES - tries }
  if (!via || process.env.HATUA_DEV_CODES === "1") {
    console.log(`[HatuaCare] code for ${key}: ${code}`)
    if (process.env.HATUA_DEV_CODES === "1") out.dev_code = code
  }
  return out
}

export async function verify(emailIn: string, codeIn: string) {
  const key = normEmail(emailIn)
  const u = await findUser(key)
  if (!u) return { ok: false, reason: "unknown", message: "This email isn't on the staff list." }
  if (isBlocked(u)) return { ok: false, reason: "blocked", message: "You're blocked. The admin has been asked to let you back in." }
  if (isDemo(key)) {
    // the demo account never blocks and never expires: anyone can try it
    if (String(codeIn).replace(/\D/g, "") === DEMO_CODE) return { ok: true, session: makeSession(u), name: String(u.Name || ""), role: String(u.Role || "") }
    return { ok: false, reason: "wrong", tries_left: MAX_TRIES, message: "That code is wrong. For the demo, the code is 000000." }
  }
  const p = await getJSON<{ hash: string; expires: number } | null>(`code:${key}`, null)
  const tries = await getJSON<number>(`tries:${key}`, 0)
  if (!p || now() > p.expires) {
    await del(`code:${key}`)
    return { ok: false, reason: "expired", message: "That code has expired. Ask for a new one.", tries_left: MAX_TRIES - tries }
  }
  const given = hmac(`${key}:${String(codeIn).replace(/\D/g, "")}`)
  if (timingSafeEqual(Buffer.from(given), Buffer.from(p.hash))) {
    await del(`code:${key}`); await del(`tries:${key}`)
    return { ok: true, session: makeSession(u), name: String(u.Name || ""), role: String(u.Role || "") }
  }
  const t = tries + 1
  const left = MAX_TRIES - t
  if (left > 0) {
    await setJSON(`tries:${key}`, t)
    return { ok: false, reason: "wrong", tries_left: left, message: `That code is wrong. ${left} ${left === 1 ? "try" : "tries"} left.` }
  }
  await del(`code:${key}`); await del(`tries:${key}`)
  await block(u)
  return { ok: false, reason: "blocked", tries_left: 0,
           message: "Three wrong codes, so you're blocked for now. We've emailed the admin to let you back in." }
}

async function block(u: R) {
  const email = normEmail(String(u.Email))
  const token = randomBytes(18).toString("base64url")
  if (u._builtin) { await setJSON(`status:${email}`, "Blocked"); await setJSON(`demo-token:${token}`, email) }
  const at = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 16).replace("T", " ")
  if (mailReady()) {
    try {
      // sheet users are decided by the sheet's script link, everyone else by this site
      if (!u._builtin && linked()) await post({ action: "set_user", email, status: "Blocked", token })
      const base = !u._builtin && linked() ? `${process.env.HATUA_SHEET_WEBHOOK}?action=decide&`
        : `${siteUrl()}/api/auth/decide?`
      const link = (c: string) => `${base}choice=${c}&token=${encodeURIComponent(token)}`
      if (await sendMail(adminMail(admin(), { email, name: String(u.Name || ""), role: String(u.Role || ""), at }, link("yes"), link("no")))) return
    } catch (e) {
      console.error("[HatuaCare] couldn't email the admin:", e)
    }
  }
  if (!linked()) return
  try {
    // people who aren't in the Users tab are unblocked by this site, not by the sheet
    const decide_url = u._builtin ? `${siteUrl()}/api/auth/decide` : ""
    await post({ action: "ask_admin", admin: admin(), email, phone: u.Phone || "", name: u.Name || "", role: u.Role || "", token, decide_url, at })
  } catch (e) {
    console.error("[HatuaCare] couldn't ask the admin:", e)
  }
}

export async function demoDecide(token: string, choice: string) {
  const phone = await getJSON<string | null>(`demo-token:${token}`, null)
  if (!phone) return null
  await del(`demo-token:${token}`)
  await setJSON(`status:${phone}`, choice === "yes" ? "Active" : "Blocked")
  return phone
}

export async function status(email: string) {
  const u = await findUser(email)
  return u ? String(u.Status || "Active") : "Unknown"
}

export function makeSession(u: R) {
  const body = `${normEmail(String(u.Email || ""))}|${u.Name || ""}|${u.Role || ""}|${Math.floor(now()) + SESSION_TTL}`
  return `${body}|${hmac(body).slice(0, 32)}`
}

export function readSession(token: string | undefined) {
  if (!token) return null
  const parts = decodeURIComponent(token).split("|")
  if (parts.length !== 5) return null
  const [email, name, role, exp, sig] = parts
  const good = hmac(`${email}|${name}|${role}|${exp}`).slice(0, 32)
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good)) || now() > Number(exp)) return null
  return { email, name, role }
}

/** True when this email can already sign in (admin, sheet user, or a registered account). */
export async function knownEmail(email: string) {
  return Boolean(await findUser(email))
}
