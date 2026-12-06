"""Tracking pixel detection. Tracking pixels tell the sender when and where you opened an email."""
import re
from urllib.parse import urlsplit

from . import finding
from .html_tools import ParsedHtml, is_hidden_style

TRACKER_HINTS = [
    "mailtrack", "list-manage.com", "mandrillapp.com", "sendgrid.net", "mailchimp", "hubspot", "hs-analytics",
    "yesware", "bananatag", "streak.com", "mixmax", "getnotify", "emltrk", "superhuman", "mailstat",
    "cirrusinsight", "pstmrk.it", "sparkpostmail", "mlsend", "exct.net", "rs6.net", "mailgun", "klaviyo",
    "sendinblue", "brevo", "mjt.lu", "convertkit", "constantcontact", "doubleclick",
]
_PATH_HINTS = re.compile(r"(open|track|pixel|beacon|spacer|blank|1x1|wf/open|e/o)", re.IGNORECASE)
_LONG_ID = re.compile(r"[A-Za-z0-9_-]{20,}")


def _size(value: str) -> int | None:
    m = re.match(r"\s*(\d+)", value or "")
    return int(m.group(1)) if m else None


def _tiny(img: dict) -> bool:
    w, h = _size(img.get("width", "")), _size(img.get("height", ""))
    if (w is not None and w <= 2) or (h is not None and h <= 2):
        return True
    style = re.sub(r"\s+", "", img.get("style", "").lower())
    return bool(re.search(r"(width|height):[0-2]px", style)) or is_hidden_style(style)


def analyze_tracking(parsed: ParsedHtml) -> tuple[list[dict], dict]:
    remote, pixels = [], []
    for img in parsed.images:
        src = img.get("src", "").strip()
        if not src.lower().startswith(("http://", "https://", "//")):
            continue
        remote.append(src)
        parts = urlsplit(src if not src.startswith("//") else "https:" + src)
        host = (parts.hostname or "").lower()
        reasons = []
        if _tiny(img):
            reasons.append("invisible / 1x1 size")
        if any(h in host or h in src.lower() for h in TRACKER_HINTS):
            reasons.append("known tracking service")
        if _PATH_HINTS.search(parts.path) and (_LONG_ID.search(parts.path + parts.query) or _tiny(img)):
            reasons.append("unique tracking link")
        if reasons and (_tiny(img) or len(reasons) >= 2 or "known tracking service" in reasons):
            pixels.append({"host": host, "reasons": reasons})

    info = {"remote_images": len(remote), "pixels": pixels}
    if not pixels:
        return [], info
    hosts = sorted({p["host"] for p in pixels})
    return [finding(
        "tracking", "low", 10, f"{len(pixels)} tracking pixel(s) blocked",
        "Hidden images from " + ", ".join(hosts) + " would tell the sender when you open this email, "
        "your approximate location and your device. PhishGuard blocks all remote images.",
    )], info
