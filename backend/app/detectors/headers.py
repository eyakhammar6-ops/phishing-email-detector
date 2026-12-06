"""Header and sender identity checks: spoofing, Reply-To tricks, impersonation (BEC)."""
import re

from ..config import MAIL_DOMAIN
from . import finding
from .lookalike import PROTECTED_DOMAINS, domain_of, is_trusted, registrable

_EMAIL_IN_NAME = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
# Brands that are also normal words ("Live webinar", "Free shipping") - too many false alarms in names
_COMMON_WORDS = {"live", "free", "orange", "office", "outlook"}


def analyze_headers(
    from_name: str,
    from_address: str,
    reply_to: str | None,
    headers: dict,
    is_external: bool,
    internal_names: dict[str, str],
) -> list[dict]:
    """internal_names: lowercase display name -> email of every user of the app."""
    findings = []
    from_domain = domain_of(from_address)
    h = {k.lower(): str(v) for k, v in (headers or {}).items()}

    # Authentication results (SPF / DKIM / DMARC), as written by the receiving mail server
    auth = (h.get("authentication-results", "") + " " + h.get("received-spf", "")).lower()
    failed = [m for m in ("spf", "dkim", "dmarc") if re.search(rf"{m}\s*=\s*(fail|softfail|permerror)", auth)]
    if h.get("received-spf", "").lower().startswith(("fail", "softfail")) and "spf" not in failed:
        failed.append("spf")
    if failed:
        findings.append(finding(
            "phishing", "high", 25, "Sender authentication failed",
            f"{', '.join(x.upper() for x in failed)} check(s) failed: the server could not confirm that "
            f"this email really comes from '{from_domain}'. The sender address is probably forged.",
        ))

    # Reply-To goes somewhere else
    if reply_to:
        rt_domain = domain_of(reply_to)
        if rt_domain and registrable(rt_domain) != registrable(from_domain):
            findings.append(finding(
                "bec", "medium", 15, "Replies go to a different address",
                f"The email says it is from '{from_address}' but if you press Reply, your answer goes to "
                f"'{reply_to}'. This is a classic trick in invoice and CEO fraud.",
            ))

    rp = h.get("return-path", "").strip("<> ")
    if rp and "@" in rp and registrable(domain_of(rp)) != registrable(from_domain):
        findings.append(finding("phishing", "low", 5, "Return-Path mismatch",
                                f"Bounces go to '{domain_of(rp)}', not to the sender's domain '{from_domain}'."))

    if not is_external:
        return findings

    # Outsider pretending to be from our own domain
    if from_domain == MAIL_DOMAIN or from_domain.endswith("." + MAIL_DOMAIN):
        findings.append(finding(
            "phishing", "high", 30, "Forged internal address",
            f"This email came from outside but claims to be from '{from_address}', an internal address.",
        ))

    name = (from_name or "").strip()
    name_l = name.lower()

    # Display name contains another email address: "support@paypal.com" <x@evil.com>
    m = _EMAIL_IN_NAME.search(name)
    if m and m.group(0).lower() != from_address.lower():
        findings.append(finding(
            "phishing", "high", 25, "Fake address in sender name",
            f"The sender name shows '{m.group(0)}' but the real address is '{from_address}'.",
        ))

    # Display name uses a brand, address is not that brand
    if not is_trusted(from_domain):
        for protected in PROTECTED_DOMAINS:
            brand = protected.split(".")[0]
            if protected == MAIL_DOMAIN or len(brand) < 4 or brand in _COMMON_WORDS:
                continue
            if re.search(rf"\b{re.escape(brand)}\b", name_l):
                findings.append(finding(
                    "phishing", "high", 20, f"Pretends to be {brand.capitalize()}",
                    f"The sender name says '{name}' but the address '{from_address}' does not belong to {protected}.",
                ))
                break

    # Outsider using the name of a colleague (BEC / CEO fraud)
    clean = re.sub(r"\s*\(.*?\)\s*", " ", name_l).strip()
    for internal_name, internal_email in internal_names.items():
        if internal_name and (clean == internal_name or clean.startswith(internal_name + " ")):
            findings.append(finding(
                "bec", "high", 30, "Impersonates a colleague",
                f"The sender uses the name '{name}', like your colleague ({internal_email}), "
                f"but writes from the outside address '{from_address}'. Check with them by another channel.",
            ))
            break
    return findings
