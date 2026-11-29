from datetime import datetime

from hatuacare.extract import extract
from hatuacare.sheet_schema import from_sheet, to_sheet
from hatuacare.supplies import extract_supplies, load_catalogue


def test_patient_row_round_trip():
    row = extract("ward A bed 7 IP 20451 BP 160/110 pulse 96 temp 36.8 resp rate 22 moyo wa mtoto 172",
                  now=datetime(2026, 11, 29, 8)).to_row()
    sheet = to_sheet("Ward_Notes", row)
    assert sheet["BP"] == "160/110" and sheet["What happened"] == "Check"
    assert "RR 22" in sheet["Other readings"] and "FHR 172" in sheet["Other readings"]
    back = from_sheet("Ward_Notes", {k: str(v) for k, v in sheet.items()})
    assert back["bp_systolic"] == 160 and back["fetal_heart_bpm"] == 172 and back["resp_rate"] == 22


def test_supply_row_round_trip_and_items_tab():
    cat = load_catalogue()
    ev = extract_supplies("oxytocin 3 zimeexpire", cat, ward="Maternity")[0].__dict__
    sheet = to_sheet("Stock_Ledger", ev)
    assert sheet["What happened"] == "Expired" and sheet["Item"] == "Oxytocin 10 IU"
    back = from_sheet("Stock_Ledger", sheet)
    assert back["event"] == "expire" and back["qty"] == 3
    item = from_sheet("Stock_Items", {"Item": "Examination gloves", "Unit": "piece", "Price (KSh)": "10",
                                      "Days to deliver": "7", "Other names": "glavu, gloves"})
    c = load_catalogue([item])[0]
    assert "glavu" in c.aliases and c.safety_days == 7 and c.max_days == 60
