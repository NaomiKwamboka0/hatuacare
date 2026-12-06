"""Approved Kenyan guidelines for the Advisor (same rules as server/lib/guidelines.ts).

Finds the guideline cards that match a question with BM25 over short summaries (Kiswahili words are
mapped to English first), and keeps the Advisor honest: a clinical answer must cite one of the cards
it was given, or it is replaced by a fixed "not in the approved sources" answer. Every answer links
to the Digital Health Act, the DHA regulations, the Digital Health Agency and the Data Protection Act.
"""

from __future__ import annotations

import json
import math
import re
from pathlib import Path

DATA = json.loads((Path(__file__).parent / "data" / "guidelines.json").read_text(encoding="utf-8"))
CARDS: list[dict] = DATA["cards"]
SOURCES: dict = DATA["sources"]
SYN: dict = DATA["synonyms"]
STOP = set("a an and are as at be by can do does for from has have he her his how i if in is it its me my of on or our she "
           "should so that the their them then there they this to was we what when where which who why will with you your".split())

K = 4
MIN_SCORE = 4.0

NOT_FOUND = ("I can't find this in the approved guidelines HatuaCare carries, so I won't guess. Check your hospital's "
             "protocol or the Ministry of Health guideline, and ask the doctor or clinical officer. If she has danger signs "
             "(fits, heavy bleeding, BP 160/110 or more, unconscious, hard breathing), call for help now.")


def _stem(t: str) -> str:
    return t[:-1] if len(t) > 3 and t.endswith("s") and not t.endswith("ss") and not t.endswith("sis") else t


CLINICAL = {_stem(w) for w in DATA["clinical_words"]}


def tokens(text: str) -> list[str]:
    """Lowercase words, Kiswahili mapped to English, a plain plural "s" removed. Numbers are kept."""
    out: list[str] = []
    for raw in re.sub(r"[^a-z0-9\-/]+", " ", text.lower()).split():
        for part in raw.split("/"):
            w = part.strip("-")
            if not w or w in STOP:
                continue
            out += [_stem(t) for t in [w, *SYN.get(w, [])]]
    return out


_DOCS = [tokens(f"{c['topic']} {c['text']} {' '.join(c['keywords'])}") for c in CARDS]
_AVG = sum(len(d) for d in _DOCS) / len(_DOCS)
_DF: dict[str, int] = {}
for _d in _DOCS:
    for _t in set(_d):
        _DF[_t] = _DF.get(_t, 0) + 1


def _bm25(q: list[str], i: int) -> float:
    d, n, s = _DOCS[i], len(CARDS), 0.0
    for t in set(q):
        f = d.count(t)
        if not f:
            continue
        idf = math.log(1 + (n - _DF[t] + 0.5) / (_DF[t] + 0.5))
        s += idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * len(d) / _AVG))
    return s


def retrieve(question: str, k: int = K) -> list[dict]:
    """The best-matching cards for a question, best first. Empty when nothing matches well enough."""
    q = tokens(question)
    scored = [{**c, "score": math.floor(_bm25(q, i) * 1000 + 0.5) / 1000} for i, c in enumerate(CARDS)]
    hits = [c for c in scored if c["score"] >= MIN_SCORE]
    return sorted(hits, key=lambda c: (-c["score"], c["id"]))[:k]


def is_clinical(question: str) -> bool:
    """True when the question is about a patient's care, so it needs an approved source."""
    if re.search(r"\b\d{2,3}\s*/\s*\d{2,3}\b", question):
        return True
    return any(t in CLINICAL for t in tokens(question))


def policy_links() -> list[dict]:
    return [{"title": SOURCES[i]["title"], "issuer": SOURCES[i]["issuer"], "page": "", "url": SOURCES[i]["url"]}
            for i in DATA["policy"]]


def for_prompt(cards: list[dict]) -> str:
    if not cards:
        return "No approved source matched this question."
    return "\n".join(f"[{c['id']}] {SOURCES[c['source']]['title']}, page {c['page']}. {c['topic']}: {c['text']}" for c in cards)


def not_found(model: str | None = None) -> dict:
    return {"type": "answer", "steps": [], "answer": NOT_FOUND, "do_now": "",
            "check": "Your facility protocol and the clinician on duty.", "confidence": "low", "used": [], "cites": [],
            "sources": [], "policy": policy_links(), "grounded": False, "model": model}


def guard(out: dict, given: list[dict], clinical: bool, model: str | None = None) -> dict:
    """Keep only citations to cards the model was given, turn them into links, refuse uncited clinical answers."""
    by_id = {c["id"]: c for c in given}
    cites = [i for i in dict.fromkeys(str(x) for x in (out.get("cites") or [])) if i in by_id]
    if clinical and not cites:
        return not_found(model)
    sources, seen = [], set()
    for i in cites:
        c, s = by_id[i], SOURCES[by_id[i]["source"]]
        key = f"{s['url']}#{c['page']}"
        if key not in seen:
            seen.add(key)
            sources.append({"title": s["title"], "issuer": s["issuer"], "page": c["page"], "url": s["url"], "card": i})
    return {**out, "cites": cites, "sources": sources, "policy": policy_links(), "grounded": bool(cites), "model": model}
