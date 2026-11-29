// Small state that isn't ward data: sign-in codes, tries, alerts marked done.
// Netlify Blobs on Netlify (free, built in); a plain Map when running tests locally.
import { getStore } from "@netlify/blobs"

const mem = new Map<string, string>()

function store() {
  try {
    return getStore({ name: "hatuacare", consistency: "strong" })
  } catch {
    return null
  }
}

export async function getJSON<T>(key: string, fallback: T): Promise<T> {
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
  const s = store()
  try {
    if (s) await s.delete(key)
  } catch { /* ignore */ }
  mem.delete(key)
}
