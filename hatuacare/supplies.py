"""Supplies by voice, and what the stock says about availability, waste,
over-ordering and carbon.

A nurse already says things like "tumetumia glavu nane" or "oxytocin tatu
zimeexpire". HatuaCare turns each sentence into one row of the
Stock_Ledger tab:

    use      we used / tumetumia / nimetumia
    receive  received from stores / tumepokea / imefika
    count    we have 40 left / zimebaki 40 / stock ni 40
    expire   expired / zimeexpire / zimepita tarehe
    waste    dropped, broken, contaminated, opened and not used / imeharibika / imeanguka

The stock maths runs on those rows, so the in-charge never fills a bin card.
"""

from __future__ import annotations

import csv
import math
import re
from dataclasses import asdict, dataclass
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Iterable, Optional

CATALOGUE_CSV = Path(__file__).parent / "data" / "stock_items.csv"

# Rizan et al. 2021 (UK hospital waste streams): high-temperature incineration
# ~1,074 kg CO2e per tonne. Most Kenyan facilities incinerate infectious,
# sharps and pharmaceutical waste, so we use it for those three streams.
KG_CO2E_PER_KG_INCINERATED = 1.074
INCINERATED = {"infectious", "sharps", "pharmaceutical"}

SW_NUMBERS = {
    "moja": 1, "mbili": 2, "tatu": 3, "nne": 4, "tano": 5, "sita": 6, "saba": 7, "nane": 8,
    "tisa": 9, "kumi": 10, "ishirini": 20, "thelathini": 30, "arobaini": 40, "hamsini": 50, "mia": 100,
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8,
    "nine": 9, "ten": 10, "twenty": 20, "fifty": 50, "hundred": 100, "a box of": 100, "a dozen": 12,
}

EVENT_CUES = [
    ("expire", r"\b(?:expired|expiring today|zime?expire|zimepita tarehe|imepita tarehe|past expiry)\b"),
    ("waste", r"\b(?:wasted|dropped|broken|broke|contaminated|discarded|thrown away|opened and not used|"
              r"imeharibika|zimeharibika|imeanguka|zimeanguka|imevunjika|tumetupa)\b"),
    ("receive", r"\b(?:received|receive|delivered|got from stores|from stores|supplied|"
                r"tumepokea|nimepokea|imefika|zimefika|zimeletwa)\b"),
    ("count", r"\b(?:left|remaining|remain|in stock|stock is|stock ni|we have|balance|"
              r"zimebaki|imebaki|tuna)\b"),
    ("use", r"\b(?:used|use|using|gave|given|administered|tumetumia|nimetumia|imetumika|zimetumika)\b"),
]

MONTHS = {m: i for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}


@dataclass
class StockItem:
    item_id: str
    item: str
    unit: str
    aliases: list[str]
    lead_time_days: int
    safety_days: int
    max_days: int
    unit_cost_ksh: float
    unit_weight_kg: float
    waste_stream: str


def load_catalogue(rows: Optional[Iterable[dict]] = None) -> list[StockItem]:
    """From the Stock_Items tab if given, else the built-in Kenyan ward list."""
    if rows is None:
        with CATALOGUE_CSV.open(encoding="utf-8") as f:
            rows = list(csv.DictReader(f))
    out = []
    for r in rows:
        if not r.get("item_id"):
            continue
        out.append(StockItem(
            item_id=str(r["item_id"]).strip(), item=str(r["item"]), unit=str(r.get("unit") or "piece"),
            aliases=[a.strip().lower() for a in str(r.get("aliases", "")).split("|") if a.strip()]
            + [str(r["item"]).lower()],
            lead_time_days=int(float(r.get("lead_time_days") or 7)),
            # simple rule when the sheet doesn't say: keep a buffer as long as the delivery time
            safety_days=int(float(r.get("safety_days") or r.get("lead_time_days") or 7)),
            max_days=int(float(r.get("max_days") or 60)),
            unit_cost_ksh=float(r.get("unit_cost_ksh") or 0),
            unit_weight_kg=float(r.get("unit_weight_kg") or 0),
            waste_stream=str(r.get("waste_stream") or "general"),
        ))
    return out


@dataclass
class StockEvent:
    recorded_at: str
    ward: str
    item_id: str
    item: str
    event: str
    qty: float
    unit: str
    batch_expiry: str = ""
    transcript: str = ""


def _qty(clause: str, alias_span: tuple[int, int]) -> Optional[float]:
    # Number closest to the item name wins ("8 gloves", "glavu 8", "glavu nane").
    best, dist = None, 10 ** 9
    for m in re.finditer(r"\b\d+(?:[.,]\d+)?\b", clause):
        # skip years and dates
        if re.match(r"\s*(?:mg|mcg|g|ml|iu|units?|%|cm|kg)\b", clause[m.end():]):
            continue  # a dose or size, not a count
        if re.match(r"(?:19|20)\d\d$", m.group()) or re.search(r"\d+[/-]\d+", clause[max(0, m.start()-3):m.end()+3]):
            continue
        d = min(abs(m.start() - alias_span[1]), abs(alias_span[0] - m.end()))
        if d < dist:
            best, dist = float(m.group().replace(",", ".")), d
    if best is None:
        for word, n in SW_NUMBERS.items():
            m = re.search(rf"\b{word}\b", clause)
            if m:
                d = min(abs(m.start() - alias_span[1]), abs(alias_span[0] - m.end()))
                if d < dist:
                    best, dist = float(n), d
    return best


def _expiry(clause: str) -> str:
    m = re.search(r"(?:expir\w*|exp|tarehe ya mwisho)\D{0,12}(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?", clause)
    if m:
        return date(int(m.group(1)), int(m.group(2)), int(m.group(3) or 1)).isoformat()
    m = re.search(r"(?:expir\w*|exp)\D{0,12}(\d{1,2})[-/](\d{4})", clause)
    if m:
        return date(int(m.group(2)), int(m.group(1)), 1).isoformat()
    m = re.search(r"(?:expir\w*|exp)\w*\s+(?:in\s+)?([a-z]{3})[a-z]*\s+(\d{4})", clause)
    if m and m.group(1) in MONTHS:
        return date(int(m.group(2)), MONTHS[m.group(1)], 1).isoformat()
    return ""


def extract_supplies(transcript: str, catalogue: list[StockItem], *, ward: str = "",
                     now: Optional[datetime] = None) -> list[StockEvent]:
    stamp = (now or datetime.now()).isoformat(timespec="minutes")
    text = " ".join(transcript.lower().split())
    # one clause per item mention: split on punctuation and "and" / "na"
    clauses = re.split(r"[.;\n]|,(?!\d)|\band\b|\bna\b(?= )", text)
    events: list[StockEvent] = []
    last_event = "use"
    aliases = sorted(((a, it) for it in catalogue for a in it.aliases), key=lambda x: -len(x[0]))
    for clause in clauses:
        clause = clause.strip()
        if not clause:
            continue
        ev = next((e for e, pat in EVENT_CUES if re.search(pat, clause)), None)
        if ev:
            last_event = ev
        hit = None
        for alias, it in aliases:
            m = re.search(rf"\b{re.escape(alias)}\b", clause)
            if m:
                hit = (it, m.span())
                break
        if not hit:
            continue
        it, span = hit
        qty = _qty(clause, span)
        if qty is None:
            continue
        events.append(StockEvent(stamp, ward, it.item_id, it.item, ev or last_event, qty, it.unit,
                                 _expiry(clause), transcript.strip()))
    return events


# ---------------------------------------------------------------- analytics

def _day(s: str) -> date:
    return datetime.fromisoformat(str(s)[:16]).date()


def _with_ids(ledger: Iterable[dict], catalogue: list[StockItem]) -> list[dict]:
    """Rows read from the sheet carry the item name only; match it to the item list."""
    by_name = {c.item.lower(): c.item_id for c in catalogue}
    out = []
    for r in ledger:
        if not r.get("item_id"):
            r = {**r, "item_id": by_name.get(str(r.get("item", "")).strip().lower(), "")}
        out.append(r)
    return out


def stock_status(ledger: Iterable[dict], catalogue: list[StockItem], *, today: Optional[date] = None,
                 window_days: int = 14) -> list[dict]:
    """One row per ward and item: on hand, daily use, days of cover and what to do."""
    today = today or date.today()
    ledger = _with_ids(ledger, catalogue)
    cat = {c.item_id: c for c in catalogue}
    by: dict[tuple[str, str], list[dict]] = {}
    for r in ledger:
        if r.get("item_id") in cat:
            by.setdefault((r.get("ward") or "Unassigned", r["item_id"]), []).append(r)

    out = []
    for (ward, iid), rows in sorted(by.items()):
        it = cat[iid]
        rows.sort(key=lambda r: str(r["recorded_at"]))
        on_hand = 0.0
        for r in rows:
            q = float(r.get("qty") or 0)
            ev = r.get("event")
            if ev == "count":
                on_hand = q
            elif ev == "receive":
                on_hand += q
            elif ev in ("use", "expire", "waste"):
                on_hand -= q
        on_hand = max(0.0, on_hand)  # below zero means a recount is due, not negative stock
        since = today - timedelta(days=window_days)
        used = sum(float(r.get("qty") or 0) for r in rows if r.get("event") == "use" and _day(r["recorded_at"]) > since)
        first = min(_day(r["recorded_at"]) for r in rows)
        days = max(1, min(window_days, (today - first).days + 1))
        daily = used / days
        cover = math.inf if daily == 0 else on_hand / daily
        target = daily * (it.lead_time_days + it.safety_days + 14)  # stock for lead time + buffer + 2 weeks
        order = max(0, math.ceil(target - on_hand)) if daily else 0
        excess = max(0.0, on_hand - daily * it.max_days) if daily else 0.0

        if on_hand <= 0:
            action = "Stock-out: request now"
        elif cover < it.lead_time_days + it.safety_days:
            action = f"Order {order} {it.unit}s"
        elif daily and cover > it.max_days:
            action = "Overstocked: do not order"
        else:
            action = "OK"

        # batches that will expire before the ward can use them
        at_risk = 0.0
        for r in rows:
            exp = r.get("batch_expiry")
            if r.get("event") == "receive" and exp:
                days_left = (date.fromisoformat(str(exp)[:10]) - today).days
                usable = daily * max(days_left, 0)
                at_risk += max(0.0, min(float(r.get("qty") or 0), on_hand) - usable) if days_left <= 90 else 0
        out.append({
            "ward": ward, "item_id": iid, "item": it.item, "unit": it.unit,
            "on_hand": round(on_hand, 1), "daily_use": round(daily, 1),
            "days_of_cover": None if cover == math.inf else round(cover, 1),
            "action": action, "suggested_order": order if action.startswith(("Order", "Stock-out")) else 0,
            "excess_units": round(excess), "excess_value_ksh": round(excess * it.unit_cost_ksh),
            "expiry_risk_units": round(at_risk), "expiry_risk_ksh": round(at_risk * it.unit_cost_ksh),
        })
    _add_transfers(out)
    return out


def _add_transfers(rows: list[dict]) -> None:
    """If one ward is overstocked and another is short of the same item,
    move it before anyone buys more."""
    for short in rows:
        if not short["action"].startswith(("Order", "Stock-out")):
            continue
        for extra in rows:
            if extra["item_id"] == short["item_id"] and extra["ward"] != short["ward"] and extra["excess_units"] > 0:
                n = min(extra["excess_units"], short["suggested_order"] or extra["excess_units"])
                short["transfer"] = f"Take {n} from {extra['ward']} instead of buying"
                extra["transfer"] = f"Send {n} to {short['ward']}"


def waste_summary(ledger: Iterable[dict], catalogue: list[StockItem], *, since: Optional[date] = None) -> dict:
    """Money and kilograms lost to expiry and waste, plus the waste stream
    created by what was used, and its rough carbon cost."""
    ledger = _with_ids(ledger, catalogue)
    cat = {c.item_id: c for c in catalogue}
    lost_ksh = 0.0
    lost_units: dict[str, float] = {}
    kg = {"infectious": 0.0, "sharps": 0.0, "pharmaceutical": 0.0, "general": 0.0}
    avoidable_kg = 0.0
    for r in ledger:
        it = cat.get(r.get("item_id"))
        if not it or (since and _day(r["recorded_at"]) < since):
            continue
        q = float(r.get("qty") or 0)
        ev = r.get("event")
        if ev in ("use", "expire", "waste"):
            kg[it.waste_stream] = kg.get(it.waste_stream, 0.0) + q * it.unit_weight_kg
        if ev in ("expire", "waste"):
            lost_ksh += q * it.unit_cost_ksh
            lost_units[it.item] = lost_units.get(it.item, 0) + q
            avoidable_kg += q * it.unit_weight_kg
    co2 = sum(v for k, v in kg.items() if k in INCINERATED) * KG_CO2E_PER_KG_INCINERATED
    avoidable_co2 = avoidable_kg * KG_CO2E_PER_KG_INCINERATED
    return {
        "lost_ksh": round(lost_ksh), "lost_units": {k: round(v) for k, v in lost_units.items()},
        "waste_kg": {k: round(v, 2) for k, v in kg.items()},
        "kg_co2e": round(co2, 2), "avoidable_kg": round(avoidable_kg, 2),
        "avoidable_kg_co2e": round(avoidable_co2, 2),
        "factor_note": "1.074 kg CO2e per kg incinerated (Rizan et al. 2021, high-temperature incineration)",
    }


def to_rows(events: list[StockEvent]) -> list[dict]:
    return [asdict(e) for e in events]
