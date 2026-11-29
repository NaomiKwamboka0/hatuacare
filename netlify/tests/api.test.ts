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
  if (b.secret !== SECRET) return reply({ ok: false, error: "bad secret" })
  sent.push(b)
  if (b.action === "send_code") return reply({ ok: true })
  if (b.action === "ask_admin" || b.action === "set_user") {
    const u = tabs.Users.rows.find((r) => String(r[2]).toLowerCase() === String(b.email).toLowerCase())!
    u[4] = "Blocked"; u[8] = b.token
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

test("three wrong codes block and ask the admin", async () => {
  cookie = ""
  const r = await call("/auth/request", { email: "w@example.com" })
  const wrong = r.data.dev_code === "000000" ? "111111" : "000000"
  await call("/auth/verify", { email: "w@example.com", code: wrong })
  await call("/auth/verify", { email: "w@example.com", code: wrong })
  const third = await call("/auth/verify", { email: "w@example.com", code: wrong })
  assert.equal(third.data.reason, "blocked")
  assert.equal(sent.at(-1)!.action, "ask_admin")
  assert.equal(tabs.Users.rows[0][4], "Blocked")
})
