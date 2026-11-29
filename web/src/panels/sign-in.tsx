import { useEffect, useRef, useState } from "react"
import { Activity, ArrowLeft, Lock, MessageSquareText, ShieldCheck } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

type Step = "phone" | "code" | "blocked"

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  return r.json() as Promise<T>
}

interface Sent { ok: boolean; reason?: string; message?: string; expires_in?: number; via?: string; to?: string; tries_left?: number; wait?: number; dev_code?: string }
interface Checked { ok: boolean; reason?: string; message?: string; tries_left?: number; name?: string }

function Countdown({ left, total }: { left: number; total: number }) {
  const r = 26, c = 2 * Math.PI * r
  const urgent = left <= 10
  return (
    <div className="relative size-16">
      <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
        <circle cx="32" cy="32" r={r} className="fill-none stroke-muted" strokeWidth="5" />
        <circle cx="32" cy="32" r={r} strokeWidth="5" strokeLinecap="round"
          className={cn("fill-none transition-[stroke-dashoffset] duration-1000 ease-linear", urgent ? "stroke-red-500" : "stroke-primary")}
          strokeDasharray={c} strokeDashoffset={c * (1 - left / total)} />
      </svg>
      <span className={cn("absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums", urgent && "text-red-600")}>
        {left}s
      </span>
    </div>
  )
}

export function SignIn({ onSignedIn }: { onSignedIn: (name: string) => void }) {
  const [step, setStep] = useState<Step>("phone")
  const [phone, setPhone] = useState("")
  const [code, setCode] = useState("")
  const [sent, setSent] = useState<Sent | null>(null)
  const [left, setLeft] = useState(0)
  const [tries, setTries] = useState(3)
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState(false)
  const [shake, setShake] = useState(false)
  const [otpKey, setOtpKey] = useState(0)  // remounting the boxes puts the cursor back in them
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearInterval(timer.current), [])

  // while blocked, check every 10 s whether the admin said yes
  useEffect(() => {
    if (step !== "blocked") return
    const t = window.setInterval(async () => {
      const r = await fetch(`/api/auth/state?phone=${encodeURIComponent(phone)}`).then((x) => x.json()).catch(() => null)
      if (r?.status === "Active") {
        setStep("phone"); setMsg("The admin has let you back in. Ask for a new code."); setTries(3)
      }
    }, 10_000)
    return () => window.clearInterval(t)
  }, [step, phone])

  const startTimer = (secs: number) => {
    window.clearInterval(timer.current)
    setLeft(secs)
    timer.current = window.setInterval(() => setLeft((s) => (s <= 1 ? (window.clearInterval(timer.current), 0) : s - 1)), 1000)
  }

  const send = async () => {
    setBusy(true); setMsg("")
    try {
      const r = await post<Sent>("/api/auth/request", { phone })
      if (r.ok) {
        setSent(r); setStep("code"); setCode(""); setOtpKey((k) => k + 1); setTries(r.tries_left ?? 3); startTimer(r.expires_in ?? 60)
      } else if (r.reason === "blocked") {
        setStep("blocked")
      } else {
        setMsg(r.message ?? "Couldn't send a code.")
      }
    } catch {
      setMsg("Can't reach HatuaCare. Check the Wi-Fi.")
    } finally {
      setBusy(false)
    }
  }

  const check = async (value: string) => {
    if (value.length < 6 || busy) return
    setBusy(true)
    try {
      const r = await post<Checked>("/api/auth/verify", { phone, code: value })
      if (r.ok) return onSignedIn(r.name ?? "")
      if (r.reason === "blocked") { setStep("blocked"); window.clearInterval(timer.current); return }
      setTries(r.tries_left ?? tries)
      setMsg(r.message ?? "That didn't work.")
      setCode(""); setOtpKey((k) => k + 1); setShake(true); window.setTimeout(() => setShake(false), 400)
      if (r.reason === "expired") setLeft(0)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden bg-background px-4 py-10">
      {/* soft background */}
      <div className="pointer-events-none absolute -top-40 -left-32 size-[28rem] rounded-full bg-indigo-200/50 blur-3xl" />
      <div className="pointer-events-none absolute -right-40 -bottom-40 size-[30rem] rounded-full bg-violet-200/40 blur-3xl" />

      <div className="relative w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-indigo-500/20">
            <Activity className="size-7" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">HatuaCare</h1>
          <p className="text-sm text-muted-foreground">Sema, kagua, hifadhi · Speak, check, save</p>
        </div>

        <div className="rounded-2xl border bg-card/90 p-6 shadow-xl shadow-indigo-950/5 backdrop-blur">
          {step === "phone" && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void send() }}>
              <div>
                <h2 className="text-lg font-semibold">Sign in</h2>
                <p className="text-sm text-muted-foreground">We'll send you a one-time code. It expires after 60 seconds.</p>
              </div>
              <div className="flex overflow-hidden rounded-lg border bg-background focus-within:ring-[3px] focus-within:ring-ring/50">
                <span className="flex items-center border-r bg-muted px-3 text-sm whitespace-nowrap text-muted-foreground">🇰🇪 +254</span>
                <Input autoFocus inputMode="tel" autoComplete="tel" placeholder="712 345 678" value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-11 rounded-none border-0 text-base shadow-none focus-visible:ring-0" />
              </div>
              {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
              <Button className="h-11 w-full text-base" disabled={busy || phone.replace(/\D/g, "").length < 9}>
                {busy ? <Spinner /> : <MessageSquareText />} Send me a code
              </Button>
              <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5" /> Only staff on the ward list can sign in
              </p>
            </form>
          )}

          {step === "code" && (
            <div className="space-y-5">
              <button onClick={() => { setStep("phone"); setMsg(""); window.clearInterval(timer.current) }}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="size-4" /> Change number
              </button>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">Enter the code</h2>
                  <p className="text-sm text-muted-foreground">
                    {sent?.via === "SMS" ? `Texted to ${sent.to}` : sent?.via === "email" ? `Emailed to ${sent.to}`
                      : "Demo mode: the code is in the HatuaCare server window"}
                  </p>
                </div>
                <Countdown left={left} total={sent?.expires_in ?? 60} />
              </div>

              <div className={cn("flex justify-center", shake && "animate-[shake_0.35s]")}>
                <InputOTP key={otpKey} maxLength={6} value={code} autoFocus disabled={left === 0}
                  onChange={(v) => { setCode(v); setMsg(""); if (v.length === 6) void check(v) }}>
                  <InputOTPGroup className="gap-2">
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <InputOTPSlot key={i} index={i} className="size-12 rounded-lg border text-lg first:rounded-l-lg last:rounded-r-lg" />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className={cn("size-2 rounded-full", i < tries ? "bg-primary" : "bg-red-400")} />
                  ))}
                  {tries} {tries === 1 ? "try" : "tries"} left
                </span>
                <button className="font-medium text-primary disabled:text-muted-foreground" disabled={busy || left > 40}
                  onClick={() => void send()}>
                  Send a new code
                </button>
              </div>
              {left === 0 && !msg && <p className="text-sm text-red-600">The code has expired. Send a new one.</p>}
              {msg && <p className="text-sm text-red-600">{msg}</p>}
              {sent?.dev_code && <p className="text-center text-xs text-muted-foreground">Demo code: {sent.dev_code}</p>}
            </div>
          )}

          {step === "blocked" && (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-red-50 text-red-600">
                <Lock className="size-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">You're blocked for now</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Three wrong codes. We've emailed the admin to ask if you can come back in. This page opens again by itself when they say yes.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Spinner className="size-3.5" /> Waiting for the admin
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
