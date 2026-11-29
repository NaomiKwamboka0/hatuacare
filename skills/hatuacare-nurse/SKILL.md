---
name: hatuacare-nurse
description: Chart a Kenyan nurse's spoken Kardex or vitals note (English, Kiswahili or mixed), read it back with early-warning flags, and save it only after she approves. Also reads the SBAR shift handover.
---

# HatuaCare nurse charting

Use this when a nurse or midwife speaks a patient note, vitals, a medication given, an admission, discharge,
transfer or death, or asks for the handover.

## Steps

1. Pass her words, unchanged, to `hatuacare_chart` (add the ward if she said it).
2. Read the result back in short spoken sentences. Say any WARNING first and clearly.
3. Wait. Save with `hatuacare_approve` only after she says yes / ndio / approve / sawa.
   If she corrects a number, pass it in `corrections`. Never approve on your own.
4. For "handover", "makabidhiano" or "who needs review", call `hatuacare_handover` and read flagged beds first.

## Rules

- Never ask for or say a patient's name. Use bed and hospital (IP) number only.
- Never invent a vital sign she did not say. If a value sounds wrong (temp 83, SpO2 104), ask her to repeat it.
- The early-warning score supports her judgement. It does not replace it. Say "please review", not a diagnosis.
- Reply in the language she used. Kiswahili in, Kiswahili out.
