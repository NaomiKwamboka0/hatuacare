"""Build the simple HatuaCare ward sheet (upload to Google Drive → opens as a Google Sheet).

    python scripts/build_sheet_template.py out/HatuaCare_Ward_Sheet.xlsx

Tabs, in the order a nurse meets them:
    Start     what this is, in five lines
    Summary   the numbers that matter, big
    Stock     one line per item: in stock, used a day, days left, what to do
    Patients  rows HatuaCare adds after a nurse approves a note
    Supplies  rows HatuaCare adds after a nurse approves a supply line
    Items     the ward's item list (the in-charge fills this once)
The example rows are fictional.
"""

from __future__ import annotations

import csv
import sys
from datetime import datetime, timedelta
from pathlib import Path

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from hatuacare.sheet_schema import ITEM_COLS, PATIENT_COLS, SUPPLY_COLS  # noqa: E402

F = "Arial"
TEAL = "3730A3"  # HatuaCare indigo (kept the old name so the rest of the script is unchanged)
HEAD = Font(name=F, bold=True, color="FFFFFF", size=11)
HEAD_FILL = PatternFill("solid", fgColor=TEAL)
BODY = Font(name=F, size=11)
BIG = Font(name=F, size=22, bold=True)
LABEL = Font(name=F, size=11, color="555555")
TITLE = Font(name=F, size=16, bold=True)
NOTE = Font(name=F, size=10, italic=True, color="777777")
EDIT = PatternFill("solid", fgColor="FFF7D6")
N = 5000  # rows the formulas look at
FACTOR = 1.074  # kg CO2e per kg incinerated (Rizan et al. 2021)

items = list(csv.DictReader((ROOT / "hatuacare/data/stock_items.csv").open(encoding="utf-8")))
NAME = {r["item_id"]: r["item"] for r in items}


def header(ws, cols):
    for i, c in enumerate(cols, 1):
        cell = ws.cell(row=1, column=i, value=c)
        cell.font, cell.fill = HEAD, HEAD_FILL
        cell.alignment = Alignment(vertical="center")
    ws.row_dimensions[1].height = 24
    ws.freeze_panes = "A2"


def widths(ws, w):
    for i, x in enumerate(w, 1):
        ws.column_dimensions[get_column_letter(i)].width = x


wb = Workbook()

# ------------------------------------------------------------------ Start (clickable tab guide)
from hatuacare.sheet_views import ABOUT, SOURCES  # noqa: E402
from openpyxl.worksheet.hyperlink import Hyperlink  # noqa: E402

st = wb.active
st.title = "Start"
st["A1"] = "HatuaCare ward sheet"
st["A1"].font = TITLE
st["A2"] = "Nurses speak. HatuaCare writes here only after the nurse approves. Click a tab name to open it."
st["A2"].font = BODY
st["A3"] = "The rows dated 16 to 29 Nov 2026 are made-up examples. Delete them before real use. Names and IDs here are made up."
st["A3"].font = Font(name=F, size=11, bold=True, color="B42318")
r = 5
for tab in ["Summary", "Stock", "Patients", "Supplies", "Items", "Sources"]:
    c = st.cell(row=r, column=1, value=f"{tab}  →")
    c.hyperlink = Hyperlink(ref=c.coordinate, location=f"'{tab}'!A1", display=tab)
    c.font = Font(name=F, size=13, bold=True, color=TEAL, underline="single")
    st.cell(row=r, column=2, value=ABOUT[tab]["what"]).font = BODY
    st.cell(row=r, column=2).alignment = Alignment(wrap_text=True, vertical="top")
    st.cell(row=r, column=1).alignment = Alignment(vertical="top")
    r += 1
    for term, means in ABOUT[tab]["breakdown"]:
        st.cell(row=r, column=2, value=f"{term}: {means}").font = NOTE
        st.cell(row=r, column=2).alignment = Alignment(wrap_text=True)
        r += 1
    r += 1
widths(st, [16, 110])

# ------------------------------------------------------------------ Sources
so = wb.create_sheet("Sources")
header(so, ["Source", "Used for", "Notes", "Link"])
for i, src in enumerate(SOURCES, 2):
    so.cell(row=i, column=1, value=src["Source"]).font = BODY
    so.cell(row=i, column=2, value=src["Used for"]).font = BODY
    so.cell(row=i, column=3, value=src["Notes"]).font = BODY
    if src["Link"]:
        cell = so.cell(row=i, column=4, value=f'=HYPERLINK("{src["Link"]}","Open")')
        cell.font = Font(name=F, color=TEAL, underline="single")
    for c in range(1, 4):
        so.cell(row=i, column=c).alignment = Alignment(wrap_text=True, vertical="top")
widths(so, [44, 46, 50, 10])

# ------------------------------------------------------------------ Items
it = wb.create_sheet("Items")
header(it, ITEM_COLS + ["burned"])
for r, row in enumerate(items, 2):
    vals = [row["item"], row["unit"], float(row["unit_cost_ksh"]), int(row["lead_time_days"]),
            float(row["unit_weight_kg"]), row["waste_stream"], row["aliases"].replace("|", ", ")]
    for c, v in enumerate(vals, 1):
        cell = it.cell(row=r, column=c, value=v)
        cell.font = BODY
        if c in (3, 4, 5):
            cell.fill = EDIT
    it.cell(row=r, column=5).number_format = "0.000"
    it.cell(row=r, column=8, value=f'=IF(F{r}="general",0,1)').font = BODY
it.column_dimensions["H"].hidden = True
last_item = len(items) + 1
it.cell(row=last_item + 2, column=1,
        value="Yellow = yours to change. Prices and weights here are examples: use your own KEMSA / supplier prices.").font = NOTE
it.cell(row=last_item + 3, column=1,
        value="Waste type: infectious, sharps, pharmaceutical (these are burned) or general.").font = NOTE
widths(it, [26, 10, 12, 16, 20, 15, 48])

# ------------------------------------------------------------------ Supplies (example rows)
su = wb.create_sheet("Supplies")
header(su, SUPPLY_COLS)
EV = {"use": "Used", "receive": "Received", "count": "Counted", "expire": "Expired", "waste": "Wasted"}
rows = []
start = datetime(2026, 11, 16, 7, 30)


def add(t, ward, iid, ev, qty, expiry=None, said=""):
    rows.append([t, ward, NAME[iid], EV[ev], qty, expiry, said])


opening = {
    "Maternity": {"gloves": 3000, "syringe_5ml": 300, "giving_set": 70, "oxytocin": 60, "delivery_pack": 45,
                  "cannula": 70, "saline_500": 60, "paracetamol": 600},
    "Female Medical": {"gloves": 120, "syringe_5ml": 350, "giving_set": 70, "cannula": 60, "saline_500": 45,
                       "paracetamol": 900},
}
daily = {
    "Maternity": {"gloves": 10, "syringe_5ml": 6, "giving_set": 2, "oxytocin": 3, "delivery_pack": 2,
                  "cannula": 2, "saline_500": 2, "paracetamol": 12},
    "Female Medical": {"gloves": 18, "syringe_5ml": 9, "giving_set": 3, "cannula": 2, "saline_500": 2,
                       "paracetamol": 25},
}
for ward, stock in opening.items():
    for iid, q in stock.items():
        add(start, ward, iid, "count", q, said=f"Tuna {NAME[iid].lower()} {q}")
for d in range(14):
    for ward, use in daily.items():
        for j, (iid, q) in enumerate(use.items()):
            add(start + timedelta(days=d, hours=6, minutes=j), ward, iid, "use", q,
                said=f"Tumetumia {NAME[iid].lower()} {q}")
add(datetime(2026, 11, 20, 10), "Maternity", "oxytocin", "receive", 60, datetime(2026, 12, 15),
    "Received 60 oxytocin, expiry December 2026")
add(datetime(2026, 11, 22, 9), "Female Medical", "paracetamol", "receive", 1000, datetime(2027, 6, 1),
    "Tumepokea paracetamol 1000")
add(datetime(2026, 11, 24, 8), "Maternity", "oxytocin", "expire", 8, said="Oxytocin 8 zimeexpire")
add(datetime(2026, 11, 25, 14), "Female Medical", "saline_500", "waste", 2, said="2 bags of saline broken")
add(datetime(2026, 11, 27, 11), "Maternity", "delivery_pack", "waste", 1, said="Delivery kit 1 opened and not used")
rows.sort(key=lambda r: r[0])
for i, r in enumerate(rows, 2):
    for c, v in enumerate(r, 1):
        su.cell(row=i, column=c, value=v).font = BODY
    su.cell(row=i, column=1).number_format = "yyyy-mm-dd hh:mm"
    su.cell(row=i, column=6).number_format = "yyyy-mm-dd"
widths(su, [17, 16, 24, 15, 8, 12, 42])

# ------------------------------------------------------------------ Patients (example rows)
pa = wb.create_sheet("Patients")
header(pa, PATIENT_COLS)
ex = [
    (datetime(2026, 11, 25, 8, 10), "Female Medical", "3", "IP20311", "Admitted", "128/82", 104, 38.9, 95,
     "RR 22 · NEWS 5", "NEWS 5: urgent review", "", "Admitted with fever"),
    (datetime(2026, 11, 27, 9, 0), "Female Medical", "3", "IP20311", "Ready to go home", "", "", "", "", "", "", "",
     "Waiting for bill clearance"),
    (datetime(2026, 11, 29, 10, 30), "Female Medical", "3", "IP20311", "Discharged", "", "", "", "", "", "", "",
     "Discharged home"),
    (datetime(2026, 11, 28, 7, 40), "Maternity", "7", "IP20451", "Check", "160/110", 96, 36.8, "", "FHR 172",
     "Severe hypertension; Fetal heart 172 outside 110-160", "Magnesium sulphate 4 g", "Doctor informed"),
    (datetime(2026, 11, 28, 15, 0), "Maternity", "2", "IP20402", "Ready to go home", "", "", "", "", "", "", "",
     "Mother and baby well, awaiting bill"),
    (datetime(2026, 11, 29, 6, 15), "Maternity", "5", "IP20460", "Admitted", "118/76", 84, 36.7, "", "Cervix 4 cm",
     "", "", "Early labour"),
]
for i, r in enumerate(ex, 2):
    for c, v in enumerate(list(r) + ["Nurse"], 1):
        pa.cell(row=i, column=c, value=v).font = BODY
    pa.cell(row=i, column=1).number_format = "yyyy-mm-dd hh:mm"
red_fill = PatternFill("solid", fgColor="FDECEA")
pa.conditional_formatting.add(f"K2:K{N}", FormulaRule(formula=["LEN($K2)>0"], fill=red_fill,
                                                      font=Font(color="B42318", bold=True)))
widths(pa, [17, 16, 6, 10, 17, 9, 7, 8, 8, 18, 34, 22, 34, 11])

# ------------------------------------------------------------------ Stock (6 visible columns)
sk = wb.create_sheet("Stock", 1)
header(sk, ["Ward", "Item", "In stock", "Used per day", "Days left", "What to do"])
S = {k: f"Supplies!${c}$2:${c}${N}" for k, c in zip(["time", "ward", "item", "what", "qty", "exp"], "ABCDEF")}
help_cols = ["last count", "counted", "in since", "out since", "days to deliver", "price", "money not needed",
             "expiring in 60 days"]
for i, h in enumerate(help_cols, 8):
    sk.cell(row=1, column=i, value=h).font = Font(name=F, color="999999")
combos = [(w, i) for w in opening for i in opening[w]]
for r, (ward, iid) in enumerate(combos, 2):
    sk.cell(row=r, column=1, value=ward)
    sk.cell(row=r, column=2, value=NAME[iid])
    crit = f"{S['ward']},$A{r},{S['item']},$B{r}"

    def look(col, r=r):
        return f"IFERROR(INDEX(Items!${col}$2:${col}$200,MATCH($B{r},Items!$A$2:$A$200,0)),0)"

    f = {
        8: f"=_xlfn.MAXIFS({S['time']},{crit},{S['what']},\"Counted\")",
        9: f"=IF(H{r}=0,0,SUMIFS({S['qty']},{crit},{S['what']},\"Counted\",{S['time']},H{r}))",
        10: f"=SUMIFS({S['qty']},{crit},{S['what']},\"Received\",{S['time']},\">\"&H{r})",
        11: (f"=SUMIFS({S['qty']},{crit},{S['what']},\"Used\",{S['time']},\">\"&H{r})"
             f"+SUMIFS({S['qty']},{crit},{S['what']},\"Expired\",{S['time']},\">\"&H{r})"
             f"+SUMIFS({S['qty']},{crit},{S['what']},\"Wasted\",{S['time']},\">\"&H{r})"),
        12: f"={look('D')}",
        13: f"={look('C')}",
        14: f"=IF(D{r}>0,MAX(0,ROUND(C{r}-D{r}*60,0))*M{r},0)",
        15: (f"=SUMIFS({S['qty']},{crit},{S['what']},\"Received\",{S['exp']},\"<=\"&(TODAY()+60),"
             f"{S['exp']},\">=\"&TODAY())"),
        3: f"=MAX(0,I{r}+J{r}-K{r})",
        4: f"=ROUND(SUMIFS({S['qty']},{crit},{S['what']},\"Used\",{S['time']},\">=\"&(TODAY()-14))/14,1)",
        5: f"=IF(D{r}=0,\"–\",ROUND(C{r}/D{r},0))",
        6: (f"=IF(C{r}<=0,\"⛔ Out: request today\",IF(D{r}=0,\"✅ OK\","
            f"IF(E{r}<2*L{r},\"🟠 Order \"&ROUNDUP(MAX(0,D{r}*(2*L{r}+14)-C{r}),0),"
            f"IF(E{r}>60,\"✋ Too much: don't order\",\"✅ OK\"))))"),
    }
    for c, v in f.items():
        sk.cell(row=r, column=c, value=v).font = BODY if c <= 6 else Font(name=F, color="999999")
    sk.cell(row=r, column=8).number_format = "yyyy-mm-dd hh:mm"
    sk.cell(row=r, column=3).number_format = "#,##0"
    sk.cell(row=r, column=4).number_format = "#,##0.0"
last_stock = len(combos) + 1
for c in range(7, 16):
    sk.column_dimensions[get_column_letter(c)].hidden = True
rng = f"F2:F{last_stock}"
sk.conditional_formatting.add(rng, FormulaRule(formula=['LEFT($F2,1)="⛔"'], fill=red_fill,
                                               font=Font(color="B42318", bold=True)))
sk.conditional_formatting.add(rng, FormulaRule(formula=['ISNUMBER(SEARCH("Order",$F2))'],
                                               fill=PatternFill("solid", fgColor="FFF1DB"),
                                               font=Font(color="9A3412", bold=True)))
sk.conditional_formatting.add(rng, FormulaRule(formula=['ISNUMBER(SEARCH("Too much",$F2))'],
                                               fill=PatternFill("solid", fgColor="EEF0FF"),
                                               font=Font(color=TEAL, bold=True)))
sk.cell(row=last_stock + 2, column=1,
        value="Add a line for each ward and item you track. Days left uses the last 14 days of use.").font = NOTE
widths(sk, [16, 24, 10, 13, 10, 28])

# ------------------------------------------------------------------ Summary (big numbers)
sm = wb.create_sheet("Summary", 1)
sm["A1"] = "Ward summary"
sm["A1"].font = TITLE
sm["A2"] = "Works itself out from Patients, Supplies and Items. Nothing to type here."
sm["A2"].font = NOTE
_PL = {h: chr(ord("A") + i) for i, h in enumerate(PATIENT_COLS)}  # column letters follow PATIENT_COLS
P = {k: f"Patients!${_PL[h]}$2:${_PL[h]}${N}" for k, h in [("ip", "IP No."), ("what", "What happened")]}
price = f"SUMIF(Items!$A$2:$A$200,{S['item']},Items!$C$2:$C$200)"
weight = f"SUMIF(Items!$A$2:$A$200,{S['item']},Items!$E$2:$E$200)"
burned = f"SUMIF(Items!$A$2:$A$200,{S['item']},Items!$H$2:$H$200)"
lost = f"(({S['what']}=\"Expired\")+({S['what']}=\"Wasted\"))"
gone = f"(({S['what']}=\"Used\")+({S['what']}=\"Expired\")+({S['what']}=\"Wasted\"))"
cards = [
    ("🛏️ Patients ready to go home but still in a bed",
     f"=SUMPRODUCT(({P['what']}=\"Ready to go home\")*(COUNTIFS({P['ip']},{P['ip']},{P['what']},\"Discharged\")=0))",
     "0", "Each one is a bed another patient could use today."),
    ("⛔ Items out of stock", "=COUNTIF(Stock!$F$2:$F$500,\"⛔*\")", "0", "Request today."),
    ("🟠 Items to order", "=COUNTIF(Stock!$F$2:$F$500,\"🟠*\")", "0", "Order before they run out."),
    ("✋ Money on shelves we don't need (KSh)", "=SUM(Stock!$N$2:$N$500)", "#,##0",
     "More than 60 days of stock. Don't buy more; move it to a ward that needs it."),
    ("⏳ Received stock expiring in 60 days", "=SUM(Stock!$O$2:$O$500)", "#,##0", "Use these first."),
    ("🗑️ Money lost to expiry and breakage (KSh)", f"=SUMPRODUCT({lost}*{S['qty']}*{price})", "#,##0",
     "Money that bought nothing."),
    ("♻️ Waste from supplies (kg)", f"=SUMPRODUCT({gone}*{S['qty']}*{weight})", "#,##0.0",
     "Infectious, sharps, drugs and general."),
    ("🌍 Carbon from burning it (kg CO2e)", f"=SUMPRODUCT({gone}*{S['qty']}*{weight}*{burned})*{FACTOR}", "#,##0.0",
     f"Uses {FACTOR} kg CO2e per kg burned (Rizan et al. 2021, UK hospital waste study). Approximate."),
]
for i, (label, formula, fmt, hint) in enumerate(cards):
    r = 4 + i * 3
    sm.cell(row=r, column=1, value=label).font = LABEL
    c = sm.cell(row=r + 1, column=1, value=formula)
    c.font, c.number_format = BIG, fmt
    c.alignment = Alignment(horizontal="left")
    sm.row_dimensions[r + 1].height = 32
    sm.cell(row=r + 1, column=2, value=hint).font = NOTE
widths(sm, [52, 80])

# ------------------------------------------------------------------ Users (who can sign in)
us = wb.create_sheet("Users")
header(us, ["Name", "Phone", "Email", "Role", "Status", "Code by", "Blocked at", "Decided", "Token"])
for c, v in enumerate(["Admin", "", "admin@example.com", "Admin", "Active", "Email"], 1):
    us.cell(row=2, column=c, value=v).font = BODY
us.cell(row=2, column=3).fill = EDIT
us.cell(row=4, column=1, value="Add one row per nurse: name and email (that's how they sign in). Phone is only for SMS codes. "
        "Status: Active or Blocked. HatuaCare fills the last three columns.").font = NOTE
us.column_dimensions["I"].hidden = True
widths(us, [18, 16, 26, 12, 10, 10, 17, 22, 10])

order = ["Start", "Summary", "Stock", "Patients", "Supplies", "Items", "Sources", "Users"]
wb._sheets = [wb[n] for n in order]
out = Path(sys.argv[1] if len(sys.argv) > 1 else "HatuaCare_Ward_Sheet.xlsx")
out.parent.mkdir(parents=True, exist_ok=True)
wb.save(out)
print(out, "supply rows:", len(rows), "stock lines:", len(combos), "tabs:", wb.sheetnames)
