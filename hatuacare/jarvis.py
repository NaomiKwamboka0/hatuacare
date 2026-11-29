"""Talk to a running OpenJarvis server (`jarvis serve`, default port 8000).

OpenJarvis does the voice work locally: speech-to-text with faster-whisper on
the nurse's own laptop or the ward PC, and an optional local model that tidies
the free-text part of the note. Nothing leaves the facility unless the
facility chooses a cloud backend.
"""

from __future__ import annotations

import json
import os
from typing import Optional

import httpx

JARVIS_URL = os.environ.get("OPENJARVIS_URL", "http://127.0.0.1:8000")
TIMEOUT = float(os.environ.get("OPENJARVIS_TIMEOUT", "120"))

# Words Whisper often mishears on a Kenyan ward. Passed as hotwords when the
# backend supports them (faster-whisper does).
HOTWORDS = "Kardex, SpO2, BP, NEWS, fetal heart, cervix, paracetamol, oxytocin, ceftriaxone, magnesium sulphate, wodi, kitanda"


def speech_health() -> dict:
    try:
        r = httpx.get(f"{JARVIS_URL}/v1/speech/health", timeout=5)
        return r.json()
    except Exception as exc:  # server not running
        return {"available": False, "reason": str(exc)}


def transcribe(audio: bytes, filename: str = "note.webm", language: Optional[str] = None) -> dict:
    files = {"file": (filename, audio)}
    data = {"hotwords": HOTWORDS}
    if language:
        data["language"] = language
    r = httpx.post(f"{JARVIS_URL}/v1/speech/transcribe", files=files, data=data, timeout=TIMEOUT)
    r.raise_for_status()
    return r.json()


PROMPT = """You help a Kenyan nurse write a Kardex entry. The note may mix English and Kiswahili.
Return JSON only, with keys: "notes" (one or two sentences in clear English: nursing observations, care given and plan),
"medications" (list of drug + dose given, as spoken). Do not invent vitals or numbers that were not said. Do not include patient names.
Note: {text}"""


def tidy_notes(transcript: str, model: Optional[str] = None) -> Optional[dict]:
    """Ask the local OpenJarvis model for the narrative part. Returns None if
    no model is reachable, so the app still works with rules only."""
    body = {
        "model": model or os.environ.get("OPENJARVIS_MODEL", "default"),
        "messages": [{"role": "user", "content": PROMPT.format(text=transcript)}],
        "temperature": 0,
    }
    try:
        r = httpx.post(f"{JARVIS_URL}/v1/chat/completions", json=body, timeout=TIMEOUT)
        r.raise_for_status()
        content = r.json()["choices"][0]["message"]["content"]
        start, end = content.find("{"), content.rfind("}")
        return json.loads(content[start:end + 1]) if start >= 0 else None
    except Exception:
        return None
