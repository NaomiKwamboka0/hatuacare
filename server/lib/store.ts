// Small state that isn't ward data: sign-in codes, tries, workspaces, rows kept before a sheet is linked.
// Upstash Redis when its keys are set (Vercel: add the Upstash Redis integration, it fills them in),
// otherwise a plain Map that is lost when the server restarts (fine for tests and local runs).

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

export async function getJSON<T>(key: string, fallback: T): Promise<T> {
  const raw = redis() ? ((await cmd(["GET", key])) as string | null) : mem.get(key)
  return raw ? (JSON.parse(raw) as T) : fallback
}

export async function setJSON(key: string, value: unknown) {
  if (redis()) { await cmd(["SET", key, JSON.stringify(value)]); return }
  mem.set(key, JSON.stringify(value))
}

export async function del(key: string) {
  if (redis()) { await cmd(["DEL", key]); return }
  mem.delete(key)
}

// Calls for the same key wait their turn inside one running server.
const queues = new Map<string, Promise<unknown>>()
function oneAtATime<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const run = (queues.get(key) || Promise.resolve()).then(fn, fn)
  const tail = run.catch(() => undefined)
  queues.set(key, tail)
  tail.then(() => { if (queues.get(key) === tail) queues.delete(key) })
  return run
}

/** Adds 1 to a counter and returns the new value. On Upstash Redis this is atomic (INCR), so parallel requests
 *  each get their own number. Without Redis it is read-then-write, one at a time per server. */
export async function incr(key: string, ttlSeconds: number): Promise<number> {
  if (redis()) {
    const n = Number(await cmd(["INCR", key]))
    if (n === 1) await cmd(["EXPIRE", key, ttlSeconds])
    return n
  }
  return oneAtATime(key, async () => {
    const n = (await getJSON<number>(key, 0)) + 1
    await setJSON(key, n)
    return n
  })
}
