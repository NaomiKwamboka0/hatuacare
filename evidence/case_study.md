# Why HatuaCare: from the Health Track case study to the ward

10Alytics Global Hackathon 2026, Track 1 (Health): *Healthcare Capacity, Supplies and Waste.*
The scenario data is synthetic, covers 32 countries from 2018 to 2024, and must not be cited as real-world evidence.
Every figure in Part A comes from that synthetic dataset. Part B comes from our own field survey of Kenyan nurses.

## Part A: what the case-study data shows

Source: the *Health System Recovery Dashboard* analysis (`phase_trend`, `country_scorecard`).

| Finding | Number | How it was measured |
|---|---|---|
| ED 4-hour performance fell hardest after the acute phase, not during it | 79.8% in 2019 Q4 → **63.0% in 2022 Q3** (−16.8 points) | Simple mean of the 32 country values per quarter |
| It still had not recovered by the end of the period | **70.5% in 2024 Q4**, 9.3 points below 2019 Q4 | Same measure |
| Kenya is one of the weakest converters of spending into results | Efficiency rank **28 of 32**; spend **US$94 per person** | Scorecard efficiency score (outcomes against spend) |
| Kenya's emergency care has recovered the least of its measures | ED performance **44%** of the way back to pre-pandemic | Scorecard recovery share, 2023–24 against the shock |
| Kenya runs with empty posts | **8.5%** of funded clinical posts vacant, 2023–24 | Workforce survey, mean of regions |

**Reading:** where money and staff are short, the cheapest capacity is nurse time that is already paid for.
Every hour a nurse spends copying the Kardex, the registers and the Daily Bed Return is an hour taken from patients.
That is what HatuaCare gives back.

## Part B: what Kenyan nurses told us

Hatua Care survey, November 2026. 7 nurses and midwives (4 midwives, 2 ward nurses, 1 locum), mostly Machakos County
plus one in Taita-Taveta. The sample is small and local, so it shows direction only, not a national picture.

| Question | Answer |
|---|---|
| Patient load | 6 of 7 work 8-hour shifts with 11 to 25+ patients |
| Time spent on notes, Kardex and registers | 4 of 7 spend **2 hours or more a day**; 2 of them more than 4 hours |
| Biggest paperwork pain | Kardex and care plans (**5 of 7**), Daily Bed Return (3), Rota and maternity registers (3), lost transfer notes (2), fear of gaps in NCK / legal reviews (2), SHA claim rejections (1) |
| Would use voice, then check and approve | **5 of 7 yes** ("speaking and approving is much faster than writing") |
| Language they would speak | English and Kiswahili mixed (3), English (3), Kiswahili (1) |
| Health strain | **6 of 7** named burnout; back and foot pain came up often |
| Commute | All 7 called the daily boda boda or matatu ride very tiring |
| Who should pay | Ministry of Health or county (4), must be free or donor-funded (2), the facility (1) |

## How each finding shapes the build

| Evidence | What HatuaCare does |
|---|---|
| Kardex is the top pain (5/7) | Spoken note becomes a Kardex row: vitals, medication given, nursing note |
| Daily Bed Return and registers (3/7) | DBR is counted automatically from approved notes. Nothing is written twice |
| Lost transfer notes, legal fear (2/7 each) | Every note is time-stamped, kept on the device and in the sheet, with the nurse's own words saved beside it |
| 5/7 want voice **with** review | Nothing saves until the nurse approves. Each number can be edited first |
| Mixed English and Kiswahili | Bilingual cues (*presha, joto, mapigo ya moyo, moyo wa mtoto, kitanda*); OpenJarvis Whisper auto-detects language |
| 2/7 refuse voice | Typing works in the same screen |
| Data costs, Wi-Fi at work | OpenJarvis runs speech locally on a ward laptop; phones only need the ward Wi-Fi. Notes save offline and sync later |
| 6/7 burnout, high patient load | NEWS early-warning flags and an SBAR handover with flagged beds first, so the shift change is quicker and safer |
| Payer: MoH / county, or free | Open source (Apache-2.0); a county can run it on hardware it already owns |
