import asyncio
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import gmail
from .config import CLOUDMAILIN_ADDRESS, CLOUDMAILIN_USER, INTERNET_RECEIVING, INTERNET_SENDING, MAIL_DOMAIN
from .database import Base, engine
from .routers import auth, chat, gmail_account, inbound, messages, reminders

Base.metadata.create_all(engine)
log = logging.getLogger(__name__)
GMAIL_SYNC_SECONDS = int(os.getenv("GMAIL_SYNC_SECONDS", "60"))


async def gmail_sync_loop():
    """Checks every connected Gmail inbox for new mail once a minute."""
    while True:
        try:
            await asyncio.to_thread(gmail.sync_all)
        except Exception:
            log.exception("Gmail sync failed")
        await asyncio.sleep(GMAIL_SYNC_SECONDS)


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(gmail_sync_loop())
    yield
    task.cancel()


app = FastAPI(title="PhishGuard Mail", version="1.0.0", lifespan=lifespan,
              description="Email app with an AI assistant that detects phishing, BEC, spam, "
                          "look-alike domains, prompt injection and tracking pixels.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(messages.router)
app.include_router(chat.router)
app.include_router(reminders.router)
app.include_router(gmail_account.router)
app.include_router(inbound.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/config")
def public_config():
    """What the frontend needs to know about this server's email setup."""
    return {"mail_domain": MAIL_DOMAIN, "internet_receiving": INTERNET_RECEIVING, "internet_sending": INTERNET_SENDING,
            "public_address": CLOUDMAILIN_ADDRESS or None, "public_address_user": CLOUDMAILIN_USER or None}
