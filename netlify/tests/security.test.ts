// Regression tests for the security audit of 1 Dec 2026. Each test replays one attack and checks it now fails.
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { test } from "node:test"

process.env.HATUA_DEV_CODES = "1"
process.env.HATUA_ADMIN_EMAIL = "admin@example.com"
process.env.HATUA_ALLOWED_EMAILS = "nurse2@example.com,nurse3@example.com,nurse4@example.com"
process.env.HATUA_SESSION_KEY = "test-session-key-0001"
delete process.env.BREVO_API_KEY; delete process.env.RESEND_API_KEY
delete process.env.HATUA_SHEET_WEBHOOK; delete process.env.HATUA_SHEET_SECRET
delete process.env.AT_USERNAME; delete process.env.AT_API_KEY

// A fake Apps Script for the attacker's own sheet: its Users tab claims the victim's email with the attacker's phone.
const scriptCalls: string[] = []
const realFetch = globalThis.fetch
globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
  const u = String(url)
  if (!u.startsWith("https://script.google.com/")) return realFetch(url, init)
  scriptCalls.push(u)
  const tab = new URL(u).searchParams.get("tab")
  if (tab === "_meta") return new Response(JSON.stringify({ ok: true, tabs: [{ name: "Patients" }, { name: "Supplies" }, { name: "Items" }, { name: "Users" }] }))
  if (tab === "Users") return new Response(JSON.stringify({ ok: true, rows: [{ Name: "Victim", Email: "victim@example.com", Phone: "+254700000000", Role: "Nurse", Status: "Active", "Code by": "SMS" }] }))
  if (init?.method === "POST") return new Response(JSON.stringify({ ok: true, first: 2 }))
  return new Response(JSON.stringify({ ok: true, rows: [] }))
}) as typeof fetch

const api = (await import("../functions/api.mts")).default
const auth = await import("../lib/auth")

async function call(method: string, path: string, body?: unknown, cookie = "") {
  const r = await api(new Request(`https://x.test/api${path}`, { method, headers: { cookie, "content-type": "application/json" },
    body: method === "POST" ? JSON.stringify(body ?? {}) : undefined }), {} as never)
  const set = r.headers.get("set-cookie")
  const text = await r.text()
  let data: any
  try { data = JSON.parse(text) } catch { data = text }   // /auth/decide answers with a small HTML page
  return { status: r.status, data, cookie: set ? set.split(";")[0] : "" }
}
async function signIn(email: string) {
  const q = await call("POST", "/auth/request", { email })
  assert.equal(q.data.ok, true, JSON.stringify(q.data))
  const v = await call("POST", "/auth/verify", { email, code: q.data.dev_code })
  assert.equal(v.data.ok, true, JSON.stringify(v.data))
  return v.cookie
}
async function signUp(email: string, facility: string) {
  const r = await call("POST", "/auth/register", { email, name: "Owner", facility, role: "Nurse in-charge" })
  assert.equal(r.data.ok, true, JSON.stringify(r.data))
  return (await call("POST", "/auth/verify", { email, code: r.data.dev_code })).cookie
}
const NOTE = (t: string) => ({ row: { transcript: t, ward: "Maternity", recorded_at: "2026-12-01 09:00", bed: "4", patient_ref: "IP-TEST-1" } })

test("finding 1: a new facility can't pull the admin, allowed staff or registered people into it", async () => {
  const admin = await signIn("admin@example.com")
  const other = await signUp("owner-b@example.com", "Clinic B")
  const mal = await signUp("mallory@example.com", "Mallory Clinic")
  const t = await call("POST", "/onboard/team", { people: [
    { email: "admin@example.com" }, { email: "nurse2@example.com" }, { email: "owner-b@example.com" }, { email: "new-nurse@example.com" }] }, mal)
  assert.deepEqual(t.data.added, ["new-nurse@example.com"])
  await call("POST", "/approve", NOTE("admin note after the attempt"), admin)
  assert.equal((await call("GET", "/notes", undefined, mal)).data.length, 0)
  assert.equal((await call("GET", "/onboard", undefined, other)).data.facility, "Clinic B")
})

test("finding 1: an invite that was never used doesn't stop the real person signing up", async () => {
  const mal = await signUp("mallory2@example.com", "Mallory Two")
  assert.deepEqual((await call("POST", "/onboard/team", { people: [{ email: "future@example.com" }] }, mal)).data.added, ["future@example.com"])
  const mine = await signUp("future@example.com", "Future Hospital")
  assert.equal((await call("GET", "/onboard", undefined, mine)).data.facility, "Future Hospital")
  assert.equal((await call("GET", "/onboard", undefined, mal)).data.staff.length, 0)
})

test("finding 2: 40 guesses sent at once get at most 3 checks", async () => {
  const q = await call("POST", "/auth/request", { email: "nurse3@example.com" })
  const real = q.data.dev_code as string
  const guesses: string[] = []
  for (let i = 0; guesses.length < 39; i++) { const g = String(100000 + i); if (g !== real) guesses.push(g) }
  guesses.push(real)
  const res = await Promise.all(guesses.map((code) => call("POST", "/auth/verify", { email: "nurse3@example.com", code })))
  assert.equal(res.filter((r) => r.data.ok).length, 0)
  assert.ok(res.filter((r) => r.data.reason === "wrong").length <= 2)
})

test("finding 3: three wrong codes pause sign-in for 15 minutes, then it works again", async () => {
  const q = await call("POST", "/auth/request", { email: "nurse2@example.com" })
  const wrong = q.data.dev_code === "111111" ? "222222" : "111111"
  for (let i = 0; i < 3; i++) await call("POST", "/auth/verify", { email: "nurse2@example.com", code: wrong })
  assert.equal((await call("POST", "/auth/request", { email: "nurse2@example.com" })).data.reason, "blocked")
  const realNow = Date.now
  Date.now = () => realNow() + 16 * 60_000
  try {
    assert.equal(await auth.status("nurse2@example.com"), "Active")
    assert.ok(await signIn("nurse2@example.com"))
  } finally { Date.now = realNow }
})

test("finding 4: one facility marking an alert done doesn't hide it for another", async () => {
  const victim = await signUp("victim-owner@example.com", "Facility V")
  const other = await signUp("other-owner@example.com", "Facility O")
  for (const c of [victim, other]) await call("POST", "/onboard/sample", { on: true }, c)
  const before = (await call("GET", "/alerts", undefined, victim)).data.alerts as { id: string; level: string }[]
  assert.ok(before.length > 0)
  const target = before.find((a) => a.level === "urgent") || before[0]
  await call("POST", `/alerts/${target.id}/done`, {}, other)
  const after = (await call("GET", "/alerts", undefined, victim)).data.alerts as { id: string }[]
  assert.ok(after.some((a) => a.id === target.id))
  await call("POST", `/alerts/${target.id}/done`, {}, victim)
  assert.ok(!(await call("GET", "/alerts", undefined, victim)).data.alerts.some((a: { id: string }) => a.id === target.id))
})

test("finding 5: the admin's No ends the person's existing session at once", async () => {
  const c = await signIn("nurse4@example.com")
  assert.equal((await call("GET", "/notes", undefined, c)).status, 200)
  // the admin's email carries a one-time token (demo-token:<token> → email); make one as pause() would
  const store = await import("../lib/store")
  await store.setJSON("demo-token:test-token", "nurse4@example.com")
  await call("GET", "/auth/decide?token=test-token&choice=no")
  assert.equal((await call("GET", "/notes", undefined, c)).status, 401)
  assert.equal((await call("GET", "/auth/me", undefined, c)).data.signed_in, false)
})

test("finding 6: a demo visitor can't change the shared demo's set-up", async () => {
  const a = await signIn(auth.DEMO_EMAIL)
  const r = await call("POST", "/onboard/facility", { facility: "Renamed by a visitor" }, a)
  assert.equal(r.status, 403)
  assert.notEqual((await call("GET", "/onboard", undefined, a)).data.facility, "Renamed by a visitor")
})

test("NV-1: a cookie signed with the old public key is refused", async () => {
  const body = `admin@example.com|Admin|Admin|${Math.floor(Date.now() / 1000) + 3600}`
  const sig = createHmac("sha256", "hatuacare-dev-only").update(body).digest("hex").slice(0, 32)
  const forged = `hc_session=${encodeURIComponent(`${body}|${sig}`)}`
  const key = process.env.HATUA_SESSION_KEY
  delete process.env.HATUA_SESSION_KEY
  try {
    assert.equal((await call("GET", "/auth/me", undefined, forged)).data.signed_in, false)
    assert.equal((await call("GET", "/notes", undefined, forged)).status, 401)
  } finally { process.env.HATUA_SESSION_KEY = key }
})

test("NV-2: sign-in ignores the Users tab of a sheet the caller linked", async () => {
  const mal = await signUp("mallory3@example.com", "Mallory Three")
  const link = "https://script.google.com/macros/s/AKfycbxAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/exec"
  assert.equal((await call("POST", "/onboard/sheet", { link, secret: "attacker-secret-1234" }, mal)).data.sheet_connected, true)
  scriptCalls.length = 0
  const r = await call("POST", "/auth/request", { email: "victim@example.com" }, mal)
  assert.equal(r.data.reason, "unknown")
  assert.equal(scriptCalls.length, 0)
})
