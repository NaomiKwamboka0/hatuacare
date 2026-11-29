// The free email service: codes and the admin's Yes / No email go through Brevo when BREVO_API_KEY is set.
import assert from "node:assert/strict"
import { test } from "node:test"

test("codes and admin emails go through Brevo", async () => {
  process.env.BREVO_API_KEY = "test-key"
  process.env.HATUA_ADMIN_EMAIL = "admin@example.com"
  process.env.HATUA_ALLOWED_EMAILS = "nurse@example.com"
  process.env.URL = "https://hatuacare.example"
  delete process.env.HATUA_SHEET_WEBHOOK
  const calls: { url: string; body: any; headers: any }[] = []
  globalThis.fetch = (async (url: string, init: any) => {
    calls.push({ url, body: JSON.parse(init.body), headers: init.headers })
    return new Response("{}", { status: 201 })
  }) as any
  const auth = await import("../lib/auth")
  const r: any = await auth.requestCode("nurse@example.com")
  assert.equal(r.ok, true); assert.equal(r.via, "email")
  const mail = calls.at(-1)!
  assert.equal(mail.url, "https://api.brevo.com/v3/smtp/email")
  assert.equal(mail.headers["api-key"], "test-key")
  assert.equal(mail.body.to[0].email, "nurse@example.com")
  const code = mail.body.subject.slice(0, 6)
  assert.match(code, /^\d{6}$/)
  assert.ok(mail.body.htmlContent.includes(code))
  for (const _ of [1, 2, 3]) await auth.verify("nurse@example.com", code === "000000" ? "111111" : "000000")
  const ask = calls.at(-1)!
  assert.equal(ask.body.to[0].email, "admin@example.com")
  assert.match(ask.body.htmlContent, /https:\/\/hatuacare\.example\/api\/auth\/decide\?choice=yes&amp;token=|decide\?choice=yes&token=/)
  assert.equal(await auth.status("nurse@example.com"), "Blocked")
})
