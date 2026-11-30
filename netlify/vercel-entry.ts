// Vercel runs the same API handler as Netlify. `npm run bundle:vercel` turns this into api/[...path].js (one file, no import problems).
import handler from "./functions/api.mts"
export default { fetch: (req: Request) => handler(req, {} as never) }
