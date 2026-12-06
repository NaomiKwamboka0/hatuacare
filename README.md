# HatuaCare

**Sema. Kagua. Hifadhi.** Speak it, check it, save it.

HatuaCare is a voice assistant for Kenyan nurses and midwives. A nurse says a patient note out loud in English,
Kiswahili or a mix. HatuaCare fills in the Kardex row, works out the early warning score and counts the gloves and
syringes she used. She checks every box and presses approve. Only then is the note saved, as one row in her ward's
own Google Sheet.

When she has a clinical question, the Advisor answers from Ministry of Health guidance and shows the document and
page it used. If the guidance doesn't cover the question, it says so and sends her to the protocol and the doctor.
It does not guess.

It is open source (Apache-2.0) and built in Nairobi by Naomi Kwamboka Onyancha.

**Try it:** [hatuacare.vercel.app](https://hatuacare.vercel.app). Demo login: email `strangers@gmail.com`, code
`000000`. It opens a shared demo ward with example data. Everyone who uses the demo login sees the same ward, so use
made-up names only.

![Home page](docs/screenshots/01-home.jpg)

## Why I built it

I asked seven nurses and midwives about their shifts, mostly in Machakos County, with one locum in Taita-Taveta. It is
a small group, so it shows a direction and not a national figure.

- 6 of 7 work 8-hour shifts with 11 to 25 or more patients each.
- 4 of 7 spend two hours or more a day on notes, the Kardex and registers.
- 5 of 7 said the Kardex and care plans are the worst of the paperwork.
- 6 of 7 named burnout.
- 5 of 7 said speaking a note and approving it is much faster than writing it.

So HatuaCare does two jobs. It takes the writing off the nurse, and it watches the ward's stock so one ward can lend
to another instead of everyone buying. The longer answer is in [docs/challenge_answer.md](docs/challenge_answer.md)
and the evidence is in [evidence/case_study.md](evidence/case_study.md).

## What a nurse can do

| | |
|---|---|
| Speak a note | English, Kiswahili or a mix. Phone voice typing works anywhere. On a ward laptop, OpenJarvis runs Whisper locally so the voice never leaves the hospital. |
| Talk it through | HatuaCare asks out loud for each empty column (bed, IP number, BP, pulse...), says danger signs first and reads the row back. She says *sina* to skip a column and *basi* to finish. |
| Check before saving | Every box can be changed. Nothing is saved until she presses **Approve and save**. |
| Name and Patient ID | Each note carries the patient's full name and a unique Patient ID (see below). |
| Early warning score | NEWS2 from the Royal College of Physicians chart, plus flags for severe BP, abnormal fetal heart, low SpO2 and numbers that look misheard. |
| Supplies by voice | *"Tumetumia glavu 8, sindano 3"*, *"oxytocin 3 zimeexpire"*, *"received 100 paracetamol, expires March 2027"*. |
| Kardex | One card per patient (name, Patient ID, diagnosis, allergies, safety flags, diet, activity) and a signed shift note under it that asks three questions: what did you find, what did you do and how did she respond, what must the next nurse do. Notes are never overwritten; a mistake gets a correction note. |
| Shift handover | One SBAR card per patient, with name and Patient ID, patients who need attention first. |
| Ward summary | Patients waiting to go home, items out of stock or to order, money on shelves, stock that expires first, waste and carbon. |
| Advisor | Clinical questions answered from Ministry of Health guidance with the page. Stock and bed questions answered from the ward's own sheet. |
| Works offline | It installs on a phone. Approved notes wait on the device and go out when the network is back. |

## The Advisor answers from approved guidance only

This is the part I changed most recently, and the part I care most about getting right.

1. Every clinical fact comes from a short card in [`hatuacare/data/guidelines.json`](hatuacare/data/guidelines.json).
   Each card is a summary, in our own words, of one part of the Ministry of Health
   [*Basic Obstetric Protocols* (2026)](https://www.health.go.ke/sites/default/files/2026-02/Basic%20Obstetric%20Protocols%202026_shareable_DO%20NOT%20USE%20FOR%20PRINT.pdf),
   with the page number. There are 11 clinical cards today: pre-eclampsia, magnesium sulphate, eclampsia,
   postpartum haemorrhage, fetal heart rate and maternal sepsis.
2. HatuaCare finds the cards that match her question. Kiswahili words are understood (*presha*, *damu*, *kifafa*,
   *homa*, *moyo wa mtoto*).
3. The AI may only use those cards and must say which ones it used. The server checks this, not the AI: a card it
   wasn't given is dropped, and a clinical answer that cites nothing is replaced with *"I can't find this in the
   approved guidelines HatuaCare carries, so I won't guess."*
4. A clinical question with no matching card (insulin, malaria in a child, asthma) gets that answer straight away.
   The AI is not called.
5. Every answer shows the document and page as a link, and links to the rules HatuaCare follows: the
   [Digital Health Act 2023](https://new.kenyalaw.org/akn/ke/act/2023/15/eng@2023-11-24), the
   [2025 Digital Health regulations](https://libraryir.parliament.go.ke/bitstreams/6aa4f05c-662b-4ea2-96fc-a8d2ae40f4df/download),
   the [Digital Health Agency](https://dha.go.ke/resource) and the
   [Data Protection Act 2019](https://new.kenyalaw.org/akn/ke/act/2019/24).

Doses are left to the prescriber. Where the protocol itself gives two different numbers on different pages, the card
says so and points to both pages.

### How well it works

I wrote 33 questions a Kenyan nurse might ask, in English, Kiswahili and a mix
([`evals/advisor_eval.json`](evals/advisor_eval.json)). The results are in
[`reports/01_grounded_advisor.md`](reports/01_grounded_advisor.md).

| Check | Result |
|---|---|
| The right card is found for questions the guidance covers | 24 of 24 |
| Nothing is found for questions it doesn't cover | 6 of 6 |
| Clinical questions correctly marked as needing a source | 33 of 33 |
| Bad citations that got past the server check | 0 |
| Every answer links to the DHA and data protection rules | yes |

What these numbers don't show yet: how the real AI behaves (run `python experiments/01_grounded_advisor.py --live`
with a `GROQ_API_KEY`), how it does with noisy ward audio, and whether a midwife agrees with each card. 33 questions
is a start. The pilot midwives will add the questions they really ask. The design and its limits are written up in
[`journal/01_grounded_advisor.md`](journal/01_grounded_advisor.md).

## The Kardex

> **KARDEX has its own repo: [NaomiKwamboka0/kardex](https://github.com/NaomiKwamboka0/kardex).** It runs on its own
> on any phone, with no build step, and saves to the ward's Google Sheet. HatuaCare uses the same three questions and
> the same rules.

In Kenyan wards the kardex is where nurses write what happened to each patient on their shift. Audits of
county referral hospitals check every entry for the same things: patient details, an assessment, the care given,
the patient's response, instructions for the next shift, and who wrote it. Few entries have all of them, and only
about 1 in 10 is signed. HatuaCare's Kardex covers all of them with three questions, and signs and times each note itself.

- **Patient card:** full name, Patient ID, age, sex, ward, bed, IP number, diagnosis and allergies (never left empty:
  "No known allergies" is one tap), plus safety flags, diet, activity, resuscitation status and next of kin.
- **Shift note:** three questions, all required: *What did you find? What did you do, and how did she respond? What
  must the next nurse do?* Condition and vitals are optional. Each box can be spoken with the phone's voice typing.
- **Nothing is overwritten.** A changed card is a new row in *Patient list*. A wrong note stays, and a correction note
  points to it. A note written for an earlier shift is marked *Late entry* with the real time it was written.

The research behind the fields is in [docs/kardex_research.md](docs/kardex_research.md).

## Patient name and Patient ID

Nurses told me a bed number isn't enough for documentation. So every note now has:

- **Full name**, typed on the check screen or said as *"name is ..."* / *"jina lake ni ..."*.
- **Patient ID**: the number the hospital already uses (SHA, Client Registry or facility number). If it is empty,
  HatuaCare gives her a readable ID like `HC-7K3P9Q` and reuses it on every later note with the same IP number, so
  one person keeps one ID.

The name is saved only in the facility's own Google Sheet. It is **never sent to an AI service**: before any text
goes to the Advisor or Talk mode, the name is replaced with `[name]`. Tests check this on both servers.

## Kenyan law and the Digital Health Agency

Health data is sensitive personal data under the Data Protection Act 2019. The Digital Health Act 2023 and its 2025
regulations say how digital health tools must handle it, and the Digital Health Agency certifies those tools.

Where HatuaCare stands today, honestly:

| What a health data tool needs | Status |
|---|---|
| Nurse approves every record before it is saved | Done |
| Names never sent to an AI service | Done, with tests |
| Each facility's data kept apart, in its own Google Sheet | Done |
| Sign-in by one-time code, blocking after three wrong codes | Done |
| Clinical answers only from Ministry of Health guidance, with page links | Done for maternal emergencies |
| Guideline cards checked by a Kenyan midwife or obstetrician | **Not yet** |
| Facility registered with the Office of the Data Protection Commissioner | Each facility's job before real use |
| HatuaCare certified by the Digital Health Agency | **Not yet.** Needed before it holds real patient records |
| Where the data lives | Google Sheets and the AI service run outside Kenya. To check against the rules on moving health data out of Kenya |

Until those are done, HatuaCare is a prototype. Don't use it with real patients.

## A walk through the app

**1. How it works.** Three steps a nurse already understands: speak, check, save. Setting up a facility takes about
ten minutes.

![How it works](docs/screenshots/02-how-it-works.jpg)

**2. Create an account.** Name, role, hospital, county and work email. A sign-in code comes by email.

![Create an account](docs/screenshots/03-create-account.jpg)

**3. Sign in with a code.** The 6-digit code works once and lasts 60 seconds. Three wrong codes block the account and
the admin gets an email with two buttons: *Yes, let them back in* or *No, keep blocked*.

![Enter the code](docs/screenshots/04-sign-in-code.jpg)

**4. Add your wards** and set the beds. One button loads example data if you only want to look around.

![Add wards](docs/screenshots/05-add-wards.jpg)

**5. Connect your Google Sheet.** A short guide walks you through the starter sheet and the Apps Script. Your data
stays in your Google account, not ours.

![Connect your Google Sheet](docs/screenshots/06-connect-sheet.jpg)

**6. Record a note.** Say the bed, the IP number, the vitals and the supplies. A small floating sheet fills in the row
live and shows the tab and row it will land in.

![Record a note](docs/screenshots/07-record-note.jpg)

**7. Check before saving.** Vitals, supplies and the NEWS score, all editable. The name and Patient ID boxes sit at the top (they are newer than this screenshot).

![Check before saving](docs/screenshots/08-check-note.jpg)

**8. It lands in the sheet.** One patient row and the supply rows, saved together.

![Saved to the sheet](docs/screenshots/09-saved-to-sheet.jpg)

**9. Shift handover.** One SBAR card per patient from the latest approved note.

![Shift handover](docs/screenshots/10-handover.jpg)

**10. Ward summary.** Tap any number to see the rows behind it.

![Ward summary](docs/screenshots/11-ward-summary.jpg)

**11. Ward sheet tabs.** Stock puts the worst rows first. Each row has one "To do" chip, like *Request today* or
*Order 63*, with advice under it ("Take 468 from Maternity instead of buying"). On a phone each row becomes a card.

![Stock tab](docs/screenshots/14-ward-stock.jpg)
![Stock tab on a phone](docs/screenshots/15-ward-stock-phone.jpg)

**12. The Advisor asks first**, with tap-to-answer options, then answers step by step with the source links.

![Advisor questions](docs/screenshots/12-advisor-questions.jpg)
![Advisor answer](docs/screenshots/13-advisor-answer.jpg)

## The Google Sheet is the database

| Tab | Who fills it | What it shows |
|---|---|---|
| Summary | works itself out | Eight big numbers for the ward |
| Stock | works itself out | Ward, item, in stock, used per day, days left, what to do |
| Patients | HatuaCare, after approval | Time, ward, bed, IP number, name, Patient ID, what happened, vitals, warning, medicine, note |
| Supplies | HatuaCare, after approval | Time, ward, item, what happened, quantity, expiry date |
| Patient list | HatuaCare (Kardex) | One row each time a patient is added or her card changes. The newest row per Patient ID is her card |
| Shift notes | HatuaCare (Kardex) | One signed note per patient per shift. Time, nurse and late-entry flag are filled in by HatuaCare. Editing a cell gives a warning |
| Items | ward in-charge, once | Price, days to deliver, weight, waste type, other names |
| Sources | fixed | Every source behind a number, rule or answer, with a link |

Make a starter sheet with `python scripts/build_sheet_template.py HatuaCare_Ward_Sheet.xlsx`. If you already have a
sheet, paste the latest `apps_script/Code.gs` into its Apps Script and deploy again. It adds the Patient name and
Patient ID columns at the end of your Patients tab, so your existing formulas keep working.

## How it is built

```
Phone or ward laptop -> web app (React) -> API (TypeScript) -> Apps Script -> Google Sheet
                                               |-> approved guideline cards (in the code)
                                               |-> Groq (Advisor, Talk mode; names removed first)
                                               |-> Brevo (sign-in emails)
                                               |-> Upstash Redis (codes, workspaces)
```

| Part | What it is | Where |
|---|---|---|
| App | React, Tailwind, shadcn/ui | `web/` |
| API | One TypeScript handler on Vercel | `server/` |
| Guidelines and the Advisor check | Cards, matching and the citation check | `hatuacare/data/guidelines.json`, `server/lib/guidelines.ts` |
| Database | The ward's Google Sheet, through Apps Script | `apps_script/Code.gs` |
| Laptop version | The same rules in Python, with OpenJarvis voice | `hatuacare/` |
| Tests and evaluation | Question set, experiment, design note, results | `evals/`, `experiments/`, `journal/`, `reports/`, `tests/` |
| Data analysis | Charts and a simple early-warning model on a simulated dataset | `analysis/` |

The Python and TypeScript versions give the same Advisor results on all 33 questions.

## Run it yourself

```bash
git clone https://github.com/NaomiKwamboka0/hatuacare && cd hatuacare
npm install && npm run build                     # builds the app into hatuacare/static
npm run test:api                                 # TypeScript tests
pip install -e ".[dev]" && pytest -q             # Python tests, including the Advisor smoke test
python experiments/01_grounded_advisor.py        # Advisor evaluation, writes reports/01_grounded_advisor.md
```

The laptop server with OpenJarvis voice (Python 3.11 or newer):

```bash
curl -fsSL https://open-jarvis.github.io/OpenJarvis/install.sh | bash
uv pip install "openjarvis[speech]" && jarvis serve
export HATUA_FACILITY="Machakos Level 5 Maternity"
uvicorn hatuacare.server:app --host 0.0.0.0 --port 8090
```

Phones need HTTPS for the microphone: `tailscale serve 8090` or `cloudflared tunnel --url http://localhost:8090`.

### Put it online on Vercel

1. Import the repo into Vercel with the **Other** preset. `vercel.json` sets the build and the API.
2. Add a free **Upstash Redis** from the Vercel Marketplace.
3. Add the settings from [`.env.example`](.env.example). Each line says where to get the value.
4. Deploy. If you change the API, rebuild the function with `npm run bundle:vercel`.

| Setting | What it is |
|---|---|
| `HATUA_ADMIN_EMAIL` | Who decides on blocked users. Required |
| `HATUA_SESSION_KEY` | Long random secret that signs sessions |
| `BREVO_API_KEY`, `MAIL_FROM`, `MAIL_FROM_NAME` | Sends sign-in codes |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis |
| `GROQ_API_KEY` | Turns on the Advisor and Talk mode. Any OpenAI-compatible API works through `ADVISOR_BASE_URL` and `ADVISOR_MODEL` |
| `HATUA_SHEET_WEBHOOK`, `HATUA_SHEET_SECRET`, `HATUA_SHEET_URL` | Optional shared demo sheet |
| `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID` | Africa's Talking, for codes by SMS |
| `OPENJARVIS_URL` | Local speech to text |

## What it costs

**Price:** KSh 150 per nurse per day (about US$1.16), paid by the hospital or county. The first month is free and the
nurse pays nothing. Health centres can run the open-source version for free.

**Cost to serve:** about US$0.073 per nurse-day at pilot size, falling to US$0.007 at a hundred times the nurses. Most
of it is hosting. One Advisor answer costs about US$0.0005 on Groq's published rates. Token counts and time saved are
estimates until the pilot measures them.

The Ministry of Health allows its protocols to be quoted if the source is acknowledged, but not for sale or profit.
Before HatuaCare is sold, we'll ask the Ministry about using the guideline summaries in a paid service.

## Safety

- The nurse decides. Nothing is saved without her approval.
- The NEWS score is a prompt for a nurse to look, not a diagnosis.
- The Advisor shows a banner: it is an AI, it can be wrong, and it doesn't replace the nurse, the doctor or the
  hospital protocol.
- HatuaCare has not been clinically validated and is not a medical device.
- Security problems: please report them privately. See [SECURITY.md](SECURITY.md).

## What's next

- A midwife or obstetrician checks every guideline card and signs it off.
- More cards: the Basic Paediatric Protocols, then HIV and malaria.
- A pilot with the Machakos midwives who answered the survey: real shifts timed, real questions added to the test set.
- Voice tested with ward noise in English, Kiswahili and a mix.
- Talk to the Digital Health Agency about certification, and look at a Kenyan host for the data.
- Look up the patient in the national Client Registry instead of typing the ID.

## Contributing

Issues and pull requests are welcome, especially from nurses, midwives and clinicians. If you add a guideline card,
link the official document, give the page, write it in your own words, and add at least one question for it to
`evals/advisor_eval.json`.

## Licence and thanks

Code: Apache-2.0. Guideline summaries are based on Ministry of Health, Kenya documents and link to them. UI parts from
shadcn/ui (MIT) and Kokonut UI (MIT). Speech by OpenJarvis. The carbon factor is from Rizan et al. 2021.

Built by Naomi Kwamboka Onyancha, Nairobi.
