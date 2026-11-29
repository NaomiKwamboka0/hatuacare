# HatuaCare

**Speak the Kardex. Check it. Save it. Google Sheets is the database.**

> **10Alytics Health Track question:** *How can healthcare providers increase patient capacity and improve the
> availability of essential medical supplies while reducing resource wastage, unnecessary procurement, and the
> environmental impact of healthcare operations?* Our answer, part by part: [docs/challenge_answer.md](docs/challenge_answer.md).

HatuaCare lets a Kenyan nurse or midwife say a patient note out loud, in English, Kiswahili or a mix, and get a clean
Kardex entry back in seconds. She checks every number, fixes anything misheard, and approves. Only then is it saved,
as one row in the ward's Google Sheet. The Daily Bed Return and the SBAR shift handover are then built from those rows,
so nothing is written twice.

Voice runs on [OpenJarvis](https://github.com/open-jarvis/OpenJarvis), locally, on a ward laptop. Patient audio does not
have to leave the facility.

Built for the **10Alytics Global Hackathon 2026, Health Track** (*Healthcare Capacity, Supplies and Waste*).
Why we built it, with the numbers: [evidence/case_study.md](evidence/case_study.md).

---

## The problem in one line

In our survey of Kenyan nurses, 4 of 7 spend two hours or more a day on notes, Kardex and registers. 6 of 7 named
burnout. 5 of 7 said they would rather speak and approve than write.

## What it does

| Screen | What happens |
|---|---|
| **Record** | While you speak, a small **floating Google Sheet** fills in the row live, showing the tab and the row number it will land in. Tap, speak, stop. OpenJarvis turns speech into text. HatuaCare pulls out bed, IP number, BP, pulse, temperature, breathing rate, SpO2, pain, blood sugar, urine, fetal heart, cervix, contractions and medication given. It works out a NEWS early-warning score and flags danger signs (severe BP, abnormal fetal heart, low SpO2, numbers that look misheard). The nurse edits and approves. |
| **Handover** | One SBAR card per bed from the latest approved note, flagged patients first. |
| **Ward sheet** | The Google Sheet inside the app, with the same tabs at the bottom: Summary, Stock, Patients, Supplies, Items, Sources. Each tab has a "What is this?" note in plain words, search, filters, sortable columns and **Add row** (Supplies, Items). Tap a Summary number to see the rows behind it. Each row links back to where it came from: its row in Google Sheets, or the nurse's own words. |

### HatuaCare Advisor

An AI helper on the **Advisor** tab for nurses and in-charges. It always asks 1 to 3 follow-up questions first
(with tap-to-answer options), then answers with a short "How I worked it out" list of steps, a confidence level, what
to double-check, and the ward numbers it used (from the Google Sheet). Danger signs come first as **Do now**. A
banner says plainly that it can make mistakes and doesn't replace the nurse, the doctor or the hospital protocol.

It runs on **Groq's free tier** (no card) with `openai/gpt-oss-120b`, an open-weight reasoning model. Set
`GROQ_API_KEY` in Netlify. Any OpenAI-compatible API works through `ADVISOR_BASE_URL` and `ADVISOR_MODEL`, including
OpenJarvis on the ward laptop (`ADVISOR_BASE_URL=http://127.0.0.1:8000/v1`) for fully offline use. The prompt and
rules are in `hatuacare/data/advisor.json`.

### Signing in

Only staff listed in the sheet's **Users** tab (by email) can open HatuaCare. The admin email
(`HATUA_ADMIN_EMAIL`, ateidiana@gmail.com) can always sign in, and so can anyone in `HATUA_ALLOWED_EMAILS`.

1. Type your work email. HatuaCare emails you a 6-digit code. It works once and expires after **60 seconds**.
2. Type the code. A session lasts one 12-hour shift.
3. Three wrong codes in a row and you're blocked. The admin (ateidiana@gmail.com) gets an email with two buttons:
   **Yes, let them back in** or **No, keep blocked**. Yes sets the Users row back to Active, emails the nurse, and
   their sign-in screen opens again by itself.

**What it costs:** sending the code by **email is free** (Google Apps Script, about 100 emails a day on a free Gmail
account). Sending it **by SMS** uses Africa's Talking: free in their sandbox for testing, paid per message once
live. Set `Code by` to Email or SMS for each person in the Users tab. For SMS, set `AT_USERNAME`, `AT_API_KEY` and
optionally `AT_SENDER_ID`.

On a demo laptop with no sheet linked, start the server with `HATUA_DEMO_EMAIL=you@example.com`. The code then shows in
the server window, and the admin's Yes/No links are printed there too.

### Alerts: who should do what, now

A bell in the header and a red bar under it show what needs doing. Tap it for the list. Each alert says what to
do in steps, who should do it, and why, with **Done** and **See the rows** buttons.

| Alert | When | Who |
|---|---|---|
| Free bed X: ready to go home N h ago | A patient marked *Ready to go home* 4+ hours ago with no *Discharged* row (urgent after 12 h) | Ward in-charge, billing / records |
| Review bed X now | A note in the last 6 hours has a warning (NEWS 5+, severe BP, fetal heart outside 110–160, low SpO2) | Nurse on the bed, doctor on call |
| Item is out | Stock count reached zero (with a ward to borrow from, if there is one) | Ward in-charge, pharmacy |
| Order N | Fewer days left than twice the delivery time | Ward in-charge |
| May expire before use | A batch expires sooner than the ward can use it | Ward in-charge, pharmacy |
| Too much on the shelf | More than 60 days of stock worth KSh 1,000+ | Ward in-charge, pharmacy |

Urgent alerts also go to the team: HatuaCare adds them to an **Alerts** tab in the Google Sheet and the Apps Script
emails everyone in the `TEAM_EMAILS` script property. On a phone, tap *Pop up urgent alerts on this phone* to get
a notification when the app is open.

Supplies are spoken too: *"tumetumia glavu 8, sindano 3 na dripu set 2"*, *"oxytocin 3 zimeexpire"*,
*"received 100 paracetamol, expires March 2027"*. HatuaCare understands use, receive, count, expire and waste in
English and Kiswahili, and the nurse approves the lines before they are saved.

### Google Sheets as the database (kept simple)

| Tab | Who fills it | What a nurse sees |
|---|---|---|
| **Summary** | works itself out | 8 big numbers: patients waiting to go home, items out of stock, items to order, money on shelves we don't need, stock expiring soon, money lost to expiry, kg of waste, kg CO₂e |
| **Stock** | works itself out | Ward · Item · In stock · Used per day · Days left · **What to do** (⛔ Out: request today / 🟠 Order 56 / ✋ Too much: don't order / ✅ OK) |
| **Patients** | HatuaCare, after the nurse approves | Time · Ward · Bed · IP No. · What happened · BP · Pulse · Temp · SpO2 · Other readings · Warning · Medicine · Note |
| **Supplies** | HatuaCare, after the nurse approves | Time · Ward · Item · What happened (Used, Received, Counted, Expired, Wasted) · Qty · Expiry date |
| **Items** | ward in-charge, once | Item · Unit · Price · Days to deliver · Weight · Waste type · Other names |
| **Sources** | fixed | Every source behind a number or rule, with a link: our nurse survey, the 10Alytics brief, NEWS2, the carbon study, Kenya's Data Protection Act |

The **Start** tab explains each tab in plain words, and each tab name there is a link that opens it.

Nobody types into Patients or Supplies. One rule runs the stock: keep a buffer as long as the delivery time, and
anything over 60 days of stock is too much. Make your own copy with
`python scripts/build_sheet_template.py HatuaCare_Ward_Sheet.xlsx`, upload it to Google Drive and open it as a
Google Sheet. It comes with made-up example rows so you can see it working.

## Put it live on Netlify

Netlify runs the app and its API (`netlify/functions/api.mts`, TypeScript). The Google Sheet is the database, so
everything is live both ways: a row saved in the app is in the sheet at once, and a change typed in the sheet shows
in the app on the next refresh (every 30 seconds on the Ward sheet screen, or straight away with **Sync**).

1. Netlify → Add new site → Import from GitHub → `NaomiKwamboka0/hatuacare`. Leave the build boxes empty:
   `netlify.toml` sets them (build `npm run build`, publish `hatuacare/static`, functions `netlify/functions`).
2. Environment variables → Import from a .env file → paste [`.env.example`](.env.example) and fill the blanks.
3. Deploy. Then open the site, sign in with a number from the Users tab, and press **Sync**.

Small sign-in state (codes, tries, alerts marked done) is kept in Netlify Blobs, which is free and built in.
OpenJarvis can't run on Netlify, so the live site uses the phone's own voice typing unless `OPENJARVIS_URL` points
at a laptop running `jarvis serve` that the internet can reach.

Test the API without Netlify: `npm install && npm run test:api` (runs it against a fake Apps Script).

## Run it

You need Python 3.11+.

```bash
# 1. OpenJarvis (voice)
curl -fsSL https://open-jarvis.github.io/OpenJarvis/install.sh | bash
uv pip install "openjarvis[speech]"   # adds faster-whisper
jarvis serve                          # API on http://127.0.0.1:8000

# 2. HatuaCare
git clone https://github.com/NaomiKwamboka0/hatuacare && cd hatuacare
pip install -e ".[dev]"
export HATUA_FACILITY="Machakos Level 5 – Maternity"
uvicorn hatuacare.server:app --host 0.0.0.0 --port 8090
```

Open `http://localhost:8090` on the laptop. Phones on the ward need HTTPS before the browser allows the microphone.
The quickest way is `tailscale serve 8090` or `cloudflared tunnel --url http://localhost:8090`.
If OpenJarvis is not running, the page falls back to the phone's own voice typing (en-KE / sw-KE) or plain typing.

### The interface

The app in `web/` is React + Tailwind with [shadcn/ui](https://ui.shadcn.com) components (Card, Tabs, Alert, Badge,
Input, Textarea, Native Select, Spinner, Sonner toasts). The recorder is the **AI Voice** component by
[Kokonut UI](https://kokonutui.com) (the same one listed on 21st.dev), wired to the real microphone level, so the
waveform moves with the nurse's voice. A built copy ships in `hatuacare/static`, so Node is only needed to change the UI:

```bash
cd web
npm install
npm run dev        # http://localhost:5173, calls the API on :8090
npm run build      # writes into hatuacare/static
```

Add more components with `npx shadcn@latest add <name>`. For 21st.dev components, use
`npx shadcn@latest add "https://21st.dev/r/<author>/<component>?api_key=$API_KEY_21ST"`. 21st.dev needs a free API key.

### Send approved notes to the Google Sheet

1. Open the ward sheet → **Extensions → Apps Script**, and paste [`apps_script/Code.gs`](apps_script/Code.gs).
2. Under **Project Settings**, set the time zone to Nairobi and add the script property `HATUA_SECRET` with a long random value.
3. **Deploy → New deployment → Web app**, execute as you, access *Anyone*. Copy the `/exec` URL.
4. Set the variables and restart:

```bash
export HATUA_SHEET_WEBHOOK="https://script.google.com/macros/s/…/exec"
export HATUA_SHEET_SECRET="the same secret"
```

Each approval adds rows to **Patients** and **Supplies**, so the in-charge can watch them arrive. HatuaCare also
reads the sheet back (Items, Patients, Supplies), so the sheet is the single source of truth. With no network,
rows wait in `~/.hatuacare/queue.jsonl` and go out with the next approval, or with `POST /api/sync`.

### Use it from Jarvis

```python
import hatuacare.jarvis_tool            # registers hatuacare_chart / _approve / _handover
from openjarvis import Jarvis
Jarvis().ask("Chart bed 4: BP 150 over 100, pulse 112, temp 38.6, sats 93",
             tools=["hatuacare_chart", "hatuacare_approve", "hatuacare_handover"])
```

The agent instructions are in [`skills/hatuacare-nurse/SKILL.md`](skills/hatuacare-nurse/SKILL.md). Install them with:

```bash
jarvis skill install github:NaomiKwamboka0/hatuacare/skills/hatuacare-nurse --url https://github.com/NaomiKwamboka0/hatuacare
```

### Tests

```bash
pytest -q
```

## Settings

| Variable | Default | What it is |
|---|---|---|
| `OPENJARVIS_URL` | `http://127.0.0.1:8000` | Where `jarvis serve` runs |
| `OPENJARVIS_MODEL` | `default` | Local model used to tidy the narrative note (optional) |
| `HATUA_SHEET_WEBHOOK` | – | Apps Script web app URL |
| `HATUA_SHEET_SECRET` | – | Shared secret checked by the script |
| `HATUA_FACILITY` | – | Facility and ward label written on each row |
| `HATUA_DATA_DIR` | `~/.hatuacare` | Device copy and offline queue |
| `HATUA_ADMIN_EMAIL` | `ateidiana@gmail.com` | Who decides on blocked users |
| `HATUA_DEMO_EMAIL` | – | Demo laptop only: the email that can sign in without a sheet |
| `HATUA_SESSION_KEY` | auto | Secret that signs sessions and codes (made on first run if unset) |
| `BREVO_API_KEY`, `MAIL_FROM` | – | Sends the sign-in codes and the admin's Yes / No email through Brevo's free plan (300 a day). `RESEND_API_KEY` works too. Without either, the sheet's Gmail sends them |
| `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID` | – | Africa's Talking, for codes by SMS |

## Safety and privacy

- **The nurse decides.** Nothing is saved without approval, and every extracted number can be edited first.
  Numbers come only from rules that match what was said. The optional language model only tidies the narrative note
  and is told not to add vitals.
- **The NEWS score is a prompt, not a diagnosis.** It is worked out only when at least three vital signs were heard,
  so a half-recorded note is never reported as low risk.
- **No patient names.** The app asks for bed and IP number. Kenya's Data Protection Act 2019 treats health data as
  sensitive personal data, so a facility using this for real should register with the ODPC, keep the sheet restricted
  to ward staff, and run OpenJarvis locally.
- This is a hackathon prototype. It has not been clinically validated and is not a medical device.

## Roadmap

- Pilot with the midwives in Machakos who answered the survey
- Export the bed return in the Ministry of Health format, plus a SHA claim-ready discharge summary
- Swahili number words (*mia moja ishirini juu ya themanini*) and more drug names in the hotword list
- Partograph view for labour ward

## Licence

Apache-2.0. UI components from shadcn/ui (MIT) and Kokonut UI (MIT, `web/src/components/kokonutui/ai-voice.tsx`). Built by Naomi Kwamboka Onyancha, Nairobi.

## Data analysis

The Health Track questions answered with charts, a notebook and a simple early-warning model: see [analysis/README.md](analysis/README.md).
