"""Where approved notes go.

1. Always: a local CSV on the device (works with no data bundle).
2. When HATUA_SHEET_WEBHOOK is set: the Google Sheet, through the Apps Script
   in apps_script/Code.gs. Rows that fail to send stay queued and are retried
   on the next approval or on /api/sync.
"""

from __future__ import annotations

import csv
import json
import os
from pathlib import Path

import httpx

DATA_DIR = Path(os.environ.get("HATUA_DATA_DIR", Path.home() / ".hatuacare"))
LOCAL_CSV = DATA_DIR / "ward_notes.csv"
QUEUE = DATA_DIR / "queue.jsonl"

COLUMNS = [
    "recorded_at", "approved_by_role", "facility", "ward", "bed", "patient_ref", "event",
    "temp_c", "bp_systolic", "bp_diastolic", "pulse_bpm", "resp_rate", "spo2_pct",
    "pain_score", "blood_sugar_mmol", "weight_kg", "urine_ml", "fetal_heart_bpm",
    "cervix_cm", "contractions_per_10min", "alert", "news_score", "flags",
    "medications", "notes", "transcript",
]


def _webhook() -> str:
    return os.environ.get("HATUA_SHEET_WEBHOOK", "")


def _clean(row: dict) -> dict:
    return {c: ("" if row.get(c) is None else row.get(c)) for c in COLUMNS}


def save_local(row: dict) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    new = not LOCAL_CSV.exists()
    with LOCAL_CSV.open("a", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS)
        if new:
            w.writeheader()
        w.writerow(_clean(row))


def read_local() -> list[dict]:
    if not LOCAL_CSV.exists():
        return []
    with LOCAL_CSV.open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _send(rows: list[dict]) -> bool:
    url = _webhook()
    if not url:
        return False
    body = {"secret": os.environ.get("HATUA_SHEET_SECRET", ""), "columns": COLUMNS,
            "rows": [[_clean(r)[c] for c in COLUMNS] for r in rows]}
    try:
        r = httpx.post(url, json=body, timeout=30, follow_redirects=True)
        return r.status_code == 200 and r.json().get("ok") is True
    except Exception:
        return False


def sync() -> dict:
    """Send queued rows to the sheet. Returns counts."""
    if not QUEUE.exists():
        return {"sent": 0, "queued": 0}
    rows = [json.loads(l) for l in QUEUE.read_text(encoding="utf-8").splitlines() if l.strip()]
    if rows and _send(rows):
        QUEUE.unlink()
        return {"sent": len(rows), "queued": 0}
    return {"sent": 0, "queued": len(rows)}


def approve(row: dict) -> dict:
    save_local(row)
    if not _webhook():
        return {"sent": 0, "queued": 0, "sheet": "not configured"}
    with QUEUE.open("a", encoding="utf-8") as f:
        f.write(json.dumps(_clean(row)) + "\n")
    return sync()
