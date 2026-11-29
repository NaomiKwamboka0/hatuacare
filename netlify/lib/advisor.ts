// HatuaCare Advisor: asks follow-up questions first, then answers step by step.
// Uses any OpenAI-compatible model. Default: Groq's free tier (no card needed).
import prompt from "../../hatuacare/data/advisor.json"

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
    return { type: "answer", steps: [], answer: text.trim(), check: "", confidence: "low", used: [] }
  }
}

export async function ask(messages: Msg[], answerNow: boolean, wardContext: string) {
  const c = config()
  if (!c.key) throw new Error("The Advisor isn't switched on yet: add GROQ_API_KEY in Netlify.")
  const m = mode(messages, answerNow)
  const body = {
    model: c.model,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: prompt.system },
      { role: "system", content: `Ward data right now (from the HatuaCare Google Sheet):\n${wardContext || "Not available."}` },
      ...messages.slice(-12),
      { role: "system", content: m === "ask" ? prompt.ask_mode : prompt.answer_mode },
    ],
  }
  const r = await fetch(`${c.url}/chat/completions`, {
    method: "POST", headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
  })
  if (r.status === 429) throw new Error("The free Advisor is busy (rate limit). Try again in a minute.")
  if (!r.ok) throw new Error(`The Advisor couldn't answer (${r.status}).`)
  const d = (await r.json()) as { choices: { message: { content: string } }[] }
  const out = parse(d.choices?.[0]?.message?.content || "")
  // keep the contract even if the model drifts
  if (m === "ask" && out.type !== "questions") {
    out.type = "questions"
    out.questions = out.questions || [{ q: "Can you tell me a bit more: which ward, and what have you seen so far?", options: [] }]
  }
  if (m === "answer" && out.type !== "answer") return { type: "answer", steps: [], answer: String(out.intro || ""), check: "", confidence: "low", used: [], model: c.model }
  return { ...out, model: c.model }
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
