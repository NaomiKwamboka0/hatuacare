// The API as Vercel runs it. `npm run bundle:vercel` turns this into api/index.js (one file, no import problems).
// vercel.json rewrites /api/anything to /api/index?__p=anything, so the original path is rebuilt here.
import handler from "./api.mts"
export default {
  fetch: (req: Request) => {
    const u = new URL(req.url)
    const p = u.searchParams.get("__p")
    if (p !== null) {
      u.searchParams.delete("__p")
      u.pathname = "/api/" + p
      req = new Request(u, req)
    }
    return handler(req)
  },
}
