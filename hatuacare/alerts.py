"""Alerts: what the team should do now, who should do it, and why.

Each alert comes from rows that already exist (Patients, Supplies, Items),
so every alert can point back to them. An alert stays until someone marks
it done, or until the problem goes away on its own.
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timedelta
from pathlib import Path
from typing import Optional

from . import store
from .reports import capacity
from .supplies import StockItem, stock_status

READY_HOURS = 4      # a patient ready this long and still in a bed is an alert
URGENT_HOURS = 12    # ... and urgent after this long
WARNING_HOURS = 6    # danger signs on notes newer than this


def _id(*parts) -> str:
    return hashlib.sha1("|".join(str(p) for p in parts).encode()).hexdigest()[:12]


def _ack_path() -> Path:
    return store.DATA_DIR / "alerts_done.json"


def _sent_path() -> Path:
    return store.DATA_DIR / "alerts_sent.json"


def _load(p: Path) -> dict:
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save(p: Path, d: dict) -> None:
    store.DATA_DIR.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(d), encoding="utf-8")


def build(catalogue: list[StockItem], *, now: Optional[datetime] = None) -> list[dict]:
    now = now or datetime.now()
    notes = store.read("Ward_Notes")
    alerts: list[dict] = []

    # 1. Beds: patients ready to go home but still in a bed
    cap = capacity(notes, now=now)
    for w in cap["waiting"]:
        if w["waiting_hours"] < READY_HOURS:
            continue
        urgent = w["waiting_hours"] >= URGENT_HOURS
        alerts.append({
            "id": _id("bed", w["ward"], w["bed"]),
            "level": "urgent" if urgent else "action",
            "kind": "Beds",
            "title": f"Free bed {w['bed']} in {w['ward'] or 'the ward'}: ready to go home {w['waiting_hours']:.0f} h ago",
            "who": "Ward in-charge, billing / records office",
            "do": ["Finish the discharge summary and medicines to take home",
                   "Clear the bill, or start the waiver or SHA claim if the family can't pay today",
                   "Tell admissions the bed is free as soon as the patient leaves"],
            "why": "Marked 'Ready to go home' in Patients with no 'Discharged' row after it.",
            "goto": {"tab": "Patients", "filters": {"Bed": str(w["bed"])}},
        })

    # 2. Danger signs on recent notes
    for r in notes:
        if not r.get("flags"):
            continue
        try:
            t = datetime.fromisoformat(str(r["recorded_at"])[:16])
        except ValueError:
            continue
        if now - t > timedelta(hours=WARNING_HOURS):
            continue
        alerts.append({
            "id": _id("warn", r.get("ward"), r.get("bed"), r.get("recorded_at")),
            "level": "urgent",
            "kind": "Patients",
            "title": f"Review bed {r.get('bed') or '?'} in {r.get('ward') or 'the ward'} now",
            "who": "Nurse in charge of the bed, doctor or clinical officer on call",
            "do": [f"Warning: {r['flags']}", "Repeat the observations", "Call the doctor and write down what was done"],
            "why": f"Note approved at {str(r['recorded_at'])[11:16]}.",
            "goto": {"tab": "Patients", "filters": {"Bed": str(r.get("bed") or "")}},
        })

    # 3–6. Supplies
    for s in stock_status(store.read("Stock_Ledger"), catalogue, today=now.date()):
        where = {"tab": "Stock", "filters": {"Ward": s["ward"], "Item": s["item"]}}
        if s["action"].startswith("Stock-out"):
            steps = [f"Request {s['suggested_order']} {s['unit']}s from stores today"]
            if s.get("transfer"):
                steps.insert(0, s["transfer"])
            alerts.append({"id": _id("out", s["ward"], s["item_id"]), "level": "urgent", "kind": "Stock",
                           "title": f"{s['item']} is out in {s['ward']}", "who": "Ward in-charge, pharmacy / stores",
                           "do": steps, "why": f"Uses about {s['daily_use']:g} a day; the count has reached zero.",
                           "goto": where})
        elif s["action"].startswith("Order"):
            alerts.append({"id": _id("order", s["ward"], s["item_id"]), "level": "action", "kind": "Stock",
                           "title": f"Order {s['suggested_order']} {s['item']} for {s['ward']}",
                           "who": "Ward in-charge", "do": [f"About {s['days_of_cover']} days left. Send the request now so it arrives in time"],
                           "why": "Fewer days left than twice the delivery time.", "goto": where})
        if s["excess_value_ksh"] >= 1000:
            steps = ["Don't order this item until the stock comes down"]
            if s.get("transfer"):
                steps.append(s["transfer"])
            alerts.append({"id": _id("over", s["ward"], s["item_id"]), "level": "info", "kind": "Stock",
                           "title": f"Too much {s['item']} in {s['ward']}: KSh {s['excess_value_ksh']:,} on the shelf",
                           "who": "Ward in-charge, pharmacy", "do": steps,
                           "why": "More than 60 days of stock at the current rate of use.", "goto": where})
        if s["expiry_risk_units"] > 0:
            alerts.append({"id": _id("exp", s["ward"], s["item_id"]), "level": "action", "kind": "Stock",
                           "title": f"{s['expiry_risk_units']} {s['item']} may expire before use in {s['ward']}",
                           "who": "Ward in-charge, pharmacy",
                           "do": ["Use the oldest batch first", "Offer the extra to a busier ward before it expires"],
                           "why": "A received batch expires sooner than the ward can use it.",
                           "goto": {"tab": "Supplies", "filters": {"Ward": s["ward"], "Item": s["item"]}}})

    done = _load(_ack_path())
    order = {"urgent": 0, "action": 1, "info": 2}
    out = [a for a in alerts if a["id"] not in done]
    out.sort(key=lambda a: order[a["level"]])
    return out


def mark_done(alert_id: str, by: str = "Nurse") -> None:
    d = _load(_ack_path())
    d[alert_id] = {"by": by, "at": datetime.now().isoformat(timespec="minutes")}
    _save(_ack_path(), d)


def notify_team(alerts: list[dict]) -> dict:
    """Send urgent alerts the team hasn't been told about yet: to the Alerts tab
    of the Google Sheet, which also emails the team (see apps_script/Code.gs)."""
    sent = _load(_sent_path())
    new = [a for a in alerts if a["level"] == "urgent" and a["id"] not in sent]
    if not new:
        return {"notified": 0}
    rows = [{"Time": datetime.now().strftime("%Y-%m-%d %H:%M"), "Level": a["level"], "Alert": a["title"],
             "Who": a["who"], "What to do": " / ".join(a["do"]), "Why": a["why"]} for a in new]
    ok = store.post_raw("Alerts", ["Time", "Level", "Alert", "Who", "What to do", "Why"], rows)
    if ok:
        for a in new:
            sent[a["id"]] = datetime.now().isoformat(timespec="minutes")
        _save(_sent_path(), sent)
    return {"notified": len(new) if ok else 0, "pending": 0 if ok else len(new)}
