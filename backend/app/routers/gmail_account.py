"""Optional Gmail connection (IMAP receive + SMTP send) with an App Password."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import gmail
from ..crypto import encrypt
from ..database import get_db
from ..models import ExternalAccount, User
from ..security import get_current_user

router = APIRouter(prefix="/api/gmail", tags=["gmail"])


class ConnectIn(BaseModel):
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=320)
    app_password: str = Field(min_length=8, max_length=100)


def _account(db: Session, user: User) -> ExternalAccount | None:
    return db.scalar(select(ExternalAccount).where(ExternalAccount.owner_id == user.id))


def _status(account: ExternalAccount | None) -> dict:
    if account is None:
        return {"connected": False}
    return {"connected": True, "email": account.email, "enabled": account.enabled,
            "imported_count": account.imported_count, "last_sync": account.last_sync,
            "last_error": account.last_error}


@router.get("")
def status(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _status(_account(db, user))


@router.put("")
def connect(data: ConnectIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Checks the App Password with Gmail before saving it (encrypted)."""
    email, password = data.email.strip().lower(), gmail.clean_password(data.app_password)
    try:
        gmail.test_login(email, password)
    except gmail.ConnectorError as exc:
        raise HTTPException(400, str(exc))
    account = _account(db, user)
    if account is None:
        account = ExternalAccount(owner_id=user.id, email=email, password_enc="")
        db.add(account)
    if account.email != email:
        account.last_uid, account.imported_count = 0, 0
    account.email, account.password_enc = email, encrypt(password)
    account.enabled, account.last_error = True, None
    db.commit()
    return _status(account)


@router.post("/sync")
def sync_now(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    account = _account(db, user)
    if account is None:
        raise HTTPException(400, "Gmail is not connected")
    imported = gmail.sync_account(db, account)
    return {"imported": imported, **_status(account)}


@router.delete("")
def disconnect(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Deletes the saved App Password. Imported emails stay in PhishGuard."""
    account = _account(db, user)
    if account is not None:
        db.delete(account)
        db.commit()
    return {"connected": False}
