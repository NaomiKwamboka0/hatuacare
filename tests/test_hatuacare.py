from datetime import datetime

import pytest

from hatuacare.extract import extract
from hatuacare.reports import daily_bed_return, sbar_handover

NOW = datetime(2026, 11, 29, 8, 30)


def test_english_vitals():
    e = extract("Bed 4, IP 20231, BP 150 over 100, pulse 112, temp 38.6, resp rate 22, "
                "sats 93, alert, given paracetamol 1 g.", now=NOW)
    assert e.bed == "4" and e.patient_ref == "20231"
    assert (e.bp_systolic, e.bp_diastolic) == (150, 100)
    assert e.pulse_bpm == 112 and e.temp_c == 38.6 and e.resp_rate == 22 and e.spo2_pct == 93
    assert e.alert is True
    assert e.medications == ["paracetamol 1 g"]
    # RR22=2, SpO2 93=2, T38.6=1, SBP150=0, P112=2, alert=0
    assert e.news_score == 7
    assert any("emergency" in f for f in e.flags)


def test_kiswahili_mix():
    e = extract("Kitanda namba 7 wodi maternity, presha 160/110, mapigo ya moyo 96, joto 36,8, "
                "moyo wa mtoto 172, njia ya uzazi imefunguka 6 cm, amepewa oxytocin", now=NOW)
    assert e.bed == "7"
    assert (e.bp_systolic, e.bp_diastolic) == (160, 110)
    assert e.pulse_bpm == 96 and e.temp_c == 36.8
    assert e.fetal_heart_bpm == 172 and e.cervix_cm == 6
    assert any("hypertension" in f for f in e.flags)
    assert any("Fetal heart 172" in f for f in e.flags)


def test_too_few_vitals_gives_no_score():
    e = extract("Bed 2 pulse 80", now=NOW)
    assert e.news_score is None and e.flags == []


def test_misheard_number_is_flagged():
    e = extract("bed 3 temp 83", now=NOW)
    assert any("misheard" in f for f in e.flags)


def test_events():
    assert extract("bed 9 discharged home", now=NOW).event == "discharge"
    assert extract("kitanda 2 amelazwa", now=NOW).event == "admission"
    assert extract("bed 5 transferred to ICU", now=NOW).event == "transfer"


def test_bed_return_and_handover():
    rows = [r.to_row() for r in [
        extract("ward A bed 1 admitted, BP 120/80 pulse 80 temp 37 sats 98", now=NOW),
        extract("ward A bed 2 BP 150 over 100 pulse 112 temp 38.6 resp rate 22 sats 93", now=NOW),
        extract("ward A bed 3 discharged home", now=NOW),
    ]]
    for r in rows:
        r["ward"] = "A"
    dbr = daily_bed_return(rows, date="2026-11-29", beds_total=10)["wards"]["A"]
    assert dbr["admissions"] == 1 and dbr["discharges"] == 1
    assert dbr["occupied_beds"] == 2 and dbr["occupancy_pct"] == 20.0
    assert dbr["patients_flagged"] == 1
    cards = sbar_handover(rows)
    assert [c["bed"] for c in cards] == ["2", "1"]  # flagged first, discharged dropped


def test_server_flow(tmp_path, monkeypatch):
    pytest.importorskip("fastapi")
    monkeypatch.setenv("HATUA_DATA_DIR", str(tmp_path))
    monkeypatch.delenv("HATUA_SHEET_WEBHOOK", raising=False)
    monkeypatch.setenv("HATUA_AUTH", "off")
    import importlib
    import hatuacare.store as store
    importlib.reload(store)
    import hatuacare.server as server
    importlib.reload(server)
    from fastapi.testclient import TestClient

    c = TestClient(server.app)
    row = c.post("/api/extract", json={"transcript": "bed 4 BP 118/76 pulse 84", "use_llm": False}).json()
    assert row["bp_systolic"] == 118
    assert c.post("/api/approve", json={"row": row}).json()["saved_on_device"] is True
    assert len(c.get("/api/notes").json()) == 1
    assert c.get("/").status_code == 200
