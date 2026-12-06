"""Central settings. Everything can be overridden with environment variables or backend/.env."""
import os
import secrets
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _load_dotenv() -> None:
    """Read backend/.env (KEY=VALUE lines). Real environment variables win. Tests disable it."""
    path = BACKEND_DIR / ".env"
    if os.getenv("PHISHGUARD_NO_DOTENV") or not path.exists():
        return
    for line in path.read_text(encoding="utf-8-sig").splitlines():  # -sig: Windows editors add a BOM
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv()

# Mail domain: users get <username>@MAIL_DOMAIN.
# phishguard.local = app-only addresses. Set it to your own domain to receive real internet email.
MAIL_DOMAIN = os.getenv("MAIL_DOMAIN", "phishguard.local").strip().lower()

# Receiving internet email (Cloudflare Email Worker -> /api/inbound/email). See docs/OWN_EMAIL_SETUP.md
INBOUND_SECRET = os.getenv("INBOUND_SECRET", "").strip()
INTERNET_RECEIVING = bool(INBOUND_SECRET) and not MAIL_DOMAIN.endswith(".local")

# Receiving internet email WITHOUT a domain, through CloudMailin (free address like abc123@cloudmailin.net)
CLOUDMAILIN_ADDRESS = os.getenv("CLOUDMAILIN_ADDRESS", "").strip().lower()
CLOUDMAILIN_USER = os.getenv("CLOUDMAILIN_USER", "").strip().lower()  # PhishGuard username that receives it

# Sending to the internet from your own domain through an SMTP relay (e.g. Brevo free plan)
SMTP_RELAY_HOST = os.getenv("SMTP_RELAY_HOST", "").strip()
SMTP_RELAY_PORT = int(os.getenv("SMTP_RELAY_PORT", "587"))
SMTP_RELAY_USER = os.getenv("SMTP_RELAY_USER", "").strip()
SMTP_RELAY_PASSWORD = os.getenv("SMTP_RELAY_PASSWORD", "").strip()
INTERNET_SENDING = bool(SMTP_RELAY_HOST and SMTP_RELAY_USER and SMTP_RELAY_PASSWORD)

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BACKEND_DIR / 'phishguard.db'}")

# Free local LLM served by Ollama (https://ollama.com)
# 127.0.0.1 rather than localhost: on Windows "localhost" tries IPv6 first and is slow to fail
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:3b")

# Trained classifier (see ml/train_evaluate.py)
CLASSIFIER_PATH = Path(os.getenv("CLASSIFIER_PATH", BACKEND_DIR / "models" / "classifier.joblib"))

TOKEN_HOURS = 12


def _load_secret_key() -> str:
    """Use SECRET_KEY env var, else a random key stored in a local file (kept out of git)."""
    env = os.getenv("SECRET_KEY")
    if env:
        return env
    path = BACKEND_DIR / ".secret_key"
    if path.exists():
        return path.read_text().strip()
    key = secrets.token_urlsafe(48)
    path.write_text(key)
    return key


SECRET_KEY = _load_secret_key()

# Score thresholds for the verdict
SUSPICIOUS_THRESHOLD = 25
DANGEROUS_THRESHOLD = 60
