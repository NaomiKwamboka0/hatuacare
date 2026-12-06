"""Google Sheets is the database.

Each tab is a table, with plain column names (see sheet_schema.py):

    Patients  one row per approved patient note        (internally Ward_Notes)
    Supplies  one row per approved supply event         (internally Stock_Ledger)
    Items     the ward's item list, set up once         (internally Stock_Items)

HatuaCare talks to the sheet through the Apps Script in apps_script/Code.gs
(HATUA_SHEET_WEBHOOK). Every approved row is also kept in a CSV on the device,
so the ward keeps working with no bundle; queued rows go up on the next save
or on /api/sync. Without a webhook the device CSVs are the database.
"""

from __future__ import annotations

import csv
import json
import os
from pathlib import Path

import httpx

from .sheet_schema import COLS, TAB, from_sheet, to_sheet

DATA_DIR = Path(os.environ.get("HATUA_DATA_DIR", Path.home() / ".hatuacare"))

NOTE_COLUMNS = [
    "recorded_at", "approved_by_role", "facility", "ward", "bed", "patient_ref", "patient_name", "patient_id", "event",
    "temp_c", "bp_systolic", "bp_diastolic", "pulse_bpm", "resp_rate", "spo2_pct",
    "pain_score", "blood_sugar_mmol", "weight_kg", "urine_ml", "fetal_heart_bpm",
    "cervix_cm", "contractions_per_10min", "alert", "news_score", "flags",
    "medications", "notes", "transcript",
]
STOCK_COLUMNS = [
    "recorded_at", "approved_by_role", "facility", "ward", "item_id", "item", "event", "qty",
    "unit", "batch_expiry", "transcript",
]
ITEM_COLUMNS = ["item_id", "item", "unit", "aliases", "lead_time_days", "unit_cost_ksh", "unit_weight_kg",
                "waste_stream"]
TABLES = {"Ward_Notes": NOTE_COLUMNS, "Stock_Ledger": STOCK_COLUMNS, "Stock_Items": ITEM_COLUMNS}
COLUMNS = NOTE_COLUMNS  # backwards compatible name


def _webhook() -> str:
    return os.environ.get("HATUA_SHEET_WEBHOOK", "")


def _secret() -> str:
    return os.environ.get("HATUA_SHEET_SECRET", "")


def _csv(tab: str) -> Path:
    return DATA_DIR / f"{tab.lower()}.csv"


def _queue(tab: str) -> Path:
    return DATA_DIR / f"{tab.lower()}.queue.jsonl"


def _clean(row: dict, cols: list[str]) -> dict:
    return {c: ("" if row.get(c) is None else row.get(c)) for c in cols}


def _append_local(tab: str, rows: list[dict]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    cols = TABLES[tab]
    path = _csv(tab)
    new = not path.exists()
    with path.open("a", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        if new:
            w.writeheader()
        for r in rows:
            w.writerow(_clean(r, cols))


def _read_local(tab: str) -> list[dict]:
    path = _csv(tab)
    if not path.exists():
        return []
    with path.open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _post(tab: str, rows: list[dict]) -> bool:
    if not _webhook():
        return False
    cols = COLS[tab]
    friendly = [to_sheet(tab, r) for r in rows]
    body = {"secret": _secret(), "tab": TAB[tab], "columns": cols,
            "rows": [[f.get(c, "") for c in cols] for f in friendly]}
    try:
        r = httpx.post(_webhook(), json=body, timeout=30, follow_redirects=True)
        return r.status_code == 200 and r.json().get("ok") is True
    except Exception:
        return False


def read_sheet(tab: str) -> list[dict] | None:
    """Rows of a tab from Google Sheets, or None when offline / not set up."""
    if not _webhook():
        return None
    try:
        r = httpx.get(_webhook(), params={"secret": _secret(), "tab": TAB.get(tab, tab)}, timeout=30,
                      follow_redirects=True)
        data = r.json()
        if not data.get("ok"):
            return None
        out = []
        for row in data["rows"]:
            rec = from_sheet(tab, row) if tab in COLS else dict(row)
            rec["_row"] = row.get("_row")  # the row number in the Google Sheet, for "where did this come from"
            out.append(rec)
        return out
    except Exception:
        return None


_META: dict = {}


def sheet_tabs() -> dict:
    """{tab name: gid} from the Google Sheet, so the app can link straight to a tab or a row."""
    if not _webhook():
        return {}
    if _META.get("tabs"):
        return _META["tabs"]
    try:
        r = httpx.get(_webhook(), params={"secret": _secret(), "tab": "_meta"}, timeout=20, follow_redirects=True)
        data = r.json()
        if data.get("ok"):
            _META["tabs"] = {t["name"]: t["gid"] for t in data.get("tabs", [])}
            return _META["tabs"]
    except Exception:
        pass
    return {}


def read(tab: str) -> list[dict]:
    """The sheet is the source of truth when reachable; otherwise this device's copy."""
    rows = read_sheet(tab)
    return rows if rows is not None else _read_local(tab)


def sync(tab: str | None = None) -> dict:
    sent = queued = 0
    for t in [tab] if tab else list(TABLES):
        q = _queue(t)
        if not q.exists():
            continue
        rows = [json.loads(l) for l in q.read_text(encoding="utf-8").splitlines() if l.strip()]
        if rows and _post(t, rows):
            q.unlink()
            sent += len(rows)
        else:
            queued += len(rows)
    return {"sent": sent, "queued": queued}


def save(tab: str, rows: list[dict]) -> dict:
    _append_local(tab, rows)
    if not _webhook():
        return {"sent": 0, "queued": 0, "sheet": "not configured"}
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with _queue(tab).open("a", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(_clean(r, TABLES[tab])) + "\n")
    return sync(tab)


# --- the names the rest of the app already uses
def approve(row: dict) -> dict:
    return save("Ward_Notes", [row])


def read_local() -> list[dict]:
    return read("Ward_Notes")


def post_raw(tab: str, columns: list[str], rows: list[dict]) -> bool:
    """Append rows to a sheet tab as they are (used for the Alerts tab)."""
    if not _webhook():
        return False
    body = {"secret": _secret(), "tab": tab, "columns": columns,
            "rows": [[r.get(c, "") for c in columns] for r in rows]}
    try:
        r = httpx.post(_webhook(), json=body, timeout=30, follow_redirects=True)
        return r.status_code == 200 and r.json().get("ok") is True
    except Exception:
        return False


def post_action(body: dict) -> bool:
    """Ask the sheet's Apps Script to do something: email a sign-in code, ask the admin, update Users."""
    if not _webhook():
        return False
    try:
        r = httpx.post(_webhook(), json={"secret": _secret(), **body}, timeout=30, follow_redirects=True)
        return r.status_code == 200 and r.json().get("ok") is True
    except Exception:
        return False
