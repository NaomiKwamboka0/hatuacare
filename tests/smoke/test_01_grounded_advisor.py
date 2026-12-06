"""Smoke test for experiments/01_grounded_advisor.py: the approved-source Advisor.

Runs the whole question set through retrieval and the full ask() path with a fake model, so it needs no API key.
Fails if a covered question loses its card, an uncovered clinical question gets an answer, or an answer
comes back without the DHA and data protection links.
"""

import json
from pathlib import Path

import pytest

from hatuacare import advisor, guidelines

CASES = json.loads((Path(__file__).resolve().parents[2] / "evals" / "advisor_eval.json").read_text(encoding="utf-8"))["cases"]


def fake_model(cites):
    def call(body):
        return json.dumps({"type": "answer", "steps": ["read the card"], "answer": "From the protocol.",
                           "check": "", "confidence": "medium", "used": [], "cites": cites})
    return call


@pytest.mark.parametrize("case", CASES, ids=[c["id"] for c in CASES])
def test_retrieval_and_flag(case):
    ids = [h["id"] for h in guidelines.retrieve(case["q"])]
    assert guidelines.is_clinical(case["q"]) == case["clinical"]
    if case.get("expect"):
        assert set(ids) & set(case["expect"]), f"no expected card in {ids}"
    if case.get("refuse"):
        assert ids == []


@pytest.mark.parametrize("case", CASES, ids=[c["id"] for c in CASES])
def test_answer_has_links_or_refuses(case):
    msgs = [{"role": "user", "content": case["q"]}]
    found = {h["id"] for h in guidelines.retrieve(case["q"])}
    # A careful fake model: it cites one expected card that it was actually given.
    cites = [i for i in case.get("expect", []) if i in found][:1]
    got = advisor.ask(msgs, answer_now=True, ward_context="", call=fake_model(cites))
    assert got["type"] == "answer"
    assert [p["url"] for p in got["policy"]] == [guidelines.SOURCES[i]["url"] for i in guidelines.DATA["policy"]]
    if case.get("refuse"):
        assert got["grounded"] is False and got["answer"] == guidelines.NOT_FOUND
    elif case.get("expect"):
        assert got["grounded"] is True
        assert all(s["url"].startswith("https://") and s["page"] for s in got["sources"])


def test_guard_drops_made_up_and_ungiven_cards():
    given = guidelines.retrieve("Heavy bleeding after delivery, what are the first steps?")
    for bad in ([], ["who-2019"], ["bop-fhr"]):
        assert guidelines.guard({"type": "answer", "answer": "x", "cites": bad}, given, True)["grounded"] is False


def test_clinical_question_the_model_answers_without_citing_is_refused():
    msgs = [{"role": "user", "content": "Heavy bleeding after delivery, what are the first steps?"}]
    got = advisor.ask(msgs, answer_now=True, ward_context="", call=fake_model([]))
    assert got["answer"] == guidelines.NOT_FOUND


def test_every_card_points_to_a_known_source_and_page():
    for c in guidelines.CARDS:
        assert c["source"] in guidelines.SOURCES and c["page"] and c["text"]
