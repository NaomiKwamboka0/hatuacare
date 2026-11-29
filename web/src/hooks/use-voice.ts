import { useCallback, useRef, useState } from "react"

/**
 * Records the nurse's voice for OpenJarvis and reports a live input level
 * (0 to 1) for the waveform. When OpenJarvis is offline, `browserSpeech`
 * uses the phone's own speech recognition (en-KE / sw-KE) instead.
 */
export function useVoice() {
  const [level, setLevel] = useState<number | undefined>(undefined)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const stopLevel = useRef<() => void>(() => undefined)
  const recognition = useRef<{ stop: () => void } | null>(null)

  const start = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    chunks.current = []
    const rec = new MediaRecorder(stream)
    rec.ondataavailable = (e) => chunks.current.push(e.data)
    rec.start()
    recorder.current = rec

    const ctx = new AudioContext()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 512
    ctx.createMediaStreamSource(stream).connect(analyser)
    const buf = new Uint8Array(analyser.fftSize)
    let frame = 0
    const tick = () => {
      analyser.getByteTimeDomainData(buf)
      let sum = 0
      for (const v of buf) sum += ((v - 128) / 128) ** 2
      setLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4))
      frame = requestAnimationFrame(tick)
    }
    tick()
    stopLevel.current = () => {
      cancelAnimationFrame(frame)
      void ctx.close()
      stream.getTracks().forEach((t) => t.stop())
      setLevel(undefined)
    }
  }, [])

  const stop = useCallback(
    () =>
      new Promise<Blob | null>((resolve) => {
        const rec = recorder.current
        if (!rec || rec.state === "inactive") {
          stopLevel.current()
          return resolve(null)
        }
        rec.onstop = () => {
          stopLevel.current()
          resolve(new Blob(chunks.current, { type: rec.mimeType }))
        }
        rec.stop()
        recorder.current = null
      }),
    [],
  )

  const browserSpeech = useCallback((lang: string, onText: (t: string) => void) => {
    type SR = new () => {
      lang: string
      continuous: boolean
      interimResults: boolean
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
      start: () => void
      stop: () => void
    }
    const w = window as unknown as { SpeechRecognition?: SR; webkitSpeechRecognition?: SR }
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!Ctor) return false
    const r = new Ctor()
    r.lang = lang === "sw" ? "sw-KE" : "en-KE"
    r.continuous = true
    r.interimResults = true
    r.onresult = (e) => {
      let t = ""
      for (const res of Array.from(e.results)) t += res[0].transcript + " "
      onText(t.trim())
    }
    r.start()
    recognition.current = r
    return true
  }, [])

  const stopBrowserSpeech = useCallback(() => {
    recognition.current?.stop()
    recognition.current = null
  }, [])

  return { level, start, stop, browserSpeech, stopBrowserSpeech }
}
