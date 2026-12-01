// End-to-end test of the Netlify API against a fake Apps Script that behaves like apps_script/Code.gs.
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { after, before, test } from "node:test"

type R = Record<string, unknown>
const tabs: Record<string, { head: string[]; rows: unknown[][] }> = {
  Patients: { head: ["Time", "Ward", "Bed", "IP No.", "What happened", "BP", "Pulse", "Temp °C", "SpO2 %", "Other readings", "Warning", "Medicine given", "Note", "Approved by"], rows: [] },
  Supplies: { head: ["Time", "Ward", "Item", "What happened", "Qty", "Expiry date", "What was said"], rows: [] },
  Items: { head: ["Item", "Unit", "Price (KSh)", "Days to deliver", "Weight per unit (kg)", "Waste type", "Other names"], rows: [
    ["Examination gloves", "piece", 10, 7, 0.004, "infectious", "gloves, glavu"],
    ["Oxytocin 10 IU", "ampoule", 60, 14, 0.004, "pharmaceutical", "oxytocin"],
  ] },
  Users: { head: ["Name", "Phone", "Email", "Role", "Status", "Code by", "Blocked at", "Decided", "Token"], rows: [
    ["Wanjiru", "+254712345678", "w@example.com", "Nurse", "Active", "Email", "", "", ""],
  ] },
  Alerts: { head: ["Time", "Level", "Alert", "Who", "What to do", "Why"], rows: [] },
}
const sent: R[] = []
const llmCalls: R[] = []
const SECRET = "test-secret"

const server = createServer(async (req, res) => {
  const url = new URL(req.url!, "http://x")
  const reply = (o: unknown) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(o)) }
  if (req.method === "GET") {
    if (url.searchParams.get("secret") !== SECRET) return reply({ ok: false, error: "bad secret" })
    const tab = url.searchParams.get("tab")!
    if (tab === "_meta") return reply({ ok: true, tabs: Object.keys(tabs).map((name, gid) => ({ name, gid: gid + 100 })) })
    const t = tabs[tab]
    return reply({ ok: true, rows: t.rows.map((r, i) => {
      const o: R = Object.fromEntries(t.head.map((h, j) => [h, String(r[j] ?? "")]))
      if (tab === "Users") delete o.Token
      o._row = i + 2
      return o
    }) })
  }
  let raw = ""
  for await (const c of req) raw += c
  const b = JSON.parse(raw) as R
  if (url.pathname === "/llm/chat/completions") {   // a fake model that follows the mode it is told
    llmCalls.push(b)
    const msgs = b.messages as { role: string; content: string }[]
    const askMode = msgs.at(-1)!.content.includes('type \"questions\"') || msgs.at(-1)!.content.includes('"questions"')
    const content = askMode
      ? JSON.stringify({ type: "questions", intro: "Two quick questions", questions: [{ q: "Which ward?", options: ["Maternity", "Female Medical"] }] })
      : JSON.stringify({ type: "answer", steps: ["Gloves are out in Female Medical", "Maternity has extra"], answer: "Move gloves from Maternity.", do_now: "", check: "Confirm with the in-charge", confidence: "medium", used: ["Stock tab"] })
    return reply({ choices: [{ message: { content } }] })
  }
  if (b.secret !== SECRET) return reply({ ok: false, error: "bad secret" })
  sent.push(b)
  if (b.action === "send_code") return reply({ ok: true })
  if (b.action === "ask_admin" || b.action === "set_user") {
    const u = tabs.Users.rows.find((r) => String(r[2]).toLowerCase() === String(b.email).toLowerCase())!
    if (!b.lock_only) { u[4] = "Blocked"; u[8] = b.token }   // like Code.gs askAdmin_
    return reply({ ok: true })
  }
  const t = tabs[String(b.tab)]
  const first = t.rows.length + 2
  for (const r of b.rows as unknown[][]) t.rows.push(t.head.map((h) => r[(b.columns as string[]).indexOf(h)] ?? ""))
  reply({ ok: true, added: (b.rows as unknown[]).length, first })
})

let api: (req: Request, ctx: unknown) => Promise<Response>
let cookie = ""
const call = async (path: string, body?: unknown) => {
  const r = await api(new Request(`http://local/api${path}`, {
    method: body ? "POST" : "GET", headers: { cookie, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined }), {})
  const set = r.headers.get("set-cookie")
  if (set) cookie = set.split(";")[0]
  return { status: r.status, data: (await r.json()) as R }
}

before(async () => {
  await new Promise<void>((ok) => server.listen(0, ok))
  const port = (server.address() as { port: number }).port
  process.env.HATUA_SHEET_WEBHOOK = `http://127.0.0.1:${port}/exec`
  process.env.HATUA_SHEET_SECRET = SECRET
  process.env.HATUA_SESSION_KEY = "k"
  process.env.HATUA_DEV_CODES = "1"
  process.env.ADVISOR_BASE_URL = `http://127.0.0.1:${port}/llm`
  process.env.GROQ_API_KEY = "test"
  api = (await import("../functions/api.mts")).default as typeof api
})
after(() => server.close())

test("locked until signed in; a code works once", async () => {
  assert.equal((await call("/notes")).status, 401)
  const r = await call("/auth/request", { email: " W@Example.com " })
  assert.equal(r.data.ok, true)
  assert.equal(r.data.via, "email")
  assert.equal(sent.at(-1)!.action, "send_code")
  const ok = await call("/auth/verify", { email: "w@example.com", code: r.data.dev_code })
  assert.equal(ok.data.ok, true)
  assert.equal((await call("/notes")).status, 200)
  assert.equal((await call("/auth/verify", { email: "w@example.com", code: r.data.dev_code })).data.reason, "expired")
})

test("speech lands as live rows in the sheet, and edits in the sheet show in the app", async () => {
  const x = await call("/extract", { transcript: "Kitanda 7 IP 20451 presha 160/110 moyo wa mtoto 172. Tumetumia glavu 8", ward: "Maternity" })
  assert.equal(x.data.bp_systolic, 160)
  assert.deepEqual(x.data.next_rows, { Patients: 2, Supplies: 2 })
  assert.equal((x.data.supplies as R[])[0].qty, 8)
  const saved = await call("/approve", { row: x.data })
  assert.deepEqual(saved.data.rows, { Patients: 2, Supplies: 2 })
  assert.equal(tabs.Patients.rows[0][5], "160/110")
  // someone edits the sheet directly
  tabs.Supplies.rows.push(["2026-11-29 10:00", "Maternity", "Examination gloves", "Counted", 0, "", "Typed in Google Sheets"])
  const stock = await call("/sheet/Stock")
  const gl = (stock.data.rows as R[]).find((r) => r.Item === "Examination gloves")!
  assert.match(String(gl["What to do"]), /^Out/)
  const pts = await call("/sheet/Patients")
  assert.match(String((pts.data.rows as R[])[0]._link), /#gid=100&range=A2$/)
})

test("the Advisor asks follow-up questions first, then answers step by step with ward data", async () => {
  const q = "We are short of gloves, what should I do?"
  const first = await call("/advisor", { messages: [{ role: "user", content: q }] })
  assert.equal(first.data.type, "questions")
  const second = await call("/advisor", { messages: [
    { role: "user", content: q }, { role: "assistant", content: JSON.stringify(first.data) },
    { role: "user", content: "Female Medical" }] })
  assert.equal(second.data.type, "answer")
  assert.ok((second.data.steps as string[]).length > 0)
  const ctx = (llmCalls.at(-1)!.messages as { content: string }[])[1].content
  assert.match(ctx, /Examination gloves/)
})

test("the admin email can always sign in, even with no row in Users", async () => {
  cookie = ""
  process.env.HATUA_ADMIN_EMAIL = "admin@example.com"
  const r = await call("/auth/request", { email: "Admin@Example.com" })
  assert.equal(r.data.ok, true)
  const ok = await call("/auth/verify", { email: "admin@example.com", code: r.data.dev_code })
  assert.equal(ok.data.ok, true)
  assert.equal(ok.data.role, "Admin")
  assert.equal((await call("/auth/request", { email: "someone@else.com" })).data.reason, "unknown")
})

test("three wrong codes pause sign-in and ask the admin, without blocking the Users row", async () => {
  cookie = ""
  process.env.HATUA_ADMIN_EMAIL = "admin@example.com"
  const r = await call("/auth/request", { email: "w@example.com" })
  const wrong = r.data.dev_code === "000000" ? "111111" : "000000"
  await call("/auth/verify", { email: "w@example.com", code: wrong })
  await call("/auth/verify", { email: "w@example.com", code: wrong })
  const third = await call("/auth/verify", { email: "w@example.com", code: wrong })
  assert.equal(third.data.reason, "blocked")
  assert.equal(sent.at(-1)!.action, "ask_admin")
  assert.equal(sent.at(-1)!.lock_only, true)
  assert.match(String(sent.at(-1)!.decide_url), /\/api\/auth\/decide$/)
  assert.equal(tabs.Users.rows[0][4], "Active")   // the pause ends by itself; only the admin's No blocks for good
  assert.equal((await call("/auth/request", { email: "w@example.com" })).data.reason, "blocked")
})
