"""HatuaCare Advisor for the laptop server: same prompt and rules as netlify/lib/advisor.ts.
Works with any OpenAI-compatible model: Groq's free tier by default, or OpenJarvis on the ward laptop
(ADVISOR_BASE_URL=http://127.0.0.1:8000/v1)."""

from __future__ import annotations

import json
import os
from pathlib import Path

import httpx

PROMPT = json.loads((Path(__file__).parent / "data" / "advisor.json").read_text(encoding="utf-8"))


def config() -> dict:
    return {"url": os.environ.get("ADVISOR_BASE_URL", "https://api.groq.com/openai/v1").rstrip("/"),
            "key": os.environ.get("ADVISOR_API_KEY") or os.environ.get("GROQ_API_KEY", ""),
            "model": os.environ.get("ADVISOR_MODEL", "openai/gpt-oss-120b")}


def mode(messages: list[dict], answer_now: bool) -> str:
    if answer_now:
        return "answer"
    last = next((m for m in reversed(messages) if m.get("role") == "assistant"), None)
    if not last:
        return "ask"
    try:
        return "answer" if json.loads(last["content"]).get("type") == "questions" else "ask"
    except Exception:
        return "ask"


def ask(messages: list[dict], answer_now: bool, ward_context: str) -> dict:
    c = config()
    if not c["key"] and "127.0.0.1" not in c["url"] and "localhost" not in c["url"]:
        raise RuntimeError("The Advisor isn't switched on yet: set GROQ_API_KEY.")
    m = mode(messages, answer_now)
    body = {"model": c["model"], "temperature": 0.2, "response_format": {"type": "json_object"},
            "messages": [{"role": "system", "content": PROMPT["system"]},
                         {"role": "system", "content": f"Ward data right now:\n{ward_context or 'Not available.'}"},
                         *messages[-12:],
                         {"role": "system", "content": PROMPT["ask_mode" if m == "ask" else "answer_mode"]}]}
    r = httpx.post(f"{c['url']}/chat/completions", json=body, timeout=90,
                   headers={"Authorization": f"Bearer {c['key']}"} if c["key"] else {})
    if r.status_code == 429:
        raise RuntimeError("The free Advisor is busy (rate limit). Try again in a minute.")
    r.raise_for_status()
    text = r.json()["choices"][0]["message"]["content"]
    try:
        out = json.loads(text[text.index("{"): text.rindex("}") + 1])
    except ValueError:
        out = {"type": "answer", "steps": [], "answer": text.strip(), "check": "", "confidence": "low", "used": []}
    if m == "ask" and out.get("type") != "questions":
        out = {"type": "questions", "intro": "", "questions": out.get("questions") or
               [{"q": "Can you tell me a bit more: which ward, and what have you seen so far?", "options": []}]}
    out["model"] = c["model"]
    return out
