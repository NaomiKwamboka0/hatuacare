"""Sign in with a one-time code.

- Staff are listed in the Users tab of the Google Sheet (name, phone, email, status).
- A 6-digit code is sent by SMS (Africa's Talking, if set up) or by email (free, through
  the sheet's Apps Script). It works once and expires after 60 seconds.
- Three wrong codes in a row block the person. The admin gets an email with Yes / No
  buttons. Yes unblocks them (the sheet's Users row goes back to Active); No keeps them out.
- After signing in, a session lasts one 12-hour shift.

Without a linked sheet (a demo laptop), users and blocks live in a file on the device
and the admin's Yes / No links point at this server.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
import time
from dataclasses import dataclass
from datetime import datetime
from typing import Optional

import httpx

from . import store

CODE_TTL = 60          # seconds a code is valid
MAX_TRIES = 3          # wrong codes before a block
RESEND_GAP = 20        # seconds before another code can be sent
SESSION_TTL = 12 * 3600
ADMIN_EMAIL = os.environ.get("HATUA_ADMIN_EMAIL", "ateidiana@gmail.com")

USER_COLS = ["Name", "Phone", "Email", "Role", "Status", "Code by", "Blocked at", "Decided", "Token"]


def _secret() -> bytes:
    key = os.environ.get("HATUA_SESSION_KEY")
    if key:
        return key.encode()
    p = store.DATA_DIR / "session.key"
    if not p.exists():
        store.DATA_DIR.mkdir(parents=True, exist_ok=True)
        p.write_text(secrets.token_hex(32))
    return p.read_text().strip().encode()


def norm_phone(p: str) -> str:
    """0712 345 678 / +254712345678 / 254712345678 → +254712345678"""
    d = re.sub(r"\D", "", str(p or ""))
    if d.startswith("0") and len(d) == 10:
        d = "254" + d[1:]
    if len(d) == 9 and d[0] in "71":
        d = "254" + d
    return "+" + d if d else ""


# ------------------------------------------------------------------ users

def _local_users_path():
    return store.DATA_DIR / "users.json"


def _local_users() -> dict:
    try:
        return json.loads(_local_users_path().read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save_local_users(u: dict) -> None:
    store.DATA_DIR.mkdir(parents=True, exist_ok=True)
    _local_users_path().write_text(json.dumps(u, indent=1), encoding="utf-8")


def norm_email(e: str) -> str:
    return str(e or "").strip().lower()


def find_user(email: str) -> Optional[dict]:
    """People sign in with their email: it's how they're found and where the code goes."""
    email = norm_email(email)
    if "@" not in email:
        return None
    rows = store.read_sheet("Users")
    if rows is not None:
        for r in rows:
            if norm_email(r.get("Email", "")) == email:
                return r
    allowed = {norm_email(ADMIN_EMAIL), *(norm_email(e) for e in os.environ.get("HATUA_ALLOWED_EMAILS", "").split(",") if "@" in e)}
    u = _local_users()
    if email in allowed and email not in u:  # the admin (and any allow-listed email) can always sign in
        u[email] = {"Name": "Admin" if email == norm_email(ADMIN_EMAIL) else email.split("@")[0], "Email": email,
                    "Role": "Admin" if email == norm_email(ADMIN_EMAIL) else "Nurse", "Status": "Active", "Code by": "Email"}
        _save_local_users(u)
    if rows is not None and email not in allowed:
        return None
    if not u:  # first run on a demo laptop: the admin is the only user
        boot = norm_email(os.environ.get("HATUA_DEMO_EMAIL", ""))
        if boot:
            u[boot] = {"Name": "Admin", "Email": boot, "Role": "Admin", "Status": "Active", "Code by": "Email"}
            _save_local_users(u)
    return u.get(email)


def set_status(email: str, status: str, token: str = "") -> None:
    email = norm_email(email)
    if store.read_sheet("Users") is not None:
        store.post_action({"action": "set_user", "email": email, "status": status, "token": token})
        return
    u = _local_users()
    if email in u:
        u[email]["Status"] = status
        u[email]["Token"] = token
        u[email]["Blocked at" if status == "Blocked" else "Decided"] = datetime.now().isoformat(timespec="minutes")
        _save_local_users(u)


# ------------------------------------------------------------------ codes

@dataclass
class Pending:
    code_hash: str
    expires: float
    sent_at: float


_codes: dict[str, Pending] = {}
_tries: dict[str, int] = {}


def _hash(phone: str, code: str) -> str:
    return hmac.new(_secret(), f"{phone}:{code}".encode(), hashlib.sha256).hexdigest()


def _send_sms(phone: str, text: str) -> bool:
    """Africa's Talking. Free in their sandbox for testing; live messages are paid per SMS."""
    user, key = os.environ.get("AT_USERNAME"), os.environ.get("AT_API_KEY")
    if not (user and key):
        return False
    host = "api.sandbox.africastalking.com" if user == "sandbox" else "api.africastalking.com"
    data = {"username": user, "to": phone, "message": text}
    if os.environ.get("AT_SENDER_ID"):
        data["from"] = os.environ["AT_SENDER_ID"]
    try:
        r = httpx.post(f"https://{host}/version1/messaging", data=data, timeout=20,
                       headers={"apiKey": key, "Accept": "application/json"})
        return r.status_code in (200, 201)
    except Exception:
        return False


def request_code(email: str) -> dict:
    key = norm_email(email)
    user = find_user(key)
    if not user:
        return {"ok": False, "reason": "unknown",
                "message": "This email isn't on the staff list. Ask your ward in-charge to add you."}
    if str(user.get("Status", "")).lower() == "blocked":
        return {"ok": False, "reason": "blocked", "message": "You're blocked. The admin has been asked to let you back in."}
    p = _codes.get(key)
    if p and time.time() - p.sent_at < RESEND_GAP:
        return {"ok": False, "reason": "wait", "wait": int(RESEND_GAP - (time.time() - p.sent_at)),
                "message": "A code was just sent. Wait a few seconds before asking for another."}
    code = f"{secrets.randbelow(10**6):06d}"
    _codes[key] = Pending(_hash(key, code), time.time() + CODE_TTL, time.time())
    text = f"HatuaCare sign-in code: {code}. It works once and expires in 60 seconds. Don't share it."
    by = str(user.get("Code by") or "Email")
    via = None
    if by.lower() == "sms" and user.get("Phone") and _send_sms(norm_phone(user["Phone"]), text):
        via = "SMS"
    elif user.get("Email") and store.post_action({"action": "send_code", "email": user["Email"],
                                                  "name": user.get("Name", ""), "code": code}):
        via = "email"
    out = {"ok": True, "expires_in": CODE_TTL, "via": via or "device", "tries_left": MAX_TRIES - _tries.get(key, 0),
           "to": _mask(user, via)}
    if via is None:
        # Demo laptop with no SMS or sheet: the code shows in the server window only.
        print(f"[HatuaCare] sign-in code for {key}: {code} (expires in {CODE_TTL}s)", flush=True)
        if os.environ.get("HATUA_DEV_CODES") == "1":
            out["dev_code"] = code
    return out


def _mask(user: dict, via: Optional[str]) -> str:
    if via == "SMS":
        p = norm_phone(user.get("Phone", ""))
        return f"{p[:4]} *** {p[-3:]}"
    e = str(user.get("Email", ""))
    if via == "email" and "@" in e:
        return e
    return "the server window"


def verify(email: str, code: str) -> dict:
    key = norm_email(email)
    user = find_user(key)
    if not user:
        return {"ok": False, "reason": "unknown", "message": "This email isn't on the staff list."}
    if str(user.get("Status", "")).lower() == "blocked":
        return {"ok": False, "reason": "blocked", "message": "You're blocked. The admin has been asked to let you back in."}
    p = _codes.get(key)
    if not p or time.time() > p.expires:
        _codes.pop(key, None)
        return {"ok": False, "reason": "expired", "message": "That code has expired. Ask for a new one.",
                "tries_left": MAX_TRIES - _tries.get(key, 0)}
    if hmac.compare_digest(p.code_hash, _hash(key, re.sub(r"\D", "", code))):
        _codes.pop(key, None)
        _tries.pop(key, None)
        return {"ok": True, "session": make_session(user), "name": user.get("Name", ""), "role": user.get("Role", "")}
    _tries[key] = _tries.get(key, 0) + 1
    left = MAX_TRIES - _tries[key]
    if left > 0:
        return {"ok": False, "reason": "wrong", "tries_left": left,
                "message": f"That code is wrong. {left} {'try' if left == 1 else 'tries'} left."}
    _codes.pop(key, None)
    _tries.pop(key, None)
    block(user)
    return {"ok": False, "reason": "blocked", "tries_left": 0,
            "message": "Three wrong codes, so you're blocked for now. We've emailed the admin to let you back in."}


def block(user: dict) -> None:
    email = norm_email(user.get("Email", ""))
    token = secrets.token_urlsafe(18)
    set_status(email, "Blocked", token)
    store.post_action({"action": "ask_admin", "admin": ADMIN_EMAIL, "email": email, "phone": user.get("Phone", ""), "name": user.get("Name", ""),
                       "role": user.get("Role", ""), "token": token,
                       "at": datetime.now().strftime("%d %b %Y, %H:%M")})
    if not store.sheet_tabs():
        base = os.environ.get("HATUA_PUBLIC_URL", "http://localhost:8090")
        print(f"[HatuaCare] {user.get('Name')} ({email}) is blocked. Admin: "
              f"unblock {base}/api/auth/decide?token={token}&choice=yes  ·  keep blocked {base}/api/auth/decide?token={token}&choice=no",
              flush=True)


def decide_local(token: str, choice: str) -> Optional[dict]:
    """Admin's Yes / No on a demo laptop (with a linked sheet the Apps Script handles this)."""
    u = _local_users()
    for email, row in u.items():
        if token and row.get("Token") == token:
            set_status(email, "Active" if choice == "yes" else "Blocked", "")
            return row
    return None


def status(email: str) -> str:
    u = find_user(email)
    return str(u.get("Status", "")) if u else "Unknown"


# ------------------------------------------------------------------ sessions

def make_session(user: dict) -> str:
    body = f"{norm_email(user.get('Email', ''))}|{user.get('Name', '')}|{user.get('Role', '')}|{int(time.time()) + SESSION_TTL}"
    sig = hmac.new(_secret(), body.encode(), hashlib.sha256).hexdigest()[:32]
    return f"{body}|{sig}"


def read_session(token: str) -> Optional[dict]:
    try:
        email, name, role, exp, sig = token.split("|")
    except (AttributeError, ValueError):
        return None
    body = f"{email}|{name}|{role}|{exp}"
    good = hmac.new(_secret(), body.encode(), hashlib.sha256).hexdigest()[:32]
    if not hmac.compare_digest(sig, good) or time.time() > int(exp):
        return None
    return {"email": email, "name": name, "role": role}
