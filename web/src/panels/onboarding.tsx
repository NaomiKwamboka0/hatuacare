import { useEffect, useState } from "react"
import { toast } from "sonner"
import { BedDouble, Building2, Check, ClipboardCopy, Download, ExternalLink, Mic, Plus, Sheet, Trash2, Users } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"
import { onboardGet, onboardPost, type Onboard, type Ward } from "@/lib/onboard"

const STEPS = [
  { id: "facility", icon: Building2, title: "Your facility" },
  { id: "wards", icon: BedDouble, title: "Wards and beds" },
  { id: "sheet", icon: Sheet, title: "Google Sheet" },
  { id: "team", icon: Users, title: "Your team" },
  { id: "note", icon: Mic, title: "First note" },
] as const
type Id = (typeof STEPS)[number]["id"]

const PRESETS = ["Maternity", "Labour ward", "Female Medical", "Male Medical", "Paediatrics", "Surgical", "Casualty", "Theatre", "ICU", "Outpatient", "Pharmacy", "Store"]

async function copy(text: string, what: string) {
  try { await navigator.clipboard.writeText(text); toast.success(`${what} copied`) } catch { toast.error("Couldn't copy. Select the text and copy it by hand.") }
}

function Sub({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{n}</span>
      <div className="min-w-0 flex-1 space-y-2 pb-1">
        <p className="font-semibold">{title}</p>
        <div className="space-y-2 text-sm text-muted-foreground">{children}</div>
      </div>
    </li>
  )
}

export function OnboardingPanel({ onGo, onChanged }: { onGo: (tab: string) => void; onChanged: () => void }) {
  const [d, setD] = useState<Onboard | null>(null)
  const [active, setActive] = useState<Id>("facility")
  const [busy, setBusy] = useState(false)
  const load = async () => { const x = await onboardGet(); setD(x); return x }
  useEffect(() => {
    void load().then((x) => {
      const first = STEPS.find((s) => !x.steps?.[s.id])
      if (first) setActive(first.id)
    })
  }, [])

  if (!d) return <div className="flex justify-center py-16"><Spinner /></div>
  if (d.legacy) return (
    <div className="rounded-3xl border bg-card p-6">
      <h2 className="text-lg font-bold">This workspace is managed by the admin</h2>
      <p className="mt-1 text-sm text-muted-foreground">It is already connected to its Google Sheet. To set up a separate facility, sign out and choose Create account.</p>
    </div>
  )
  const mine = d.mine !== false
  const done = (id: string) => Boolean(d.steps?.[id])
  const count = STEPS.filter((s) => done(s.id)).length
  const save = async (step: string, body: unknown = {}, ok = "Saved") => {
    setBusy(true)
    try {
      const r = await onboardPost(step, body)
      if ((r as { ok?: boolean }).ok === false || (r as { detail?: string }).detail) { toast.error((r as { message?: string; detail?: string }).message || (r as { detail?: string }).detail || "That didn't work"); return false }
      await load(); onChanged(); if (ok) toast.success(ok); return true
    } finally { setBusy(false) }
  }
  const next = (id: Id) => { const i = STEPS.findIndex((s) => s.id === id); if (STEPS[i + 1]) setActive(STEPS[i + 1].id) }

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border bg-primary p-5 text-primary-foreground">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight">Karibu{d.facility ? `, ${d.facility}` : ""}</h2>
            <p className="text-sm text-primary-foreground/80">{count === STEPS.length ? "Everything is set up. You can come back here any time." : "Five short steps. Stop whenever you like, your progress is saved."}</p>
          </div>
          <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">{count} of {STEPS.length} done</span>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${(count / STEPS.length) * 100}%` }} /></div>
      </div>
      {!mine && <p className="rounded-2xl bg-accent p-3 text-sm text-accent-foreground">The person who set up {d.facility} manages these steps. You can see them here.</p>}

      <div className="grid gap-5 md:grid-cols-[13rem_1fr]">
        <ol className="flex gap-2 overflow-x-auto md:flex-col">
          {STEPS.map((s, i) => (
            <li key={s.id}>
              <button onClick={() => setActive(s.id)} className={cn("flex min-h-12 w-full min-w-max items-center gap-3 rounded-2xl border px-3 py-2.5 text-left text-sm font-semibold transition", active === s.id ? "border-primary bg-card shadow-sm" : "bg-card/60 hover:bg-card")}>
                <span className={cn("flex size-7 items-center justify-center rounded-full text-xs font-bold", done(s.id) ? "bg-amber-500 text-white" : "bg-secondary text-secondary-foreground")}>
                  {done(s.id) ? <Check className="size-4" /> : i + 1}
                </span>
                {s.title}
              </button>
            </li>
          ))}
        </ol>

        <div className="rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
          {active === "facility" && <FacilityStep d={d} mine={mine} busy={busy} onSave={async (b) => { if (await save("facility", b, "Facility saved")) next("facility") }} />}
          {active === "wards" && <WardsStep d={d} mine={mine} busy={busy} onSave={async (w) => { if (await save("wards", { wards: w }, "Wards saved")) next("wards") }}
            onSample={(on) => save("sample", { on }, on ? "Example ward data loaded, so you can look around" : "Example data removed")} />}
          {active === "sheet" && <SheetStep d={d} mine={mine} busy={busy} save={save} onDone={() => next("sheet")} />}
          {active === "team" && <TeamStep d={d} mine={mine} busy={busy} save={save} onDone={() => next("team")} />}
          {active === "note" && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold">Record your first note</h3>
              <p className="text-sm text-muted-foreground">Open Record, press the microphone and say something like:</p>
              <p className="rounded-2xl bg-secondary p-4 text-sm font-medium text-secondary-foreground">“Kitanda 3, IP 20488, BP 120 over 80, pulse 82, temp 36.8, tumetumia glavu 6 na sindano 4.”</p>
              <p className="text-sm text-muted-foreground">Never say the patient's name. Check the rows, then tap Approve. {done("note") ? "You have already saved a note. Well done." : "This step ticks itself when your first note is saved."}</p>
              <Button className="rounded-full" onClick={() => onGo("record")}><Mic /> Open Record</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function FacilityStep({ d, mine, busy, onSave }: { d: Onboard; mine: boolean; busy: boolean; onSave: (b: object) => void }) {
  const [f, setF] = useState({ facility: d.facility || "", county: d.county || "", level: d.level || "" })
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave(f) }}>
      <h3 className="text-lg font-bold">Your facility</h3>
      <p className="text-sm text-muted-foreground">This is what your nurses see at the top of the app.</p>
      <label className="block text-sm font-medium">Hospital or clinic<Input disabled={!mine} className="mt-1 h-11" value={f.facility} onChange={(e) => setF({ ...f, facility: e.target.value })} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium">County
          <NativeSelect disabled={!mine} className="mt-1 h-11 w-full" value={f.county} onChange={(e) => setF({ ...f, county: e.target.value })}>
            <option value="">Choose…</option>{(d.counties ?? []).map((c) => <option key={c}>{c}</option>)}
          </NativeSelect></label>
        <label className="block text-sm font-medium">Facility level
          <NativeSelect disabled={!mine} className="mt-1 h-11 w-full" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>
            <option value="">Choose…</option>{(d.levels ?? []).map((c) => <option key={c}>{c}</option>)}
          </NativeSelect></label>
      </div>
      {mine && <Button disabled={busy || f.facility.trim().length < 2} className="rounded-full">{busy && <Spinner />} Save and continue</Button>}
    </form>
  )
}

function WardsStep({ d, mine, busy, onSave, onSample }: { d: Onboard; mine: boolean; busy: boolean; onSave: (w: Ward[]) => void; onSample: (on: boolean) => void }) {
  const [wards, setWards] = useState<Ward[]>(d.wards ?? [])
  const [custom, setCustom] = useState("")
  const has = (n: string) => wards.some((w) => w.name.toLowerCase() === n.toLowerCase())
  const toggle = (n: string) => setWards(has(n) ? wards.filter((w) => w.name.toLowerCase() !== n.toLowerCase()) : [...wards, { name: n, beds: 20 }])
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-bold">Wards and beds</h3>
      <p className="text-sm text-muted-foreground">Tap the wards you have. Nurses will pick from this list when they record a note, and stock is counted per ward.</p>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p} disabled={!mine} onClick={() => toggle(p)} className={cn("min-h-11 rounded-full border px-4 py-2 text-sm font-medium transition", has(p) ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
            {has(p) && <Check className="mr-1 inline size-3.5" />}{p}
          </button>
        ))}
      </div>
      {mine && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = custom.trim(); if (n && !has(n)) setWards([...wards, { name: n, beds: 20 }]); setCustom("") }}>
          <Input className="h-10" placeholder="Another ward, e.g. Newborn unit" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <Button type="submit" variant="outline"><Plus /> Add</Button>
        </form>
      )}
      {wards.length > 0 && (
        <ul className="divide-y rounded-2xl border">
          {wards.map((w, i) => (
            <li key={w.name} className="flex items-center gap-3 px-3 py-2">
              <span className="flex-1 text-sm font-medium">{w.name}</span>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">Beds
                <Input disabled={!mine} type="number" min={0} max={500} className="h-9 w-20" value={w.beds} onChange={(e) => setWards(wards.map((x, j) => (j === i ? { ...x, beds: Number(e.target.value) } : x)))} />
              </label>
              {mine && <button aria-label={`Remove ${w.name}`} onClick={() => setWards(wards.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-red-600"><Trash2 className="size-4" /></button>}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {mine && <Button disabled={busy || wards.length === 0} className="rounded-full" onClick={() => onSave(wards)}>{busy && <Spinner />} Save and continue</Button>}
        {mine && (
          <button className="text-sm font-medium text-primary hover:underline" onClick={() => onSample(!d.sample)}>
            {d.sample ? "Remove the example ward data" : "Just looking? Load example ward data"}
          </button>
        )}
      </div>
    </div>
  )
}

function SheetStep({ d, mine, busy, save, onDone }: { d: Onboard; mine: boolean; busy: boolean; save: (s: string, b?: unknown, ok?: string) => Promise<boolean>; onDone: () => void }) {
  const [link, setLink] = useState("")
  const [secret, setSecret] = useState("")
  const [sheetUrl, setSheetUrl] = useState("")
  const [res, setRes] = useState<{ ok: boolean; message?: string; tabs?: string[] } | null>(null)
  const [testing, setTesting] = useState(false)
  const test = async () => { setTesting(true); setRes(null); try { setRes(await onboardPost("sheet-test", { link, secret }) as never) } finally { setTesting(false) } }
  const copyCode = async () => { const t = await fetch("/Code.gs").then((r) => r.text()); await copy(t, "The script") }

  if (d.sheet_connected) return (
    <div className="space-y-4">
      <h3 className="text-lg font-bold">Google Sheet connected</h3>
      <p className="flex items-center gap-2 rounded-2xl bg-secondary p-4 text-sm font-medium text-secondary-foreground"><Check className="size-5 text-amber-700" /> Every note your nurses approve is saved in your own sheet.</p>
      <div className="flex flex-wrap gap-3">
        {d.sheet_url && <Button variant="outline" className="rounded-full" asChild><a href={d.sheet_url} target="_blank" rel="noreferrer"><ExternalLink /> Open my sheet</a></Button>}
        <Button className="rounded-full" onClick={onDone}>Continue</Button>
      </div>
    </div>
  )
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold">Connect your own Google Sheet</h3>
        <p className="text-sm text-muted-foreground">About 5 minutes. You do this once. Your data stays in your Google account, not ours.</p>
      </div>
      <ol className="space-y-4">
        <Sub n={1} title="Get the HatuaCare starter sheet">
          <p>It has the Patients, Supplies and Items tabs ready.</p>
          <Button asChild variant="outline" size="sm" className="rounded-full"><a href="/HatuaCare_starter_sheet.xlsx" download><Download /> Download starter sheet</a></Button>
          <p>Then open <b>drive.google.com</b> → <b>New</b> → <b>File upload</b>, choose the file, double-click it, and choose <b>Open with Google Sheets</b>. Save it as Google Sheets (File → Save as Google Sheets).</p>
        </Sub>
        <Sub n={2} title="Add the HatuaCare script">
          <p>In your sheet choose <b>Extensions → Apps Script</b>. Delete what is there, paste the script, and press the save icon.</p>
          <Button variant="outline" size="sm" className="rounded-full" onClick={copyCode}><ClipboardCopy /> Copy the script</Button>
        </Sub>
        <Sub n={3} title="Run setup once">
          <p>In the toolbar pick <b>setup</b> next to Run, press <b>Run</b>, and allow access when Google asks. This makes your secret and the Users tab. Then pick <b>selfTest</b> and Run: it should end with “All checks passed”.</p>
        </Sub>
        <Sub n={4} title="Publish it as a web app">
          <p>Press <b>Deploy → New deployment</b>. Click the gear and choose <b>Web app</b>. Set <b>Execute as: Me</b> and <b>Who has access: Anyone</b>. Press Deploy and copy the link that ends in <b>/exec</b>.</p>
        </Sub>
        <Sub n={5} title="Copy your secret">
          <p>Open <b>Project Settings</b> (the gear on the left). Under <b>Script properties</b> copy the value of <b>HATUA_SECRET</b>. Keep it private: anyone with it can read your sheet.</p>
        </Sub>
        <Sub n={6} title="Paste both here and test">
          <label className="block text-sm font-medium text-foreground">Web app link<Input className="mt-1 h-11 font-mono text-xs" placeholder="https://script.google.com/macros/s/…/exec" value={link} onChange={(e) => { setLink(e.target.value); setRes(null) }} /></label>
          <label className="block text-sm font-medium text-foreground">Secret<Input className="mt-1 h-11 font-mono text-xs" type="password" autoComplete="off" placeholder="HATUA_SECRET" value={secret} onChange={(e) => { setSecret(e.target.value); setRes(null) }} /></label>
          <label className="block text-sm font-medium text-foreground">Link to the sheet itself <span className="font-normal text-muted-foreground">(optional, so you can open it from the app)</span><Input className="mt-1 h-11 text-xs" placeholder="https://docs.google.com/spreadsheets/d/…" value={sheetUrl} onChange={(e) => setSheetUrl(e.target.value)} /></label>
          {res && <p className={cn("rounded-xl p-3 text-sm font-medium", res.ok ? "bg-secondary text-secondary-foreground" : "bg-red-50 text-red-700")}>{res.ok ? `Connected. Found the tabs: ${res.tabs?.join(", ")}.` : res.message}</p>}
          {mine && (
            <div className="flex flex-wrap gap-2 pt-1">
              <Button variant="outline" className="rounded-full" disabled={testing || !link || !secret} onClick={test}>{testing && <Spinner />} Test connection</Button>
              <Button className="rounded-full" disabled={busy || !res?.ok} onClick={async () => { if (await save("sheet", { link, secret, sheet_url: sheetUrl }, "Google Sheet connected")) onDone() }}>Save connection</Button>
            </div>
          )}
        </Sub>
      </ol>
      {mine && (
        <div className="rounded-2xl border border-dashed p-4 text-sm">
          <p className="font-medium">Not ready yet?</p>
          <p className="text-muted-foreground">You can start now. Notes are saved in HatuaCare and you can connect your sheet later.</p>
          <Button variant="outline" size="sm" className="mt-2 rounded-full" onClick={async () => { if (await save("sheet-skip", {}, "Saving in HatuaCare for now")) onDone() }}>Skip for now</Button>
        </div>
      )}
    </div>
  )
}

function TeamStep({ d, mine, busy, save, onDone }: { d: Onboard; mine: boolean; busy: boolean; save: (s: string, b?: unknown, ok?: string) => Promise<boolean>; onDone: () => void }) {
  const [rows, setRows] = useState([{ name: "", email: "", role: "Nurse" }])
  const roles = d.roles ?? ["Nurse"]
  const valid = rows.filter((r) => /^\S+@\S+\.\S+$/.test(r.email.trim()))
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-bold">Invite your team</h3>
      <p className="text-sm text-muted-foreground">Type each nurse's email. They sign in with a code sent to that email, so there is no password to forget.</p>
      {(d.staff?.length ?? 0) > 0 && (
        <ul className="divide-y rounded-2xl border text-sm">{d.staff!.map((s) => <li key={s.email} className="flex justify-between px-3 py-2"><span className="font-medium">{s.name || s.email}</span><span className="text-muted-foreground">{s.role} · {s.email}</span></li>)}</ul>
      )}
      {mine && (
        <>
          {rows.map((r, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1.2fr_9rem_auto]">
              <Input className="h-10" placeholder="Name" value={r.name} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <Input className="h-10" type="email" placeholder="Email" value={r.email} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, email: e.target.value } : x)))} />
              <NativeSelect className="h-10 w-full" value={r.role} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)))}>{roles.map((x) => <option key={x}>{x}</option>)}</NativeSelect>
              <button aria-label="Remove" className="text-muted-foreground hover:text-red-600" onClick={() => setRows(rows.length > 1 ? rows.filter((_, j) => j !== i) : rows)}><Trash2 className="size-4" /></button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="rounded-full" onClick={() => setRows([...rows, { name: "", email: "", role: "Nurse" }])}><Plus /> Add another</Button>
            <Button className="rounded-full" disabled={busy || valid.length === 0} onClick={async () => { if (await save("team", { people: valid }, `${valid.length} invited. They can sign in now`)) { setRows([{ name: "", email: "", role: "Nurse" }]); onDone() } }}>{busy && <Spinner />} Invite {valid.length || ""}</Button>
            <Button variant="ghost" className="rounded-full" onClick={async () => { if (await save("skip", { step: "team" }, "")) onDone() }}>Skip for now</Button>
          </div>
        </>
      )}
    </div>
  )
}
