import { useEffect, useRef, useState } from "react"
import { ArrowLeft, Building2, Lock, Mail, ShieldCheck, UserPlus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Logo } from "@/components/logo"
import { NativeSelect } from "@/components/ui/native-select"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

type Step = "email" | "register" | "code" | "blocked"
interface Options { roles: string[]; levels: string[]; counties: string[] }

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

export function SignIn({ onSignedIn, start = "email", onBack }: { onSignedIn: (name: string) => void; start?: Step; onBack?: () => void }) {
  const [step, setStep] = useState<Step>(start)
  const [opts, setOpts] = useState<Options | null>(null)
  const [reg, setReg] = useState({ name: "", role: "Nurse in-charge", facility: "", county: "", level: "" })
  useEffect(() => { fetch("/api/auth/options").then((r) => r.json()).then(setOpts).catch(() => null) }, [])
  const [email, setEmail] = useState("")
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

  // while paused or blocked, check every 10 s whether the pause ended or the admin said yes
  useEffect(() => {
    if (step !== "blocked") return
    const t = window.setInterval(async () => {
      const r = await fetch(`/api/auth/state?email=${encodeURIComponent(email)}`).then((x) => x.json()).catch(() => null)
      if (r?.status === "Active") {
        setStep("email"); setMsg("You can sign in again. Ask for a new code."); setTries(3)
      }
    }, 10_000)
    return () => window.clearInterval(t)
  }, [step, email])

  const startTimer = (secs: number) => {
    window.clearInterval(timer.current)
    setLeft(secs)
    timer.current = window.setInterval(() => setLeft((s) => (s <= 1 ? (window.clearInterval(timer.current), 0) : s - 1)), 1000)
  }

  const send = async () => {
    setBusy(true); setMsg("")
    try {
      const r = await post<Sent>("/api/auth/request", { email })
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

  const register = async () => {
    setBusy(true); setMsg("")
    try {
      const r = await post<Sent>("/api/auth/register", { ...reg, email })
      if (r.ok) { setSent(r); setStep("code"); setCode(""); setOtpKey((k) => k + 1); setTries(r.tries_left ?? 3); startTimer(r.expires_in ?? 60) }
      else if (r.reason === "exists") { setStep("email"); setMsg(r.message ?? "") }
      else setMsg(r.message ?? "Couldn't create the account.")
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
      const r = await post<Checked>("/api/auth/verify", { email, code: value })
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
    <div className="relative flex min-h-svh flex-col bg-background">
      <div className="shuka h-1.5 w-full" aria-hidden />
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
        {onBack ? <button onClick={onBack} className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Back</button> : <span />}
      </div>
      <div className="flex flex-1 items-center justify-center px-4 pb-12">
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo className="scale-125" />
          <p className="mt-4 text-sm font-medium text-muted-foreground">Sema, kagua, hifadhi · Speak, check, save</p>
        </div>

        <div className="rounded-3xl border bg-card p-6 shadow-xl shadow-primary/10">
          {step === "email" && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void send() }}>
              <div>
                <h2 className="text-lg font-semibold">Sign in</h2>
                <p className="text-sm text-muted-foreground">Type your work email. We'll email you a one-time code that expires after 60 seconds.</p>
              </div>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input autoFocus type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email}
                  onChange={(e) => setEmail(e.target.value)} className="h-11 pl-9 text-base" />
              </div>
              {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
              <Button className="h-11 w-full text-base" disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())}>
                {busy ? <Spinner /> : <Mail />} Email me a code
              </Button>
              <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5" /> Sign in with the email you registered
              </p>
              <button type="button" className="w-full rounded-lg bg-muted px-3 py-2 text-center text-xs text-muted-foreground hover:bg-muted/70" onClick={() => setEmail("strangers@gmail.com")}>
                Just looking? Demo login: <b>strangers@gmail.com</b>, code <b>000000</b>. Tap to fill.
              </button>
              <p className="border-t pt-4 text-center text-sm text-muted-foreground">
                New here?{" "}
                <button type="button" className="font-semibold text-primary hover:underline" onClick={() => { setStep("register"); setMsg("") }}>Create an account for your facility</button>
              </p>
            </form>
          )}

          {step === "register" && (
            <form className="space-y-3.5" onSubmit={(e) => { e.preventDefault(); void register() }}>
              <div>
                <h2 className="flex items-center gap-2 text-lg font-semibold"><Building2 className="size-5 text-amber-600" /> Create your facility account</h2>
                <p className="text-sm text-muted-foreground">Takes a minute. After the code, a guided Setup tab helps you add your wards and your Google Sheet.</p>
              </div>
              <label className="block text-sm font-medium">Your name
                <Input className="mt-1 h-11" autoFocus autoComplete="name" placeholder="e.g. Amina Wanjiru" value={reg.name} onChange={(e) => setReg({ ...reg, name: e.target.value })} />
              </label>
              <label className="block text-sm font-medium">Your role
                <NativeSelect className="mt-1 h-11 w-full" value={reg.role} onChange={(e) => setReg({ ...reg, role: e.target.value })}>
                  {(opts?.roles ?? ["Nurse in-charge"]).map((r) => <option key={r}>{r}</option>)}
                </NativeSelect>
              </label>
              <label className="block text-sm font-medium">Hospital or clinic
                <Input className="mt-1 h-11" placeholder="e.g. Machakos Level 5 Hospital" value={reg.facility} onChange={(e) => setReg({ ...reg, facility: e.target.value })} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-medium">County
                  <NativeSelect className="mt-1 h-11 w-full" value={reg.county} onChange={(e) => setReg({ ...reg, county: e.target.value })}>
                    <option value="">Choose…</option>
                    {(opts?.counties ?? []).map((c) => <option key={c}>{c}</option>)}
                  </NativeSelect>
                </label>
                <label className="block text-sm font-medium">Facility level
                  <NativeSelect className="mt-1 h-11 w-full" value={reg.level} onChange={(e) => setReg({ ...reg, level: e.target.value })}>
                    <option value="">Choose…</option>
                    {(opts?.levels ?? []).map((l) => <option key={l}>{l}</option>)}
                  </NativeSelect>
                </label>
              </div>
              <label className="block text-sm font-medium">Work email
                <Input className="mt-1 h-11" type="email" inputMode="email" autoComplete="email" placeholder="you@hospital.go.ke" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              {msg && <p className="text-sm text-red-600">{msg}</p>}
              <Button className="h-11 w-full text-base" disabled={busy || reg.name.trim().length < 2 || reg.facility.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(email.trim())}>
                {busy ? <Spinner /> : <UserPlus />} Create account and email me a code
              </Button>
              <p className="text-center text-sm text-muted-foreground">
                Already registered?{" "}
                <button type="button" className="font-semibold text-primary hover:underline" onClick={() => { setStep("email"); setMsg("") }}>Sign in</button>
              </p>
            </form>
          )}

          {step === "code" && (
            <div className="space-y-5">
              <button onClick={() => { setStep("email"); setMsg(""); window.clearInterval(timer.current) }}
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                <ArrowLeft className="size-4" /> Change email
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
              {left === 0 && <p className="text-sm text-red-600">The code has expired. Send a new one.</p>}
              {msg && left > 0 && <p className="text-sm text-red-600">{msg}</p>}
              {sent?.dev_code && <p className="text-center text-xs text-muted-foreground">Demo code: {sent.dev_code}</p>}
            </div>
          )}

          {step === "blocked" && (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-red-50 text-red-600">
                <Lock className="size-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">Sign-in is paused</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Three wrong codes, so sign-in is paused for 15 minutes. We've told the admin. This page opens again by itself when the pause ends or the admin lets you in.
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
    </div>
  )
}
