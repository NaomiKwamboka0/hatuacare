"""HatuaCare Advisor for the laptop server: same prompt and rules as server/lib/advisor.ts.
Works with any OpenAI-compatible model: Groq's free tier by default, or OpenJarvis on the ward laptop
(ADVISOR_BASE_URL=http://127.0.0.1:8000/v1)."""

from __future__ import annotations

import json
import os
from pathlib import Path

import httpx

from . import guidelines
from .extract import without_name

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


def question(messages: list[dict]) -> str:
    """The words the nurse has typed in this conversation (the question and her answers), newest last."""
    return "\n".join(m["content"] for m in [x for x in messages if x.get("role") == "user"][-4:])


def ask(messages: list[dict], answer_now: bool, ward_context: str, call=None) -> dict:
    c = config()
    if call is None and not c["key"] and "127.0.0.1" not in c["url"] and "localhost" not in c["url"]:
        raise RuntimeError("The Advisor isn't switched on yet: set GROQ_API_KEY.")
    m = mode(messages, answer_now)
    q = question(messages)
    cards = guidelines.retrieve(q)
    clinical = guidelines.is_clinical(q)
    if m == "answer" and clinical and not cards:
        return guidelines.not_found(c["model"])
    body = {"model": c["model"], "temperature": 0.2, "response_format": {"type": "json_object"},
            "messages": [{"role": "system", "content": PROMPT["system"]},
                         {"role": "system", "content": f"Ward data right now:\n{ward_context or 'Not available.'}"},
                         {"role": "system", "content": "APPROVED SOURCES (Kenyan Ministry of Health guidance and Kenyan law; "
                                                       f"cite by id):\n{guidelines.for_prompt(cards)}"},
                         *[{**m, "content": without_name(m["content"])} if m.get("role") == "user" else m
                           for m in messages[-12:]],
                         {"role": "system", "content": PROMPT["ask_mode" if m == "ask" else "answer_mode"]}]}
    text = (call or _call_model)(body)
    try:
        out = json.loads(text[text.index("{"): text.rindex("}") + 1])
    except ValueError:
        out = {"type": "answer", "steps": [], "answer": text.strip(), "check": "", "confidence": "low", "used": [], "cites": []}
    if m == "ask" and out.get("type") != "questions":
        out = {"type": "questions", "intro": "", "questions": out.get("questions") or
               [{"q": "Can you tell me a bit more: which ward, and what have you seen so far?", "options": []}]}
    if m == "ask":
        return {**out, "model": c["model"]}
    if out.get("type") != "answer":
        out = {"type": "answer", "steps": [], "answer": str(out.get("intro", "")), "check": "", "confidence": "low",
               "used": [], "cites": []}
    return guidelines.guard(out, cards, clinical, c["model"])


def _call_model(body: dict) -> str:
    c = config()
    r = httpx.post(f"{c['url']}/chat/completions", json=body, timeout=90,
                   headers={"Authorization": f"Bearer {c['key']}"} if c["key"] else {})
    if r.status_code == 429:
        raise RuntimeError("The free Advisor is busy (rate limit). Try again in a minute.")
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"]
