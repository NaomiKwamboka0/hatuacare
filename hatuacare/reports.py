"""Daily Bed Return (DBR) and SBAR shift handover, built from approved entries.

Nurses told us the Kardex, the DBR and the registers are the paperwork that
eats their shift. Once each note is spoken and approved, these two documents
are just a summary of rows that already exist.
"""

from __future__ import annotations

from collections import defaultdict
from typing import Iterable


def daily_bed_return(rows: Iterable[dict], *, date: str, beds_total: int | None = None) -> dict:
    """Count admissions, discharges, transfers and deaths per ward for one day.

    `rows` are approved entries (dicts as written to the sheet). Occupied beds
    are the distinct beds with an entry that day minus those discharged,
    transferred out or deceased.
    """
    wards: dict[str, dict] = defaultdict(lambda: {
        "admissions": 0, "discharges": 0, "transfers_out": 0, "deaths": 0,
        "beds_seen": set(), "beds_left": set(), "flags": 0,
    })
    for r in rows:
        if not str(r.get("recorded_at", "")).startswith(date):
            continue
        w = wards[r.get("ward") or "Unassigned"]
        ev = r.get("event", "observation")
        bed = r.get("bed") or r.get("patient_ref") or ""
        if bed:
            w["beds_seen"].add(bed)
        if ev == "admission":
            w["admissions"] += 1
        elif ev == "discharge":
            w["discharges"] += 1
            w["beds_left"].add(bed)
        elif ev == "transfer":
            w["transfers_out"] += 1
            w["beds_left"].add(bed)
        elif ev == "death":
            w["deaths"] += 1
            w["beds_left"].add(bed)
        if r.get("flags"):
            w["flags"] += 1

    out = {}
    for name, w in sorted(wards.items()):
        occupied = len(w["beds_seen"] - w["beds_left"])
        out[name] = {
            "admissions": w["admissions"],
            "discharges": w["discharges"],
            "transfers_out": w["transfers_out"],
            "deaths": w["deaths"],
            "occupied_beds": occupied,
            "patients_flagged": w["flags"],
        }
        if beds_total:
            out[name]["occupancy_pct"] = round(100 * occupied / beds_total, 1)
    return {"date": date, "wards": out}


def _vitals(r: dict) -> str:
    bits = []
    if r.get("bp_systolic"):
        bits.append(f"BP {r['bp_systolic']}/{r.get('bp_diastolic', '?')}")
    for key, label, unit in [
        ("temp_c", "T", "°C"), ("pulse_bpm", "P", ""), ("resp_rate", "RR", ""),
        ("spo2_pct", "SpO2", "%"), ("fetal_heart_bpm", "FHR", ""), ("cervix_cm", "Cx", "cm"),
    ]:
        v = r.get(key)
        if v not in (None, ""):
            bits.append(f"{label} {v}{unit}")
    return ", ".join(bits) or "no vitals recorded"


def sbar_handover(rows: Iterable[dict]) -> list[dict]:
    """One SBAR card per bed, from the latest approved entry for that bed.
    Flagged patients come first so the incoming nurse sees them first."""
    latest: dict[str, dict] = {}
    for r in rows:
        key = f"{r.get('ward', '')}|{r.get('bed') or r.get('patient_ref') or 'unknown'}"
        if key not in latest or str(r.get("recorded_at")) >= str(latest[key].get("recorded_at")):
            latest[key] = r
    cards = []
    for r in latest.values():
        if r.get("event") in ("discharge", "death", "transfer"):
            continue
        cards.append({
            "bed": r.get("bed") or r.get("patient_ref") or "?",
            "ward": r.get("ward", ""),
            "situation": r.get("flags") or "Stable on last check",
            "background": r.get("notes") or r.get("transcript", "")[:160],
            "assessment": _vitals(r) + (f"; NEWS {r['news_score']}" if r.get("news_score") not in (None, "") else ""),
            "recommendation": "Review now" if r.get("flags") else "Continue care plan",
            "last_check": r.get("recorded_at", ""),
        })
    cards.sort(key=lambda c: (c["situation"] == "Stable on last check", c["ward"], c["bed"]))
    return cards
