import csv
import io
import re
from collections import Counter
from datetime import date, timedelta
from email.utils import parseaddr

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import gmail
from ..config import INTERNET_SENDING
from ..crypto import decrypt
from ..database import get_db
from ..mailer import deliver_external, find_local_user, parse_eml, send_internal
from ..models import ExternalAccount, Message, User
from ..outbound import RelayError, send_via_relay
from ..schemas import ExternalIn, MessageOut, MessageSummary, MoveIn, ReportIn, SendIn
from ..security import get_current_user

router = APIRouter(prefix="/api/messages", tags=["messages"])
FOLDERS = ("inbox", "suspicious", "sent", "trash")


def _own(db: Session, user: User, message_id: int) -> Message:
    msg = db.get(Message, message_id)
    if msg is None or msg.owner_id != user.id:
        raise HTTPException(404, "Message not found")
    return msg


def _summary(m: Message) -> MessageSummary:
    preview = (m.body_text or m.analysis.get("visible_text", "") or "").strip().replace("\n", " ")[:140]
    return MessageSummary(
        id=m.id, folder=m.folder, from_name=m.from_name, from_address=m.from_address, to_address=m.to_address,
        subject=m.subject, preview=preview, is_read=m.is_read, is_external=m.is_external,
        risk_score=m.risk_score, verdict=m.verdict, categories=m.analysis.get("categories", []),
        created_at=m.created_at,
    )


@router.get("", response_model=list[MessageSummary])
def list_messages(folder: str = "inbox", q: str = "", user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    if folder not in FOLDERS:
        raise HTTPException(400, "Unknown folder")
    stmt = select(Message).where(Message.owner_id == user.id, Message.folder == folder)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(Message.subject.ilike(like) | Message.from_address.ilike(like)
                          | Message.from_name.ilike(like) | Message.body_text.ilike(like))
    return [_summary(m) for m in db.scalars(stmt.order_by(Message.created_at.desc()).limit(500))]


@router.get("/counts")
def counts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Message.folder, func.count()).where(Message.owner_id == user.id, Message.is_read.is_(False))
        .group_by(Message.folder)
    ).all()
    return {folder: 0 for folder in FOLDERS} | {folder: n for folder, n in rows}


@router.get("/stats")
def stats(days: int = 14, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Numbers for the security dashboard (received mail only, not the Sent folder)."""
    msgs = list(db.scalars(select(Message).where(Message.owner_id == user.id, Message.folder != "sent")))
    verdicts = Counter(m.verdict for m in msgs)
    categories = Counter(c for m in msgs for c in (m.analysis or {}).get("categories", []))
    tracking = [(m.analysis or {}).get("tracking") or {} for m in msgs]

    today = date.today()
    timeline = {(today - timedelta(days=d)).isoformat(): {"safe": 0, "suspicious": 0, "dangerous": 0}
                for d in range(days - 1, -1, -1)}
    for m in msgs:
        day = m.created_at.date().isoformat()
        if day in timeline and m.verdict in timeline[day]:
            timeline[day][m.verdict] += 1

    threats = sorted((m for m in msgs if m.verdict != "safe"), key=lambda m: (-m.risk_score, -m.id))[:5]
    return {
        "total": len(msgs),
        "verdicts": {v: verdicts.get(v, 0) for v in ("safe", "suspicious", "dangerous")},
        "categories": dict(categories.most_common()),
        "remote_images_blocked": sum(t.get("remote_images", 0) for t in tracking),
        "tracking_pixels": sum(len(t.get("pixels", [])) for t in tracking),
        "external": sum(1 for m in msgs if m.is_external),
        "average_score": round(sum(m.risk_score for m in msgs) / len(msgs), 1) if msgs else 0,
        "timeline": [{"day": d, **v} for d, v in timeline.items()],
        "top_threats": [{"id": m.id, "from_name": m.from_name, "from_address": m.from_address, "subject": m.subject,
                         "risk_score": m.risk_score, "verdict": m.verdict, "folder": m.folder,
                         "categories": (m.analysis or {}).get("categories", [])} for m in threats],
    }


@router.get("/export-labels")
def export_labels(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """CSV of the messages you reported, to add to your training data."""
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["text", "label"])
    for m in db.scalars(select(Message).where(Message.owner_id == user.id, Message.user_label.is_not(None))):
        writer.writerow([f"{m.subject}\n{m.body_text}", m.user_label])
    buf.seek(0)
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=user_labels.csv"})


@router.get("/{message_id}", response_model=MessageOut)
def get_message(message_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    msg = _own(db, user, message_id)
    if not msg.is_read:
        msg.is_read = True
        db.commit()
    return msg


@router.post("/send", response_model=MessageOut)
def send(data: SendIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if find_local_user(db, data.to) is not None:
        try:
            return send_internal(db, user, data.to, data.subject, data.body)
        except ValueError as exc:
            raise HTTPException(400, str(exc))

    # Outside address: own domain + SMTP relay, or the user's connected Gmail account
    to = parseaddr(data.to)[1]
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", to or ""):
        raise HTTPException(400, f"'{data.to}' is not a valid email address")

    if INTERNET_SENDING:
        try:
            headers = send_via_relay(user.email, user.display_name, to, data.subject, data.body)
        except RelayError as exc:
            raise HTTPException(502, str(exc))
        sent = Message(owner_id=user.id, folder="sent", from_name=user.display_name, from_address=user.email,
                       to_address=to, subject=data.subject, body_text=data.body, headers=headers, is_read=True,
                       analysis={"findings": [], "categories": [], "source": "internet"})
        db.add(sent)
        db.commit()
        return sent

    account = db.scalar(select(ExternalAccount).where(ExternalAccount.owner_id == user.id))
    if account is None:
        raise HTTPException(400, "Sending to addresses outside PhishGuard needs an SMTP relay for your own domain "
                                 "(docs/OWN_EMAIL_SETUP.md) or a connected Gmail account.")
    password = decrypt(account.password_enc)
    if password is None:
        raise HTTPException(400, "Your saved Gmail password can't be read anymore. Please reconnect Gmail.")
    try:
        headers = gmail.send_mail(account.email, password, user.display_name, to, data.subject, data.body)
    except gmail.ConnectorError as exc:
        raise HTTPException(502, str(exc))
    sent = Message(owner_id=user.id, folder="sent", from_name=user.display_name, from_address=account.email,
                   to_address=to, subject=data.subject, body_text=data.body, headers=headers, is_read=True,
                   analysis={"findings": [], "categories": [], "source": "gmail"})
    db.add(sent)
    db.commit()
    return sent


@router.post("/external", response_model=MessageOut)
def simulate_external(data: ExternalIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Test route: deliver an email 'from the internet' with any sender, headers and HTML."""
    recipient = find_local_user(db, data.to)
    if recipient is None:
        raise HTTPException(400, f"No PhishGuard user '{data.to}'")
    return deliver_external(db, recipient, **data.model_dump(exclude={"to"}))


@router.post("/import-eml", response_model=MessageOut)
async def import_eml(file: UploadFile = File(...), user: User = Depends(get_current_user),
                     db: Session = Depends(get_db)):
    raw = await file.read()
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(400, "File too large (max 5 MB)")
    return deliver_external(db, user, source="eml", **parse_eml(raw))


@router.post("/{message_id}/report", response_model=MessageOut)
def report(message_id: int, data: ReportIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    msg = _own(db, user, message_id)
    msg.user_label = data.label
    if msg.folder != "sent":
        msg.folder = "inbox" if data.label == "safe" else "suspicious"
    db.commit()
    return msg


@router.post("/{message_id}/move", response_model=MessageOut)
def move(message_id: int, data: MoveIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    msg = _own(db, user, message_id)
    msg.folder = data.folder
    db.commit()
    return msg


@router.delete("/{message_id}")
def delete(message_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    msg = _own(db, user, message_id)
    if msg.folder == "trash":
        db.delete(msg)
        result = "deleted"
    else:
        msg.folder = "trash"
        result = "trashed"
    db.commit()
    return {"result": result}
