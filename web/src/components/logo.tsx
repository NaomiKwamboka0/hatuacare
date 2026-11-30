import { cn } from "@/lib/utils"

/** The HatuaCare mark: three steps (hatua) rising into a heartbeat, with an amber spark for the voice. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-10 shrink-0", className)} role="img" aria-label="HatuaCare">
      <defs>
        <linearGradient id="hc-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2E2A8F" />
          <stop offset="1" stopColor="#1B1650" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#hc-g)" />
      <path d="M11 48H22V39H33V30H41L45.5 16L51 42L54.5 30H58" fill="none" stroke="#fff" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="45.5" cy="15" r="4.2" fill="#F5A524" />
    </svg>
  )
}

export function Logo({ className, tagline = false, light = false }: { className?: string; tagline?: boolean; light?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <div className="leading-none">
        <div className={cn("text-xl font-extrabold tracking-tight", light ? "text-white" : "text-primary")}>
          Hatua<span className={light ? "text-amber-300" : "text-amber-600"}>Care</span>
        </div>
        {tagline && <div className={cn("mt-1 text-[11px] font-medium tracking-wide", light ? "text-indigo-200" : "text-muted-foreground")}>Sema · Kagua · Hifadhi</div>}
      </div>
    </div>
  )
}
