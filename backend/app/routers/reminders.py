from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Reminder, User
from ..schemas import ReminderIn, ReminderOut, ReminderPatch
from ..security import get_current_user

router = APIRouter(prefix="/api/reminders", tags=["reminders"])


def _own(db: Session, user: User, reminder_id: int) -> Reminder:
    r = db.get(Reminder, reminder_id)
    if r is None or r.owner_id != user.id:
        raise HTTPException(404, "Reminder not found")
    return r


@router.get("", response_model=list[ReminderOut])
def list_reminders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(Reminder).where(Reminder.owner_id == user.id).order_by(Reminder.done, Reminder.due_at, Reminder.id)
    return list(db.scalars(stmt))


@router.post("", response_model=ReminderOut)
def create(data: ReminderIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    r = Reminder(owner_id=user.id, **data.model_dump())
    db.add(r)
    db.commit()
    return r


@router.patch("/{reminder_id}", response_model=ReminderOut)
def update(reminder_id: int, data: ReminderPatch, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    r = _own(db, user, reminder_id)
    r.done = data.done
    db.commit()
    return r


@router.delete("/{reminder_id}")
def delete(reminder_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.delete(_own(db, user, reminder_id))
    db.commit()
    return {"result": "deleted"}
