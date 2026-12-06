"""Tests use their own temporary database and settings, never backend/phishguard.db or backend/.env."""
import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ["PHISHGUARD_NO_DOTENV"] = "1"  # ignore your personal backend/.env
os.environ["CLASSIFIER_PATH"] = str(Path(tempfile.gettempdir()) / "no-model-for-tests.joblib")  # rules only
os.environ["MAIL_DOMAIN"] = "phishguard.local"
os.environ["INBOUND_SECRET"] = "test-inbound-secret"
os.environ["CLOUDMAILIN_ADDRESS"] = "abc123@cloudmailin.net"
os.environ["CLOUDMAILIN_USER"] = "cmuser"
os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(tempfile.mkdtemp()) / "test.db").replace("\\", "/")
