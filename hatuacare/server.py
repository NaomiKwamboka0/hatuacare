"""HatuaCare web app: speak, check, approve.

Run:  uvicorn hatuacare.server:app --host 0.0.0.0 --port 8090
Then open http://<laptop-ip>:8090 on the nurse's phone (same Wi-Fi).
"""

from __future__ import annotations

import os
from datetime import date as _date
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import jarvis, store
from .extract import extract
from .reports import daily_bed_return, sbar_handover

app = FastAPI(title="HatuaCare", version="0.1.0")
STATIC = Path(__file__).parent / "static"
SHEET_URL = os.environ.get(
    "HATUA_SHEET_URL",
    "https://docs.google.com/spreadsheets/d/15yVDZaXtvjU1MWX5hfNlICNwzsSmY7K4yf0bSNGvdKU",
)


@app.get("/")
def index():
    return FileResponse(STATIC / "index.html")


@app.get("/favicon.svg")
def favicon():
    return FileResponse(STATIC / "favicon.svg")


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
    return row


class ApproveIn(BaseModel):
    row: dict
    approved_by_role: str = "Nurse"


@app.post("/api/approve")
def api_approve(body: ApproveIn):
    row = dict(body.row)
    if not row.get("transcript"):
        raise HTTPException(400, "Nothing to save")
    row["approved_by_role"] = body.approved_by_role
    return {"saved_on_device": True, **store.approve(row)}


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


@app.get("/api/handover")
def handover():
    return sbar_handover(store.read_local())
