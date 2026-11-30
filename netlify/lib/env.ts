// The public address of this site, for the links in emails. Netlify sets URL, Vercel sets VERCEL_PROJECT_PRODUCTION_URL.
export const siteUrl = () =>
  process.env.URL || process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://hatuacare.netlify.app")
