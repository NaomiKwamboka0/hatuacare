"""Turn a spoken nursing note (English, Kiswahili or a mix) into a structured
Kardex / observation entry.

Rule-based on purpose: it runs offline on a cheap phone or laptop, needs no
data bundle, and every number it pulls out can be traced back to the words
the nurse said. An LLM (through OpenJarvis) can fill the narrative fields on
top of this, but numbers always come from here.
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass, field
from datetime import datetime
from typing import Optional

NUM = r"(\d{1,3}(?:[.,]\d{1,2})?)"


def _f(x: str) -> float:
    return float(x.replace(",", "."))


@dataclass
class NursingEntry:
    transcript: str
    recorded_at: str = ""
    ward: str = ""
    bed: str = ""
    patient_ref: str = ""  # hospital / IP number
    patient_name: str = ""  # saved only in the facility's own sheet, never sent to an AI service
    patient_id: str = ""  # SHA / Client Registry or facility number, else a HatuaCare ID made at save time
    event: str = "observation"  # admission, ready_for_discharge, discharge, transfer, death, observation
    temp_c: Optional[float] = None
    bp_systolic: Optional[int] = None
    bp_diastolic: Optional[int] = None
    pulse_bpm: Optional[int] = None
    resp_rate: Optional[int] = None
    spo2_pct: Optional[int] = None
    pain_score: Optional[int] = None
    blood_sugar_mmol: Optional[float] = None
    weight_kg: Optional[float] = None
    urine_ml: Optional[int] = None
    fetal_heart_bpm: Optional[int] = None
    cervix_cm: Optional[float] = None
    contractions_per_10min: Optional[int] = None
    medications: list[str] = field(default_factory=list)
    alert: Optional[bool] = None  # False if "confused / drowsy" heard
    news_score: Optional[int] = None
    flags: list[str] = field(default_factory=list)
    notes: str = ""

    def to_row(self) -> dict:
        d = asdict(self)
        d["medications"] = "; ".join(self.medications)
        d["flags"] = "; ".join(self.flags)
        return d


# Each pattern: field, regex (case-insensitive), converter.
# Kiswahili cues: joto (temperature), presha / shinikizo la damu (BP),
# mapigo ya moyo (pulse), kupumua (breathing), oksijeni, sukari, uzito,
# maumivu (pain), mkojo (urine), moyo wa mtoto (fetal heart),
# njia ya uzazi (cervix), uchungu (contractions).
PATTERNS: list[tuple[str, str, type]] = [
    ("temp_c", rf"(?:temp(?:erature)?|joto)\D{{0,15}}?{NUM}", float),
    ("pulse_bpm", rf"(?:pulse|heart rate|\bhr\b|mapigo ya moyo|mapigo)\D{{0,15}}?(\d{{2,3}})", int),
    ("resp_rate", rf"(?:resp(?:iration|iratory)?(?: rate)?|\brr\b|breathing|kupumua)\D{{0,15}}?(\d{{1,2}})", int),
    ("spo2_pct", rf"(?:spo2|sp o2|sats?|saturation|oxygen|oksijeni)\D{{0,15}}?(\d{{2,3}})", int),
    ("pain_score", rf"(?:pain(?: score)?|maumivu)\D{{0,12}}?(\d{{1,2}})(?:\s*(?:/|over|out of|kati ya)\s*10)?", int),
    ("blood_sugar_mmol", rf"(?:blood sugar|\brbs\b|glucose|sukari)\D{{0,15}}?{NUM}", float),
    ("weight_kg", rf"(?:weight|uzito)\D{{0,12}}?{NUM}", float),
    ("urine_ml", rf"(?:urine(?: output)?|mkojo)\D{{0,15}}?(\d{{2,4}})", int),
    ("fetal_heart_bpm", rf"(?:fetal heart|\bfhr\b|foetal heart|moyo wa mtoto)\D{{0,15}}?(\d{{2,3}})", int),
    ("cervix_cm", rf"(?:cervix|cervical|dilat\w*|njia ya uzazi)\D{{0,20}}?{NUM}\s*(?:cm|sentimita|centimet)", float),
    ("contractions_per_10min", rf"(\d{{1,2}})\s*(?:contractions?|uchungu)", int),
]

BP = re.compile(
    r"(?:bp|blood pressure|presha|pressure|shinikizo la damu)\D{0,15}?(\d{2,3})\s*(?:/|over|juu ya|on)\s*(\d{2,3})",
    re.I,
)
BED = re.compile(r"(?:bed|kitanda)\s*(?:number|no\.?|namba)?\s*([a-z]?\d{1,3}[a-z]?)", re.I)
WARD = re.compile(r"(?:ward|wodi)\s+([a-z0-9]+(?: ward)?)", re.I)
REF = re.compile(r"(?:ip|in-?patient|hospital|file|op)\s*(?:number|no\.?|namba)?\s*([a-z]{0,3}\d{3,})", re.I)
NAME = re.compile(r"(?:\bpatient'?s?\s+name|\bname|\bjina(?:\s+lake|\s+la\s+mgonjwa)?)\s*(?:is\s+|ni\s+|:\s*)?"
                  r"([A-Za-z][A-Za-z'-]+(?:\s+[A-Za-z][A-Za-z'-]+){0,3})", re.I)
NAME_STOP = set("bed kitanda ip in-patient inpatient hospital file op age umri bp presha pulse temp joto na and ward wodi id "
                "patient admitted amelazwa".split())
PID = re.compile(r"(?:patient\s*id|sha\s*(?:number|no\.?)|cr\s*(?:number|no\.?)|client\s*registry(?:\s*(?:number|no\.?))?)"
                 r"\s*(?:is\s+|ni\s+|:\s*)?([a-z0-9][a-z0-9-]{3,})", re.I)


def spoken_name(text: str) -> str:
    """The name said after "name is" / "jina lake ni", up to the next word that starts another field."""
    m = NAME.search(text)
    if not m:
        return ""
    words = []
    for w in m.group(1).split():
        if w.lower() in NAME_STOP:
            break
        words.append(w)
    return " ".join(w[0].upper() + w[1:].lower() for w in words)


def without_name(text: str) -> str:
    """The same text with any spoken name replaced, so it can go to an AI service."""
    n = spoken_name(text)
    return re.sub(r"\s+".join(re.escape(w) for w in n.split()), "[name]", text, count=1, flags=re.I) if n else text


EVENTS = {
    "ready_for_discharge": r"\b(?:ready for discharge|fit for discharge|cleared for discharge|awaiting (?:the )?bill|"
                           r"waiting for (?:the )?bill|tayari kuruhusiwa|anasubiri bili|amekwama kwa bili)\b",
    "death": r"\b(?:died|passed away|deceased|amefariki|amekufa)\b",
    "discharge": r"\b(?:discharged|discharge home|ameruhusiwa|amerudi nyumbani)\b",
    "transfer": r"\b(?:transferred|transfer(?:red)? to|referred to|amehamishwa|amepelekwa)\b",
    "admission": r"\b(?:admitted|new admission|admission|amelazwa)\b",
}
CONFUSED = re.compile(r"\b(?:confused|drowsy|unresponsive|not alert|amechanganyikiwa|hajitambui)\b", re.I)
ALERT = re.compile(r"\b(?:alert|conscious|oriented|anajitambua)\b", re.I)
MEDS = re.compile(
    r"(?:given|gave|administered|amepewa|nimempa)\s+([a-z][a-z0-9 .\-]{2,40}?)(?=(?:,|\.|;| and | na |$))",
    re.I,
)


def news2(e: NursingEntry) -> Optional[int]:
    """NEWS2-style early warning score from the vitals that were spoken.

    Returns None when fewer than three of the six parameters were heard, so a
    half-recorded note is never reported as 'low risk'.
    """
    parts = []
    if e.resp_rate is not None:
        r = e.resp_rate
        parts.append(3 if r <= 8 else 1 if r <= 11 else 0 if r <= 20 else 2 if r <= 24 else 3)
    if e.spo2_pct is not None:
        s = e.spo2_pct
        parts.append(3 if s <= 91 else 2 if s <= 93 else 1 if s <= 95 else 0)
    if e.temp_c is not None:
        t = e.temp_c
        parts.append(3 if t <= 35.0 else 1 if t <= 36.0 else 0 if t <= 38.0 else 1 if t <= 39.0 else 2)
    if e.bp_systolic is not None:
        b = e.bp_systolic
        parts.append(3 if b <= 90 else 2 if b <= 100 else 1 if b <= 110 else 0 if b <= 219 else 3)
    if e.pulse_bpm is not None:
        p = e.pulse_bpm
        parts.append(3 if p <= 40 else 1 if p <= 50 else 0 if p <= 90 else 1 if p <= 110 else 2 if p <= 130 else 3)
    if e.alert is not None:
        parts.append(0 if e.alert else 3)
    if len(parts) < 3:
        return None
    return sum(parts)


def _flags(e: NursingEntry) -> list[str]:
    f = []
    if e.news_score is not None:
        if e.news_score >= 7:
            f.append(f"NEWS {e.news_score}: emergency review")
        elif e.news_score >= 5:
            f.append(f"NEWS {e.news_score}: urgent review")
    if e.bp_systolic and e.bp_diastolic and (e.bp_systolic >= 160 or e.bp_diastolic >= 110):
        f.append("Severe hypertension (check for pre-eclampsia if pregnant)")
    if e.fetal_heart_bpm is not None and not 110 <= e.fetal_heart_bpm <= 160:
        f.append(f"Fetal heart {e.fetal_heart_bpm} outside 110-160")
    if e.blood_sugar_mmol is not None and e.blood_sugar_mmol < 4.0:
        f.append("Low blood sugar")
    if e.spo2_pct is not None and e.spo2_pct < 92:
        f.append("SpO2 below 92%")
    # sanity checks: a misheard number is flagged, never silently kept
    if e.temp_c is not None and not 30 <= e.temp_c <= 43:
        f.append(f"Check temperature {e.temp_c} (misheard?)")
    if e.pulse_bpm is not None and not 25 <= e.pulse_bpm <= 220:
        f.append(f"Check pulse {e.pulse_bpm} (misheard?)")
    if e.spo2_pct is not None and e.spo2_pct > 100:
        f.append(f"Check SpO2 {e.spo2_pct} (misheard?)")
    return f


def extract(transcript: str, *, ward: str = "", now: Optional[datetime] = None) -> NursingEntry:
    text = " ".join(transcript.split())
    e = NursingEntry(transcript=text, ward=ward)
    e.recorded_at = (now or datetime.now()).isoformat(timespec="minutes")

    m = BP.search(text)
    if m:
        e.bp_systolic, e.bp_diastolic = int(m.group(1)), int(m.group(2))
    # remove the BP span so "120 over 80" is not read as pulse etc.
    rest = BP.sub(" ", text)

    for name, pat, conv in PATTERNS:
        m = re.search(pat, rest, re.I)
        if m:
            setattr(e, name, conv(_f(m.group(1))) if conv is int else _f(m.group(1)))

    if (m := BED.search(text)):
        e.bed = m.group(1).upper()
    if not e.ward and (m := WARD.search(text)):
        e.ward = m.group(1).title()
    if (m := REF.search(text)):
        e.patient_ref = m.group(1).upper()
    e.patient_name = spoken_name(text)
    if (m := PID.search(text)):
        e.patient_id = m.group(1).upper()

    for ev, pat in EVENTS.items():
        if re.search(pat, text, re.I):
            e.event = ev
            break

    if CONFUSED.search(text):
        e.alert = False
    elif ALERT.search(text):
        e.alert = True

    e.medications = [m.group(1).strip() for m in MEDS.finditer(text)]
    e.news_score = news2(e)
    e.flags = _flags(e)
    return e


__all__ = ["NursingEntry", "extract", "news2"]
