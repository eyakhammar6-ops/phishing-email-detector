"""Set a new password for a PhishGuard account (the password is typed hidden, never shown).

    .\.venv\Scripts\python.exe reset_password.py eya
"""
import getpass
import sys

from sqlalchemy import select

from app.database import SessionLocal
from app.models import User
from app.security import hash_password

username = (sys.argv[1] if len(sys.argv) > 1 else input("Username: ")).strip().lower()
db = SessionLocal()
user = db.scalar(select(User).where(User.username == username))
if user is None:
    sys.exit(f"No account named '{username}'.")

password = getpass.getpass(f"New password for {username} (hidden while typing): ")
if len(password) < 6:
    sys.exit("Password too short (minimum 6 characters). Nothing changed.")
if getpass.getpass("Type it again: ") != password:
    sys.exit("The two passwords don't match. Nothing changed.")

user.password_hash = hash_password(password)
db.commit()
print(f"Password changed for {username}. You can sign in now.")
