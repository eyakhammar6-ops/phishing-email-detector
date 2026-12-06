"""Gmail connector flow with Gmail itself faked (no network, no real account)."""
from fastapi.testclient import TestClient

from app import gmail
from app.database import SessionLocal
from app.main import app
from app.models import ExternalAccount

RAW = (b'From: "PayPal" <service@paypa1.com>\r\nTo: me@gmail.com\r\nSubject: Verify your account\r\n'
       b"Date: Mon, 23 Nov 2026 10:00:00 +0000\r\nAuthentication-Results: mx.google.com; spf=fail\r\n"
       b"Content-Type: text/plain\r\n\r\nPlease verify your account immediately at http://paypa1.xyz/login\r\n")


def test_gmail_connect_sync_and_send(monkeypatch):
    c = TestClient(app)  # no "with": the background sync loop doesn't start
    token = c.post("/api/auth/register", json={"username": "gtest", "display_name": "G Test",
                                               "password": "secret123"}).json()["token"]
    h = {"Authorization": f"Bearer {token}"}

    fetch_calls, sent = [], {}
    monkeypatch.setattr(gmail, "test_login", lambda email, password: None)

    def fake_fetch(email, password, last_uid):
        fetch_calls.append((email, password, last_uid))
        return ([(41, RAW)], 41) if last_uid < 41 else ([], last_uid)

    def fake_send(email, password, name, to, subject, body):
        sent.update(email=email, password=password, to=to)
        return {"From": email, "To": to, "Subject": subject}

    monkeypatch.setattr(gmail, "fetch_new", fake_fetch)
    monkeypatch.setattr(gmail, "send_mail", fake_send)

    # Outside address without Gmail or relay: clear error
    r = c.post("/api/messages/send", headers=h, json={"to": "friend@example.com", "subject": "hi", "body": "x"})
    assert r.status_code == 400 and "Gmail" in r.json()["detail"]

    r = c.put("/api/gmail", headers=h, json={"email": "Me@Gmail.com", "app_password": "abcd efgh ijkl mnop"})
    assert r.status_code == 200 and r.json()["email"] == "me@gmail.com"

    assert c.post("/api/gmail/sync", headers=h).json()["imported"] == 1
    assert fetch_calls[-1][1] == "abcdefghijklmnop"  # spaces removed, decrypted correctly
    assert c.post("/api/gmail/sync", headers=h).json()["imported"] == 0  # no duplicates

    msgs = c.get("/api/messages?folder=suspicious", headers=h).json()
    assert msgs[0]["subject"] == "Verify your account" and msgs[0]["to_address"] == "me@gmail.com"
    full = c.get(f"/api/messages/{msgs[0]['id']}", headers=h).json()
    assert full["analysis"]["source"] == "gmail"
    assert full["created_at"].startswith("2026-11-23")  # keeps the real email date

    r = c.post("/api/messages/send", headers=h, json={"to": "friend@example.com", "subject": "hi", "body": "hello"})
    assert r.status_code == 200 and r.json()["from_address"] == "me@gmail.com"
    assert sent == {"email": "me@gmail.com", "password": "abcdefghijklmnop", "to": "friend@example.com"}

    db = SessionLocal()
    assert "abcd" not in db.query(ExternalAccount).one().password_enc  # stored encrypted
    db.close()

    assert c.delete("/api/gmail", headers=h).json() == {"connected": False}
