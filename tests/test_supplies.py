from datetime import date, datetime

from hatuacare.extract import extract
from hatuacare.reports import capacity
from hatuacare.supplies import extract_supplies, load_catalogue, stock_status, waste_summary

CAT = load_catalogue()
NOW = datetime(2026, 11, 29, 9, 0)


def ev(text, ward="Maternity", now=NOW):
    return [e.__dict__ for e in extract_supplies(text, CAT, ward=ward, now=now)]


def test_english_and_kiswahili_supply_sentences():
    rows = ev("Tumetumia glavu 8, sindano 3 na dripu set 2. Received 200 gloves from stores, "
              "oxytocin 3 zimeexpire, we have 40 cannulas left")
    got = {(r["item_id"], r["event"], r["qty"]) for r in rows}
    assert ("gloves", "use", 8) in got
    assert ("syringe_5ml", "use", 3) in got
    assert ("giving_set", "use", 2) in got
    assert ("gloves", "receive", 200) in got
    assert ("oxytocin", "expire", 3) in got
    assert ("cannula", "count", 40) in got


def test_swahili_number_words_and_expiry_date():
    rows = ev("tumepokea paracetamol mia expires March 2027")
    assert rows[0]["qty"] == 100 and rows[0]["event"] == "receive"
    assert rows[0]["batch_expiry"] == "2027-03-01"


def test_dose_is_not_a_count():
    assert ev("given paracetamol 1 g") == []


def test_stock_status_reorder_overstock_transfer():
    ledger = []
    ledger += ev("we have 30 gloves left", ward="Female Ward", now=datetime(2026, 11, 16, 8))
    ledger += ev("we have 3000 gloves left", ward="Maternity", now=datetime(2026, 11, 16, 8))
    for d in range(16, 30):
        ledger += ev("used 20 gloves", ward="Female Ward", now=datetime(2026, 11, d, 12))
        ledger += ev("used 10 gloves", ward="Maternity", now=datetime(2026, 11, d, 12))
    rows = {r["ward"]: r for r in stock_status(ledger, CAT, today=date(2026, 11, 29))}
    fw, mat = rows["Female Ward"], rows["Maternity"]
    assert fw["action"].startswith("Stock-out")  # 30 - 14*20 < 0
    assert mat["action"] == "Overstocked: do not order"  # 2860 left, 10/day = 286 days
    assert mat["excess_units"] == 2860 - 600
    assert "from Maternity" in fw["transfer"]


def test_waste_and_carbon():
    ledger = ev("oxytocin 10 zimeexpire, 2 bags of saline 2 broken")
    w = waste_summary(ledger, CAT)
    assert w["lost_ksh"] == 10 * 60 + 2 * 90
    assert w["avoidable_kg"] == round(10 * 0.004 + 2 * 0.53, 2)
    assert w["avoidable_kg_co2e"] > 0


def test_delayed_discharge_blocks_beds():
    notes = [
        extract("ward A bed 1 IP 111 admitted", now=datetime(2026, 11, 25, 8)).to_row(),
        extract("ward A bed 1 IP 111 ready for discharge, waiting for bill", now=datetime(2026, 11, 27, 8)).to_row(),
        extract("ward A bed 1 IP 111 discharged home", now=datetime(2026, 11, 28, 8)).to_row(),
        extract("ward A bed 2 IP 222 tayari kuruhusiwa", now=datetime(2026, 11, 29, 6)).to_row(),
    ]
    for n in notes:
        n["ward"] = "A"
    c = capacity(notes, now=datetime(2026, 11, 29, 12))
    assert c["avg_length_of_stay_days"] == 3.0
    assert c["avg_discharge_delay_hours"] == 24.0
    assert c["beds_blocked_now"] == 1 and c["bed_hours_lost_now"] == 6.0
