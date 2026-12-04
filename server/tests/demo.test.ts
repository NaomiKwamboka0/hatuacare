import assert from "node:assert/strict"
import { test } from "node:test"

import * as auth from "../lib/auth"

test("demo login: strangers@gmail.com signs in with 000000 and is never blocked", async () => {
  const req = (await auth.requestCode("Strangers@Gmail.com")) as { ok: boolean; dev_code?: string }
  assert.equal(req.ok, true)
  assert.equal(req.dev_code, "000000")
  for (let i = 0; i < 5; i++) assert.equal(((await auth.verify("strangers@gmail.com", "111111")) as { reason?: string }).reason, "wrong")
  const good = (await auth.verify("strangers@gmail.com", "000000")) as { ok: boolean; role?: string }
  assert.equal(good.ok, true)
  assert.equal(good.role, "Nurse in-charge")
})
