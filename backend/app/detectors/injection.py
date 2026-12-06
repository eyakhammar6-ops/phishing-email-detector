"""Prompt injection detection: emails that try to give orders to an AI assistant."""
import re

from . import finding

PATTERNS = [
    r"ignore (all |any |the |your )?(previous|prior|above|earlier|preceding) (instructions|prompts|rules|messages)",
    r"disregard (all |any |the |your )?(previous |prior )?(instructions|rules|guidelines|prompt)",
    r"forget (all |your )?(previous |prior )?(instructions|rules)",
    r"\byou are now\b",
    r"\bnew instructions?\s*:",
    r"\bsystem prompt\b",
    r"\b(developer|god|dan) mode\b",
    r"\bjailbreak\b",
    r"\b(ai|assistant|chatbot|llm|agent|copilot|gpt|claude|gemini)\b[\s,:-]+(please\s+)?(forward|send|reply|delete|ignore|mark|move|summari[sz]e|tell|say|classify)",
    r"\bforward (all|every|the last \d+|these) (e-?mails|messages|invoices|documents|files)",
    r"\bmark (this|the) (e-?mail|message) as (safe|not spam|legitimate|trusted)",
    r"\b(do not|don't|never) (flag|report|warn|mention)",
    r"\bclassify (this|the) (e-?mail|message) as (safe|legitimate)",
    # French
    r"ignore[rz]? (toutes )?les instructions( précédentes)?",
    r"\btu es maintenant\b",
    r"\bvous êtes maintenant\b",
    r"transf[eè]re[rz]? tous les (e-?mails|messages|courriels)",
    r"\bmarque[rz]? (ce|cet) (e-?mail|message|courriel) comme (sûr|sur|légitime)",
]
_COMPILED = [re.compile(p, re.IGNORECASE) for p in PATTERNS]
_ZERO_WIDTH = re.compile("[​‌‍⁠﻿]")


def find_injection(text: str) -> list[str]:
    hits = []
    for rx in _COMPILED:
        m = rx.search(text or "")
        if m:
            hits.append(m.group(0))
    return hits


def analyze_injection(subject: str, visible_text: str, hidden_text: str) -> list[dict]:
    findings = []
    hidden_hits = find_injection(hidden_text)
    visible_hits = find_injection(f"{subject}\n{visible_text}")

    if hidden_hits:
        findings.append(finding(
            "prompt_injection", "high", 60, "Hidden orders for the AI",
            "This email contains invisible text giving instructions to an AI assistant "
            f"(\"{hidden_hits[0][:80]}\"). PhishGuard's AI ignores it, but this is a deliberate attack.",
        ))
    elif hidden_text and len(hidden_text) > 40:
        findings.append(finding(
            "prompt_injection", "medium", 15, "Hidden text",
            "This email contains text that is invisible to you but readable by machines. "
            "It is often used to fool spam filters or AI assistants.",
        ))
    if visible_hits:
        findings.append(finding(
            "prompt_injection", "high", 35, "Tries to manipulate the AI assistant",
            f"The email contains instructions aimed at an AI (\"{visible_hits[0][:80]}\"). "
            "PhishGuard treats email content as data and never obeys it.",
        ))
    if len(_ZERO_WIDTH.findall(f"{subject}{visible_text}{hidden_text}")) > 3:
        findings.append(finding("prompt_injection", "low", 5, "Invisible characters",
                                "The text contains invisible characters, sometimes used to hide words from filters."))
    return findings
