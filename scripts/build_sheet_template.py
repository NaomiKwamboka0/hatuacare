"""Build the HatuaCare Ward Database workbook (upload to Google Drive → opens as a Google Sheet).

    python scripts/build_sheet_template.py out/HatuaCare_Ward_Database.xlsx

Tabs are the database tables HatuaCare reads and writes, plus three
formula tabs the in-charge can read without the app.
All example rows are fictional.
"""

from __future__ import annotations

import csv
import sys
from datetime import datetime, timedelta
from pathlib import Path

from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from hatuacare.store import NOTE_COLUMNS, STOCK_COLUMNS  # noqa: E402

F = "Arial"
HEAD = Font(name=F, bold=True, color="FFFFFF")
HEAD_FILL = PatternFill("solid", fgColor="0F766E")
BODY = Font(name=F)
INPUT = Font(name=F, color="0000FF")
EDIT_FILL = PatternFill("solid", fgColor="FFF2CC")
TITLE = Font(name=F, bold=True, size=14)
MUTED = Font(name=F, italic=True, color="666666")
DT = "yyyy-mm-dd hh:mm"

items = list(csv.DictReader((ROOT / "hatuacare/data/stock_items.csv").open(encoding="utf-8")))
ITEM = {r["item_id"]: r for r in items}


def header(ws, cols, row=1):
    for i, c in enumerate(cols, 1):
        cell = ws.cell(row=row, column=i, value=c)
        cell.font, cell.fill = HEAD, HEAD_FILL
    ws.freeze_panes = ws.cell(row=row + 1, column=1)


def widths(ws, w):
    for i, x in enumerate(w, 1):
        ws.column_dimensions[get_column_letter(i)].width = x


wb = Workbook()

# ------------------------------------------------------------------ Start here
ws = wb.active
ws.title = "Start_Here"
lines = [
    ("HatuaCare Ward Database", TITLE),
    ("Google Sheets is the ward's database. Nurses speak; HatuaCare writes the rows after the nurse approves.", BODY),
    ("", BODY),
    ("Tabs HatuaCare writes (do not rename):", Font(name=F, bold=True)),
    ("Ward_Notes: one row per approved patient note (vitals, admissions, ready for discharge, discharges).", BODY),
    ("Stock_Ledger: one row per approved supply event: use, receive, count, expire, waste.", BODY),
    ("", BODY),
    ("Tab the ward in-charge edits:", Font(name=F, bold=True)),
    ("Stock_Items: blue text in yellow cells is yours to change: lead time, buffer days, overstock limit, price, weight.", BODY),
    ("", BODY),
    ("Tabs that work themselves out (formulas, nothing to type):", Font(name=F, bold=True)),
    ("Stock_Dashboard: stock on hand, daily use, days left, order now / do not order, money tied up in overstock.", BODY),
    ("Waste_Carbon: money lost to expiry and breakage, kilograms of waste by stream, and kg CO2e.", BODY),
    ("Capacity: admissions, discharges and patients ready to go home but still in a bed (last 7 days).", BODY),
    ("", BODY),
    ("All rows dated 16 to 29 Nov 2026 are FICTIONAL examples. Delete them before real use.", Font(name=F, bold=True, color="B42318")),
    ("No patient names anywhere: bed and IP number only (Kenya Data Protection Act 2019).", BODY),
    ("Connect the app: Extensions → Apps Script → paste apps_script/Code.gs from github.com/NaomiKwamboka0/hatuacare.", BODY),
]
for i, (t, f) in enumerate(lines, 1):
    ws.cell(row=i, column=1, value=t).font = f
widths(ws, [120])

# ------------------------------------------------------------------ Stock_Items
si = wb.create_sheet("Stock_Items")
item_cols = ["item_id", "item", "unit", "aliases", "lead_time_days", "safety_days", "max_days",
             "unit_cost_ksh", "unit_weight_kg", "waste_stream"]
header(si, item_cols)
for r, it in enumerate(items, 2):
    for c, k in enumerate(item_cols, 1):
        v = it[k]
        if k in ("lead_time_days", "safety_days", "max_days"):
            v = int(v)
        elif k in ("unit_cost_ksh", "unit_weight_kg"):
            v = float(v)
        cell = si.cell(row=r, column=c, value=v)
        cell.font = INPUT if c >= 5 else BODY
        if c >= 5:
            cell.fill = EDIT_FILL
    si.cell(row=r, column=9).number_format = "0.0000"
n_items = len(items)
note_row = n_items + 3
si.cell(row=note_row, column=1, value="Prices and weights are example values. Replace with your facility's KEMSA / supplier "
        "prices and the weight of one unit. waste_stream: infectious, sharps, pharmaceutical or general.").font = MUTED
si.cell(row=note_row + 1, column=1, value="lead_time_days = days from request to delivery; safety_days = buffer; "
        "max_days = more than this many days of stock counts as overstock.").font = MUTED
si["E1"].comment = Comment("Days from requesting to receiving from stores / KEMSA.", "HatuaCare")
si["G1"].comment = Comment("More days of stock than this = overstocked: do not order.", "HatuaCare")
widths(si, [14, 26, 10, 44, 15, 12, 11, 14, 15, 15])

# ------------------------------------------------------------------ Stock_Ledger (example data)
sl = wb.create_sheet("Stock_Ledger")
header(sl, STOCK_COLUMNS)
rows = []
start = datetime(2026, 11, 16, 7, 30)


def add(t, ward, iid, ev, qty, expiry="", said=""):
    it = ITEM[iid]
    exp = datetime.fromisoformat(expiry) if expiry else ""
    rows.append([t, "Nurse", "Example Level 4 Hospital", ward, iid, it["item"], ev, qty, it["unit"], exp, said])


opening = {
    "Maternity": {"gloves": 3000, "syringe_5ml": 300, "giving_set": 70, "oxytocin": 60, "delivery_pack": 45,
                  "cannula": 70, "saline_500": 60, "paracetamol": 600},
    "Female Medical": {"gloves": 120, "syringe_5ml": 350, "giving_set": 70, "oxytocin": 0, "delivery_pack": 0,
                       "cannula": 60, "saline_500": 45, "paracetamol": 900},
}
daily = {
    "Maternity": {"gloves": 10, "syringe_5ml": 6, "giving_set": 2, "oxytocin": 3, "delivery_pack": 2,
                  "cannula": 2, "saline_500": 2, "paracetamol": 12},
    "Female Medical": {"gloves": 18, "syringe_5ml": 9, "giving_set": 3, "cannula": 2, "saline_500": 2,
                       "paracetamol": 25},
}
for ward, stock in opening.items():
    for iid, q in stock.items():
        if q:
            add(start, ward, iid, "count", q, said=f"Stock take: {q} {ITEM[iid]['item']}")
for d in range(14):
    day = start + timedelta(days=d, hours=6)
    for ward, use in daily.items():
        for iid, q in use.items():
            add(day + timedelta(minutes=len(rows) % 50), ward, iid, "use", q,
                said=f"Tumetumia {ITEM[iid]['item'].lower()} {q}")
add(datetime(2026, 11, 20, 10, 0), "Maternity", "oxytocin", "receive", 60, "2026-12-15", "Received 60 oxytocin, expiry December 2026")
add(datetime(2026, 11, 22, 9, 0), "Female Medical", "paracetamol", "receive", 1000, "2027-06-01", "Tumepokea paracetamol 1000")
add(datetime(2026, 11, 24, 8, 0), "Maternity", "oxytocin", "expire", 8, said="Oxytocin 8 zimeexpire")
add(datetime(2026, 11, 25, 14, 0), "Female Medical", "saline_500", "waste", 2, said="2 bags of saline broken")
add(datetime(2026, 11, 27, 11, 0), "Maternity", "delivery_pack", "waste", 1, said="Delivery kit 1 opened and not used")
rows.sort(key=lambda r: r[0])
for i, r in enumerate(rows, 2):
    for c, v in enumerate(r, 1):
        cell = sl.cell(row=i, column=c, value=v)
        cell.font = BODY
    sl.cell(row=i, column=1).number_format = DT
    sl.cell(row=i, column=10).number_format = "yyyy-mm-dd"
last_ledger = len(rows) + 1
widths(sl, [17, 12, 24, 16, 14, 24, 10, 8, 9, 13, 40])

# ------------------------------------------------------------------ Ward_Notes (example data)
wn = wb.create_sheet("Ward_Notes")
header(wn, NOTE_COLUMNS)
ex = [
    (datetime(2026, 11, 25, 8, 10), "Female Medical", "3", "IP20311", "admission", dict(temp_c=38.9, bp_systolic=128, bp_diastolic=82, pulse_bpm=104, resp_rate=22, spo2_pct=95), "Admitted with fever"),
    (datetime(2026, 11, 27, 9, 0), "Female Medical", "3", "IP20311", "ready_for_discharge", {}, "Ready for discharge, waiting for bill clearance"),
    (datetime(2026, 11, 29, 10, 30), "Female Medical", "3", "IP20311", "discharge", {}, "Discharged home"),
    (datetime(2026, 11, 28, 7, 40), "Maternity", "7", "IP20451", "observation", dict(temp_c=36.8, bp_systolic=160, bp_diastolic=110, pulse_bpm=96, fetal_heart_bpm=172), "Severe BP, FHR 172, doctor informed"),
    (datetime(2026, 11, 28, 15, 0), "Maternity", "2", "IP20402", "ready_for_discharge", {}, "Mother and baby well, awaiting bill"),
    (datetime(2026, 11, 29, 6, 15), "Maternity", "5", "IP20460", "admission", dict(temp_c=36.7, bp_systolic=118, bp_diastolic=76, pulse_bpm=84, cervix_cm=4), "Admitted in early labour"),
]
for i, (t, ward, bed, ip, ev, v, note) in enumerate(ex, 2):
    vals = {"recorded_at": t, "approved_by_role": "Nurse", "facility": "Example Level 4 Hospital", "ward": ward,
            "bed": bed, "patient_ref": ip, "event": ev, "notes": note, "transcript": note, **v}
    for c, k in enumerate(NOTE_COLUMNS, 1):
        wn.cell(row=i, column=c, value=vals.get(k, "")).font = BODY
    wn.cell(row=i, column=1).number_format = DT
widths(wn, [17, 12, 24, 16, 6, 11, 20] + [9] * 17 + [36, 36])

# ------------------------------------------------------------------ Stock_Dashboard (formulas)
sd = wb.create_sheet("Stock_Dashboard")
sd["A1"] = "Stock dashboard: works itself out from Stock_Ledger and Stock_Items"
sd["A1"].font = TITLE
sd["A2"] = "Daily use = 'use' rows in the last 14 days ÷ 14. On hand = last stock count + received − used − expired − wasted since that count."
sd["A2"].font = MUTED
dcols = ["Ward", "item_id", "Item", "Last count at", "Last count qty", "Received since", "Out since",
         "On hand", "Daily use (14 d)", "Days left", "Lead time", "Buffer days", "Overstock after (days)",
         "Action", "Suggested order", "Excess units", "Money tied up (KSh)", "Received, expiring in 60 days"]
header(sd, dcols, row=4)
L = "Stock_Ledger!"
A, D, E, G, H = f"{L}$A:$A", f"{L}$D:$D", f"{L}$E:$E", f"{L}$G:$G", f"{L}$H:$H"
combos = [(w, i) for w in opening for i in opening[w] if opening[w][i] or i in daily.get(w, {})]
for r, (ward, iid) in enumerate(combos, 5):
    sd.cell(row=r, column=1, value=ward)
    sd.cell(row=r, column=2, value=iid)
    lk = lambda col: f"INDEX(Stock_Items!${col}:${col},MATCH($B{r},Stock_Items!$A:$A,0))"  # noqa: E731
    f = {
        3: f"={lk('B')}",
        4: f"=_xlfn.MAXIFS({A},{D},$A{r},{E},$B{r},{G},\"count\")",
        5: f"=IF(D{r}=0,0,SUMIFS({H},{D},$A{r},{E},$B{r},{G},\"count\",{A},D{r}))",
        6: f"=SUMIFS({H},{D},$A{r},{E},$B{r},{G},\"receive\",{A},\">\"&D{r})",
        7: (f"=SUMIFS({H},{D},$A{r},{E},$B{r},{G},\"use\",{A},\">\"&D{r})"
            f"+SUMIFS({H},{D},$A{r},{E},$B{r},{G},\"expire\",{A},\">\"&D{r})"
            f"+SUMIFS({H},{D},$A{r},{E},$B{r},{G},\"waste\",{A},\">\"&D{r})"),
        8: f"=MAX(0,E{r}+F{r}-G{r})",
        9: f"=SUMIFS({H},{D},$A{r},{E},$B{r},{G},\"use\",{A},\">=\"&(TODAY()-14))/14",
        10: f"=IF(I{r}=0,\"no use\",H{r}/I{r})",
        11: f"={lk('E')}",
        12: f"={lk('F')}",
        13: f"={lk('G')}",
        14: (f"=IF(H{r}<=0,\"Stock-out: request now\",IF(I{r}=0,\"OK\",IF(J{r}<K{r}+L{r},\"Order now\","
             f"IF(J{r}>M{r},\"Overstocked: do not order\",\"OK\"))))"),
        15: f"=IF(OR(H{r}<=0,AND(I{r}>0,N{r}=\"Order now\")),ROUNDUP(MAX(0,I{r}*(K{r}+L{r}+14)-H{r}),0),0)",
        16: f"=IF(I{r}>0,MAX(0,ROUND(H{r}-I{r}*M{r},0)),0)",
        17: f"=P{r}*{lk('H')}",
        18: f"=SUMIFS({H},{D},$A{r},{E},$B{r},{G},\"receive\",{L}$J:$J,\"<=\"&(TODAY()+60),{L}$J:$J,\">=\"&TODAY())",
    }
    for c, v in f.items():
        sd.cell(row=r, column=c, value=v)
    for c in range(1, 19):
        sd.cell(row=r, column=c).font = Font(name=F, color="008000") if c in (3, 11, 12, 13) else BODY
    sd.cell(row=r, column=4).number_format = DT
    for c in (5, 6, 7, 8, 15, 16):
        sd.cell(row=r, column=c).number_format = "#,##0"
    sd.cell(row=r, column=9).number_format = "#,##0.0"
    sd.cell(row=r, column=10).number_format = "#,##0.0"
    sd.cell(row=r, column=17).number_format = "#,##0;-#,##0;-"
last_d = 4 + len(combos)
tot = last_d + 1
sd.cell(row=tot, column=14, value="Total tied up").font = Font(name=F, bold=True)
sd.cell(row=tot, column=17, value=f"=SUM(Q5:Q{last_d})").font = Font(name=F, bold=True)
sd.cell(row=tot, column=17).number_format = "#,##0"
red = PatternFill("solid", fgColor="FDECEA")
amber = PatternFill("solid", fgColor="FFF4E5")
sd.conditional_formatting.add(f"N5:N{last_d}", FormulaRule(formula=[f'LEFT($N5,5)="Stock"'], fill=red, font=Font(color="B42318", bold=True)))
sd.conditional_formatting.add(f"N5:N{last_d}", FormulaRule(formula=['$N5="Order now"'], fill=amber, font=Font(color="9A3412", bold=True)))
sd.conditional_formatting.add(f"N5:N{last_d}", FormulaRule(formula=[f'LEFT($N5,4)="Over"'], fill=PatternFill("solid", fgColor="E6F4F2"), font=Font(color="0F766E", bold=True)))
widths(sd, [16, 13, 24, 17, 11, 11, 10, 10, 11, 10, 9, 10, 12, 26, 11, 11, 14, 16])

# ------------------------------------------------------------------ Waste_Carbon (formulas)
wc = wb.create_sheet("Waste_Carbon")
wc["A1"] = "Waste, money lost and carbon: from Stock_Ledger"
wc["A1"].font = TITLE
wc["A2"] = "kg CO2e per kg incinerated"
wc["B2"] = 1.074
wc["B2"].font, wc["B2"].fill = INPUT, EDIT_FILL
wc["C2"] = ("Source: Rizan C. et al. (2021) 'The carbon footprint of waste streams in a UK hospital', "
            "J. Cleaner Production: high-temperature incineration ≈ 1,074 kg CO2e per tonne. Applied to infectious, "
            "sharps and pharmaceutical waste. Approximate.")
wc["C2"].font = MUTED
wcols = ["item_id", "Item", "Waste stream", "Used", "Expired", "Wasted", "Money lost (KSh)",
         "Waste from use (kg)", "Avoidable waste (kg)", "CO2e from use (kg)", "Avoidable CO2e (kg)"]
header(wc, wcols, row=4)
for r, it in enumerate(items, 5):
    iid = it["item_id"]
    lk = lambda col: f"INDEX(Stock_Items!${col}:${col},MATCH($A{r},Stock_Items!$A:$A,0))"  # noqa: E731
    inc = f"IF(OR(C{r}=\"infectious\",C{r}=\"sharps\",C{r}=\"pharmaceutical\"),$B$2,0)"
    vals = {
        1: iid, 2: f"={lk('B')}", 3: f"={lk('J')}",
        4: f"=SUMIFS({H},{E},$A{r},{G},\"use\")",
        5: f"=SUMIFS({H},{E},$A{r},{G},\"expire\")",
        6: f"=SUMIFS({H},{E},$A{r},{G},\"waste\")",
        7: f"=(E{r}+F{r})*{lk('H')}",
        8: f"=D{r}*{lk('I')}",
        9: f"=(E{r}+F{r})*{lk('I')}",
        10: f"=H{r}*{inc}",
        11: f"=I{r}*{inc}",
    }
    for c, v in vals.items():
        cell = wc.cell(row=r, column=c, value=v)
        cell.font = Font(name=F, color="008000") if c in (2, 3) else BODY
    for c in (4, 5, 6):
        wc.cell(row=r, column=c).number_format = "#,##0;-#,##0;-"
    wc.cell(row=r, column=7).number_format = "#,##0;-#,##0;-"
    for c in (8, 9, 10, 11):
        wc.cell(row=r, column=c).number_format = "#,##0.00;-#,##0.00;-"
lw = 4 + n_items
wc.cell(row=lw + 1, column=2, value="Total").font = Font(name=F, bold=True)
for c in range(4, 12):
    col = get_column_letter(c)
    cell = wc.cell(row=lw + 1, column=c, value=f"=SUM({col}5:{col}{lw})")
    cell.font = Font(name=F, bold=True)
    cell.number_format = wc.cell(row=5, column=c).number_format
widths(wc, [14, 26, 15, 9, 9, 9, 16, 18, 19, 17, 18])

# ------------------------------------------------------------------ Capacity (formulas)
cp = wb.create_sheet("Capacity")
cp["A1"] = "Beds: last 7 days, from Ward_Notes"
cp["A1"].font = TITLE
cp["A2"] = "A patient marked ready for discharge but not yet discharged is a bed nobody else can use."
cp["A2"].font = MUTED
header(cp, ["Ward", "Admissions", "Ready for discharge", "Discharges", "Transfers out", "Deaths",
            "Still waiting to go home"], row=4)
WA, WD, WG, WF = "Ward_Notes!$A:$A", "Ward_Notes!$D:$D", "Ward_Notes!$G:$G", "Ward_Notes!$F:$F"
for r, ward in enumerate(["Maternity", "Female Medical"], 5):
    cp.cell(row=r, column=1, value=ward).font = BODY
    for c, ev in zip(range(2, 7), ["admission", "ready_for_discharge", "discharge", "transfer", "death"]):
        cp.cell(row=r, column=c, value=f"=COUNTIFS({WD},$A{r},{WG},\"{ev}\",{WA},\">=\"&(TODAY()-7))").font = BODY
    # ready but no discharge row for the same IP afterwards
    cp.cell(row=r, column=7, value=(
        f"=SUMPRODUCT(({WD}=$A{r})*({WG}=\"ready_for_discharge\")*"
        f"(COUNTIFS({WF},{WF},{WG},\"discharge\")=0))")).font = BODY
widths(cp, [16, 12, 19, 12, 13, 9, 22])

out = Path(sys.argv[1] if len(sys.argv) > 1 else "HatuaCare_Ward_Database.xlsx")
out.parent.mkdir(parents=True, exist_ok=True)
wb.save(out)
print(out, "ledger rows:", last_ledger - 1, "dashboard rows:", len(combos))
