import { useCallback, useEffect, useMemo, useState } from "react"
import { AlertTriangle, ArrowLeft, Mic, MicOff, PencilLine, Plus, RefreshCw, Search, ShieldAlert, UserRound } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { useVoice } from "@/hooks/use-voice"
import { kardexApi, type KardexData, type KRow } from "@/lib/api"

type View = { kind: "list" } | { kind: "patient"; id: string } | { kind: "edit"; id?: string }

/** The Kardex: one card per patient, and signed shift notes under it. Nothing is ever overwritten. */
export function KardexPanel({ active, wards }: { active: boolean; wards?: string[] }) {
  const [data, setData] = useState<KardexData | null>(null)
  const [view, setView] = useState<View>({ kind: "list" })
  const load = useCallback(async () => { try { setData(await kardexApi.load()) } catch (e) { toast.error(`Couldn't load the Kardex. ${msg(e)}`) } }, [])
  useEffect(() => { if (active) void load() }, [active, load])

  if (!data) return <p className="text-sm text-muted-foreground">Loading the Kardex…</p>
  const patient = view.kind !== "list" && view.id ? data.patients.find((p) => p["Patient ID"] === view.id) : undefined

  if (view.kind === "edit")
    return <PatientForm data={data} wards={wards} patient={patient} onCancel={() => setView(patient ? { kind: "patient", id: patient["Patient ID"] } : { kind: "list" })}
      onSaved={async (p) => { await load(); setView({ kind: "patient", id: p["Patient ID"] }) }} />
  if (view.kind === "patient" && patient)
    return <PatientCard data={data} patient={patient} onBack={() => setView({ kind: "list" })} onEdit={() => setView({ kind: "edit", id: patient["Patient ID"] })} onSaved={load} />
  return <PatientList data={data} onOpen={(id) => setView({ kind: "patient", id })} onAdd={() => setView({ kind: "edit" })} onRefresh={load} />
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e))
const noteCount = (data: KardexData, id: string) => data.notes.filter((n) => n["Patient ID"] === id)

function PatientList({ data, onOpen, onAdd, onRefresh }: { data: KardexData; onOpen: (id: string) => void; onAdd: () => void; onRefresh: () => void }) {
  const [q, setQ] = useState("")
  const [showAll, setShowAll] = useState(false)
  const list = data.patients.filter((p) => (showAll || p.Status === "Admitted") &&
    [p["Patient name"], p["Patient ID"], p["IP No."], p.Ward, p.Bed].join(" ").toLowerCase().includes(q.toLowerCase()))
  const wards = [...new Set(list.map((p) => p.Ward))]
  return (
    <Card>
      <CardHeader>
        <CardTitle>Kardex</CardTitle>
        <CardDescription>{data.shift.shift} shift, {data.shift.date}. Tap a patient to read their card and write the shift note: three questions. <a className="underline" href="https://github.com/NaomiKwamboka0/kardex" target="_blank" rel="noreferrer">About KARDEX</a></CardDescription>
        <CardAction className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onRefresh}><RefreshCw /> <span className="hidden sm:inline">Refresh</span></Button>
          <Button size="sm" onClick={onAdd}><Plus /> Add patient</Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Name, Patient ID, IP number or bed" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <label className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground">
            <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Gone home too
          </label>
        </div>
        {list.length === 0 && <p className="text-sm text-muted-foreground">No patients yet. Press <b>Add patient</b> to start.</p>}
        {wards.map((w) => (
          <div key={w} className="space-y-2">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{w}</p>
            {list.filter((p) => p.Ward === w).map((p) => {
              const notes = noteCount(data, p["Patient ID"])
              const thisShift = notes.some((n) => n["Shift date"] === data.shift.date && n.Shift === data.shift.shift)
              const last = notes[0]
              const unstable = last?.Condition === "Unstable"
              return (
                <button key={p["Patient ID"]} onClick={() => onOpen(p["Patient ID"])}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left hover:bg-muted ${unstable ? "border-destructive/50 bg-destructive/5" : ""}`}>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{p.Bed ? `Bed ${p.Bed} · ` : ""}{p["Patient name"]}</p>
                    <p className="truncate text-xs text-muted-foreground">{p["Patient ID"]} · {p.Age} {p.Sex?.[0]} · {p.Diagnosis}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {p.Status !== "Admitted" ? <Badge variant="outline">{p.Status}</Badge>
                      : thisShift ? <Badge variant="secondary">Note done</Badge> : <Badge variant="outline">Note due</Badge>}
                    {p.Allergies && p.Allergies !== data.options.no_allergies && <Badge variant="destructive"><ShieldAlert /> Allergy</Badge>}
                  </div>
                </button>
              )
            })}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function PatientForm({ data, wards, patient, onCancel, onSaved }: { data: KardexData; wards?: string[]; patient?: KRow; onCancel: () => void; onSaved: (p: KRow) => void }) {
  const o = data.options
  const [f, setF] = useState<Record<string, string>>(() => ({
    name: patient?.["Patient name"] || "", age: patient?.Age || "", sex: patient?.Sex || "", ward: patient?.Ward || wards?.[0] || "",
    bed: patient?.Bed || "", ip: patient?.["IP No."] || "", admitted: patient?.Admitted || "", diagnosis: patient?.Diagnosis || "",
    allergies: patient?.Allergies || "", diet: patient?.Diet || "", activity: patient?.Activity || "", resus: patient?.["Resus status"] || "",
    kin_phone: patient?.["Next of kin phone"] || "", status: patient?.Status || "Admitted", patient_id: patient?.["Patient ID"] || "",
  }))
  const [flags, setFlags] = useState<string[]>(() => (patient?.["Safety flags"] || "").split(",").map((s) => s.trim()).filter(Boolean))
  const [saving, setSaving] = useState(false)
  const set = (k: string) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const wardList = [...new Set([...(wards || []), ...data.patients.map((p) => p.Ward), f.ward].filter(Boolean))]

  const save = async () => {
    setSaving(true)
    try {
      const r = await kardexApi.savePatient({ ...f, flags })
      toast.success(patient ? "Kardex card updated" : `Patient added. Patient ID ${r.patient["Patient ID"]}`)
      onSaved(r.patient)
    } catch (e) { toast.error(msg(e)) } finally { setSaving(false) }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{patient ? "Update Kardex card" : "Add a patient"}</CardTitle>
        <CardDescription>{patient ? `${patient["Patient ID"]}. The old details stay in the sheet; this adds the new ones.` : "Boxes marked * are needed. Use made-up names in the demo."}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name *"><Input value={f.name} onChange={set("name")} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Age *"><Input value={f.age} onChange={set("age")} inputMode="numeric" placeholder="27 or 3 months" /></Field>
            <Field label="Sex *">
              <NativeSelect className="w-full" value={f.sex} onChange={set("sex")}>
                <NativeSelectOption value="">Choose</NativeSelectOption>
                {o.sexes.map((s) => <NativeSelectOption key={s} value={s}>{s}</NativeSelectOption>)}
              </NativeSelect>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Ward *">
              <Input list="kardex-wards" value={f.ward} onChange={set("ward")} />
              <datalist id="kardex-wards">{wardList.map((w) => <option key={w} value={w} />)}</datalist>
            </Field>
            <Field label="Bed"><Input value={f.bed} onChange={set("bed")} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="IP number"><Input value={f.ip} onChange={set("ip")} /></Field>
            <Field label="Admitted"><Input type="date" value={f.admitted} onChange={set("admitted")} /></Field>
          </div>
        </div>
        <Field label="Diagnosis *"><Input value={f.diagnosis} onChange={set("diagnosis")} /></Field>
        <Field label="Allergies *" hint="Never leave this empty. If she has none, press the button.">
          <div className="flex gap-2">
            <Input value={f.allergies} onChange={set("allergies")} placeholder="e.g. Penicillin (rash)" />
            <Button type="button" variant="outline" onClick={() => setF((x) => ({ ...x, allergies: o.no_allergies }))}>None known</Button>
          </div>
        </Field>
        <Field label="Safety">
          <div className="flex flex-wrap gap-2">
            {o.flags.map((fl) => {
              const on = flags.includes(fl)
              return (
                <button type="button" key={fl} onClick={() => setFlags((x) => (on ? x.filter((y) => y !== fl) : [...x, fl]))}
                  className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>{fl}</button>
              )
            })}
          </div>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Diet"><Input value={f.diet} onChange={set("diet")} placeholder="Normal, diabetic, soft…" /></Field>
          <Field label="Activity"><Input value={f.activity} onChange={set("activity")} placeholder="Bed rest, walks with help…" /></Field>
          <Field label="Resuscitation status"><Input value={f.resus} onChange={set("resus")} placeholder="As written by the doctor" /></Field>
          <Field label="Next of kin phone"><Input value={f.kin_phone} onChange={set("kin_phone")} inputMode="tel" /></Field>
        </div>
        {patient && (
          <Field label="Status">
            <NativeSelect className="w-full" value={f.status} onChange={set("status")}>
              {o.statuses.map((s) => <NativeSelectOption key={s} value={s}>{s}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? "Saving…" : patient ? "Save changes" : "Add patient"}</Button>
        </div>
      </CardContent>
    </Card>
  )
}

function PatientCard({ data, patient: p, onBack, onEdit, onSaved }: { data: KardexData; patient: KRow; onBack: () => void; onEdit: () => void; onSaved: () => Promise<void> }) {
  const notes = useMemo(() => noteCount(data, p["Patient ID"]), [data, p])
  const [correcting, setCorrecting] = useState<KRow | null>(null)
  const allergy = p.Allergies && p.Allergies !== data.options.no_allergies
  const facts: [string, string][] = ([["Age / sex", `${p.Age} · ${p.Sex}`], ["Ward / bed", `${p.Ward}${p.Bed ? ` · Bed ${p.Bed}` : ""}`], ["IP number", p["IP No."]],
    ["Admitted", p.Admitted], ["Diet", p.Diet], ["Activity", p.Activity], ["Resuscitation", p["Resus status"]], ["Next of kin", p["Next of kin phone"]]] as [string, string][]).filter(([, v]) => v)
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft /> All patients</Button>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><UserRound className="size-5 text-primary" /> {p["Patient name"]}</CardTitle>
          <CardDescription>{p["Patient ID"]} · {p.Diagnosis}{p.Status !== "Admitted" ? ` · ${p.Status}` : ""}</CardDescription>
          <CardAction><Button variant="outline" size="sm" onClick={onEdit}><PencilLine /> Update</Button></CardAction>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className={`flex items-center gap-2 rounded-lg p-2.5 text-sm font-medium ${allergy ? "bg-destructive/10 text-destructive" : "bg-muted"}`}>
            <ShieldAlert className="size-4 shrink-0" /> Allergies: {p.Allergies}
          </div>
          {p["Safety flags"] && <div className="flex flex-wrap gap-1.5">{p["Safety flags"].split(",").map((f) => <Badge key={f} variant="secondary"><AlertTriangle /> {f.trim()}</Badge>)}</div>}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
            {facts.map(([k, v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
          </dl>
          <p className="text-xs text-muted-foreground">Card updated {p.Updated} by {p["Updated by"]}</p>
        </CardContent>
      </Card>

      {p.Status === "Admitted" && <NoteForm key={correcting?.["Note ID"] || "new"} data={data} patient={p} correcting={correcting}
        onCancelCorrect={() => setCorrecting(null)} onSaved={async () => { setCorrecting(null); await onSaved() }} />}

      <Card>
        <CardHeader>
          <CardTitle>Shift notes</CardTitle>
          <CardDescription>Newest first. Notes can't be changed; a mistake is fixed with a correction note.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {notes.length === 0 && <p className="text-sm text-muted-foreground">No notes yet.</p>}
          {notes.map((n) => (
            <div key={n["Note ID"]} className={`rounded-lg border p-3 text-sm ${n.Condition === "Unstable" ? "border-destructive/50" : ""}`}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{n.Shift} shift · {n["Shift date"]}</p>
                <div className="flex flex-wrap gap-1.5">
                  {n.Condition && <Badge variant={n.Condition === "Unstable" ? "destructive" : n.Condition === "Watch closely" ? "default" : "secondary"}>{n.Condition}</Badge>}
                  {n["Late entry"] === "Yes" && <Badge variant="outline">Late entry</Badge>}
                  {n["Corrects note"] && <Badge variant="outline">Corrects {n["Corrects note"]}</Badge>}
                </div>
              </div>
              <dl className="grid grid-cols-[7.5rem_1fr] gap-x-2 gap-y-1">
                {([["Found", n.Found], ["Did", n["Did and response"]], ["Next nurse", n["Next nurse"]], ["Vitals", n.Vitals]] as [string, string][])
                  .filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
              </dl>
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">{n["Note ID"]} · {n.Time} · {n["Written by"]}{n.Role ? ` (${n.Role})` : ""}</p>
                {p.Status === "Admitted" && <Button variant="ghost" size="sm" onClick={() => { setCorrecting(n); window.scrollTo({ top: 0, behavior: "smooth" }) }}>Correct</Button>}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

const PARTS: { k: string; label: string; hint: string }[] = [
  { k: "found", label: "1. What did you find? *", hint: "How she is, what she says, what you measured." },
  { k: "did", label: "2. What did you do, and how did she respond? *", hint: "Drugs given as charted, dressings, who you called, and how she was after." },
  { k: "next", label: "3. What must the next nurse do? *", hint: "What to do or watch for, and when to call the doctor." },
]

function NoteForm({ data, patient, correcting, onCancelCorrect, onSaved }: { data: KardexData; patient: KRow; correcting: KRow | null; onCancelCorrect: () => void; onSaved: () => Promise<void> }) {
  const [f, setF] = useState<Record<string, string>>((): Record<string, string> => correcting
    ? { found: correcting.Found, did: correcting["Did and response"], next: correcting["Next nurse"], vitals: correcting.Vitals, condition: correcting.Condition,
        shift_date: correcting["Shift date"], shift: correcting.Shift }
    : { shift_date: data.shift.date, shift: data.shift.shift, condition: "" })
  const [saving, setSaving] = useState(false)
  const [listening, setListening] = useState("")
  const voice = useVoice()
  const late = f.shift_date !== data.shift.date || f.shift !== data.shift.shift

  const speak = (k: string) => {
    if (listening) { voice.stopBrowserSpeech(); const was = listening; setListening(""); if (was === k) return }
    const base = f[k] || ""
    const ok = voice.browserSpeech("", (t) => setF((x) => ({ ...x, [k]: `${base} ${t}`.trim() })))
    if (!ok) return toast.error("This browser has no voice typing. Use the microphone on your phone keyboard instead.")
    setListening(k)
  }
  const save = async () => {
    voice.stopBrowserSpeech(); setListening("")
    setSaving(true)
    try {
      const r = await kardexApi.saveNote({ ...f, patient_id: patient["Patient ID"], corrects: correcting?.["Note ID"] || "" })
      toast.success(`Note saved and signed (${r.note["Note ID"]})`)
      setF({ shift_date: data.shift.date, shift: data.shift.shift, condition: "" })
      await onSaved()
    } catch (e) { toast.error(msg(e)) } finally { setSaving(false) }
  }

  return (
    <Card className={correcting ? "border-primary" : ""}>
      <CardHeader>
        <CardTitle>{correcting ? `Correct note ${correcting["Note ID"]}` : "Write the shift note"}</CardTitle>
        <CardDescription>{correcting ? "Fix what was wrong. The old note stays, marked as corrected by this one." : "Tap the microphone to speak a box, then read it before you save. Your name and the time are added for you."}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="Shift date"><Input type="date" value={f.shift_date} onChange={(e) => setF((x) => ({ ...x, shift_date: e.target.value }))} /></Field>
          <Field label="Shift">
            <NativeSelect className="w-full" value={f.shift} onChange={(e) => setF((x) => ({ ...x, shift: e.target.value }))}>
              {data.options.shifts.map((s) => <NativeSelectOption key={s} value={s}>{s}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
          <Field label="Condition">
            <NativeSelect className="w-full" value={f.condition} onChange={(e) => setF((x) => ({ ...x, condition: e.target.value }))}>
              <NativeSelectOption value="">Choose</NativeSelectOption>
              {data.options.conditions.map((s) => <NativeSelectOption key={s} value={s}>{s}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
        </div>
        {late && <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900">This is for a shift that isn't the current one, so it will be marked <b>Late entry</b> with the real time it was written.</p>}
        {PARTS.map(({ k, label, hint }) => (
          <div key={k} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>{label}</Label>
              <Button type="button" size="sm" variant={listening === k ? "default" : "ghost"} onClick={() => speak(k)} aria-label={`Speak ${label}`}>
                {listening === k ? <MicOff /> : <Mic />} {listening === k ? "Stop" : "Speak"}
              </Button>
            </div>
            <Textarea rows={2} value={f[k] || ""} placeholder={hint} onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))} />
          </div>
        ))}
        <Field label="Vitals (optional)"><Input value={f.vitals || ""} onChange={(e) => setF((x) => ({ ...x, vitals: e.target.value }))} placeholder="BP 120/80, pulse 84, temp 36.8" /></Field>
        <div className="flex justify-end gap-2">
          {correcting && <Button variant="outline" onClick={onCancelCorrect}>Cancel</Button>}
          <Button onClick={save} disabled={saving}>{saving ? "Saving…" : correcting ? "Save correction" : "Save and sign"}</Button>
        </div>
      </CardContent>
    </Card>
  )
}
