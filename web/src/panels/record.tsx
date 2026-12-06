import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { AlertTriangle, Check, HeartPulse, MessagesSquare, Mic, Package, Sparkles, X } from "lucide-react"

import AI_Voice from "@/components/kokonutui/ai-voice"
import { FloatingSheet, type LivePreview } from "@/components/floating-sheet"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useVoice } from "@/hooks/use-voice"
import { api, type Row, type SupplyEvent } from "@/lib/api"
import { cn } from "@/lib/utils"
import { TalkCard } from "./talk"

const GROUPS: { title: string; fields: [string, string][] }[] = [
  {
    title: "Patient",
    fields: [["patient_name", "Full name / Jina"], ["patient_id", "Patient ID (SHA, CR or facility no.)"], ["bed", "Bed / Kitanda"],
      ["patient_ref", "IP / hospital no."], ["event", "Event"]],
  },
  {
    title: "Vitals",
    fields: [
      ["bp_systolic", "BP systolic"], ["bp_diastolic", "BP diastolic"], ["pulse_bpm", "Pulse"],
      ["temp_c", "Temp °C"], ["resp_rate", "Resp rate"], ["spo2_pct", "SpO2 %"],
      ["pain_score", "Pain /10"], ["blood_sugar_mmol", "Sugar mmol/L"], ["urine_ml", "Urine ml"],
    ],
  },
  {
    title: "Maternity",
    fields: [["fetal_heart_bpm", "Fetal heart"], ["cervix_cm", "Cervix cm"], ["contractions_per_10min", "Contractions /10 min"]],
  },
]

export function RecordPanel({ voiceReady, sheetUrl, connected = true, wards }: { voiceReady: boolean; sheetUrl?: string; connected?: boolean; wards?: string[] }) {
  const voice = useVoice()
  const [ward, setWard] = useState("")
  const [lang, setLang] = useState("")
  const [transcript, setTranscript] = useState("")
  const [busy, setBusy] = useState<"" | "transcribe" | "check" | "save">("")
  const [row, setRow] = useState<Row | null>(null)
  const [voiceKey, setVoiceKey] = useState(0)
  const take = useRef<Promise<Blob | null> | null>(null)
  // the floating live sheet
  const [live, setLive] = useState<LivePreview | null>(null)
  const [liveRows, setLiveRows] = useState<{ Patients?: number; Supplies?: number }>({})
  const [liveState, setLiveState] = useState<"listening" | "writing" | "review" | "saved">("listening")
  const [listening, setListening] = useState(false)
  const [liveIsNote, setLiveIsNote] = useState(true)
  const inflight = useRef(false)
  // "talk": HatuaCare asks for each empty column. "once": say the whole note, then check it.
  const [mode, setMode] = useState<"talk" | "once">("talk")
  const [talkKey, setTalkKey] = useState(0)

  const showLive = (r: Row) => {
    const p = r.sheet_preview as unknown as LivePreview | undefined
    if (p) setLive(p)
    const n = r.next_rows as unknown as { Patients?: number; Supplies?: number } | undefined
    if (n) setLiveRows(n)
    setLiveIsNote(r.is_patient_note !== false)
  }

  // as the words come in, fill the row in the floating sheet (about once a second)
  useEffect(() => {
    if (!transcript.trim() || row || liveState === "saved") return
    const t = window.setTimeout(async () => {
      if (inflight.current) return
      inflight.current = true
      try {
        showLive(await api.extract(transcript, ward))
        setLiveState(listening ? "listening" : "writing")
      } catch { /* keep the last preview */ } finally {
        inflight.current = false
      }
    }, 800)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript, ward, listening])

  const check = async (text = transcript) => {
    if (!text.trim()) return
    setBusy("check")
    try {
      const r = await api.extract(text, ward)
      setRow(r)
      showLive(r)
      setLiveState("review")
    } catch {
      toast.error("Could not read the note. Is the HatuaCare server running?")
    } finally {
      setBusy("")
    }
  }

  const onListening = async (on: boolean) => {
    setListening(on)
    if (on) setLiveState("listening")
    if (!on) return
    if (voiceReady) {
      try {
        await voice.start()
      } catch {
        toast.error("Microphone blocked. Allow it, or type the note.")
        setVoiceKey((k) => k + 1)
      }
      return
    }
    const base = transcript
    const ok = voice.browserSpeech(lang, (t) => setTranscript(`${base} ${t}`.trim()))
    if (!ok) {
      toast.error("This phone has no voice input. Please type the note.")
      setVoiceKey((k) => k + 1)
    }
  }

  const onStop = () => {
    setListening(false)
    if (voiceReady) take.current = voice.stop()
    else voice.stopBrowserSpeech()
  }

  const onSend = async () => {
    if (!voiceReady) return check()
    const audio = await take.current
    take.current = null
    if (!audio) return
    setBusy("transcribe")
    try {
      const { text } = await api.transcribe(audio, lang)
      const next = `${transcript} ${text}`.trim()
      setTranscript(next)
      await check(next)
    } catch {
      toast.error("OpenJarvis could not transcribe that. Try again or type it.")
    } finally {
      setBusy("")
    }
  }

  const onDiscard = () => {
    take.current = null
    voice.stopBrowserSpeech()
  }

  const set = (k: string, v: string) => setRow((r) => (r ? { ...r, [k]: v } : r))

  const approve = async () => {
    if (!row) return
    setBusy("save")
    try {
      const res = await api.approve({ ...row, ward: ward || row.ward })
      const at = (res as { rows?: { Patients?: number; Supplies?: number } }).rows
      if (at && (at.Patients || at.Supplies)) setLiveRows(at)
      setLiveState("saved")
      const where = (res as { saved_on_device?: boolean }).saved_on_device ? "Saved" : "Saved in Google Sheets"
      toast.success(
        at?.Patients ? `${where}, Patients row ${at.Patients}` : at?.Supplies ? `${where}, Supplies row ${at.Supplies}`
          : res.sent ? `Saved to the Google Sheet (${res.sent} row${res.sent > 1 ? "s" : ""})` : res.queued ? `No internet, so it's saved on this phone. ${res.queued} note${res.queued > 1 ? "s" : ""} will send when the network is back` : "Saved on this device",
      )
      setRow(null)
      setTranscript("")
      setTalkKey((k) => k + 1)
      window.setTimeout(() => { setLive(null); setLiveState("listening") }, 8000)
    } catch {
      toast.error("Not saved. Try again.")
    } finally {
      setBusy("")
    }
  }

  const supplies = (row?.supplies as unknown as SupplyEvent[] | undefined) ?? []
  const isNote = row?.is_patient_note !== false
  const setSupply = (i: number, k: keyof SupplyEvent, v: string) =>
    setRow((r) => {
      if (!r) return r
      const list = [...((r.supplies as unknown as SupplyEvent[]) ?? [])]
      list[i] = { ...list[i], [k]: v }
      return { ...r, supplies: list as unknown as Row[string] }
    })
  const EVENT_LABEL: Record<string, string> = {
    use: "Used", receive: "Received", count: "Counted", expire: "Expired", waste: "Wasted",
  }

  const flags = row?.flags ? String(row.flags).split("; ") : []
  const news = row?.news_score

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Speak the note</CardTitle>
          <CardDescription>
            {mode === "talk"
              ? "HatuaCare asks for each column and fills the row as you answer. Type the patient's name on the check screen: it is never sent to the AI."
              : <>Say the bed and vitals, or the supplies: "tumetumia glavu 8, oxytocin 2 zimeexpire". Say "name is ..." or type it below. The name stays in your ward's sheet and is never sent to an AI service.</>}
          </CardDescription>
          <div className="mt-2 inline-flex w-fit rounded-lg border bg-muted p-0.5 text-sm" role="group" aria-label="How to record">
            {([["talk", "Talk it through", MessagesSquare], ["once", "Say it all at once", Mic]] as const).map(([m, label, Icon]) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                className={cn("inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium",
                  mode === m ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="ward">Ward / Wodi</Label>
              <Input id="ward" list="wards-list" placeholder="e.g. Maternity" value={ward} onChange={(e) => setWard(e.target.value)} />
              <datalist id="wards-list">{(wards ?? []).map((w) => <option key={w} value={w} />)}</datalist>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="lang">Language / Lugha</Label>
              <NativeSelect id="lang" className="w-full" value={lang} onChange={(e) => setLang(e.target.value)}>
                <NativeSelectOption value="">English + Kiswahili (auto)</NativeSelectOption>
                <NativeSelectOption value="en">English</NativeSelectOption>
                <NativeSelectOption value="sw">Kiswahili</NativeSelectOption>
              </NativeSelect>
            </div>
          </div>

          {mode === "talk" && (
            <TalkCard key={talkKey} ward={ward} lang={lang} voiceReady={voiceReady}
              onPreview={(r) => { showLive(r); setLiveState("writing") }}
              onDone={(r) => { setRow(r); showLive(r); setLiveState("review") }} />
          )}

          {mode === "once" && <>
          <div className="rounded-xl border bg-muted/40">
            <AI_Voice
              key={voiceKey}
              demo={false}
              level={voice.level}
              onListeningChange={onListening}
              onStop={onStop}
              onSend={onSend}
              onDiscard={onDiscard}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="transcript">What we heard (fix anything wrong)</Label>
            <Textarea
              id="transcript"
              className="min-h-28"
              placeholder='e.g. "Bed 4, IP 20231, BP 150 over 100, pulse 112, temp 38.6, sats 93, given paracetamol 1 g"'
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
            />
          </div>
          </>}
        </CardContent>
        {mode === "once" && <CardFooter>
          <Button onClick={() => check()} disabled={!transcript.trim() || !!busy}>
            {busy === "check" || busy === "transcribe" ? <Spinner /> : <Sparkles />}
            {busy === "transcribe" ? "Transcribing…" : "Check note"}
          </Button>
        </CardFooter>}
      </Card>

      {row && (
        <Card className="border-primary/40">
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle>Check before saving</CardTitle>
                <CardDescription>Nothing is saved until you approve. Change any box that is wrong.</CardDescription>
              </div>
              {news !== "" && news !== null && news !== undefined && (
                <Badge variant={flags.length ? "destructive" : "secondary"} className="shrink-0">
                  <HeartPulse /> NEWS {String(news)}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {flags.map((f) => (
              <Alert key={f} variant="destructive">
                <AlertTriangle />
                <AlertTitle className="line-clamp-none">{f.split(":")[0]}</AlertTitle>
                {f.includes(":") && <AlertDescription>{f.split(":").slice(1).join(":").trim()}</AlertDescription>}
              </Alert>
            ))}

            {isNote && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Check the name and Patient ID against the file. In the shared demo, use made-up names only.
              </p>
            )}
            {isNote && GROUPS.map((g) => (
              <div key={g.title} className="space-y-3">
                <h3 className="text-sm font-medium text-muted-foreground">{g.title}</h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {g.fields.map(([k, label]) => (
                    <div key={k} className="grid gap-1.5">
                      <Label htmlFor={`f_${k}`} className="text-xs text-muted-foreground">
                        {label}
                      </Label>
                      <Input
                        id={`f_${k}`}
                        value={row[k] === null || row[k] === undefined ? "" : String(row[k])}
                        placeholder={k === "patient_id" ? "made for you if empty" : "not heard"}
                        onChange={(e) => set(k, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {supplies.length > 0 && (
              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                  <Package className="size-4" /> Supplies → Supplies tab
                </h3>
                {supplies.map((sp, i) => (
                  <div key={`${sp.item_id}-${i}`} className="grid grid-cols-[1fr_5.5rem_6.5rem] items-center gap-2 rounded-lg border p-2">
                    <div>
                      <p className="text-sm font-medium">{sp.item}</p>
                      {sp.batch_expiry && <p className="text-xs text-muted-foreground">expires {sp.batch_expiry}</p>}
                    </div>
                    <Badge variant={sp.event === "expire" || sp.event === "waste" ? "destructive" : "secondary"} className="justify-self-start">
                      {EVENT_LABEL[sp.event] ?? sp.event}
                    </Badge>
                    <Input aria-label={`${sp.item} quantity`} inputMode="numeric" value={String(sp.qty)}
                      onChange={(e) => setSupply(i, "qty", e.target.value)} />
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">Set a quantity to 0 to leave that line out.</p>
              </div>
            )}

            {isNote && <Separator />}
            {isNote && <div className="grid gap-2">
              <Label htmlFor="meds">Medication given</Label>
              <Input id="meds" value={String(row.medications ?? "")} onChange={(e) => set("medications", e.target.value)} />
            </div>}
            {isNote && <div className="grid gap-2">
              <Label htmlFor="notes">Kardex note</Label>
              <Textarea
                id="notes"
                className="min-h-24"
                value={String(row.notes || row.transcript || "")}
                onChange={(e) => set("notes", e.target.value)}
              />
            </div>}
          </CardContent>
          <CardFooter className="gap-2">
            <Button onClick={approve} disabled={busy === "save"}>
              {busy === "save" ? <Spinner /> : <Check />} Approve and save
            </Button>
            <Button variant="ghost" onClick={() => { setRow(null); setLive(null); setTalkKey((k) => k + 1) }}>
              <X /> Discard
            </Button>
          </CardFooter>
        </Card>
      )}
      <FloatingSheet preview={live} rows={liveRows} state={liveState} sheetUrl={sheetUrl} showPatient={liveIsNote} connected={connected} />
    </div>
  )
}
