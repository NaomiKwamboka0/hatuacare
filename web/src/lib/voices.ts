import { useEffect, useState } from "react"

// The device's own voices, best first: smooth female voices, Kenyan ones on top. The robotic and novelty voices that
// macOS ships (Albert, Bubbles, Bad News…) are never used.
const NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|wobble|good news|jester|junior|organ|superstar|ralph|fred|trinoids|whisper|zarvox|deranged|hysterical|grandpa|grandma|rocko|eddy|reed|sandy|shelley)\b/i
const BEST: [RegExp, number][] = [
  [/\b(zuri|asilia)\b.*natural/i, 0],                       // Microsoft Edge: Kenyan Kiswahili and English, female
  [/\b(aria|jenny|sonia|libby|emma|ava|michelle|natasha|clara)\b.*natural/i, 1],   // other Edge natural female voices
  [/google uk english female/i, 2],
  [/\b(ava|zoe|allison|samantha|serena|susan|karen|moira|tessa|kate|fiona|veena)\b.*(premium|enhanced)/i, 2],
  [/google (us english|kiswahili|swahili)/i, 3],
  [/^(samantha|ava|zoe|allison|serena|susan|karen|moira|tessa|kate|fiona|veena|victoria|kathy|flo)\b/i, 4],
]
const score = (v: SpeechSynthesisVoice) => {
  const hit = BEST.find(([re]) => re.test(v.name))
  return (hit ? hit[1] : 6) + (/-KE$|_KE$/i.test(v.lang) ? -0.5 : 0)
}

/** Usable voices for a language, best first. */
export function rankVoices(all: SpeechSynthesisVoice[], lang: string) {
  const want = lang === "sw" ? "sw" : "en"
  return all.filter((v) => v.lang.toLowerCase().startsWith(want) && !NOVELTY.test(v.name)).sort((a, b) => score(a) - score(b))
}

/** Chrome fills the voice list a moment after the page loads, so wait for it. */
export function useVoices() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => ("speechSynthesis" in window ? window.speechSynthesis.getVoices() : []))
  useEffect(() => {
    if (!("speechSynthesis" in window)) return
    const load = () => setVoices(window.speechSynthesis.getVoices())
    load()
    window.speechSynthesis.addEventListener("voiceschanged", load)
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load)
  }, [])
  return voices
}

/** Says the text sentence by sentence (online voices stop halfway through long text), queued so there are no gaps. */
export function speakWith(voice: SpeechSynthesisVoice | undefined, text: string, lang: string) {
  return new Promise<void>((resolve) => {
    if (!("speechSynthesis" in window) || !text.trim()) return resolve()
    window.speechSynthesis.cancel()
    const parts = text.match(/[^.!?]+[.!?]*/g) || [text]
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p.trim())
      u.lang = voice?.lang || (lang === "sw" ? "sw-KE" : "en-KE")
      if (voice) u.voice = voice
      u.rate = 1; u.pitch = 1.05
      if (i === parts.length - 1) { u.onend = () => resolve(); u.onerror = () => resolve() }
      window.speechSynthesis.speak(u)
    })
  })
}
