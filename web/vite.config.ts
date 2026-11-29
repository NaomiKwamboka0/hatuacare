import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// Build straight into the Python package so FastAPI serves it.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src"), "@shared": path.resolve(import.meta.dirname, "../netlify/lib") } },
  build: { outDir: "../hatuacare/static", emptyOutDir: true },
  server: { proxy: { "/api": "http://localhost:8090" } },
})
