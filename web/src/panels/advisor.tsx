import { useEffect, useRef, useState, type ReactNode } from "react"
import { AlertTriangle, ArrowUp, BookOpen, Bot, ChevronDown, CircleHelp, ExternalLink, ListChecks, Scale, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { advisorApi, type AdvisorAnswer, type AdvisorQuestions, type AdvisorReply, type ChatMsg, type SourceLink } from "@/lib/api"
import { cn } from "@/lib/utils"

const STARTERS = [
  "We are running low on gloves. What should I do?",
  "Bed 2 has been ready to go home since yesterday. How do I free the bed?",
  "Mama in labour, BP 160/110. What do I do first?",
  "Which supplies should we NOT order this week?",
]

type Turn = { role: "user"; text: string } | { role: "assistant"; reply: AdvisorReply }

export function AdvisorPanel() {
  const [turns, setTurns] = useState<Turn[]>([])
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const [info, setInfo] = useState<{ ready: boolean; model: string } | null>(null)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => { advisorApi.info().then(setInfo).catch(() => setInfo({ ready: false, model: "" })) }, [])
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }) }, [turns, busy])

  const history = (t: Turn[]): ChatMsg[] =>
    t.map((x) => (x.role === "user" ? { role: "user", content: x.text } : { role: "assistant", content: JSON.stringify(x.reply) }))

  const send = async (text: string, answerNow = false) => {
    if (!text.trim() || busy) return
    const next: Turn[] = [...turns, { role: "user", text: text.trim() }]
    setTurns(next); setInput(""); setBusy(true); setErr("")
    try {
      const reply = await advisorApi.ask(history(next), { answer_now: answerNow })
      setTurns((t) => [...t, { role: "assistant", reply }])
    } catch (e) {
      setErr(String(e instanceof Error ? e.message : e).replace(/^{"detail":"|"}$/g, ""))
    } finally {
      setBusy(false)
    }
  }

  const lastIsQuestions = (() => {
    const last = turns.at(-1)
    return last?.role === "assistant" && last.reply.type === "questions"
  })()

  return (
    <div className="flex min-h-[70vh] flex-col overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Bot className="size-5" /></div>
        <div className="min-w-0">
          <p className="font-semibold leading-tight">HatuaCare Advisor</p>
          <p className="truncate text-xs text-muted-foreground">
            Answers from Ministry of Health guidance, with the page{info?.model ? ` · ${info.model}` : ""}
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2 border-b bg-amber-50 px-4 py-2 text-xs text-amber-900">
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
        <span>The Advisor is an AI and can make mistakes. It answers clinical questions only from approved Ministry of Health guidance and shows the page, so you can check it. It doesn't replace your judgement, the doctor or your hospital's protocol. Don't type patient names here: this chat goes to an AI service.</span>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {turns.length === 0 && (
          <div className="space-y-3 py-6 text-center">
            <Sparkles className="mx-auto size-6 text-primary" />
            <p className="text-sm text-muted-foreground">Ask about a patient, the ward's stock, beds or discharges.<br />It will ask you a few quick questions before it answers.</p>
            <div className="mx-auto grid max-w-lg gap-2 sm:grid-cols-2">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => send(s)} disabled={!info?.ready}
                  className="rounded-lg border bg-background px-3 py-2 text-left text-sm hover:bg-muted disabled:opacity-50">{s}</button>
              ))}
            </div>
            {info && !info.ready && (
              <p className="text-xs text-muted-foreground">Not switched on yet: the admin adds a free GROQ_API_KEY in Vercel.</p>
            )}
          </div>
        )}

        {turns.map((t, i) =>
          t.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm whitespace-pre-line text-primary-foreground">{t.text}</div>
            </div>
          ) : t.reply.type === "questions" ? (
            <Questions key={i} r={t.reply} active={i === turns.length - 1 && !busy} onPick={(a) => send(a)} />
          ) : (
            <Answer key={i} r={t.reply} />
          ),
        )}
        {busy && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner /> {lastIsQuestions || turns.at(-1)?.role === "user" ? "Thinking it through…" : "…"}
          </div>
        )}
        {err && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <div ref={end} />
      </div>

      <form className="space-y-2 border-t p-3" onSubmit={(e) => { e.preventDefault(); void send(input) }}>
        <div className="flex items-end gap-2">
          <Textarea rows={1} value={input} onChange={(e) => setInput(e.target.value)} disabled={!info?.ready}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input) } }}
            placeholder={lastIsQuestions ? "Answer the questions above…" : "Ask the Advisor… (Kiswahili is fine)"}
            className="max-h-40 min-h-11 resize-none" />
          <Button size="icon" className="size-11 shrink-0" disabled={busy || !input.trim()} aria-label="Send"><ArrowUp /></Button>
        </div>
        {lastIsQuestions && (
          <button type="button" className="text-xs font-medium text-primary hover:underline" disabled={busy}
            onClick={() => send(input.trim() || "I don't know the rest. Please answer with what you have.", true)}>
            Skip the questions and answer now
          </button>
        )}
      </form>
    </div>
  )
}

function Questions({ r, active, onPick }: { r: AdvisorQuestions; active: boolean; onPick: (a: string) => void }) {
  const [picked, setPicked] = useState<Record<number, string>>({})
  const all = r.questions.every((_, i) => picked[i])
  return (
    <div className="max-w-[92%] space-y-3 rounded-2xl rounded-bl-sm border bg-background p-3.5">
      <p className="flex items-center gap-1.5 text-sm font-medium"><CircleHelp className="size-4 text-primary" /> {r.intro || "A few quick questions first"}</p>
      {r.questions.map((q, i) => (
        <div key={i} className="space-y-1.5">
          <p className="text-sm">{i + 1}. {q.q}</p>
          {!!q.options?.length && (
            <div className="flex flex-wrap gap-1.5">
              {q.options.map((o) => (
                <button key={o} disabled={!active} onClick={() => setPicked((p) => ({ ...p, [i]: o }))}
                  className={cn("rounded-full border px-2.5 py-1 text-xs transition-colors disabled:opacity-60",
                    picked[i] === o ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
                  {o}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      {active && Object.keys(picked).length > 0 && (
        <Button size="sm" onClick={() => onPick(r.questions.map((q, i) => `${q.q} ${picked[i] ?? "(not sure)"}`).join("\n"))}>
          {all ? "Send answers" : "Send what I picked"}
        </Button>
      )}
      {active && <p className="text-xs text-muted-foreground">Tap an option, or type your answers below.</p>}
    </div>
  )
}

function Answer({ r }: { r: AdvisorAnswer }) {
  const [open, setOpen] = useState(true)
  const conf = { high: "bg-indigo-100 text-indigo-800", medium: "bg-amber-100 text-amber-900", low: "bg-red-100 text-red-800" }[r.confidence || "low"]
  return (
    <div className="max-w-[92%] space-y-3 rounded-2xl rounded-bl-sm border bg-background p-3.5">
      {r.do_now && (
        <div className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white"><b>Do now:</b> {r.do_now}</div>
      )}
      {r.steps?.length > 0 && (
        <div className="rounded-lg border bg-muted/40">
          <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-1.5 px-3 py-2 text-left text-xs font-semibold text-muted-foreground">
            <ListChecks className="size-3.5" /> How I worked it out ({r.steps.length} steps)
            <ChevronDown className={cn("ml-auto size-3.5 transition-transform", open && "rotate-180")} />
          </button>
          {open && (
            <ol className="list-decimal space-y-1 px-3 pb-3 pl-7 text-sm text-muted-foreground">
              {r.steps.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          )}
        </div>
      )}
      <p className="text-sm whitespace-pre-line">{r.answer}</p>
      {r.check && <p className="text-xs text-muted-foreground"><b>Double-check:</b> {r.check}</p>}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className={cn("rounded-full px-2 py-0.5 font-medium", conf)}>Confidence: {r.confidence || "low"}</span>
        {r.used?.map((u) => <span key={u} className="rounded-full border px-2 py-0.5 text-muted-foreground">{u}</span>)}
      </div>
      {!!r.sources?.length && (
        <Links icon={<BookOpen className="size-3.5" />} title="From the approved guidance" links={r.sources} />
      )}
      {r.grounded === false && (
        <p className="text-xs text-muted-foreground">Not found in the approved guidance, so the Advisor didn't guess.</p>
      )}
      {!!r.policy?.length && (
        <Links icon={<Scale className="size-3.5" />} title="Rules HatuaCare follows (Digital Health Agency and Kenyan law)" links={r.policy} small />
      )}
    </div>
  )
}

function Links({ icon, title, links, small }: { icon: ReactNode; title: string; links: SourceLink[]; small?: boolean }) {
  return (
    <div className="space-y-1.5 rounded-lg border bg-muted/30 px-3 py-2">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">{icon} {title}</p>
      <ul className="space-y-1">
        {links.map((l) => (
          <li key={`${l.url}#${l.page}`} className={small ? "text-xs" : "text-sm"}>
            <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1 font-medium text-primary hover:underline">
              {l.title}{l.page ? `, page ${l.page}` : ""} <ExternalLink className="mt-0.5 size-3 shrink-0" />
            </a>
            {!small && <span className="block text-xs text-muted-foreground">{l.issuer}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}
