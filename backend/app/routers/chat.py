import re
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import llm
from ..database import get_db
from ..models import Message, Reminder, User
from ..schemas import ChatIn, DraftIn
from ..security import get_current_user

router = APIRouter(prefix="/api/chat", tags=["chat"])

_REMIND = re.compile(r"^\s*(remind me( to)?|rappelle[- ]moi( de)?)\s+(?P<rest>.+)$", re.IGNORECASE | re.DOTALL)
_IN = re.compile(r"\b(in|dans)\s+(?P<n>\d+)\s*(?P<unit>min(ute)?s?|h(our|eure)?s?|d(ay)?s?|jours?)\b", re.IGNORECASE)
_TOMORROW = re.compile(r"\b(tomorrow|demain)\b", re.IGNORECASE)


def parse_reminder(text: str) -> tuple[str, datetime | None] | None:
    """'remind me to call Bob in 2 hours' -> ('call Bob', now+2h). Handles English and French."""
    m = _REMIND.match(text)
    if not m:
        return None
    rest, now, due = m.group("rest").strip(), datetime.now(timezone.utc), None
    if mi := _IN.search(rest):
        n, unit = int(mi.group("n")), mi.group("unit").lower()
        delta = timedelta(minutes=n) if unit.startswith("min") else timedelta(hours=n) if unit.startswith("h") else timedelta(days=n)
        due, rest = now + delta, (rest[:mi.start()] + rest[mi.end():])
    elif mt := _TOMORROW.search(rest):
        due = (now + timedelta(days=1)).replace(hour=8, minute=0, second=0, microsecond=0)
        rest = rest[:mt.start()] + rest[mt.end():]
    rest = re.sub(r"\s+", " ", rest).strip(" .,!") or "Reminder"
    return rest[:500], due


def _message(db: Session, user: User, message_id: int | None) -> Message | None:
    if message_id is None:
        return None
    msg = db.get(Message, message_id)
    if msg is None or msg.owner_id != user.id:
        raise HTTPException(404, "Message not found")
    return msg


@router.get("/status")
async def chat_status(user: User = Depends(get_current_user)):
    return await llm.status()


@router.post("")
async def chat(data: ChatIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    msg = _message(db, user, data.message_id)

    # Reminders are handled by code, not by the LLM: reliable and impossible to inject
    reminder = parse_reminder(data.message)
    if reminder:
        text, due = reminder
        db.add(Reminder(owner_id=user.id, text=text, due_at=due, message_id=msg.id if msg else None))
        db.commit()
        when = f" for {due.strftime('%d/%m/%Y %H:%M')} UTC" if due else ""
        return {"reply": f"Reminder saved{when}: **{text}**", "source": "reminder", "reminder_created": True}

    turns = [{"role": t.role, "content": t.content} for t in data.history[-10:]]
    question = data.message
    if msg is not None:
        question = f"{llm.email_context(msg)}\n\nUser question about this email: {data.message}"
    answer = await llm.chat(turns + [{"role": "user", "content": question}])
    if answer is None:
        return {"reply": llm.chat_fallback(data.message, msg), "source": "fallback"}
    return {"reply": answer, "source": "llm"}


@router.post("/explain/{message_id}")
async def explain(message_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    msg = _message(db, user, message_id)
    prompt = (f"{llm.email_context(msg)}\n\nExplain to a non-expert, in simple words, whether this email is "
              "dangerous and why, then give 2-3 concrete things to do. Use the scan findings.")
    answer = await llm.chat([{"role": "user", "content": prompt}])
    if answer is None:
        return {"reply": llm.explain_fallback(msg), "source": "fallback"}
    return {"reply": answer, "source": "llm"}


@router.post("/draft-reply/{message_id}")
async def draft_reply(message_id: int, data: DraftIn, user: User = Depends(get_current_user),
                      db: Session = Depends(get_db)):
    """Returns a draft only. The user reviews, edits and sends it themselves."""
    msg = _message(db, user, message_id)
    if msg.verdict == "dangerous":
        return {"refused": True, "reply": "This email looks dangerous, so I won't draft a reply. Answering "
                "confirms your address to the attacker. Report it instead, and if it claims to be from someone "
                "you know, contact them through another channel."}
    subject = msg.subject if msg.subject.lower().startswith("re:") else f"Re: {msg.subject}"
    prompt = (f"{llm.email_context(msg)}\n\nWrite a short, polite reply from {user.display_name} to this email. "
              f"Extra instructions from the user: {data.instructions or 'none'}. Never include passwords, codes or "
              "bank details. Output only the reply body, no subject line.")
    body = await llm.chat([{"role": "user", "content": prompt}])
    source = "llm"
    if body is None:
        body, source = llm.draft_fallback(msg, user.display_name), "fallback"
    return {"refused": False, "to": msg.reply_to or msg.from_address, "subject": subject, "body": body, "source": source,
            "warning": "Replies will go to the Reply-To address, which differs from the sender."
            if msg.reply_to and msg.reply_to != msg.from_address else None}
