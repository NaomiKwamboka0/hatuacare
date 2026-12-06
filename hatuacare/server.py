"""HatuaCare web app: speak, check, approve.

Run:  uvicorn hatuacare.server:app --host 0.0.0.0 --port 8090
Then open http://<laptop-ip>:8090 on the nurse's phone (same Wi-Fi).
"""

from __future__ import annotations

import os
from datetime import date as _date
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import time
from datetime import date as _d

from . import advisor, alerts as alerts_mod, auth, jarvis, sheet_schema, sheet_views, store
from .extract import extract
from .reports import capacity, daily_bed_return, sbar_handover
from .supplies import extract_supplies, load_catalogue, stock_status, to_rows, waste_summary

_CAT = {"at": 0.0, "items": None}


def catalogue():
    """Items tab from the sheet (cached 5 min), else the built-in list plus items added on this device."""
    if _CAT["items"] is None or time.time() - _CAT["at"] > 300:
        rows = store.read_sheet("Stock_Items")
        if rows:
            _CAT["items"] = load_catalogue(rows)
        else:
            base = load_catalogue()
            names = {c.item.lower() for c in base}
            extra = [r for r in store._read_local("Stock_Items") if r.get("item", "").lower() not in names]
            _CAT["items"] = base + (load_catalogue(extra) if extra else [])
        _CAT["at"] = time.time()
    return _CAT["items"]


VITALS = ("bed", "patient_ref", "temp_c", "bp_systolic", "pulse_bpm", "resp_rate", "spo2_pct",
          "fetal_heart_bpm", "cervix_cm", "pain_score", "blood_sugar_mmol", "urine_ml")

app = FastAPI(title="HatuaCare", version="0.1.0")
STATIC = Path(__file__).parent / "static"
SHEET_URL = os.environ.get(
    "HATUA_SHEET_URL",
    "https://docs.google.com/spreadsheets/d/14GtRP6fJD1zoI8F5Q1l8C848re3KuyqFECK5wtj7Ou0",
)


# ------------------------------------------------------------------ sign-in
OPEN = ("/api/auth/", "/api/status")
COOKIE = "hc_session"


def _auth_on() -> bool:
    return os.environ.get("HATUA_AUTH", "on") != "off"


@app.middleware("http")
async def require_sign_in(request: Request, call_next):
    path = request.url.path
    if _auth_on() and path.startswith("/api/") and not path.startswith(OPEN):
        if not auth.read_session(request.cookies.get(COOKIE, "")):
            return JSONResponse({"detail": "Please sign in"}, status_code=401)
    return await call_next(request)


class EmailIn(BaseModel):
    email: str


class CodeIn(BaseModel):
    email: str
    code: str


@app.post("/api/auth/request")
def auth_request(body: EmailIn):
    return auth.request_code(body.email)


@app.post("/api/auth/verify")
def auth_verify(body: CodeIn, response: Response):
    res = auth.verify(body.email, body.code)
    if res.get("ok"):
        response.set_cookie(COOKIE, res.pop("session"), max_age=auth.SESSION_TTL, httponly=True, samesite="lax",
                            secure=os.environ.get("HATUA_HTTPS") == "1")
    return res


@app.get("/api/auth/me")
def auth_me(request: Request):
    if not _auth_on():
        return {"signed_in": True, "name": "Demo", "role": "", "auth": False}
    s = auth.read_session(request.cookies.get(COOKIE, ""))
    return {"signed_in": bool(s), **(s or {}), "auth": True}


@app.post("/api/auth/logout")
def auth_logout(response: Response):
    response.delete_cookie(COOKIE)
    return {"ok": True}


@app.get("/api/auth/state")
def auth_state(email: str):
    return {"status": auth.status(email)}


@app.get("/api/auth/decide", response_class=HTMLResponse)
def auth_decide(token: str, choice: str):
    row = auth.decide_local(token, choice)
    if not row:
        title, text = "This link has already been used", "Each Yes / No link works once."
    elif choice == "yes":
        title, text = f"{row.get('Name')} can sign in again", "They can ask for a new code now."
    else:
        title, text = f"{row.get('Name')} stays blocked", "Nothing changes."
    return (f"<meta name=viewport content='width=device-width,initial-scale=1'><div style='font-family:Arial;"
            f"max-width:420px;margin:60px auto;padding:28px;border:1px solid #e4e4ee;border-radius:14px'>"
            f"<b style='color:#3730A3'>HatuaCare</b><h2>{title}</h2><p style='color:#555'>{text}</p></div>")


@app.get("/")
def index():
    return FileResponse(STATIC / "index.html")


@app.get("/favicon.svg")
def favicon():
    return FileResponse(STATIC / "favicon.svg")


# Offline: the app's helper, its install card and icons (see web/public/sw.js)
@app.get("/{name}", include_in_schema=False)
def public_file(name: str):
    files = {"sw.js": "no-cache", "manifest.webmanifest": None, "icon-192.png": None, "icon-512.png": None}
    if name not in files or not (STATIC / name).is_file():
        raise HTTPException(404)
    headers = {"Cache-Control": files[name]} if files[name] else None
    return FileResponse(STATIC / name, headers=headers)


# React + shadcn build output (npm run build in web/)
if (STATIC / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=STATIC / "assets"), name="assets")


@app.get("/api/status")
def status():
    return {
        "openjarvis_url": jarvis.JARVIS_URL,
        "speech": jarvis.speech_health(),
        "sheet_connected": bool(os.environ.get("HATUA_SHEET_WEBHOOK")),
        "sheet_url": SHEET_URL,
        "facility": os.environ.get("HATUA_FACILITY", ""),
    }


@app.post("/api/transcribe")
async def transcribe(file: UploadFile = File(...), language: str = Form("")):
    audio = await file.read()
    try:
        return jarvis.transcribe(audio, file.filename or "note.webm", language or None)
    except Exception as exc:
        raise HTTPException(502, f"OpenJarvis speech not reachable: {exc}") from exc


class ExtractIn(BaseModel):
    transcript: str
    ward: str = ""
    use_llm: bool = True


@app.post("/api/extract")
def api_extract(body: ExtractIn):
    entry = extract(body.transcript, ward=body.ward)
    if body.use_llm:
        tidy = jarvis.tidy_notes(body.transcript)
        if tidy:
            entry.notes = str(tidy.get("notes", ""))[:600]
            meds = tidy.get("medications") or []
            if isinstance(meds, list) and meds:
                entry.medications = [str(m)[:80] for m in meds][:10]
    row = entry.to_row()
    row["facility"] = os.environ.get("HATUA_FACILITY", "")
    supplies = to_rows(extract_supplies(body.transcript, catalogue(), ward=body.ward))
    is_note = any(row.get(k) not in (None, "") for k in VITALS) or row["event"] != "observation"
    row["is_patient_note"] = is_note or not supplies
    row["supplies"] = supplies
    # for the floating live sheet on the Record screen
    from .sheet_schema import to_sheet
    row["next_rows"] = {"Patients": len(store.read("Ward_Notes")) + 2, "Supplies": len(store.read("Stock_Ledger")) + 2}
    row["sheet_preview"] = {"Patients": to_sheet("Ward_Notes", row), "Supplies": [to_sheet("Stock_Ledger", x) for x in supplies]}
    return row


class ApproveIn(BaseModel):
    row: dict
    approved_by_role: str = "Nurse"


@app.post("/api/approve")
def api_approve(body: ApproveIn):
    row = dict(body.row)
    if not row.get("transcript"):
        raise HTTPException(400, "Nothing to save")
    supplies = [dict(s) for s in (row.pop("supplies", None) or []) if s.get("qty") not in (None, "", 0, "0")]
    row.pop("next_rows", None)
    row.pop("sheet_preview", None)
    is_note = row.pop("is_patient_note", True)
    result = {"saved_on_device": True, "sent": 0, "queued": 0}
    facility = os.environ.get("HATUA_FACILITY", "")
    if is_note:
        row["approved_by_role"] = body.approved_by_role
        row = sheet_schema.assign_patient_id(row, store.read_local() if row.get("patient_ref") else [])
        r = store.save("Ward_Notes", [row])
        result["patient_id"] = row.get("patient_id", "")
        result["sent"] += r.get("sent", 0)
        result["queued"] += r.get("queued", 0)
    if supplies:
        for s in supplies:
            try:
                s["qty"] = float(s["qty"]) if float(s["qty"]) % 1 else int(float(s["qty"]))
            except (TypeError, ValueError):
                raise HTTPException(400, f"Quantity for {s.get('item')} is not a number")
            s.update(approved_by_role=body.approved_by_role, facility=facility,
                     ward=s.get("ward") or row.get("ward", ""))
        r = store.save("Stock_Ledger", supplies)
        result["sent"] += r.get("sent", 0)
        result["queued"] += r.get("queued", 0)
    result["stock_rows"] = len(supplies)
    return result


@app.post("/api/sync")
def api_sync():
    return store.sync()


@app.get("/api/notes")
def notes():
    return store.read_local()[-200:]


@app.get("/api/dbr")
def dbr(day: str = "", beds_total: int = 0):
    return daily_bed_return(store.read_local(), date=day or _date.today().isoformat(),
                            beds_total=beds_total or None)


@app.get("/api/items")
def items():
    return [c.__dict__ for c in catalogue()]


@app.get("/api/stock")
def stock():
    return stock_status(store.read("Stock_Ledger"), catalogue())


@app.get("/api/waste")
def waste(days: int = 30):
    since = _d.fromordinal(_d.today().toordinal() - days) if days else None
    return waste_summary(store.read("Stock_Ledger"), catalogue(), since=since)


@app.get("/api/capacity")
def api_capacity():
    return capacity(store.read("Ward_Notes"))


@app.get("/api/sheet")
def sheet_index():
    return {"tabs": sheet_views.SHEET_ORDER, "sheet_url": SHEET_URL, "connected": bool(store.sheet_tabs())}


@app.get("/api/sheet/{tab}")
def sheet_tab(tab: str):
    if tab not in sheet_views.SHEET_ORDER:
        raise HTTPException(404, "No such tab")
    return sheet_views.view(tab, catalogue(), SHEET_URL)


@app.post("/api/sheet/{tab}")
def sheet_add(tab: str, body: dict):
    try:
        res = sheet_views.add_row(tab, body, catalogue)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
    _CAT["items"] = None  # a new item shows at once
    return {"saved_on_device": True, **res}


@app.get("/api/alerts")
def get_alerts():
    found = alerts_mod.build(catalogue())
    told = alerts_mod.notify_team(found)
    return {"alerts": found, "team": told,
            "counts": {lvl: sum(1 for a in found if a["level"] == lvl) for lvl in ("urgent", "action", "info")}}


class DoneIn(BaseModel):
    by: str = "Nurse"


@app.post("/api/alerts/{alert_id}/done")
def alert_done(alert_id: str, body: DoneIn):
    alerts_mod.mark_done(alert_id, body.by)
    return {"ok": True}


@app.post("/api/advisor")
def api_advisor(body: dict):
    msgs = [m for m in (body.get("messages") or []) if m.get("role") in ("user", "assistant")][-12:]
    if not msgs or msgs[-1]["role"] != "user":
        raise HTTPException(400, "Ask a question first.")
    ctx = ""
    if body.get("use_ward", True):
        cards = sheet_views.summary_cards(catalogue())
        stock = sheet_views.stock_rows(catalogue())
        found = alerts_mod.build(catalogue())
        lines = [f"- {c['label']}: {c['value']}" for c in cards] + [f"- [{a['level']}] {a['title']}" for a in found[:8]]
        lines += [f"- {s['Ward']}, {s['Item']}, {s['In stock']}, {s['Used per day']}, {s['Days left']}, {s['What to do']}" for s in stock[:30]]
        ctx = "\n".join(lines)
    try:
        return advisor.ask(msgs, bool(body.get("answer_now")), ctx)
    except RuntimeError as exc:
        raise HTTPException(502, str(exc)) from exc


@app.get("/api/advisor/info")
def advisor_info():
    c = advisor.config()
    return {"ready": bool(c["key"]) or "127.0.0.1" in c["url"], "model": c["model"]}


@app.get("/api/handover")
def handover():
    return sbar_handover(store.read_local())
