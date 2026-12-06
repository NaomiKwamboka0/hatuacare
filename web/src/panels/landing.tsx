import { ArrowRight, BedDouble, Boxes, ClipboardCheck, Mic, PackageCheck, Pill, ShieldCheck, Sheet, Smartphone, Stethoscope, Users, WifiOff } from "lucide-react"

import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"

const steps = [
  { n: "1", icon: Mic, title: "Sema · Speak", text: "The nurse says the bed number, the vital signs, the medicine and the supplies used. English, Kiswahili or both." },
  { n: "2", icon: ClipboardCheck, title: "Kagua · Check", text: "A small table shows exactly which rows will be written. She fixes anything wrong. A fixed early-warning score flags who is sick." },
  { n: "3", icon: PackageCheck, title: "Hifadhi · Save", text: "One tap saves it to the facility's own Google Sheet. Low stock and sick patients show up as alerts for the whole team." },
]

const setup = [
  { icon: Users, title: "Create your account", text: "Your name, role, facility and county. A code comes to your email." },
  { icon: BedDouble, title: "Add your wards", text: "Pick Maternity, Paediatrics, Casualty and the rest. Add the number of beds." },
  { icon: Sheet, title: "Connect your Google Sheet", text: "Step by step, with copy buttons, and a test that says in plain words if something is wrong." },
  { icon: Stethoscope, title: "Invite your nurses", text: "Type their emails. They sign in with a code, no password to remember." },
]

const roles = [
  { icon: Stethoscope, who: "Nurse", gets: "Speaks the note once. No writing the same details in three books." },
  { icon: ClipboardCheck, who: "Nurse in-charge", gets: "A handover that writes itself, sickest patients first, and a summary of beds, stock and money lost." },
  { icon: Pill, who: "Pharmacist or store", gets: "Days of stock left for every item, and what to move between wards instead of buying." },
  { icon: ShieldCheck, who: "Facility admin", gets: "Own data in own sheet. Staff list, sign-in codes and who approved each row." },
]

function PhoneMock() {
  return (
    <div className="floaty relative mx-auto w-[17.5rem] animate-[floaty_6s_ease-in-out_infinite] rounded-[2.4rem] border-[7px] border-primary bg-card p-3 shadow-2xl shadow-primary/30 sm:w-[19rem]">
      <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-primary/20" />
      <div className="rounded-2xl bg-secondary p-3">
        <div className="mb-2 flex h-9 items-end justify-center gap-1">
          {[0.5, 0.9, 0.6, 1, 0.45, 0.85, 0.55, 0.95, 0.5, 0.75, 0.4].map((h, i) => (
            <span key={i} className="wave-bar w-1.5 origin-bottom rounded-full bg-amber-500" style={{ height: `${h * 100}%`, animation: `wave ${0.9 + (i % 4) * 0.2}s ease-in-out ${i * 0.07}s infinite` }} />
          ))}
        </div>
        <p className="text-[11px] leading-snug text-muted-foreground">“Kitanda 12, BP 92 over 58, pulse 118, sats 91. Tumetumia glavu 6, sindano 4.”</p>
      </div>
      <div className="mt-2.5 rounded-2xl border bg-card p-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold">Bed 12 · Female Medical</span>
          <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">Score 8</span>
        </div>
        <p className="mt-1 text-[11px] font-medium text-red-700">Call a doctor now</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[10px]">
          {[["BP", "92/58"], ["Pulse", "118"], ["SpO₂", "91%"]].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-muted py-1.5"><div className="text-muted-foreground">{k}</div><div className="text-xs font-bold">{v}</div></div>
          ))}
        </div>
        <div className="mt-2 flex gap-1.5 text-[10px]">
          <span className="rounded-full bg-accent px-2 py-1 font-medium text-accent-foreground">Gloves × 6</span>
          <span className="rounded-full bg-accent px-2 py-1 font-medium text-accent-foreground">Syringes × 4</span>
        </div>
        <div className="mt-2.5 rounded-xl bg-primary py-2 text-center text-xs font-semibold text-primary-foreground">Approve and save</div>
      </div>
    </div>
  )
}

export function Landing({ onSignIn, onStart }: { onSignIn: () => void; onStart: () => void }) {
  return (
    <div className="min-h-svh bg-background">
      <div className="shuka h-1.5 w-full" aria-hidden />
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
          <a href="#how" className="hover:text-foreground">How it works</a>
          <a href="#setup" className="hover:text-foreground">Set up</a>
          <a href="#roles" className="hover:text-foreground">Who it's for</a>
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onSignIn}>Sign in</Button>
          <Button onClick={onStart} className="rounded-full">Create account</Button>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-16 md:grid-cols-[1.1fr_0.9fr] md:pt-14">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
            <span className="size-1.5 rounded-full bg-kenya" /> Made in Nairobi, for Kenyan wards
          </span>
          <h1 className="mt-5 text-4xl leading-[1.05] font-extrabold tracking-tight text-primary sm:text-6xl">
            Sema. Kagua.<br /><span className="text-amber-700">Hifadhi.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Nurses speak their ward notes in English or Kiswahili. HatuaCare fills in the patient record, flags the patients who are getting worse, and shows which ward is running out of supplies.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button size="lg" className="h-12 rounded-full px-6 text-base" onClick={onStart}>Set up my ward, free <ArrowRight /></Button>
            <Button size="lg" variant="outline" className="h-12 rounded-full bg-card px-6 text-base" onClick={onSignIn}>I already have an account</Button>
          </div>
          <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-foreground/80">
            <li className="flex items-center gap-2"><WifiOff className="size-4 text-amber-700" /> Works with no internet</li>
            <li className="flex items-center gap-2"><Sheet className="size-4 text-amber-700" /> Your own Google Sheet</li>
            <li className="flex items-center gap-2"><Smartphone className="size-4 text-amber-700" /> Installs on any phone</li>
          </ul>
        </div>
        <PhoneMock />
      </section>

      <section className="border-y bg-card">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-center sm:grid-cols-3">
          {[["4 of 7", "nurses we asked spend 2+ hours a day on paperwork", "our survey, Machakos 2026"], ["3 taps", "from a spoken note to a saved record", "speak · check · approve"], ["KSh", "stock value, waste and carbon shown for every ward", "no guessing"]].map(([a, b, c]) => (
            <div key={a}><div className="text-3xl font-extrabold text-primary">{a}</div><div className="mt-1 text-sm font-medium">{b}</div><div className="text-xs text-muted-foreground">{c}</div></div>
          ))}
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-3xl font-extrabold tracking-tight text-primary">Three steps a nurse already understands</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="rounded-3xl border bg-card p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><s.icon className="size-5" /></span>
                <span className="text-sm font-bold text-amber-700">Step {s.n}</span>
              </div>
              <h3 className="mt-4 text-xl font-bold">{s.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="setup" className="bg-primary text-primary-foreground">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-3xl font-extrabold tracking-tight">Set up your facility in about ten minutes</h2>
          <p className="mt-2 max-w-2xl text-primary-foreground/80">A guided Setup tab takes you through it one step at a time. Nothing to install, and you can stop and come back.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {setup.map((s, i) => (
              <div key={s.title} className="rounded-3xl bg-white/10 p-5 ring-1 ring-white/15">
                <div className="flex items-center justify-between"><s.icon className="size-6 text-amber-300" /><span className="text-xs font-bold text-amber-300">{i + 1} of 4</span></div>
                <h3 className="mt-4 font-bold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-primary-foreground/80">{s.text}</p>
              </div>
            ))}
          </div>
          <Button size="lg" onClick={onStart} className="mt-8 h-12 rounded-full bg-amber-400 px-6 text-base text-primary hover:bg-amber-300">Start the setup <ArrowRight /></Button>
        </div>
      </section>

      <section id="roles" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-3xl font-extrabold tracking-tight text-primary">One workspace, four kinds of people</h2>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {roles.map((r) => (
            <div key={r.who} className="rounded-3xl border bg-card p-6">
              <r.icon className="size-6 text-amber-700" />
              <h3 className="mt-3 font-bold">{r.who}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{r.gets}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-4 rounded-3xl border bg-secondary p-6">
          <Boxes className="size-8 text-primary" />
          <p className="min-w-60 flex-1 text-sm text-secondary-foreground">Every facility has its own workspace and its own Google Sheet. Each patient gets a name and a unique Patient ID on her notes. Names stay in the facility's own sheet and are never sent to an AI service.</p>
          <Button onClick={onStart} className="rounded-full">Create account</Button>
        </div>
      </section>

      <footer className="border-t bg-card">
        <div className="shuka h-1.5 w-full" aria-hidden />
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-foreground">
          <Logo />
          <p>Built by Naomi Kwamboka in Nairobi · Open source (Apache-2.0)</p>
        </div>
      </footer>
    </div>
  )
}
