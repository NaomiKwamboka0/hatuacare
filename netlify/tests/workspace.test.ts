// A new facility signs up, gets its own workspace, and nothing leaks between facilities.
import assert from "node:assert/strict"
import { test } from "node:test"

test("sign up, set up wards, test the sheet link, keep facilities apart", async () => {
  process.env.HATUA_DEV_CODES = "1"
  process.env.HATUA_ADMIN_EMAIL = "admin@example.com"
  delete process.env.BREVO_API_KEY; delete process.env.RESEND_API_KEY
  delete process.env.HATUA_SHEET_WEBHOOK; delete process.env.HATUA_SHEET_SECRET
  const sheetCalls: string[] = []
  const realFetch = globalThis.fetch
  globalThis.fetch = (async (url: string) => {
    sheetCalls.push(String(url))
    if (String(url).includes("secret=goodsecretgoodsecret")) return new Response(JSON.stringify({ ok: true, tabs: [{ name: "Patients" }, { name: "Supplies" }, { name: "Items" }] }))
    return new Response(JSON.stringify({ ok: false, error: "bad secret" }))
  }) as any
  const api = (await import("../functions/api.mts")).default
  const call = async (path: string, body?: unknown, cookie = "") => {
    const r = await api(new Request(`https://x.test/api${path}`, { method: body ? "POST" : "GET", headers: { cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }) as any, {} as any)
    return { r, j: (await r.json()) as any }
  }
  const signUp = async (email: string, facility: string) => {
    const a = await call("/auth/register", { name: "Amina", role: "Nurse in-charge", facility, county: "Machakos", level: "Level 4 sub-county hospital", email })
    assert.equal(a.j.ok, true, JSON.stringify(a.j))
    const v = await call("/auth/verify", { email, code: a.j.dev_code })
    assert.equal(v.j.ok, true)
    return v.r.headers.get("set-cookie")!.split(";")[0]
  }
  const A = await signUp("amina@example.com", "Machakos Level 5 Hospital")
  const B = await signUp("bett@example.com", "Kericho Clinic")
  assert.equal((await call("/auth/register", { name: "Amina", facility: "Again", email: "amina@example.com" })).j.reason, "exists")

  // new workspace starts empty, no example data
  assert.equal((await call("/notes", undefined, A)).j.length, 0)
  const st = await call("/onboard", undefined, A)
  assert.equal(st.j.facility, "Machakos Level 5 Hospital"); assert.equal(st.j.mine, true); assert.equal(st.j.steps.sheet, false)

  const w = await call("/onboard/wards", { wards: [{ name: "Maternity", beds: 30 }, { name: "maternity", beds: 5 }, { name: "Paediatrics", beds: 20 }] }, A)
  assert.deepEqual(w.j.wards.map((x: any) => x.name), ["Maternity", "Paediatrics"])
  assert.equal((await call("/status", undefined, B)).j.wards.length, 0)   // B doesn't see A's wards

  // the sheet link: only script.google.com links, secret must be right, tabs must exist
  assert.equal((await call("/onboard/sheet-test", { link: "https://evil.example/exec", secret: "x".repeat(20) }, A)).j.ok, false)
  assert.equal(sheetCalls.length, 0)
  const link = "https://script.google.com/macros/s/AKfycbxAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/exec"
  assert.match((await call("/onboard/sheet-test", { link, secret: "wrongwrongwrong1" }, A)).j.message, /secret is wrong/)
  assert.equal((await call("/onboard/sheet", { link, secret: "goodsecretgoodsecret" }, A)).j.sheet_connected, true)
  assert.equal((await call("/onboard", undefined, A)).j.secret, undefined)   // the secret never goes back to the browser
  assert.equal((await call("/status", undefined, B)).j.sheet_connected, false)

  // only the owner can change set-up; an invited nurse can sign in
  const t = await call("/onboard/team", { people: [{ name: "Joy", email: "joy@example.com", role: "Nurse" }] }, A)
  assert.deepEqual(t.j.added, ["joy@example.com"])
  const J = await signUp2("joy@example.com")
  async function signUp2(email: string) {
    const a = await call("/auth/request", { email }); const v = await call("/auth/verify", { email, code: a.j.dev_code }); return v.r.headers.get("set-cookie")!.split(";")[0]
  }
  assert.equal((await call("/onboard/wards", { wards: [{ name: "X", beds: 1 }] }, J)).r.status, 403)
  assert.equal((await call("/status", undefined, J)).j.facility, "Machakos Level 5 Hospital")

  // example data only when asked for
  await call("/onboard/sample", { on: true }, B)
  globalThis.fetch = realFetch
})
