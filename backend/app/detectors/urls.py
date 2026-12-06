"""Suspicious link detection."""
import ipaddress
import re
from urllib.parse import urlsplit

from . import finding
from .lookalike import check_domain, decode_punycode, registrable

SHORTENERS = {"bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly", "cutt.ly",
              "rebrand.ly", "shorturl.at", "tiny.cc", "rb.gy", "t.ly"}
RISKY_TLDS = {"zip", "mov", "xyz", "top", "click", "country", "gq", "tk", "ml", "cf", "ga", "work",
              "loan", "rest", "icu", "cam", "buzz", "fit", "monster", "quest", "sbs"}
_DOMAIN_IN_TEXT = re.compile(r"(?:https?://)?((?:[a-z0-9-]+\.)+[a-z]{2,})", re.IGNORECASE)


def _host(url: str) -> str:
    if url.lower().startswith("www."):
        url = "http://" + url
    try:
        return (urlsplit(url).hostname or "").lower()
    except ValueError:
        return ""


def analyze_links(links: list[dict]) -> list[dict]:
    """links: [{"href": ..., "text": ...}] (text may be empty for plain-text URLs)."""
    findings, seen_hosts = [], set()
    for link in links:
        href = link.get("href", "")
        if not href.lower().startswith(("http://", "https://", "www.")):
            continue
        host = _host(href)
        if not host:
            continue
        netloc = urlsplit(href if "://" in href else "http://" + href).netloc

        # 1. Visible text shows one domain, the real link goes elsewhere
        m = _DOMAIN_IN_TEXT.search(link.get("text", "") or "")
        if m:
            shown = m.group(1).lower()
            if registrable(shown) != registrable(decode_punycode(host)):
                findings.append(finding(
                    "phishing", "high", 25, "Link text lies about its destination",
                    f"The link shows '{shown}' but actually goes to '{host}'.",
                ))

        if host in seen_hosts:
            continue
        seen_hosts.add(host)

        if "@" in netloc:
            findings.append(finding("phishing", "high", 20, "Disguised link",
                                    f"The link '{href[:80]}' uses an '@' trick to hide its real destination."))
        try:
            ipaddress.ip_address(host.strip("[]"))
            findings.append(finding("phishing", "high", 20, "Link to a raw IP address",
                                    f"The link goes to {host}, a numeric address instead of a normal website."))
            continue
        except ValueError:
            pass
        if registrable(host) in SHORTENERS:
            findings.append(finding("phishing", "medium", 10, "Shortened link",
                                    f"'{host}' is a link shortener that hides where the link really goes."))
        if host.rsplit(".", 1)[-1] in RISKY_TLDS:
            findings.append(finding("phishing", "medium", 10, "Risky domain extension",
                                    f"'{host}' uses an extension that is very common in scams."))
        if host.count(".") >= 4:
            findings.append(finding("phishing", "low", 5, "Very long domain",
                                    f"'{host}' has many sub-parts, a trick to hide the real domain at the end."))
        findings.extend(check_domain(host, where="link"))
    return findings
