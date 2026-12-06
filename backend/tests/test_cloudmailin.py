"""CloudMailin delivery (Raw multipart and JSON formats) through the inbound-only server."""
from fastapi.testclient import TestClient

from app.inbound_server import app as inbound_app
from app.main import app as main_app

RAW = ('From: "PayPal Security" <service@paypa1.com>\r\nTo: abc123@cloudmailin.net\r\n'
       "Subject: Your account will be suspended\r\nContent-Type: text/html; charset=utf-8\r\n\r\n"
       '<p>Verify your account immediately: <a href="http://paypa1-login.xyz/v">https://www.paypal.com</a></p>\r\n')
AUTH = {"Authorization": "Bearer test-inbound-secret"}
FORM = {"envelope[to]": "abc123@cloudmailin.net", "envelope[from]": "bounce@paypa1.com",
        "envelope[spf][result]": "fail", "envelope[spf][domain]": "paypa1.com"}


def _user(client, username):
    r = client.post("/api/auth/register", json={"username": username, "display_name": username.title(),
                                                "password": "secret123"})
    return {"Authorization": f"Bearer {r.json()['token']}"}


def test_inbound_server_exposes_only_inbound():
    c = TestClient(inbound_app)
    assert c.get("/api/messages").status_code == 404
    assert c.post("/api/auth/login", json={"username": "x", "password": "y"}).status_code == 404
    assert c.get("/docs").status_code == 404
    assert c.get("/api/inbound/health").json() == {"status": "ok"}


def test_cloudmailin_raw_format():
    main, inbound = TestClient(main_app), TestClient(inbound_app)
    h = _user(main, "cmuser")

    assert inbound.post("/api/inbound/cloudmailin", data={**FORM, "message": RAW}).status_code == 401
    r = inbound.post("/api/inbound/cloudmailin", data={**FORM, "message": RAW}, headers=AUTH)
    assert r.status_code == 200, r.text
    assert r.json()["verdict"] == "dangerous"

    msg = main.get(f"/api/messages/{r.json()['id']}", headers=h).json()
    assert msg["to_address"] == "abc123@cloudmailin.net"
    assert msg["analysis"]["source"] == "internet"
    assert msg["headers"]["Received-SPF"].startswith("fail")
    assert "Sender authentication failed" in [f["title"] for f in msg["analysis"]["findings"]]

    # Missing "message" field = wrong format chosen in CloudMailin
    assert inbound.post("/api/inbound/cloudmailin", data=FORM, headers=AUTH).status_code == 422


def test_cloudmailin_plus_address_and_json_format():
    main, inbound = TestClient(main_app), TestClient(inbound_app)
    h = _user(main, "plususer")
    payload = {
        "envelope": {"to": "abc123+plususer@cloudmailin.net", "from": "ceo@gmail.com", "spf": {"result": "pass"}},
        "headers": {"from": "Boss <ceo@gmail.com>", "subject": "Quick favor", "reply_to": "boss@protonmail.com"},
        "plain": "Are you at your desk? Buy gift cards and keep this confidential.",
        "html": None,
        "attachments": [],
    }
    r = inbound.post("/api/inbound/cloudmailin", json=payload, headers=AUTH)
    assert r.status_code == 200, r.text
    inbox = main.get("/api/messages?folder=suspicious", headers=h).json()
    assert [m["subject"] for m in inbox] == ["Quick favor"]
    assert "bec" in inbox[0]["categories"]
