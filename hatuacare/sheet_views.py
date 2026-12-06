"""The "Sheet" screen in the app: the same tabs as the Google Sheet, with a
plain explanation, filters, and a link back to where every row came from."""

from __future__ import annotations

from datetime import date
from typing import Callable

from . import store
from .reports import capacity
from .sheet_schema import COLS, TAB, to_sheet
from .supplies import KG_CO2E_PER_KG_INCINERATED, StockItem, stock_status, waste_summary

SHEET_ORDER = ["Summary", "Stock", "Patients", "Supplies", "Items", "Sources"]

ABOUT = {
    "Summary": {
        "what": "The eight numbers the in-charge needs at the start of a shift. Nobody types here. "
                "Each number is counted from the other tabs, and you can tap it to see the rows behind it.",
        "breakdown": [
            ("Patients waiting to go home", "Marked 'Ready to go home' in Patients, with no 'Discharged' row after it for the same IP number."),
            ("Out of stock / to order", "Counted from the 'What to do' column in Stock."),
            ("Money on shelves we don't need", "Stock above 60 days of use, times the price in Items."),
            ("Money lost", "Everything marked Expired or Wasted in Supplies, times its price."),
            ("Waste and carbon", "Weight of what was used, expired or wasted (from Items), and the carbon from burning it."),
        ],
    },
    "Stock": {
        "what": "One line for each item in each ward. It shows how much is left, how fast the ward uses it, "
                "and what to do next.",
        "breakdown": [
            ("In stock", "The last count, plus what was received, minus what was used, expired or wasted since that count."),
            ("Used per day", "What nurses said they used in the last 14 days, divided by 14."),
            ("Days left", "In stock divided by used per day."),
            ("What to do", "Out: ask stores today. Order: fewer days left than twice the delivery time. "
                           "Too much: more than 60 days left, so don't order. OK: nothing to do."),
            ("Move", "When one ward has too much and another has run out, move it before anyone buys more."),
        ],
    },
    "Patients": {
        "what": "Every patient note a nurse spoke and approved, one row per note. Find a patient by name, Patient ID, "
                "bed or IP number. Names stay in this sheet and are never sent to an AI service.",
        "breakdown": [
            ("What happened", "Check, Admitted, Ready to go home, Discharged, Transferred or Died."),
            ("Other readings", "Anything without its own column: breathing rate, fetal heart, cervix, sugar, NEWS score."),
            ("Warning", "Set by HatuaCare when a reading is dangerous. It asks for a review. It isn't a diagnosis."),
            ("Note", "The nurse's own words, as she approved them."),
        ],
    },
    "Supplies": {
        "what": "Every supply a nurse mentioned: used, received, counted, expired or wasted. The last column "
                "keeps the words she said, so you can always see where a number came from.",
        "breakdown": [
            ("What happened", "Used, Received, Counted (a stock take), Expired or Wasted (broken, dropped, opened and not used)."),
            ("Expiry date", "Only for stock received. Used to warn about batches that will expire before the ward uses them."),
            ("What was said", "The sentence the nurse spoke or typed. If a number looks wrong, check here first."),
        ],
        "can_add": True,
    },
    "Items": {
        "what": "The list of things the ward keeps. The in-charge fills it in once. Price and days to deliver drive "
                "the Stock tab. Other names is how HatuaCare knows that glavu means gloves.",
        "breakdown": [
            ("Price (KSh)", "What one unit costs. Use your KEMSA or supplier price. The prices here are examples."),
            ("Days to deliver", "From asking stores to having it on the ward."),
            ("Weight per unit (kg)", "Used for the waste and carbon numbers."),
            ("Waste type", "Infectious, sharps or pharmaceutical (burned), or general."),
        ],
        "can_add": True,
    },
    "Sources": {
        "what": "Where every number and rule in HatuaCare comes from, with a link you can open.",
        "breakdown": [],
    },
}

SOURCES = [
    {"Source": "Hatua Care nurse survey (Google Form)", "Used for": "Why we built it: paperwork hours, Kardex pain, voice with approval, languages, who should pay",
     "Notes": "7 nurses and midwives, mostly Machakos, Nov 2026. Small sample: a direction, not a national figure.",
     "Link": "https://docs.google.com/forms/d/e/1FAIpQLSd_j-zLTYr8w69gEfFEcRL58zguhUh_x19EQKeudfkD19ZKyw/viewform"},
    {"Source": "Ministry of Health: Basic Obstetric Protocols (2026)",
     "Used for": "Every clinical answer from the Advisor, with the page number",
     "Notes": "Summarised in our own words in hatuacare/data/guidelines.json. Not yet checked by a Kenyan midwife.",
     "Link": "https://www.health.go.ke/sites/default/files/2026-02/Basic%20Obstetric%20Protocols%202026_shareable_DO%20NOT%20USE%20FOR%20PRINT.pdf"},
    {"Source": "Digital Health Act, 2023 and the 2025 Digital Health regulations",
     "Used for": "How patient records, names and IDs are handled; DHA certification",
     "Notes": "A tool holding real patient records needs Digital Health Agency certification.",
     "Link": "https://new.kenyalaw.org/akn/ke/act/2023/15/eng@2023-11-24"},
    {"Source": "Digital Health Agency (DHA)", "Used for": "Standards, certification and the Client Registry", "Notes": "",
     "Link": "https://dha.go.ke/resource"},
    {"Source": "Health Track case-study dataset (simulated)", "Used for": "The 32-country case study in analysis/",
     "Notes": "Synthetic data. Not to be cited as real-world evidence.",
     "Link": "https://drive.google.com/drive/folders/1yzjchjj5GMOLUcM-bXeISxjlqzgCXSly"},
    {"Source": "Health System Recovery Dashboard (our analysis)", "Used for": "Kenya: efficiency rank 28 of 32, 8.5% vacancies, ED 44% recovered",
     "Notes": "Built from the synthetic case-study data.", "Link": "https://claude.ai/artifact/SUjXsPtSvBAYPLrSYjWnfi"},
    {"Source": "Royal College of Physicians: NEWS2", "Used for": "The early warning score on each patient note",
     "Notes": "Six readings: breathing rate, oxygen, temperature, systolic BP, pulse, alertness.",
     "Link": "https://www.rcp.ac.uk/resources/national-early-warning-score-news-2/"},
    {"Source": "Rizan et al. (2021), The carbon footprint of waste streams in a UK hospital", "Used for": f"{KG_CO2E_PER_KG_INCINERATED} kg CO2e per kg of waste burned",
     "Notes": "UK study. Approximate for Kenyan incinerators.",
     "Link": "https://rcem.ac.uk/wp-content/uploads/2023/03/Rizan-Hospital-Waste-2021.pdf"},
    {"Source": "Kenya Data Protection Act, 2019", "Used for": "Patient names and IDs handled as sensitive personal data; names never sent to an AI service", "Notes": "",
     "Link": "https://new.kenyalaw.org/akn/ke/act/2019/24"},
    {"Source": "OpenJarvis", "Used for": "Speech to text on the ward laptop", "Notes": "Open source, runs locally.",
     "Link": "https://github.com/open-jarvis/openjarvis"},
    {"Source": "Items tab prices and weights", "Used for": "Money and waste numbers", "Notes": "Example values. Replace with your own KEMSA or supplier prices.",
     "Link": ""},
]

FILTERS = {
    "Stock": ["Ward", "What to do"],
    "Patients": ["Ward", "What happened"],
    "Supplies": ["Ward", "Item", "What happened"],
    "Items": ["Waste type"],
    "Sources": [],
}


def _links(sheet_url: str) -> dict:
    gids = store.sheet_tabs()
    base = sheet_url.split("#")[0].split("/edit")[0] + "/edit"
    return {name: (f"{base}#gid={gids[name]}" if name in gids else base) for name in SHEET_ORDER}


def _row_link(links: dict, tab: str, row) -> str:
    url = links.get(tab, "")
    return f"{url}&range=A{row}" if row and "#gid=" in url else ""


def stock_rows(catalogue: list[StockItem]) -> list[dict]:
    out = []
    for s in stock_status(store.read("Stock_Ledger"), catalogue):
        act = s["action"]
        if act.startswith("Stock-out"):
            todo = "Out: request today"
        elif act.startswith("Order"):
            todo = f"Order {s['suggested_order']}"
        elif act.startswith("Overstocked"):
            todo = "Too much: don't order"
        else:
            todo = "OK"
        out.append({"Ward": s["ward"], "Item": s["item"], "In stock": s["on_hand"], "Used per day": s["daily_use"],
                    "Days left": s["days_of_cover"] if s["days_of_cover"] is not None else "",
                    "What to do": todo, "Move": s.get("transfer", ""),
                    "_source": f"Worked out from {s['item']} rows in Supplies for {s['ward']}",
                    "_goto": {"tab": "Supplies", "filters": {"Ward": s["ward"], "Item": s["item"]}}})
    return out


def summary_cards(catalogue: list[StockItem]) -> list[dict]:
    stock = stock_rows(catalogue)
    cap = capacity(store.read("Ward_Notes"))
    w = waste_summary(store.read("Stock_Ledger"), catalogue)
    raw = {(s["ward"], s["item_id"]): s for s in stock_status(store.read("Stock_Ledger"), catalogue)}
    tied = sum(s["excess_value_ksh"] for s in raw.values())
    expiring = sum(s["expiry_risk_ksh"] for s in raw.values())
    kg = round(sum(w["waste_kg"].values()), 1)
    n = lambda pred: sum(1 for s in stock if pred(s["What to do"]))  # noqa: E731
    return [
        {"key": "waiting", "label": "Patients ready to go home but still in a bed", "value": cap["beds_blocked_now"],
         "hint": "Each one is a bed another patient could use today.", "tone": "bad" if cap["beds_blocked_now"] else "",
         "goto": {"tab": "Patients", "filters": {"What happened": "Ready to go home"}}},
        {"key": "out", "label": "Items out of stock", "value": n(lambda t: t.startswith("Out")), "hint": "Ask stores today.",
         "tone": "bad" if n(lambda t: t.startswith("Out")) else "",
         "goto": {"tab": "Stock", "filters": {"What to do": "Out: request today"}}},
        {"key": "order", "label": "Items to order", "value": n(lambda t: t.startswith("Order")),
         "hint": "Order before they run out.", "tone": "warn" if n(lambda t: t.startswith("Order")) else "",
         "goto": {"tab": "Stock", "filters": {"What to do": "Order*"}}},
        {"key": "tied", "label": "Money on shelves we don't need", "value": f"KSh {tied:,}",
         "hint": "More than 60 days of stock. Move it or don't buy more.", "tone": "good" if tied else "",
         "goto": {"tab": "Stock", "filters": {"What to do": "Too much: don't order"}}},
        {"key": "expiring", "label": "May expire before it's used", "value": f"KSh {expiring:,}",
         "hint": "Use these first, or send them to a busier ward.", "tone": "bad" if expiring else "",
         "goto": {"tab": "Supplies", "filters": {"What happened": "Received"}}},
        {"key": "lost", "label": "Money lost to expiry and breakage", "value": f"KSh {w['lost_ksh']:,}",
         "hint": "Money that bought nothing.", "tone": "bad" if w["lost_ksh"] else "",
         "goto": {"tab": "Supplies", "filters": {"What happened": "Expired|Wasted"}}},
        {"key": "kg", "label": "Waste from supplies", "value": f"{kg} kg", "hint": f"Avoidable: {w['avoidable_kg']} kg",
         "goto": {"tab": "Supplies", "filters": {}}},
        {"key": "co2", "label": "Carbon from burning it", "value": f"{w['kg_co2e']} kg CO2e",
         "hint": f"Avoidable: {w['avoidable_kg_co2e']} kg. Factor from Rizan et al. 2021 (see Sources).",
         "goto": {"tab": "Sources", "filters": {}}},
    ]


def view(tab: str, catalogue: list[StockItem], sheet_url: str) -> dict:
    links = _links(sheet_url)
    about = ABOUT[tab]
    base = {"tab": tab, "what": about["what"], "breakdown": [{"term": a, "means": b} for a, b in about["breakdown"]],
            "sheet_link": links.get(tab, ""), "can_add": about.get("can_add", False),
            "filters": FILTERS.get(tab, []), "connected": bool(store.sheet_tabs())}
    if tab == "Summary":
        return {**base, "cards": summary_cards(catalogue), "columns": [], "rows": []}
    if tab == "Stock":
        return {**base, "columns": ["Ward", "Item", "In stock", "Used per day", "Days left", "What to do", "Move"],
                "rows": stock_rows(catalogue)}
    if tab == "Sources":
        return {**base, "columns": ["Source", "Used for", "Notes", "Link"], "rows": SOURCES}
    internal = {v: k for k, v in TAB.items()}[tab]
    if tab == "Items":
        src: list = [{"item": c.item, "unit": c.unit, "unit_cost_ksh": c.unit_cost_ksh,
                      "lead_time_days": c.lead_time_days, "unit_weight_kg": c.unit_weight_kg,
                      "waste_stream": c.waste_stream, "aliases": "|".join(c.aliases[:-1])} for c in catalogue]
    else:
        src = store.read(internal)
    rows = []
    for r in src:
        f = to_sheet(internal, r)
        row_no = r.get("_row")
        f["_link"] = _row_link(links, tab, row_no)
        if tab == "Patients":
            f["_source"] = f"Spoken by a {r.get('approved_by_role') or 'nurse'} and approved at {f['Time']}"
        elif tab == "Supplies":
            f["_source"] = f"Said: “{r.get('transcript') or 'typed in the app'}”"
        elif tab == "Items":
            f["_source"] = "Set by the ward in-charge"
        rows.append(f)
    rows.sort(key=lambda x: str(x.get("Time", "")), reverse=True)
    return {**base, "columns": COLS[internal], "rows": rows}


def add_row(tab: str, body: dict, catalogue_fn: Callable[[], list[StockItem]]) -> dict:
    if tab == "Supplies":
        item = str(body.get("Item", "")).strip()
        cat = {c.item.lower(): c for c in catalogue_fn()}
        c = cat.get(item.lower())
        if not c:
            raise ValueError(f"'{item}' is not in Items. Add it there first.")
        what = {"used": "use", "received": "receive", "counted": "count", "expired": "expire", "wasted": "waste"}
        ev = what.get(str(body.get("What happened", "")).lower())
        if not ev:
            raise ValueError("What happened must be Used, Received, Counted, Expired or Wasted.")
        try:
            qty = float(body.get("Qty"))
        except (TypeError, ValueError):
            raise ValueError("Qty must be a number.") from None
        row = {"recorded_at": body.get("Time") or date.today().isoformat() + " " + __import__("datetime").datetime.now().strftime("%H:%M"),
               "ward": body.get("Ward", ""), "item_id": c.item_id, "item": c.item, "event": ev,
               "qty": int(qty) if qty.is_integer() else qty, "unit": c.unit,
               "batch_expiry": body.get("Expiry date", ""), "transcript": "Typed in the app",
               "approved_by_role": "Nurse"}
        return store.save("Stock_Ledger", [row])
    if tab == "Items":
        name = str(body.get("Item", "")).strip()
        if not name:
            raise ValueError("Give the item a name.")
        row = {"item_id": name.lower().replace(" ", "_"), "item": name, "unit": body.get("Unit") or "piece",
               "aliases": str(body.get("Other names", "")).replace(",", "|"),
               "lead_time_days": body.get("Days to deliver") or 7, "unit_cost_ksh": body.get("Price (KSh)") or 0,
               "unit_weight_kg": body.get("Weight per unit (kg)") or 0,
               "waste_stream": body.get("Waste type") or "general"}
        return store.save("Stock_Items", [row])
    raise ValueError("Rows can only be added to Supplies and Items.")
