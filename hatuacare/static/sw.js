// HatuaCare offline helper. Keeps a copy of the app and of the last ward data on the phone,
// so the app still opens, and the last handover and stock tables still show, with no internet.
// Notes approved offline are kept by the app itself (the outbox) and sent when the network is back.
const CACHE = "hatuacare-v2"
const SHELL = ["/", "/favicon.svg", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"]
// Never keep a copy of these: sign-in steps, and anything that changes data.
const NO_COPY = ["/api/auth/request", "/api/auth/verify", "/api/auth/logout", "/api/auth/decide", "/api/transcribe"]

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// The page sends the files it loaded (the hashed JS and CSS), so they are kept from the first visit.
self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "keep" && Array.isArray(e.data.urls)) {
    const same = e.data.urls.filter((u) => { try { return new URL(u).origin === self.location.origin } catch { return false } })
    e.waitUntil(caches.open(CACHE).then((c) => Promise.all(same.map((u) => c.add(u).catch(() => null)))))
  }
})

self.addEventListener("fetch", (e) => {
  const req = e.request
  if (req.method !== "GET") return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // Ward data: try the network first, fall back to the last copy.
  if (url.pathname.startsWith("/api/")) {
    if (NO_COPY.some((p) => url.pathname.startsWith(p))) return
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)) }
        return res
      }).catch(() => caches.match(req).then((hit) => hit || new Response(
        JSON.stringify({ detail: "You're offline and this page has no saved copy yet." }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      ))),
    )
    return
  }

  // Opening the app: network first, so updates arrive; the saved page when offline.
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match("/")))
    return
  }

  // Scripts, styles and pictures: the saved copy first, it is the same file.
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)) }
      return res
    })),
  )
})
