from datetime import datetime

import pytest


@pytest.fixture()
def env(tmp_path, monkeypatch):
    monkeypatch.setenv("HATUA_DATA_DIR", str(tmp_path))
    monkeypatch.delenv("HATUA_SHEET_WEBHOOK", raising=False)
    import importlib

    import hatuacare.store as store
    importlib.reload(store)
    import hatuacare.alerts as alerts
    importlib.reload(alerts)
    return store, alerts


def test_ready_patient_and_stockout_raise_alerts_and_done_clears(env):
    store, alerts = env
    from hatuacare.extract import extract
    from hatuacare.supplies import extract_supplies, load_catalogue, to_rows
    cat = load_catalogue()
    note = extract("ward A bed 2 IP 222 ready for discharge, waiting for bill", now=datetime(2026, 11, 29, 6)).to_row()
    note["ward"] = "A"
    store.save("Ward_Notes", [note])
    store.save("Stock_Ledger", to_rows(extract_supplies("we have 0 gloves left", cat, ward="A",
                                                        now=datetime(2026, 11, 29, 7))))
    found = alerts.build(cat, now=datetime(2026, 11, 29, 20))
    titles = [a["title"] for a in found]
    assert any("Free bed 2" in t for t in titles)
    bed = next(a for a in found if "Free bed 2" in a["title"])
    assert bed["level"] == "urgent" and "billing" in bed["who"] and bed["do"]
    assert any("out in A" in t for t in titles)
    alerts.mark_done(bed["id"])
    assert not any("Free bed 2" in a["title"] for a in alerts.build(cat, now=datetime(2026, 11, 29, 20)))


def test_not_an_alert_before_four_hours(env):
    store, alerts = env
    from hatuacare.extract import extract
    from hatuacare.supplies import load_catalogue
    note = extract("bed 3 ready for discharge", now=datetime(2026, 11, 29, 18)).to_row()
    store.save("Ward_Notes", [note])
    assert alerts.build(load_catalogue(), now=datetime(2026, 11, 29, 20)) == []
