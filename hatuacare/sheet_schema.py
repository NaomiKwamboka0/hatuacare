"""What the Google Sheet looks like to a nurse, and how HatuaCare reads it.

The sheet uses plain column names and plain words ("Ready to go home",
"Used"). HatuaCare keeps its own field names inside the code and converts
at the edge, here, so the sheet can stay simple.
"""

from __future__ import annotations

import re
import secrets

# internal table → tab name in the sheet
TAB = {"Ward_Notes": "Patients", "Stock_Ledger": "Supplies", "Stock_Items": "Items"}

PATIENT_COLS = ["Time", "Ward", "Bed", "IP No.", "Patient name", "Patient ID", "What happened", "BP", "Pulse", "Temp °C", "SpO2 %",
                "Other readings", "Warning", "Medicine given", "Note", "Approved by"]
SUPPLY_COLS = ["Time", "Ward", "Item", "What happened", "Qty", "Expiry date", "What was said"]
ITEM_COLS = ["Item", "Unit", "Price (KSh)", "Days to deliver", "Weight per unit (kg)", "Waste type", "Other names"]
COLS = {"Ward_Notes": PATIENT_COLS, "Stock_Ledger": SUPPLY_COLS, "Stock_Items": ITEM_COLS}

PATIENT_EVENT = {"observation": "Check", "admission": "Admitted", "ready_for_discharge": "Ready to go home",
                 "discharge": "Discharged", "transfer": "Transferred", "death": "Died"}
SUPPLY_EVENT = {"use": "Used", "receive": "Received", "count": "Counted", "expire": "Expired", "waste": "Wasted"}
_PE = {v.lower(): k for k, v in PATIENT_EVENT.items()}
_SE = {v.lower(): k for k, v in SUPPLY_EVENT.items()}

# readings that don't get their own column go together in "Other readings"
OTHER = [("resp_rate", "RR", ""), ("pain_score", "Pain", "/10"), ("blood_sugar_mmol", "Sugar", " mmol/L"),
         ("urine_ml", "Urine", " ml"), ("fetal_heart_bpm", "FHR", ""), ("cervix_cm", "Cervix", " cm"),
         ("contractions_per_10min", "Contractions", "/10min"), ("weight_kg", "Weight", " kg"),
         ("news_score", "NEWS", "")]


def _v(x):
    return "" if x is None else x


def to_sheet(table: str, r: dict) -> dict:
    if table == "Ward_Notes":
        bp = f"{r['bp_systolic']}/{r.get('bp_diastolic') or '?'}" if r.get("bp_systolic") not in (None, "") else ""
        other = " · ".join(f"{lab} {r[k]}{unit}" for k, lab, unit in OTHER if r.get(k) not in (None, ""))
        return {"Time": str(r.get("recorded_at", "")).replace("T", " "), "Ward": _v(r.get("ward")), "Bed": _v(r.get("bed")),
                "IP No.": _v(r.get("patient_ref")),
                "Patient name": _v(r.get("patient_name")), "Patient ID": _v(r.get("patient_id")),
                "What happened": PATIENT_EVENT.get(r.get("event") or "observation", r.get("event")),
                "BP": bp, "Pulse": _v(r.get("pulse_bpm")), "Temp °C": _v(r.get("temp_c")),
                "SpO2 %": _v(r.get("spo2_pct")), "Other readings": other, "Warning": _v(r.get("flags")),
                "Medicine given": _v(r.get("medications")),
                "Note": _v(r.get("notes")) or _v(r.get("transcript")), "Approved by": _v(r.get("approved_by_role"))}
    if table == "Stock_Ledger":
        return {"Time": str(r.get("recorded_at", "")).replace("T", " "), "Ward": _v(r.get("ward")), "Item": _v(r.get("item")),
                "What happened": SUPPLY_EVENT.get(r.get("event"), r.get("event")), "Qty": r.get("qty"),
                "Expiry date": _v(r.get("batch_expiry")), "What was said": _v(r.get("transcript"))}
    if table == "Stock_Items":
        return {"Item": _v(r.get("item")), "Unit": _v(r.get("unit")), "Price (KSh)": r.get("unit_cost_ksh"),
                "Days to deliver": r.get("lead_time_days"), "Weight per unit (kg)": r.get("unit_weight_kg"),
                "Waste type": _v(r.get("waste_stream")),
                "Other names": ", ".join(a for a in str(r.get("aliases", "")).split("|") if a)}
    raise ValueError(table)


def _num(x):
    try:
        f = float(str(x).replace(",", ""))
        return int(f) if f.is_integer() else f
    except (TypeError, ValueError):
        return None


def from_sheet(table: str, r: dict) -> dict:
    if table == "Ward_Notes":
        out = {"recorded_at": r.get("Time", ""), "ward": r.get("Ward", ""), "bed": r.get("Bed", ""),
               "patient_ref": r.get("IP No.", ""), "patient_name": r.get("Patient name", ""),
               "patient_id": r.get("Patient ID", ""),
               "event": _PE.get(str(r.get("What happened", "")).lower(), "observation"),
               "pulse_bpm": _num(r.get("Pulse")), "temp_c": _num(r.get("Temp °C")), "spo2_pct": _num(r.get("SpO2 %")),
               "flags": r.get("Warning", ""), "medications": r.get("Medicine given", ""),
               "notes": r.get("Note", ""), "transcript": r.get("Note", ""), "approved_by_role": r.get("Approved by", "")}
        m = re.match(r"\s*(\d+)\s*/\s*(\d+)", str(r.get("BP", "")))
        if m:
            out["bp_systolic"], out["bp_diastolic"] = int(m.group(1)), int(m.group(2))
        other = str(r.get("Other readings", ""))
        for k, lab, _ in OTHER:
            m = re.search(rf"\b{lab}\s+([\d.]+)", other)
            if m:
                out[k] = _num(m.group(1))
        return out
    if table == "Stock_Ledger":
        return {"recorded_at": r.get("Time", ""), "ward": r.get("Ward", ""), "item": r.get("Item", ""),
                "event": _SE.get(str(r.get("What happened", "")).lower(), str(r.get("What happened", "")).lower()),
                "qty": _num(r.get("Qty")) or 0, "batch_expiry": r.get("Expiry date", ""),
                "transcript": r.get("What was said", "")}
    if table == "Stock_Items":
        name = str(r.get("Item", "")).strip()
        return {"item_id": re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_"), "item": name,
                "unit": r.get("Unit", ""), "aliases": str(r.get("Other names", "")).replace(",", "|"),
                "lead_time_days": r.get("Days to deliver") or 7, "unit_cost_ksh": r.get("Price (KSh)") or 0,
                "unit_weight_kg": r.get("Weight per unit (kg)") or 0, "waste_stream": r.get("Waste type") or "general"}
    raise ValueError(table)


ID_LETTERS = "23456789ABCDEFGHJKMNPQRSTVWXYZ"  # no 0/O, 1/I/L, U: easy to read aloud and copy by hand


def new_patient_id() -> str:
    """A new HatuaCare Patient ID, like HC-7K3P9Q. Used only when the hospital has no number of its own for her."""
    return "HC-" + "".join(secrets.choice(ID_LETTERS) for _ in range(6))


def assign_patient_id(row: dict, earlier: list[dict]) -> dict:
    """Keep the ID the nurse typed; else reuse the one on an earlier note with the same IP number; else make one."""
    if str(row.get("patient_id") or "").strip():
        return {**row, "patient_id": str(row["patient_id"]).strip().upper()}
    if not row.get("patient_ref") and not row.get("patient_name"):
        return row
    ref = str(row.get("patient_ref") or "").upper()
    same = next((r for r in reversed(earlier) if ref and str(r.get("patient_ref") or "").upper() == ref and r.get("patient_id")), None)
    return {**row, "patient_id": same["patient_id"] if same else new_patient_id()}
