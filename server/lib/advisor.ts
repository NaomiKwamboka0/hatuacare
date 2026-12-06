// HatuaCare Advisor: asks follow-up questions first, then answers step by step.
// Uses any OpenAI-compatible model. Default: Groq's free tier (no card needed).
import prompt from "../../hatuacare/data/advisor.json"
import * as guidelines from "./guidelines"
import { withoutName } from "./extract"

type Msg = { role: "user" | "assistant"; content: string }
type R = Record<string, unknown>

export function config() {
  return {
    url: (process.env.ADVISOR_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/$/, ""),
    key: process.env.ADVISOR_API_KEY || process.env.GROQ_API_KEY || "",
    model: process.env.ADVISOR_MODEL || "openai/gpt-oss-120b",
  }
}

/** Ask first, answer second: the server decides, so the model can't skip the questions. */
export function mode(messages: Msg[], answerNow: boolean): "ask" | "answer" {
  if (answerNow) return "answer"
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant")
  if (!lastAssistant) return "ask"
  try {
    return (JSON.parse(lastAssistant.content) as R).type === "questions" ? "answer" : "ask"
  } catch {
    return "ask"
  }
}

function parse(text: string): R {
  const s = text.indexOf("{"), e = text.lastIndexOf("}")
  try {
    return JSON.parse(text.slice(s, e + 1)) as R
  } catch {
    return { type: "answer", steps: [], answer: text.trim(), check: "", confidence: "low", used: [], cites: [] }
  }
}

/** The words the nurse has typed in this conversation (the question and her answers), newest last. */
export function question(messages: Msg[]): string {
  return messages.filter((x) => x.role === "user").slice(-4).map((x) => x.content).join("\n")
}

type Call = (body: Record<string, unknown>) => Promise<string>

export async function ask(messages: Msg[], answerNow: boolean, wardContext: string, call: Call = callModel) {
  const c = config()
  if (!c.key && call === callModel) throw new Error("The Advisor isn't switched on yet: add GROQ_API_KEY in Vercel.")
  const m = mode(messages, answerNow)
  const q = question(messages)
  const cards = guidelines.retrieve(q)
  const clinical = guidelines.isClinical(q)
  // A clinical question with no approved source gets a fixed answer, without asking the model.
  if (m === "answer" && clinical && !cards.length) return guidelines.notFound(c.model)
  const body = {
    model: c.model,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: prompt.system },
      { role: "system", content: `Ward data right now (from the HatuaCare Google Sheet):\n${wardContext || "Not available."}` },
      { role: "system", content: `APPROVED SOURCES (Kenyan Ministry of Health guidance and Kenyan law; cite by id):\n${guidelines.forPrompt(cards)}` },
      ...messages.slice(-12).map((m) => (m.role === "user" ? { ...m, content: withoutName(m.content) } : m)),
      { role: "system", content: m === "ask" ? prompt.ask_mode : prompt.answer_mode },
    ],
  }
  const out = parse(await call(body))
  // keep the contract even if the model drifts
  if (m === "ask" && out.type !== "questions") {
    out.type = "questions"
    out.questions = out.questions || [{ q: "Can you tell me a bit more: which ward, and what have you seen so far?", options: [] }]
  }
  if (m === "ask") return { ...out, model: c.model }
  const ans = out.type === "answer" ? out : { type: "answer", steps: [], answer: String(out.intro || ""), check: "", confidence: "low", used: [], cites: [] }
  return guidelines.guard(ans, cards, clinical, c.model)
}

async function callModel(body: Record<string, unknown>): Promise<string> {
  const c = config()
  const r = await fetch(`${c.url}/chat/completions`, {
    method: "POST", headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
  })
  if (r.status === 429) throw new Error("The free Advisor is busy (rate limit). Try again in a minute.")
  if (!r.ok) throw new Error(`The Advisor couldn't answer (${r.status}).`)
  const d = (await r.json()) as { choices: { message: { content: string } }[] }
  return d.choices?.[0]?.message?.content || ""
}

/** A short, plain summary of the ward for the model to reason with. No patient names exist in the sheet. */
export function wardContext(cards: R[], alerts: R[], stock: R[]) {
  const lines: string[] = []
  for (const c of cards) lines.push(`- ${c.label}: ${c.value}`)
  if (alerts.length) {
    lines.push("Alerts:")
    for (const a of alerts.slice(0, 8)) lines.push(`- [${a.level}] ${a.title}`)
  }
  if (stock.length) {
    lines.push("Stock (ward, item, in stock, used per day, days left, what to do):")
    for (const s of stock.slice(0, 30)) lines.push(`- ${s.Ward}, ${s.Item}, ${s["In stock"]}, ${s["Used per day"]}, ${s["Days left"]}, ${s["What to do"]}`)
  }
  return lines.join("\n")
}
