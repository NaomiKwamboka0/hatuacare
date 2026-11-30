// Small state that isn't ward data: sign-in codes, tries, workspaces, rows kept before a sheet is linked.
// Upstash Redis when its keys are set (Vercel: add the Upstash Redis integration, it fills them in),
// Netlify Blobs on Netlify, a plain Map when running tests locally.
import { getStore } from "@netlify/blobs"

const mem = new Map<string, string>()
const REDIS_URL = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || ""
const REDIS_TOKEN = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || ""
const redis = () => Boolean(REDIS_URL() && REDIS_TOKEN())
async function cmd(args: (string | number)[]): Promise<unknown> {
  const r = await fetch(REDIS_URL(), { method: "POST", headers: { Authorization: `Bearer ${REDIS_TOKEN()}`, "Content-Type": "application/json" }, body: JSON.stringify(args) })
  const d = (await r.json()) as { result?: unknown; error?: string }
  if (d.error) throw new Error(d.error)
  return d.result
}

function store() {
  try {
    return getStore({ name: "hatuacare", consistency: "strong" })
  } catch {
    return null
  }
}

export async function getJSON<T>(key: string, fallback: T): Promise<T> {
  if (redis()) {
    const raw = (await cmd(["GET", key])) as string | null
    return raw ? (JSON.parse(raw) as T) : fallback
  }
  const s = store()
  try {
    const raw = s ? await s.get(key) : mem.get(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    const raw = mem.get(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  }
}

export async function setJSON(key: string, value: unknown) {
  if (redis()) { await cmd(["SET", key, JSON.stringify(value)]); return }
  const s = store()
  const raw = JSON.stringify(value)
  try {
    if (s) await s.set(key, raw)
    else mem.set(key, raw)
  } catch {
    mem.set(key, raw)
  }
}

export async function del(key: string) {
  if (redis()) { await cmd(["DEL", key]); return }
  const s = store()
  try {
    if (s) await s.delete(key)
  } catch { /* ignore */ }
  mem.delete(key)
}
