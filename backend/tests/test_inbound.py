"""Internet email arriving through the Cloudflare Email Worker endpoint."""
from fastapi.testclient import TestClient

from app.main import app

RAW = (b'From: "Claire Moreau" <claire.ceo@gmail.com>\r\nTo: inbox1@phishguard.local\r\n'
       b"Reply-To: ceo-office@protonmail.com\r\nSubject: Quick favor\r\n"
       b"Authentication-Results: mx.cloudflare.net; spf=pass; dkim=pass\r\nContent-Type: text/plain\r\n\r\n"
       b"Are you at your desk? Buy 5 gift cards and keep this confidential.\r\n")
GOOD = {"Authorization": "Bearer test-inbound-secret", "X-Envelope-From": "claire.ceo@gmail.com"}


def test_inbound_email():
    c = TestClient(app)
    token = c.post("/api/auth/register", json={"username": "inbox1", "display_name": "Inbox One",
                                               "password": "secret123"}).json()["token"]
    c.post("/api/auth/register", json={"username": "claire2", "display_name": "Claire Moreau", "password": "secret123"})

    to = {"X-Envelope-To": "inbox1@phishguard.local"}
    assert c.post("/api/inbound/email", content=RAW, headers=to).status_code == 401
    assert c.post("/api/inbound/email", content=RAW, headers={**to, "Authorization": "Bearer wrong"}).status_code == 401
    assert c.post("/api/inbound/email", content=RAW,
                  headers={**GOOD, "X-Envelope-To": "nobody@phishguard.local"}).status_code == 404
    assert c.post("/api/inbound/email", content=RAW,
                  headers={**GOOD, "X-Envelope-To": "inbox1@other-domain.com"}).status_code == 404

    r = c.post("/api/inbound/email", content=RAW, headers={**GOOD, **to})
    assert r.status_code == 200, r.text
    assert r.json()["verdict"] == "dangerous"  # CEO fraud impersonating a colleague

    msg = c.get(f"/api/messages/{r.json()['id']}", headers={"Authorization": f"Bearer {token}"}).json()
    assert msg["analysis"]["source"] == "internet"
    assert msg["headers"]["X-Envelope-From"] == "claire.ceo@gmail.com"
    assert "bec" in msg["analysis"]["categories"]


def test_dashboard_stats():
    c = TestClient(app)
    token = c.post("/api/auth/register", json={"username": "statsuser", "display_name": "Stats User",
                                               "password": "secret123"}).json()["token"]
    h = {"Authorization": f"Bearer {token}"}
    c.post("/api/inbound/email", content=RAW.replace(b"inbox1@", b"statsuser@"),
           headers={**GOOD, "X-Envelope-To": "statsuser@phishguard.local"})
    s = c.get("/api/messages/stats", headers=h).json()
    assert s["total"] == 1 and s["verdicts"]["dangerous"] == 1
    assert s["categories"].get("bec") == 1
    assert len(s["timeline"]) == 14 and sum(d["dangerous"] for d in s["timeline"]) == 1
    assert s["top_threats"][0]["subject"] == "Quick favor"


def test_public_config():
    cfg = TestClient(app).get("/api/config").json()
    assert cfg["mail_domain"] == "phishguard.local" and cfg["internet_receiving"] is False
