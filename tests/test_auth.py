import importlib
import time

import pytest


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("HATUA_DATA_DIR", str(tmp_path))
    monkeypatch.delenv("HATUA_SHEET_WEBHOOK", raising=False)
    monkeypatch.setenv("HATUA_AUTH", "on")
    monkeypatch.setenv("HATUA_DEV_CODES", "1")
    monkeypatch.setenv("HATUA_DEMO_EMAIL", "ateidiana@gmail.com")
    import hatuacare.store as store
    importlib.reload(store)
    import hatuacare.auth as auth
    importlib.reload(auth)
    import hatuacare.server as server
    importlib.reload(server)
    from fastapi.testclient import TestClient
    return TestClient(server.app), auth


def test_locked_until_signed_in_then_code_works_once(client):
    c, auth = client
    assert c.get("/api/notes").status_code == 401
    r = c.post("/api/auth/request", json={"email": " AteiDiana@gmail.com "}).json()
    assert r["ok"] and r["expires_in"] == 60
    code = r["dev_code"]
    ok = c.post("/api/auth/verify", json={"email": "ateidiana@gmail.com", "code": code}).json()
    assert ok["ok"] and ok["name"] == "Admin"
    assert c.get("/api/notes").status_code == 200
    # the same code can't be used twice
    again = c.post("/api/auth/verify", json={"email": "ateidiana@gmail.com", "code": code}).json()
    assert again["reason"] == "expired"


def test_code_expires_after_60_seconds(client, monkeypatch):
    c, auth = client
    code = c.post("/api/auth/request", json={"email": "ateidiana@gmail.com"}).json()["dev_code"]
    real = time.time
    monkeypatch.setattr(auth.time, "time", lambda: real() + 61)
    assert c.post("/api/auth/verify", json={"email": "ateidiana@gmail.com", "code": code}).json()["reason"] == "expired"


def test_three_wrong_codes_block_and_admin_yes_unblocks(client):
    c, auth = client
    code = c.post("/api/auth/request", json={"email": "ateidiana@gmail.com"}).json()["dev_code"]
    wrong = "000000" if code != "000000" else "111111"
    assert c.post("/api/auth/verify", json={"email": "ateidiana@gmail.com", "code": wrong}).json()["tries_left"] == 2
    assert c.post("/api/auth/verify", json={"email": "ateidiana@gmail.com", "code": wrong}).json()["tries_left"] == 1
    third = c.post("/api/auth/verify", json={"email": "ateidiana@gmail.com", "code": wrong}).json()
    assert third["reason"] == "blocked"
    assert c.post("/api/auth/request", json={"email": "ateidiana@gmail.com"}).json()["reason"] == "blocked"
    token = auth._local_users()["ateidiana@gmail.com"]["Token"]
    page = c.get(f"/api/auth/decide?token={token}&choice=yes").text
    assert "can sign in again" in page
    assert c.get("/api/auth/state?email=ateidiana@gmail.com").json()["status"] == "Active"
    assert "already been used" in c.get(f"/api/auth/decide?token={token}&choice=yes").text


def test_unknown_number_is_refused(client):
    c, _ = client
    r = c.post("/api/auth/request", json={"email": "stranger@example.com"}).json()
    assert r["reason"] == "unknown"
