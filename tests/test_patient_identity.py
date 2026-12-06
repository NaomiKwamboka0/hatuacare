"""Patient name and Patient ID on each note, and the name never reaching an AI service."""

import json
import re

from hatuacare import advisor
from hatuacare.extract import extract, without_name
from hatuacare.sheet_schema import PATIENT_COLS, assign_patient_id, from_sheet, to_sheet


def test_name_and_id_heard_in_a_note():
    e = extract("Bed 4, name is Amina Wanjiru, IP 20231, patient ID SHA-55120, BP 150/100")
    assert (e.patient_name, e.patient_ref, e.patient_id, e.bed) == ("Amina Wanjiru", "20231", "SHA-55120", "4")


def test_kiswahili_name_stops_at_the_next_field():
    assert extract("Jina lake ni achieng otieno kitanda 3 presha 120/80").patient_name == "Achieng Otieno"


def test_no_name_said_means_no_name():
    assert extract("Bed 7 IP 3344 pulse 90").patient_name == ""


def test_name_is_hidden_before_text_goes_to_an_ai():
    assert without_name("Bed 4, name is Amina Wanjiru, BP 150/100") == "Bed 4, name is [name], BP 150/100"


def test_sheet_round_trip_keeps_name_and_id():
    assert PATIENT_COLS.index("Patient name") == PATIENT_COLS.index("IP No.") + 1
    row = {"recorded_at": "2026-12-06 09:00", "ward": "Maternity", "bed": "4", "patient_ref": "20231",
           "patient_name": "Amina Wanjiru", "patient_id": "SHA-55120", "event": "admission"}
    back = from_sheet("Ward_Notes", to_sheet("Ward_Notes", row))
    assert (back["patient_name"], back["patient_id"]) == ("Amina Wanjiru", "SHA-55120")


def test_patient_id_typed_by_the_nurse_is_kept():
    assert assign_patient_id({"patient_ref": "1", "patient_id": " sha-9 "}, [])["patient_id"] == "SHA-9"


def test_same_ip_number_reuses_the_earlier_id():
    earlier = [{"patient_ref": "20231", "patient_id": "HC-ABC234"}, {"patient_ref": "999", "patient_id": "HC-ZZZ999"}]
    assert assign_patient_id({"patient_ref": "20231"}, earlier)["patient_id"] == "HC-ABC234"


def test_new_patient_gets_a_readable_id():
    pid = assign_patient_id({"patient_ref": "4444", "patient_name": "Joy"}, [])["patient_id"]
    assert re.fullmatch(r"HC-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{6}", pid)


def test_supply_only_row_gets_no_id():
    assert "patient_id" not in assign_patient_id({"item": "gloves"}, [])


def test_advisor_never_sends_the_name():
    seen = {}

    def call(body):
        seen["body"] = json.dumps(body)
        return json.dumps({"type": "answer", "steps": [], "answer": "x", "cites": ["bop-pph-first"]})

    advisor.ask([{"role": "user", "content": "Name is Amina Wanjiru, heavy bleeding after delivery, first steps?"}],
                answer_now=True, ward_context="", call=call)
    assert "Amina" not in seen["body"] and "[name]" in seen["body"]
