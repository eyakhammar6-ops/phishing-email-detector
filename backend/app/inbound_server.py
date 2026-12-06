"""Inbound-only server: exposes ONLY /api/inbound/* (no login, no mailbox, no chat).

This is what the public tunnel points to, so the internet can deliver email but can't reach anything else:

    python -m uvicorn app.inbound_server:app --port 8001
    cloudflared tunnel --url http://localhost:8001

It shares the same database as the main app (app.main on port 8000).
"""
from fastapi import FastAPI

from .database import Base, engine
from .routers import inbound

Base.metadata.create_all(engine)

app = FastAPI(title="PhishGuard inbound", docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(inbound.router)


@app.get("/api/inbound/health")
def health():
    return {"status": "ok"}
