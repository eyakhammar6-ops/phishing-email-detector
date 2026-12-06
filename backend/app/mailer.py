"""Delivering messages between mailboxes, with scanning and safe auto-replies."""
from email import policy
from email.parser import BytesParser
from email.utils import getaddresses, parseaddr

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import MAIL_DOMAIN
from .detectors.analyzer import analyze_message
from .models import Message, User


def find_local_user(db: Session, address: str) -> User | None:
    """Accepts 'alice' or 'alice@phishguard.local'."""
    address = parseaddr(address)[1] or address
    address = address.strip().lower()
    if "@" in address:
        local, domain = address.rsplit("@", 1)
        if domain != MAIL_DOMAIN:
            return None
    else:
        local = address
    return db.scalar(select(User).where(User.username == local))


def internal_names(db: Session) -> dict[str, str]:
    return {u.display_name.strip().lower(): u.email for u in db.scalars(select(User))}


def _store_incoming(db: Session, recipient: User, *, from_name, from_address, reply_to, subject,
                    body_text, body_html, headers, attachments, is_external) -> Message:
    analysis = analyze_message(
        from_name=from_name, from_address=from_address, reply_to=reply_to, subject=subject,
        body_text=body_text, body_html=body_html, headers=headers, attachments=attachments,
        is_external=is_external, internal_names=internal_names(db),
    )
    msg = Message(
        owner_id=recipient.id,
        folder="inbox" if analysis["verdict"] == "safe" else "suspicious",
        from_name=from_name, from_address=from_address, to_address=recipient.email, reply_to=reply_to,
        subject=subject, body_text=body_text or analysis["visible_text"], body_html=body_html,
        headers=headers or {}, attachments=attachments or [], is_external=is_external,
        risk_score=analysis["risk_score"], verdict=analysis["verdict"], analysis=analysis,
    )
    db.add(msg)
    db.flush()
    return msg


def _maybe_auto_reply(db: Session, recipient: User, incoming: Message) -> None:
    """Out-of-office reply. Safety rules: never answer suspicious mail (it confirms your address
    to spammers), never answer another auto-reply (loops), never answer outside addresses."""
    if not recipient.auto_reply_enabled or not recipient.auto_reply_text.strip():
        return
    reason = None
    if incoming.verdict != "safe":
        reason = f"not sent: message is {incoming.verdict}"
    elif str(incoming.headers.get("Auto-Submitted", "no")).lower() != "no":
        reason = "not sent: message is itself an automatic reply"
    elif find_local_user(db, incoming.from_address) is None:
        reason = "not sent: sender is outside PhishGuard"
    if reason:
        incoming.analysis = {**incoming.analysis, "auto_reply": reason}
        return
    send_internal(db, recipient, incoming.from_address, f"Re: {incoming.subject}",
                  recipient.auto_reply_text, extra_headers={"Auto-Submitted": "auto-replied"})
    incoming.analysis = {**incoming.analysis, "auto_reply": "sent"}


def send_internal(db: Session, sender: User, to: str, subject: str, body: str,
                  extra_headers: dict | None = None) -> Message:
    recipient = find_local_user(db, to)
    if recipient is None:
        raise ValueError(f"No PhishGuard user '{to}'. This app only delivers internally to @{MAIL_DOMAIN} accounts.")
    headers = {"From": f"{sender.display_name} <{sender.email}>", "To": recipient.email,
               "Subject": subject, "Auto-Submitted": "no", **(extra_headers or {})}
    sent = Message(owner_id=sender.id, folder="sent", from_name=sender.display_name,
                   from_address=sender.email, to_address=recipient.email, subject=subject,
                   body_text=body, headers=headers, is_read=True, analysis={"findings": [], "categories": []})
    db.add(sent)
    incoming = _store_incoming(db, recipient, from_name=sender.display_name, from_address=sender.email,
                               reply_to=None, subject=subject, body_text=body, body_html=None,
                               headers=headers, attachments=[], is_external=False)
    _maybe_auto_reply(db, recipient, incoming)
    db.commit()
    return sent


def deliver_external(db: Session, recipient: User, *, from_name: str, from_address: str,
                     reply_to: str | None, subject: str, body_text: str, body_html: str | None,
                     headers: dict | None = None, attachments: list[str] | None = None,
                     to_address: str | None = None, created_at=None, source: str = "lab") -> Message:
    """source: 'lab' (test route), 'eml' (file import), 'gmail' or 'internet' (real mail)."""
    headers = {"From": f"{from_name} <{from_address}>" if from_name else from_address,
               "To": to_address or recipient.email, "Subject": subject, **(headers or {})}
    if reply_to:
        headers.setdefault("Reply-To", reply_to)
    msg = _store_incoming(db, recipient, from_name=from_name, from_address=from_address, reply_to=reply_to,
                          subject=subject, body_text=body_text, body_html=body_html, headers=headers,
                          attachments=attachments or [], is_external=True)
    msg.analysis = {**msg.analysis, "source": source}
    if to_address:
        msg.to_address = to_address
    if created_at:
        msg.created_at = created_at
    _maybe_auto_reply(db, recipient, msg)
    db.commit()
    return msg


def parse_eml(raw: bytes) -> dict:
    """Turn a raw e-mail (.eml) into fields for deliver_external."""
    mail = BytesParser(policy=policy.default).parsebytes(raw)
    from_name, from_address = parseaddr(str(mail.get("From", "")))
    reply_pairs = getaddresses([str(mail.get("Reply-To", ""))])
    reply_to = reply_pairs[0][1] if reply_pairs and reply_pairs[0][1] else None

    text_parts, html_parts, attachments = [], [], []
    for part in mail.walk():
        if part.is_multipart():
            continue
        filename = part.get_filename()
        if filename or part.get_content_disposition() == "attachment":
            attachments.append(filename or "unnamed")
            continue
        try:
            content = part.get_content()
        except (LookupError, ValueError, AssertionError):
            payload = part.get_payload(decode=True) or b""
            content = payload.decode("utf-8", errors="replace")
        if not isinstance(content, str):
            continue
        if part.get_content_type() == "text/html":
            html_parts.append(content)
        elif part.get_content_type() == "text/plain":
            text_parts.append(content)

    headers = {}
    for key, value in mail.items():
        headers[key] = f"{headers[key]}\n{value}" if key in headers else str(value)
    return {
        "from_name": from_name or "",
        "from_address": from_address or "unknown@unknown.invalid",
        "reply_to": reply_to,
        "subject": str(mail.get("Subject", "") or ""),
        "body_text": "\n".join(text_parts)[:100_000],
        "body_html": "\n".join(html_parts)[:400_000] or None,
        "headers": headers,
        "attachments": attachments,
    }
