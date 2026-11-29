import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App.tsx"

// Offline: keep a copy of the app on the phone (public/sw.js).
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").then(async () => {
      const ready = await navigator.serviceWorker.ready
      const urls = performance.getEntriesByType("resource").map((e) => e.name).concat(location.origin + "/")
      ready.active?.postMessage({ type: "keep", urls })
    }).catch(() => { /* the app still works online */ })
  })
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
