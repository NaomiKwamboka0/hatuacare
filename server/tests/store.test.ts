// On Vercel the small state lives in Upstash Redis, reached with plain fetch.
import assert from "node:assert/strict"
import { test } from "node:test"

test("store talks to Upstash Redis when its keys are set", async () => {
  process.env.KV_REST_API_URL = "https://redis.example"; process.env.KV_REST_API_TOKEN = "tok"
  const db = new Map<string, string>(); const seen: string[] = []
  const real = globalThis.fetch
  globalThis.fetch = (async (url: string, init: any) => {
    assert.equal(url, "https://redis.example"); assert.equal(init.headers.Authorization, "Bearer tok")
    const [op, k, v] = JSON.parse(init.body); seen.push(op)
    if (op === "SET") { db.set(k, v); return new Response(JSON.stringify({ result: "OK" })) }
    if (op === "DEL") { db.delete(k); return new Response(JSON.stringify({ result: 1 })) }
    return new Response(JSON.stringify({ result: db.get(k) ?? null }))
  }) as any
  const { getJSON, setJSON, del } = await import("../lib/store")
  await setJSON("a", { n: 1 }); assert.deepEqual(await getJSON("a", null), { n: 1 })
  await del("a"); assert.equal(await getJSON("a", "none"), "none")
  assert.deepEqual(seen, ["SET", "GET", "DEL", "GET"])
  globalThis.fetch = real; delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN
})
