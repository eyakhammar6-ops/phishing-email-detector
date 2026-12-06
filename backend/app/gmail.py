"""Gmail connector (optional): receive with IMAP, send with SMTP, using a Google App Password.

App Password: Google Account -> Security -> 2-Step Verification (must be ON) -> App passwords.
"""
import imaplib
import logging
import smtplib
import ssl
import threading
from datetime import datetime, timezone
from email.message import EmailMessage
from email.utils import formataddr, make_msgid, parsedate_to_datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from .crypto import decrypt
from .database import SessionLocal
from .mailer import deliver_external, parse_eml
from .models import ExternalAccount, User

log = logging.getLogger(__name__)

IMAP_HOST = "imap.gmail.com"
SMTP_HOST = "smtp.gmail.com"
FIRST_SYNC_LIMIT = 25  # on first connection, import only the 25 most recent emails
BATCH_LIMIT = 50
_sync_lock = threading.Lock()  # background sync and "Sync now" must not import the same mail twice


class ConnectorError(Exception):
    pass


def clean_password(password: str) -> str:
    return password.replace(" ", "").strip()


def _login_error(exc: Exception) -> ConnectorError:
    return ConnectorError(
        "Gmail refused the login. Use an App Password (16 letters), not your normal Gmail password, "
        f"and check that 2-Step Verification is on. ({exc})")


def test_login(email: str, password: str) -> None:
    try:
        with imaplib.IMAP4_SSL(IMAP_HOST, timeout=20) as imap:
            imap.login(email, password)
        with smtplib.SMTP_SSL(SMTP_HOST, 465, context=ssl.create_default_context(), timeout=20) as smtp:
            smtp.login(email, password)
    except (imaplib.IMAP4.error, smtplib.SMTPAuthenticationError) as exc:
        raise _login_error(exc) from exc
    except (OSError, smtplib.SMTPException) as exc:
        raise ConnectorError(f"Could not reach Gmail: {exc}") from exc


def fetch_new(email: str, password: str, last_uid: int) -> tuple[list[tuple[int, bytes]], int]:
    """Download messages with an IMAP UID above last_uid. Read-only: nothing changes in Gmail."""
    try:
        with imaplib.IMAP4_SSL(IMAP_HOST, timeout=30) as imap:
            imap.login(email, password)
            imap.select("INBOX", readonly=True)
            criteria = f"UID {last_uid + 1}:*" if last_uid else "ALL"
            _, data = imap.uid("search", None, criteria)
            uids = [int(x) for x in data[0].split()] if data and data[0] else []
            uids = sorted(u for u in uids if u > last_uid)  # "N:*" always returns the newest mail
            if not last_uid:
                uids = uids[-FIRST_SYNC_LIMIT:]
            uids = uids[:BATCH_LIMIT]
            messages = []
            for uid in uids:
                _, parts = imap.uid("fetch", str(uid), "(BODY.PEEK[])")  # PEEK: don't mark as read
                raw = next((p[1] for p in parts or [] if isinstance(p, tuple)), None)
                if raw:
                    messages.append((uid, raw))
            return messages, max([last_uid, *uids])
    except imaplib.IMAP4.error as exc:
        raise _login_error(exc) from exc
    except OSError as exc:
        raise ConnectorError(f"Could not reach Gmail: {exc}") from exc


def send_mail(email: str, password: str, from_name: str, to: str, subject: str, body: str) -> dict:
    msg = EmailMessage()
    msg["From"] = formataddr((from_name, email))
    msg["To"] = to
    msg["Subject"] = subject
    msg["Message-ID"] = make_msgid(domain=email.rsplit("@", 1)[-1])
    msg.set_content(body)
    try:
        with smtplib.SMTP_SSL(SMTP_HOST, 465, context=ssl.create_default_context(), timeout=30) as smtp:
            smtp.login(email, password)
            smtp.send_message(msg)
    except smtplib.SMTPAuthenticationError as exc:
        raise _login_error(exc) from exc
    except (OSError, smtplib.SMTPException) as exc:
        raise ConnectorError(f"Gmail could not send the message: {exc}") from exc
    return {k: str(v) for k, v in msg.items()}


def _date(headers: dict) -> datetime | None:
    try:
        d = parsedate_to_datetime(headers.get("Date", ""))
        return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
    except (TypeError, ValueError, IndexError):
        return None


def sync_account(db: Session, account: ExternalAccount) -> int:
    """Import new Gmail messages into the owner's PhishGuard mailbox. Returns how many were imported."""
    with _sync_lock:
        db.refresh(account)
        password = decrypt(account.password_enc)
        if password is None:
            account.last_error = "Saved password can't be read anymore. Please reconnect Gmail."
            db.commit()
            return 0
        owner = db.get(User, account.owner_id)
        try:
            messages, new_last = fetch_new(account.email, password, account.last_uid)
        except ConnectorError as exc:
            account.last_error = str(exc)
            account.last_sync = datetime.now(timezone.utc)
            db.commit()
            return 0
        imported = 0
        for uid, raw in messages:
            try:
                fields = parse_eml(raw)
                deliver_external(db, owner, to_address=account.email, created_at=_date(fields["headers"]),
                                 source="gmail", **fields)
                imported += 1
            except Exception:  # one broken email must not block the others
                log.exception("Could not import Gmail message uid=%s", uid)
                db.rollback()
            account.last_uid = max(account.last_uid, uid)
        account.last_uid = max(account.last_uid, new_last)
        account.imported_count += imported
        account.last_sync = datetime.now(timezone.utc)
        account.last_error = None
        db.commit()
        return imported


def sync_all() -> None:
    db = SessionLocal()
    try:
        for account in db.scalars(select(ExternalAccount).where(ExternalAccount.enabled.is_(True))):
            sync_account(db, account)
    finally:
        db.close()
