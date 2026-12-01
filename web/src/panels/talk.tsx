import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { ArrowUp, Mic, MicOff, Square, Volume2, VolumeX } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useVoice } from "@/hooks/use-voice"
import { api, talkApi, type ChatMsg, type Row, type TalkState } from "@/lib/api"
import { cn } from "@/lib/utils"
import { rankVoices, speakWith, useVoices } from "@/lib/voices"

type Status = "idle" | "thinking" | "speaking" | "listening" | "recording"

type SR = {
  lang: string; continuous: boolean; interimResults: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null; onerror: (() => void) | null
  start: () => void; stop: () => void; abort: () => void
}
const speechRecognition = () => {
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}
const tag = (lang: string) => (lang === "sw" ? "sw-KE" : "en-KE")

/**
 * Talk it through: HatuaCare greets the nurse, asks for the empty columns out loud one or two at a time, listens for
 * her answer, and keeps going until the row is complete. Then the normal "Check before saving" card opens.
 * Voice: OpenJarvis (tap to talk) when it is connected, otherwise the phone's own speech recognition, hands-free.
 */
export function TalkCard({ ward, lang, voiceReady, onPreview, onDone }: {
  ward: string; lang: string; voiceReady: boolean; onPreview: (row: Row) => void; onDone: (row: Row) => void
}) {
  const voice = useVoice()
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [status, setStatus] = useState<Status>("idle")
  const [heard, setHeard] = useState("")
  const [typed, setTyped] = useState("")
  const [missing, setMissing] = useState<string[]>([])
  const [done, setDone] = useState(false)
  const [muted, setMuted] = useState(false)
  const mutedRef = useRef(false)
  const talkLang = useRef(lang)   // with "auto", follows the language she is speaking
  const recognition = useRef<SR | null>(null)
  const alive = useRef(true)
  const end = useRef<HTMLDivElement>(null)
  const handsFree = !voiceReady && Boolean(speechRecognition())

  useEffect(() => () => {
    alive.current = false
    recognition.current?.abort()
    window.speechSynthesis?.cancel()
    audio.current?.pause()
  }, [])
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }) }, [messages, heard])

  // ---- HatuaCare's voice. English: a natural voice from the server (Groq Orpheus). Otherwise, or if that fails,
  // the device's best voice ("Natural", "Enhanced" and "Premium" voices sound far less robotic than the default).
  const audio = useRef<HTMLAudioElement | null>(null)
  const silence = () => { window.speechSynthesis?.cancel(); audio.current?.pause() }

  // the voice she picked ("auto" = the natural online voice when there is one, else the best female voice here)
  const voices = useVoices()
  const [voiceName, setVoiceName] = useState(() => localStorage.getItem("hc-voice") || "auto")
  const voiceRef = useRef(voiceName)
  const pickVoice = (name: string) => { voiceRef.current = name; setVoiceName(name); localStorage.setItem("hc-voice", name) }
  const voicesRef = useRef(voices)
  voicesRef.current = voices
  const deviceVoice = (text: string, l: string) => {
    const ranked = rankVoices(voicesRef.current, l)
    const chosen = ranked.find((v) => v.name === voiceRef.current && l !== "sw") ?? ranked[0]
    return speakWith(chosen, text, l)
  }

  const play = (clip: Blob) => new Promise<void>((resolve) => {
    const a = (audio.current ??= new Audio())
    const url = URL.createObjectURL(clip)
    a.src = url
    a.onended = a.onerror = a.onpause = () => { URL.revokeObjectURL(url); resolve() }
    a.play().catch(() => resolve())
  })

  /** Says it in the natural voice, a sentence or two at a time (the voice takes 200 characters a call). */
  const naturalVoice = async (text: string): Promise<string> => {
    const parts = (text.match(/[^.!?]+[.!?]*/g) || [text]).reduce<string[]>((acc, p) => {
      const last = acc.at(-1)
      if (last && (last + p).length <= 190) acc[acc.length - 1] = last + p; else acc.push(p.slice(0, 190))
      return acc
    }, []).map((p) => p.trim()).filter(Boolean)
    // ask for every part at once, so the next one is ready when the last one ends
    const clips = parts.map((p) => fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: p }) })
      .then((r) => (r.ok ? r.blob() : null)).catch(() => null))
    for (let i = 0; i < parts.length; i++) {
      const clip = await clips[i]
      if (!clip) return parts.slice(i).join(" ")   // the rest goes to the device's voice
      await play(clip)
    }
    return ""
  }

  const speak = async (text: string, l: string, natural: boolean) => {
    if (mutedRef.current) return
    setStatus("speaking")
    const rest = natural && l !== "sw" && voiceRef.current === "auto" ? await naturalVoice(text) : text
    if (rest && !mutedRef.current) await deviceVoice(rest, l)
  }

  // one answer from the phone's speech recognition; "" when she said nothing
  const listenOnce = () => new Promise<string>((resolve) => {
    const Ctor = speechRecognition()
    if (!Ctor) return resolve("")
    const r = new Ctor()
    r.lang = tag(lang || talkLang.current); r.continuous = false; r.interimResults = true
    let text = ""
    r.onresult = (e) => {
      text = Array.from(e.results).map((x) => x[0].transcript).join(" ").trim()
      setHeard(text)
    }
    r.onerror = () => undefined
    r.onend = () => { recognition.current = null; setHeard(""); resolve(text) }
    recognition.current = r
    setStatus("listening")
    try { r.start() } catch { resolve("") }
  })

  // The latest conversation lives in refs, so a late answer can never build on an old copy of it.
  const convo = useRef<{ messages: ChatMsg[]; state: TalkState | null }>({ messages: [], state: null })
  const turnNo = useRef(0)   // goes up with every answer sent; a listen that started before that is ignored

  const send = async (text: string) => {
    const my = ++turnNo.current
    recognition.current?.abort()   // she typed or tapped instead: drop any listening still going
    const history = text ? [...convo.current.messages, { role: "user" as const, content: text }] : convo.current.messages
    convo.current = { ...convo.current, messages: history }
    setMessages(history); setTyped(""); setStatus("thinking")
    let reply
    try {
      reply = await talkApi.turn(history, ward, lang, convo.current.state)
    } catch {
      if (my === turnNo.current) setStatus("idle")
      toast.error("Couldn't reach HatuaCare. Check the network, or use Say it all at once.")
      return
    }
    if (!alive.current || my !== turnNo.current) return
    const after: ChatMsg[] = [...history, { role: "assistant", content: reply.say }]
    convo.current = { messages: after, state: reply.state }
    setMessages(after); setMissing(reply.missing); setDone(reply.done)
    if (reply.row) onPreview(reply.row)
    if (reply.done && reply.row) onDone(reply.row)
    if (reply.lang) talkLang.current = reply.lang
    await speak(reply.say, reply.lang || lang, reply.voice !== false)
    if (!alive.current || my !== turnNo.current) return
    setStatus("idle")
    if (!reply.done && handsFree) await listenAndSend()
  }

  // listens for one answer and sends it, unless something else was sent in the meantime; silence waits for a tap
  const listenAndSend = async () => {
    const my = turnNo.current
    const answer = await listenOnce()
    if (!alive.current || my !== turnNo.current) return
    setStatus("idle")
    if (answer) void send(answer)
  }

  const start = () => { convo.current = { messages: [], state: null }; setDone(false); void send("") }

  const tapMic = async () => {
    if (status === "speaking") { silence(); return }
    if (status === "listening") { recognition.current?.stop(); return }
    if (voiceReady) {
      if (status === "recording") {
        const audio = await voice.stop()
        if (!audio) { setStatus("idle"); return }
        setStatus("thinking")
        try {
          const { text } = await api.transcribe(audio, lang)
          if (text.trim()) await send(text.trim()); else setStatus("idle")
        } catch {
          setStatus("idle")
          toast.error("OpenJarvis couldn't hear that. Try again, or type the answer.")
        }
        return
      }
      try { await voice.start(); setStatus("recording") } catch { toast.error("Microphone blocked. Allow it, or type the answer.") }
      return
    }
    await listenAndSend()
  }

  const stop = () => {
    turnNo.current++
    recognition.current?.abort()
    silence()
    if (status === "recording") void voice.stop()
    setStatus("idle")
  }

  if (!messages.length) {
    return (
      <div className="space-y-3 rounded-xl border bg-muted/40 p-4 text-center">
        <p className="text-sm text-muted-foreground">
          Talk to HatuaCare like to a colleague. It asks for each empty column out loud, listens to your answer, and fills
          the row. Say <b>sina</b> or <b>none</b> to skip one, and <b>basi</b> or <b>that's all</b> to finish.
        </p>
        <Button onClick={start} className="h-11 text-base"><Mic /> Start talking</Button>
        {!handsFree && !voiceReady && <p className="text-xs text-muted-foreground">This browser can't listen, so type your answers.</p>}
      </div>
    )
  }

  const busy = status === "thinking"
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="max-h-80 space-y-2 overflow-y-auto p-3" aria-live="polite">
        {messages.map((m, i) => (
          <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <p className={cn("max-w-[85%] rounded-2xl px-3.5 py-2 text-sm",
              m.role === "user" ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border bg-background")}>
              {m.content}
            </p>
          </div>
        ))}
        {heard && <p className="text-right text-sm text-muted-foreground italic">{heard}…</p>}
        {busy && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Spinner /> Writing it down…</p>}
        <div ref={end} />
      </div>

      {!done && missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t px-3 py-2 text-xs text-muted-foreground">
          Still empty: {missing.map((m) => <Badge key={m} variant="secondary">{m}</Badge>)}
        </div>
      )}

      <label className="flex items-center gap-2 border-t px-3 py-1.5 text-xs text-muted-foreground">
        Voice
        <select className="min-w-0 flex-1 rounded-md border bg-background px-2 py-1 text-xs" value={voiceName}
          onChange={(e) => { pickVoice(e.target.value); silence(); void deviceVoice(e.target.value === "auto" ? "Hi, I'm HatuaCare." : "Hi, this is my voice.", "en") }}>
          <option value="auto">Best voice (automatic)</option>
          {rankVoices(voices, "en").slice(0, 12).map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
        </select>
      </label>

      <form className="flex items-center gap-2 border-t p-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) void send(typed.trim()) }}>
        <Button type="button" size="icon" className="size-11 shrink-0" disabled={busy || done}
          variant={status === "listening" || status === "recording" ? "destructive" : "default"}
          aria-label={status === "recording" ? "Send what I said" : status === "listening" ? "Stop listening" : "Answer by voice"}
          onClick={() => void tapMic()}>
          {status === "listening" || status === "recording" ? <MicOff /> : <Mic />}
        </Button>
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} disabled={busy || done}
          placeholder={status === "recording" ? "Recording… tap the mic again to send" : status === "listening" ? "Listening…" : "Or type the answer"}
          className="h-11" />
        <Button type="submit" size="icon" variant="outline" className="size-11 shrink-0" disabled={busy || done || !typed.trim()} aria-label="Send">
          <ArrowUp />
        </Button>
        <Button type="button" size="icon" variant="ghost" className="size-11 shrink-0" onClick={() => { mutedRef.current = !muted; setMuted(!muted); silence() }}
          aria-label={muted ? "Speak the questions" : "Don't speak the questions"}>
          {muted ? <VolumeX /> : <Volume2 />}
        </Button>
        {status !== "idle" && status !== "thinking" && (
          <Button type="button" size="icon" variant="ghost" className="size-11 shrink-0" onClick={stop} aria-label="Stop"><Square /></Button>
        )}
      </form>
    </div>
  )
}
