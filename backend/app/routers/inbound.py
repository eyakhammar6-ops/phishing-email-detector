"""Receives real internet email from outside services. These are the ONLY routes meant to be reachable
from the internet: run them alone with app/inbound_server.py (see docs/CLOUDMAILIN_SETUP.md).

- POST /api/inbound/email        Cloudflare Email Worker (own domain, cloudflare/email-worker.js)
- POST /api/inbound/cloudmailin  CloudMailin "Raw" or JSON format (free address, no domain needed)

Both require the header  Authorization: Bearer <INBOUND_SECRET>.
"""
import hmac
from email.message import EmailMessage

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy.orm import Session

from ..config import CLOUDMAILIN_ADDRESS, CLOUDMAILIN_USER, INBOUND_SECRET, MAIL_DOMAIN
from ..database import get_db
from ..mailer import deliver_external, find_local_user, parse_eml
from ..models import User

router = APIRouter(prefix="/api/inbound", tags=["inbound"])
MAX_SIZE = 15 * 1024 * 1024


def _check_secret(authorization: str) -> None:
    if not INBOUND_SECRET:
        raise HTTPException(503, "Inbound email is not configured (INBOUND_SECRET missing)")
    if not hmac.compare_digest(authorization.strip().encode(), f"Bearer {INBOUND_SECRET}".encode()):
        raise HTTPException(401, "Bad secret")


def _deliver(db: Session, recipient: User, raw: bytes, to_address: str, envelope_from: str,
             spf_result: str = "", source: str = "internet", checker: str = "the receiving service") -> dict:
    if not raw or len(raw) > MAX_SIZE:
        raise HTTPException(413, "Empty or too large email")
    fields = parse_eml(raw)
    if envelope_from:
        fields["headers"]["X-Envelope-From"] = envelope_from
    if spf_result and "Received-SPF" not in fields["headers"]:
        # SPF checked by the receiving service: the header detector reads it
        fields["headers"]["Received-SPF"] = f"{spf_result} (checked by {checker})"
    msg = deliver_external(db, recipient, to_address=to_address, source=source, **fields)
    return {"id": msg.id, "verdict": msg.verdict, "risk_score": msg.risk_score, "folder": msg.folder}


@router.post("/email")
async def inbound_email(
    request: Request,
    authorization: str = Header(default=""),
    x_envelope_to: str = Header(default=""),
    x_envelope_from: str = Header(default=""),
    db: Session = Depends(get_db),
):
    _check_secret(authorization)
    recipient_address = x_envelope_to.strip().lower()
    if not recipient_address.endswith("@" + MAIL_DOMAIN):
        raise HTTPException(404, f"This server only receives mail for @{MAIL_DOMAIN}")
    recipient = find_local_user(db, recipient_address)
    if recipient is None:
        raise HTTPException(404, "No such mailbox")  # the worker rejects -> the sender gets a bounce
    return _deliver(db, recipient, await request.body(), recipient_address, x_envelope_from)


def _cloudmailin_recipient(db: Session, to: str) -> User | None:
    """abc123+bob@cloudmailin.net -> user 'bob' if it exists, otherwise CLOUDMAILIN_USER."""
    local = to.split("@", 1)[0]
    if "+" in local:
        tagged = find_local_user(db, local.split("+", 1)[1])
        if tagged is not None:
            return tagged
    return find_local_user(db, CLOUDMAILIN_USER) if CLOUDMAILIN_USER else None


def _rebuild_from_json(data: dict) -> bytes:
    """CloudMailin JSON (normalized) format has no raw email: rebuild one from its parts."""
    msg = EmailMessage()
    for key, value in (data.get("headers") or {}).items():
        values = value if isinstance(value, list) else [value]
        if key.lower() in {"content-type", "content-transfer-encoding", "mime-version"}:
            continue
        for v in values:
            msg[key] = str(v)
    msg.set_content(data.get("plain") or "")
    if data.get("html"):
        msg.add_alternative(data["html"], subtype="html")
    for att in data.get("attachments") or []:
        msg.add_attachment(b"", maintype="application", subtype="octet-stream",
                           filename=att.get("file_name") or "unnamed")
    return msg.as_bytes()


@router.post("/cloudmailin")
async def inbound_cloudmailin(request: Request, authorization: str = Header(default=""),
                              db: Session = Depends(get_db)):
    _check_secret(authorization)
    content_type = request.headers.get("content-type", "")
    if content_type.startswith("application/json"):
        data = await request.json()
        envelope = data.get("envelope") or {}
        raw = _rebuild_from_json(data)
        to, sender = envelope.get("to", ""), envelope.get("from", "")
        spf = (envelope.get("spf") or {}).get("result", "")
    else:  # "Raw" format: multipart/form-data with the untouched email in "message"
        form = await request.form()
        message = form.get("message")
        if message is None:
            raise HTTPException(422, "Missing 'message' field: choose the Raw format in CloudMailin")
        raw = (await message.read()) if hasattr(message, "read") else str(message).encode("utf-8", "surrogateescape")
        to, sender = str(form.get("envelope[to]", "")), str(form.get("envelope[from]", ""))
        spf = str(form.get("envelope[spf][result]", ""))

    to = to.strip().lower() or CLOUDMAILIN_ADDRESS
    recipient = _cloudmailin_recipient(db, to)
    if recipient is None:
        raise HTTPException(404, "No PhishGuard mailbox for this address (set CLOUDMAILIN_USER in backend/.env)")
    return _deliver(db, recipient, raw, to, sender, spf, source="internet", checker="CloudMailin")
