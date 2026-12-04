# HatuaCare

**Sema. Kagua. Hifadhi.** Speak it, check it, save it.

HatuaCare lets a Kenyan nurse or midwife say a patient note out loud, in English, Kiswahili or a mix. It fills in the
Kardex row, scores the patient, and counts the gloves and syringes she used. She checks every box and presses approve.
Only then is the note saved, as one row in her ward's own Google Sheet.

I built it for the **10Alytics Global Hackathon 2026, Health Track**, as Team TechVision, from Nairobi.

**Try it now:** [hatuacare.vercel.app](https://hatuacare.vercel.app)
Demo login: email `strangers@gmail.com`, code `000000`. It opens a demo ward with example data. There are no real
patients in it, and everyone who uses the demo login shares the same ward.

![Home page](docs/screenshots/01-home.jpg)

## Why I built it

I asked seven nurses and midwives about their shifts, mostly in Machakos County, with one locum in Taita-Taveta. It is
a small group, so it shows direction and not a national number.

- 6 of 7 work 8-hour shifts with 11 to 25 or more patients each.
- 4 of 7 spend two hours or more a day on notes, Kardex and registers.
- 5 of 7 said the Kardex and care plans are the worst of the paperwork.
- 6 of 7 named burnout.
- 5 of 7 said speaking a note and approving it is much faster than writing it.

The 10Alytics question was how hospitals can see more patients and keep essential supplies on the shelf, while buying
less they do not need and burning less waste. HatuaCare takes the paperwork off the nurse, and it watches the ward's
stock so one ward can lend to another instead of everyone buying. The full answer is in
[docs/challenge_answer.md](docs/challenge_answer.md), and the evidence is in [evidence/case_study.md](evidence/case_study.md).

## A walk through the app, start to finish

**1. How it works.** Three steps a nurse already understands: speak, check, save. Setting up a facility takes about
ten minutes.

![How it works](docs/screenshots/02-how-it-works.jpg)

**2. Create an account.** Name, role, hospital, county and work email. A sign-in code is emailed to you.

![Create an account](docs/screenshots/03-create-account.jpg)

**3. Sign in with a code.** The 6-digit code works once and lasts 60 seconds. Three wrong codes block the account, and
the admin gets an email with two buttons: *Yes, let them back in* or *No, keep blocked*.

![Enter the code](docs/screenshots/04-sign-in-code.jpg)

**4. Add your wards.** Tap the wards you have and set the beds. If you only want to look around, one button loads
example ward data.

![Add wards](docs/screenshots/05-add-wards.jpg)

**5. Connect your Google Sheet.** A short guide takes you through the starter sheet and the Apps Script. Your data stays
in your Google account, not ours. You can skip this step and connect later.

![Connect your Google Sheet](docs/screenshots/06-connect-sheet.jpg)

**6. Record a note.** Say the bed, the IP number, the vitals and the supplies. A small floating Google Sheet fills in the
row live, and shows the tab and the row number it will land in.

![Record a note](docs/screenshots/07-record-note.jpg)

**7. Check before saving.** HatuaCare pulls out the vitals and the supplies and works out the NEWS early warning score.
The nurse can change any box. Nothing is saved until she presses **Approve and save**.

![Check before saving](docs/screenshots/08-check-note.jpg)

**8. It lands in the sheet.** One patient row and the supply rows, saved at once.

![Saved to the sheet](docs/screenshots/09-saved-to-sheet.jpg)

**9. Shift handover.** One SBAR card per bed, built from the latest approved note, with the patients who need attention
first.

![Shift handover](docs/screenshots/10-handover.jpg)

**10. Ward summary.** Patients waiting to go home, items out of stock, items to order, money sitting on shelves,
stock that will expire first, and the waste and carbon from burning it. Tap a number to see the rows behind it.

![Ward summary](docs/screenshots/11-ward-summary.jpg)

**11. The Ward sheet tabs.** Stock, Supplies, Patients, Items and Sources show the Google Sheet inside the app. They
are built to answer one question: what needs me today? Stock puts the worst rows first (out, then order, then too
much). Each row has one "To do" chip that says what to do, like *Request today* or *Order 63*, with the advice under it
("Take 468 from Maternity instead of buying"). Rows that are fine show nothing, so the ones that matter stand out.

![Stock tab](docs/screenshots/14-ward-stock.jpg)

On a phone each row becomes a card, so nothing is cut off and nobody has to scroll sideways.

![Stock tab on a phone](docs/screenshots/15-ward-stock-phone.jpg)

How the tables were made easier to read, in plain words:

- **One fact, one cell.** The item and its ward share a cell. Stock and the daily use share a cell.
- **Only mark what is unusual.** The word "OK" and the word "Used" were on almost every row, so they are gone. Only
  Received, Expired and Wasted get a label.
- **Say what to do, not what is wrong.** The alert words start with a verb. Colour is only in a small icon and the
  words always carry the meaning.
- **Search, plus one filter.** Stock has a "Needs action only" switch. The rest have search and a ward filter.
- **No spreadsheet furniture.** The A, B, C letters and row numbers are removed. A small link at the end of each row
  opens that row in Google Sheets.
- **Phone first.** Below about 670 px wide each row is a card.

I checked the tables against a table-fixes skill, which is a checklist for data tables. I ran it on the Stock,
Supplies and Patients tabs, looked at the result at laptop and phone widths, and made the changes in
`web/src/panels/sheet.tsx`.

**12. The Advisor asks first.** The last tab is an AI helper. Ask it a question and it comes back with one to three
follow-up questions, with tap-to-answer options.

![Advisor questions](docs/screenshots/12-advisor-questions.jpg)

**13. Then it answers step by step.** It shows how it worked it out, a short answer, what to double-check, how sure
it is, and what it used. A yellow banner says plainly that it is an AI, can make mistakes, and does not replace the
nurse, the doctor or the hospital protocol. It runs on Groq's `openai/gpt-oss-120b` and needs a `GROQ_API_KEY`.

![Advisor answer](docs/screenshots/13-advisor-answer.jpg)

## What it does

- **Voice in English and Kiswahili.** The phone's own voice typing works anywhere. On a ward laptop, OpenJarvis runs
  Whisper locally, so no voice has to leave the hospital.
- **Talk it through.** On the Record tab, HatuaCare can talk with the nurse like a colleague: it asks out loud for
  each empty column (bed, IP number, BP, pulse and the rest), listens to her answer, says danger signs first, and reads
  the row back when it is complete. She says *sina* or *none* to skip a column and *basi* to finish. The AI (Groq, the
  same `GROQ_API_KEY` as the Advisor) only understands her answers: a number is kept only if she said it, and the score
  and warnings still come from the fixed rules. With no key it asks fixed questions. Nothing is saved until she approves.
- **Reads the note with fixed word rules, not AI.** It looks for the words nurses use (*kitanda* or bed, *presha* or BP,
  *joto* or temp). The same note always gives the same answer, it works offline, and it costs nothing.
- **NEWS2 early warning score**, from the Royal College of Physicians chart, plus flags for danger signs: severe BP,
  abnormal fetal heart, low SpO2, and numbers that look misheard. The score only appears when at least three vitals
  were heard.
- **Supplies by voice.** *"Tumetumia glavu 8, sindano 3"*, *"oxytocin 3 zimeexpire"*, *"received 100 paracetamol, expires
  March 2027"*. It understands use, receive, count, expire and waste.
- **Four stock rules.** On the shelf = last count + received − used − expired − wasted. Use rate = used in the last 14
  days ÷ 14. Order when the days left are fewer than the delivery days plus the safety days. More than 60 days of stock is
  too much, so move it to another ward. Example: Female Medical ran out of gloves while Maternity had about 289 days, so
  the alert says to take 480 from Maternity instead of buying.
- **Alerts with who should do what.** A bell in the header lists them, each with steps and a **Done** button. Urgent ones
  also go to an Alerts tab in the sheet, and the Apps Script can email the team.
- **Works offline and installs on a phone.** It is a PWA. Rows wait on the device and go out when the network is back.
- **Live in both directions.** A row saved in the app is in the sheet at once. A change typed in the sheet shows in the
  app on the next sync.

### The Google Sheet is the database

| Tab | Who fills it | What it shows |
|---|---|---|
| Summary | works itself out | Eight big numbers for the ward |
| Stock | works itself out | Ward, item, in stock, used per day, days left, and what to do |
| Patients | HatuaCare, after approval | Time, ward, bed, IP number, what happened, vitals, warning, medicine, note |
| Supplies | HatuaCare, after approval | Time, ward, item, what happened, quantity, expiry date |
| Items | ward in-charge, once | Price, days to deliver, weight, waste type, other names |
| Sources | fixed | Every source behind a number or rule |

Make your own starter sheet with `python scripts/build_sheet_template.py HatuaCare_Ward_Sheet.xlsx`, upload it to
Google Drive and open it as a Google Sheet. It has made-up example rows so you can see it working.

## How it is built

```
Phone or ward laptop  ->  HatuaCare web app (React)  ->  API (TypeScript)  ->  Apps Script  ->  Google Sheet
                                                              |-> Groq (Advisor)
                                                              |-> Brevo (sign-in emails)
                                                              |-> Upstash Redis (codes, workspaces)
```

| Part | What it is | Where |
|---|---|---|
| App | React, Tailwind and shadcn/ui. The recorder is Kokonut UI's AI Voice, wired to the real microphone level | `web/` |
| API | One TypeScript handler. Runs on Vercel (`api/index.js`) from `server/api.mts` | `server/` |
| Database | The ward's Google Sheet, through a small Apps Script web app | `apps_script/Code.gs` |
| Store | Sign-in codes, tries and workspaces: Upstash Redis | `server/lib/store.ts` |
| Voice | Phone voice typing, or OpenJarvis Whisper on a laptop | `hatuacare/` |
| Analysis | The Health Track data, a notebook and a simple early-warning model | `analysis/` |

All the tools are connected with plain web APIs. HatuaCare does not use MCP yet. The Python server in `hatuacare/`
is the original local version that talks to OpenJarvis.

## Put it online

### Vercel

1. Import `NaomiKwamboka0/hatuacare` into Vercel. Choose the **Other** preset. `vercel.json` sets the build
   (`npm run build`), the output folder (`hatuacare/static`) and the API rewrite.
2. Add a free **Upstash Redis** from the Vercel Marketplace (Storage tab). It sets `KV_REST_API_URL` and
   `KV_REST_API_TOKEN` for you.
3. Add the other variables from [`.env.example`](.env.example). Each one says where to get it.
4. Deploy, then open the site.

Vercel needs the single bundled function `api/index.js`. If you change the API, rebuild it with `npm run bundle:vercel`.

### Settings

| Variable | What it is |
|---|---|
| `HATUA_ADMIN_EMAIL` | Who decides on blocked users. Required: there is no default |
| `HATUA_SESSION_KEY` | Long random secret that signs sessions and codes |
| `BREVO_API_KEY`, `MAIL_FROM`, `MAIL_FROM_NAME` | Sends sign-in codes and the admin's Yes or No email. Brevo's free plan allows 300 a day |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis (Vercel) |
| `HATUA_SHEET_WEBHOOK`, `HATUA_SHEET_SECRET`, `HATUA_SHEET_URL` | Optional shared demo sheet: Apps Script `/exec` link, its secret, and the sheet link |
| `GROQ_API_KEY` | Turns on the Advisor. Any OpenAI-compatible API also works through `ADVISOR_BASE_URL` and `ADVISOR_MODEL` |
| `HATUA_DEMO_EMAIL` | Email for the demo login. Default `strangers@gmail.com`, code `000000` |
| `HATUA_ALLOWED_EMAILS` | Extra emails that can always sign in |
| `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID` | Africa's Talking, for codes by SMS |
| `OPENJARVIS_URL` | Where `jarvis serve` runs, for local speech to text |

## Run it on your own computer

```bash
git clone https://github.com/NaomiKwamboka0/hatuacare && cd hatuacare
npm install && npm run build        # builds the app into hatuacare/static
npm run test:api                    # API tests against a fake Apps Script
```

For the original Python server with OpenJarvis voice (Python 3.11 or newer):

```bash
curl -fsSL https://open-jarvis.github.io/OpenJarvis/install.sh | bash
uv pip install "openjarvis[speech]" && jarvis serve        # speech on http://127.0.0.1:8000
pip install -e ".[dev]"
export HATUA_FACILITY="Machakos Level 5 Maternity"
uvicorn hatuacare.server:app --host 0.0.0.0 --port 8090
pytest -q
```

Phones on the ward need HTTPS before the browser lets them use the microphone. `tailscale serve 8090` or
`cloudflared tunnel --url http://localhost:8090` is the quickest way.

To change the interface, work in `web/`: `npm install`, `npm run dev` (port 5173), `npm run build`.

## What it costs, and what we charge

**Price:** KSh 150 per nurse per day (about US$1.16), paid by the hospital or county. The first month is free. The nurse
pays nothing, and health centres can run the open-source version for free.

**Cost to serve, per nurse-day:** about US$0.073 (KSh 9.4) at pilot size, US$0.013 at ten times the nurses, and US$0.007
at a hundred times. Most of it is hosting (US$20 a month shared by everyone). One Advisor answer costs about US$0.0005
on Groq's published rates (US$0.15 per million input tokens, US$0.60 per million output tokens).

Which of these are proven and which are estimates:

| Figure | Status |
|---|---|
| Price per nurse-day, first month free | Decided |
| Groq model and its published price | Partly verified |
| Tokens per answer (about 1,800 in, 400 out) and Advisor chats a day (about 4) | Estimate, to be replaced with real logs |
| Time saved: 30 minutes a shift by hand, about 5 by voice | Example figures, to be timed in a pilot |
| The nurse's cost today in shillings | Not measured yet |

## Safety and privacy

- **The nurse decides.** Nothing is saved without approval, and every box can be edited first. Numbers come only from
  rules that match what was said.
- **The NEWS score is a prompt for a nurse to look, not a diagnosis.**
- **No patient names.** The app asks for the bed and the IP number. Kenya's Data Protection Act 2019 treats health data
  as sensitive, so a real facility should register with the ODPC, keep the sheet limited to ward staff, and run speech to
  text locally.
- **The demo login is for example data only.** Do not type real patient details into it.
- This is a hackathon prototype. It has not been clinically validated and is not a medical device.

## Tests

30 automatic tests: 21 for the maths and rules (Python) and 9 for the online API, including the demo login. Run `pytest -q` and `npm run test:api`.

## More

- Data analysis on the Health Track dataset (charts, notebook, early-warning model): [analysis/README.md](analysis/README.md).
  The dataset is simulated, so I use it for the pattern and not as fact.
- How the hackathon brief maps to the app: [docs/mapping.md](docs/mapping.md).
- Agent instructions for use with OpenJarvis: [skills/hatuacare-nurse/SKILL.md](skills/hatuacare-nurse/SKILL.md).

## What is next

- A pilot with the midwives in Machakos who answered the survey, timing real shifts.
- Bed return in the Ministry of Health format.
- Kiswahili number words and more drug names.
- A partograph view for the labour ward.

## Licence and thanks

Apache-2.0. UI parts from shadcn/ui (MIT) and Kokonut UI (MIT). Speech by OpenJarvis. The carbon factor is from Rizan
et al. 2021. Built by Naomi Kwamboka Onyancha, Nairobi.
