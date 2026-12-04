// Sign in with a one-time code. Port of hatuacare/auth.py in TypeScript.
// Staff list = Users tab in the sheet; people sign in with their email. Code: 6 digits, works once, 60 seconds.
// Three wrong codes → sign-in pauses for 15 minutes and the admin gets a Yes / No email (Brevo / Resend free tier, or the
// sheet's Gmail). Yes ends the pause now; No keeps the person out until the admin lets them back in, and ends their sessions.
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto"

import { siteUrl } from "./env"
import { adminMail, codeMail, mailReady, sendMail } from "./mailer"
import { linked, post, readTab } from "./sheet"
import { del, getJSON, incr, setJSON } from "./store"
import { acceptInvite, getReg, register, saveWs, wsForEmail } from "./workspace"

export const CODE_TTL = 60
export const MAX_TRIES = 3
const RESEND_GAP = 20
export const LOCK_MINUTES = 15
const ADMIN_NOTICE_GAP = 3600   // at most one "unblock?" email per person per hour
export const SESSION_TTL = 12 * 3600
type R = Record<string, unknown>

// Never a fixed fallback: a key written in the code is public, and anyone could sign cookies with it.
// With no key set, a random one is made, so sign-ins and codes only last until the server restarts.
let randomKey = ""
const key = () => {
  const k = process.env.HATUA_SESSION_KEY || process.env.HATUA_SHEET_SECRET
  if (k) return k
  if (!randomKey) {
    randomKey = randomBytes(32).toString("hex")
    console.warn("[HatuaCare] HATUA_SESSION_KEY isn't set. Using a random key: set it so sign-ins survive a restart.")
  }
  return randomKey
}
const admin = () => normEmail(process.env.HATUA_ADMIN_EMAIL || "")
const hmac = (s: string) => createHmac("sha256", key()).update(s).digest("hex")
const now = () => Date.now() / 1000

/** A public demo account for judges and visitors: strangers@gmail.com, code 000000. Example data only, no real patients. */
export const DEMO_EMAIL = (process.env.HATUA_DEMO_EMAIL || "strangers@gmail.com").trim().toLowerCase()
export const DEMO_CODE = "000000"
export const isDemo = (e: string | undefined) => String(e || "").trim().toLowerCase() === DEMO_EMAIL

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

/** The admin and HATUA_ALLOWED_EMAILS (comma separated). They use the site's own sheet and never belong to a facility someone signed up. */
function envUsers(): string[] {
  return [admin(), ...(process.env.HATUA_ALLOWED_EMAILS || "").split(",")].map(normEmail).filter((e) => e.includes("@"))
}
export const isEnvUser = (email: string) => envUsers().includes(normEmail(email))

/** Emails that can always sign in: the env users, plus the demo email. */
function alwaysAllowed(): string[] {
  return [...envUsers(), normEmail(process.env.HATUA_DEMO_EMAIL || "")].filter((e) => e.includes("@"))
}

// Users are found by email: that's what they sign in with, and where the code goes.
async function findUser(email: string): Promise<R | null> {
  email = normEmail(email)
  if (!email.includes("@")) return null
  if (isDemo(email)) { await ensureDemo(); return { Name: "Demo nurse", Email: email, Role: "Nurse in-charge", Status: "Active", "Code by": "Email", _builtin: true } }
  if (linked()) {
    const users = await readTab("Users")
    const row = users.find((u) => normEmail(String(u.Email || "")) === email)
    // the admin can say No from the site's own email too, which is kept here, not in the sheet
    if (row) return (await getJSON(`status:${email}`, "")) === "Blocked" ? { ...row, Status: "Blocked" } : row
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

/** Seconds left on a 15-minute pause after three wrong codes (0 = not paused). */
async function pausedFor(email: string) {
  const until = await getJSON<number>(`lock:${email}`, 0)
  return Math.max(0, Math.ceil(until - now()))
}
const pausedMsg = (secs: number) => {
  const m = Math.max(1, Math.ceil(secs / 60))
  return { ok: false, reason: "blocked", tries_left: 0, wait: secs,
           message: `Three wrong codes, so sign-in is paused for ${m} more minute${m === 1 ? "" : "s"}. The admin has been told and can let you in sooner.` }
}
const BLOCKED = { ok: false, reason: "blocked", message: "You're blocked. The admin has been asked to let you back in." }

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
  if (isBlocked(u)) return BLOCKED
  if (isDemo(key)) return { ok: true, expires_in: CODE_TTL, via: "device", to: "", tries_left: MAX_TRIES, dev_code: DEMO_CODE, demo: true }
  const paused = await pausedFor(key)
  if (paused) return pausedMsg(paused)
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
  if (isBlocked(u)) return BLOCKED
  if (isDemo(key)) {
    // the demo account never blocks and never expires: anyone can try it
    if (String(codeIn).replace(/\D/g, "") === DEMO_CODE) return { ok: true, session: makeSession(u), name: String(u.Name || ""), role: String(u.Role || "") }
    return { ok: false, reason: "wrong", tries_left: MAX_TRIES, message: "That code is wrong. For the demo, the code is 000000." }
  }
  const paused = await pausedFor(key)
  if (paused) return pausedMsg(paused)
  // Count the try BEFORE checking the code, so many guesses sent at once can't all slip in before the count goes up.
  const t = await incr(`tries:${key}`, LOCK_MINUTES * 60)
  if (t > MAX_TRIES) return pausedMsg(LOCK_MINUTES * 60)
  const p = await getJSON<{ hash: string; expires: number } | null>(`code:${key}`, null)
  if (!p || now() > p.expires) {
    await del(`code:${key}`)
    return { ok: false, reason: "expired", message: "That code has expired. Ask for a new one.", tries_left: MAX_TRIES - t }
  }
  const given = hmac(`${key}:${String(codeIn).replace(/\D/g, "")}`)
  if (timingSafeEqual(Buffer.from(given), Buffer.from(p.hash))) {
    await del(`code:${key}`); await del(`tries:${key}`)
    await acceptInvite(key)
    return { ok: true, session: makeSession(u), name: String(u.Name || ""), role: String(u.Role || "") }
  }
  const left = MAX_TRIES - t
  if (left > 0) return { ok: false, reason: "wrong", tries_left: left, message: `That code is wrong. ${left} ${left === 1 ? "try" : "tries"} left.` }
  await del(`code:${key}`); await del(`tries:${key}`)
  await pause(u)
  return pausedMsg(LOCK_MINUTES * 60)
}

/** Three wrong codes: a pause that ends by itself, so a stranger can't keep someone out for good by typing wrong codes.
 *  The admin is asked once an hour at most: Yes ends the pause now, No keeps the person out and ends their sessions. */
async function pause(u: R) {
  const email = normEmail(String(u.Email))
  await setJSON(`lock:${email}`, now() + LOCK_MINUTES * 60)
  const to = admin()
  if (!to || now() - (await getJSON<number>(`notice:${email}`, 0)) < ADMIN_NOTICE_GAP) return
  await setJSON(`notice:${email}`, now())
  const token = randomBytes(18).toString("base64url")
  await setJSON(`demo-token:${token}`, email)
  const at = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 16).replace("T", " ")
  const decideUrl = `${siteUrl()}/api/auth/decide`
  if (mailReady()) {
    try {
      const link = (c: string) => `${decideUrl}?choice=${c}&token=${encodeURIComponent(token)}`
      if (await sendMail(adminMail(to, { email, name: String(u.Name || ""), role: String(u.Role || ""), at }, link("yes"), link("no")))) return
    } catch (e) {
      console.error("[HatuaCare] couldn't email the admin:", e)
    }
  }
  if (!linked()) return
  try {
    // lock_only: the sheet just sends the email; the pause and the decision live on this site
    await post({ action: "ask_admin", admin: to, email, phone: u.Phone || "", name: u.Name || "", role: u.Role || "", token,
                 decide_url: decideUrl, at, lock_only: true })
  } catch (e) {
    console.error("[HatuaCare] couldn't ask the admin:", e)
  }
}

export async function demoDecide(token: string, choice: string) {
  const phone = await getJSON<string | null>(`demo-token:${token}`, null)
  if (!phone) return null
  await del(`demo-token:${token}`)
  if (choice === "yes") { await setJSON(`status:${phone}`, "Active"); await del(`lock:${phone}`); await del(`tries:${phone}`) }
  else await setJSON(`status:${phone}`, "Blocked")
  return phone
}

export async function status(email: string) {
  const u = await findUser(email)
  if (!u) return "Unknown"
  if (isBlocked(u) || (await pausedFor(normEmail(email)))) return "Blocked"
  return String(u.Status || "Active")
}

/** True when the admin chose "No, keep blocked": a cookie signed before that stops working at once. */
export async function revoked(email: string) {
  return (await getJSON(`status:${normEmail(email)}`, "Active")) === "Blocked"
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

/** True when the only thing this email has is an invite that was never used. That person may still sign up a facility. */
export async function onlyInvited(email: string) {
  email = normEmail(email)
  const reg = await getReg(email)
  if (!reg?.invited || isDemo(email) || isEnvUser(email)) return false
  if (linked() && (await readTab("Users")).some((u) => normEmail(String(u.Email || "")) === email)) return false
  return true
}
