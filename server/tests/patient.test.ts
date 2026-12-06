// Patient name and Patient ID on each note, and the name never reaching an AI service (live site).
import { test } from "node:test"
import assert from "node:assert/strict"
import { extract, withoutName } from "../lib/extract"
import { PATIENT_COLS, assignPatientId, patientFromSheet, patientToSheet } from "../lib/schema"
import * as advisor from "../lib/advisor"

test("name and Patient ID are heard in a note", () => {
  const e = extract("Bed 4, name is Amina Wanjiru, IP 20231, patient ID SHA-55120, BP 150/100")
  assert.deepEqual([e.patient_name, e.patient_ref, e.patient_id, e.bed], ["Amina Wanjiru", "20231", "SHA-55120", "4"])
  assert.equal(extract("Jina lake ni achieng otieno kitanda 3 presha 120/80").patient_name, "Achieng Otieno")
  assert.equal(extract("Bed 7 IP 3344 pulse 90").patient_name, "")
})

test("the name is hidden before text goes to an AI", () => {
  assert.equal(withoutName("Bed 4, name is Amina Wanjiru, BP 150/100"), "Bed 4, name is [name], BP 150/100")
})

test("the sheet keeps name and ID", () => {
  assert.equal(PATIENT_COLS.indexOf("Patient name"), PATIENT_COLS.indexOf("IP No.") + 1)
  const back = patientFromSheet(patientToSheet({ ward: "Maternity", bed: "4", patient_ref: "20231", patient_name: "Amina Wanjiru", patient_id: "SHA-55120" }))
  assert.deepEqual([back.patient_name, back.patient_id], ["Amina Wanjiru", "SHA-55120"])
})

test("Patient ID: typed one kept, same IP reuses, new patient gets a readable one", () => {
  assert.equal(assignPatientId({ patient_ref: "1", patient_id: " sha-9 " }, []).patient_id, "SHA-9")
  assert.equal(assignPatientId({ patient_ref: "20231" }, [{ patient_ref: "20231", patient_id: "HC-ABC234" }]).patient_id, "HC-ABC234")
  assert.match(String(assignPatientId({ patient_ref: "4444" }, []).patient_id), /^HC-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{6}$/)
  assert.equal(assignPatientId({ item: "gloves" }, []).patient_id, undefined)
})

test("the Advisor never sends the name", async () => {
  let sent = ""
  await advisor.ask([{ role: "user", content: "Name is Amina Wanjiru, heavy bleeding after delivery, first steps?" }], true, "",
    async (body) => { sent = JSON.stringify(body); return JSON.stringify({ type: "answer", steps: [], answer: "x", cites: ["bop-pph-first"] }) })
  assert.ok(!sent.includes("Amina") && sent.includes("[name]"))
})
