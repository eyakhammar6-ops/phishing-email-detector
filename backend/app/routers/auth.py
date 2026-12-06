from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User
from ..schemas import AutoReplyIn, LoginIn, RegisterIn, TokenOut, UserOut
from ..security import create_token, get_current_user, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=TokenOut)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    if db.scalar(select(User).where(User.username == data.username)):
        raise HTTPException(400, "This username is already taken")
    user = User(username=data.username, display_name=data.display_name.strip(),
                password_hash=hash_password(data.password))
    db.add(user)
    db.commit()
    return TokenOut(token=create_token(user.id), user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenOut)
def login(data: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.username == data.username.strip().lower()))
    if user is None or not verify_password(data.password, user.password_hash):
        raise HTTPException(401, "Wrong username or password")
    return TokenOut(token=create_token(user.id), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.get("/users")
def list_users(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Address book: all PhishGuard users."""
    return [{"username": u.username, "display_name": u.display_name, "email": u.email}
            for u in db.scalars(select(User).order_by(User.display_name))]


@router.put("/auto-reply", response_model=UserOut)
def set_auto_reply(data: AutoReplyIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.auto_reply_enabled = data.enabled
    user.auto_reply_text = data.text
    db.add(user)
    db.commit()
    return user
