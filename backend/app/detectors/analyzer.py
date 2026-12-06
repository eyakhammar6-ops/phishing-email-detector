"""Runs every detector on a message and combines the results into a risk score."""
from ..config import DANGEROUS_THRESHOLD, SUSPICIOUS_THRESHOLD
from . import finding
from .content import analyze_attachments, analyze_content
from .headers import analyze_headers
from .html_tools import find_urls, parse_html
from .injection import analyze_injection
from .lookalike import check_domain, domain_of
from .ml_model import classify
from .tracking import analyze_tracking
from .urls import RISKY_TLDS, analyze_links

_SEVERITY_ORDER = {"high": 0, "medium": 1, "low": 2}


def analyze_message(
    *,
    from_name: str,
    from_address: str,
    reply_to: str | None,
    subject: str,
    body_text: str,
    body_html: str | None,
    headers: dict | None = None,
    attachments: list[str] | None = None,
    is_external: bool = True,
    internal_names: dict[str, str] | None = None,
) -> dict:
    parsed = parse_html(body_html)
    visible = parsed.visible_text or body_text or ""
    text_for_checks = visible if not body_text else f"{body_text}\n{parsed.visible_text}"

    findings: list[dict] = []
    if is_external:
        sender_domain = domain_of(from_address)
        findings += check_domain(sender_domain, where="sender")
        if sender_domain.rsplit(".", 1)[-1] in RISKY_TLDS:
            findings.append(finding("spam", "medium", 10, "Risky sender domain extension",
                                    f"The sender domain '{sender_domain}' uses an extension that is very common in scams."))
        if reply_to:
            findings += check_domain(domain_of(reply_to), where="reply-to")
    findings += analyze_headers(from_name, from_address, reply_to, headers or {}, is_external, internal_names or {})

    links = list(parsed.links) + [{"href": u, "text": ""} for u in find_urls(body_text)]
    findings += analyze_links(links)
    findings += analyze_content(subject, text_for_checks)
    findings += analyze_attachments(attachments or [])
    findings += analyze_injection(subject, text_for_checks, parsed.hidden_text)

    tracking_findings, tracking_info = analyze_tracking(parsed)
    findings += tracking_findings

    ml_findings, ml_info = classify(subject, text_for_checks)
    findings += ml_findings

    # The same finding title can appear twice (e.g. several bad links): count it once
    unique, seen = [], set()
    for f in findings:
        key = (f["category"], f["title"])
        if key not in seen:
            seen.add(key)
            unique.append(f)
    unique.sort(key=lambda f: (_SEVERITY_ORDER.get(f["severity"], 3), -f["points"]))

    score = min(100, sum(f["points"] for f in unique))
    verdict = "dangerous" if score >= DANGEROUS_THRESHOLD else "suspicious" if score >= SUSPICIOUS_THRESHOLD else "safe"
    categories = sorted({f["category"] for f in unique})

    return {
        "risk_score": score,
        "verdict": verdict,
        "categories": categories,
        "findings": unique,
        "tracking": tracking_info,
        "ml": ml_info,
        "links": [l["href"] for l in links][:50],
        "visible_text": visible[:20_000],
        "has_hidden_text": bool(parsed.hidden_text),
    }
