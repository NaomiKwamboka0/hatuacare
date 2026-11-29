# HatuaCare mapping: survey → feature → sheet column

This mapping is also in the `HatuaCare_Mapping` tab of the HATUA MAPPINGS sheet. Approved notes land in the
`HatuaCare_Ward_Notes` tab, one column per field below.

| Survey question | What nurses said | HatuaCare feature | Sheet columns |
|---|---|---|---|
| N-Q4 Shift and patient load | 6/7: 8 h, 11–25+ patients | Note in under a minute by voice | `recorded_at` |
| N-Q5 Charting hours | 4/7: 2 h or more a day | Voice Kardex; DBR and handover built from the same rows | all |
| N-Q7 Kardex and care plans | 5/7 | Vitals, medication and nursing note from speech | `temp_c` … `medications`, `notes` |
| N-Q7 Daily Bed Return | 3/7 | Auto DBR per ward per day | `event`, `ward`, `bed` |
| N-Q7 Rota, newborn and maternity registers | 3/7 | Maternity fields: fetal heart, cervix, contractions | `fetal_heart_bpm`, `cervix_cm`, `contractions_per_10min` |
| N-Q7 Lost transfer notes | 2/7 | Each transfer is an event with the full note kept | `event`, `transcript` |
| N-Q7 Fear of NCK / legal gaps | 2/7 | Time stamp, approver role and the nurse's own words on every row | `recorded_at`, `approved_by_role`, `transcript` |
| N-Q7 SHA claim rejections | 1/7 | Complete, time-stamped notes to support claims (export on roadmap) | all |
| N-Q10 Voice with review | 5/7 yes | Human in the loop: nothing saves until approved | `approved_by_role` |
| N-Q11 Language | 4/7 use Kiswahili, alone or mixed | Bilingual cues; Whisper auto-detects language | `transcript` |
| N-Q12 Data spend | 3/7 mostly on Wi-Fi; 3/7 over KSh 80 a day | Local OpenJarvis on ward Wi-Fi; offline queue | – |
| N-Q13–15 Who pays, how much | 4/7 MoH or county; 2/7 free | Open source; runs on hardware the county already owns | – |
| N-Q16 Health strain | 6/7 burnout | NEWS flags and a handover with flagged beds first | `news_score`, `flags` |
