"""Look-alike domain detection: typosquatting, homoglyphs, punycode, brand abuse."""
from ..config import MAIL_DOMAIN
from . import finding

# Domains people trust and attackers love to imitate. Add your university's domain here.
PROTECTED_DOMAINS = [
    "paypal.com", "microsoft.com", "office.com", "outlook.com", "live.com", "google.com", "gmail.com",
    "apple.com", "icloud.com", "amazon.com", "netflix.com", "facebook.com", "instagram.com",
    "linkedin.com", "dropbox.com", "docusign.com", "dhl.com", "fedex.com", "ups.com",
    "laposte.fr", "ameli.fr", "impots.gouv.fr", "caf.fr", "societegenerale.fr", "bnpparibas.com",
    "creditagricole.fr", "orange.fr", "free.fr",
    MAIL_DOMAIN,
]

# Characters that look like latin letters (Cyrillic, Greek, digits...)
HOMOGLYPHS = {
    "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x", "і": "i", "ј": "j",
    "ӏ": "l", "ԁ": "d", "ɡ": "g", "ո": "n", "ս": "u", "ν": "v", "ο": "o", "α": "a", "ε": "e",
    "ı": "i", "ł": "l", "ѕ": "s", "к": "k", "м": "m", "т": "t", "в": "b", "н": "h",
    "0": "o", "1": "l", "3": "e", "5": "s", "$": "s",
}
_MULTI = [("rn", "m"), ("vv", "w")]

_TWO_PART_SUFFIXES = {"co.uk", "ac.uk", "gov.uk", "org.uk", "com.au", "co.jp", "com.br", "gouv.fr", "co.in"}


def skeleton(text: str) -> str:
    s = "".join(HOMOGLYPHS.get(c, c) for c in text.lower())
    for a, b in _MULTI:
        s = s.replace(a, b)
    return s


def levenshtein(a: str, b: str) -> int:
    if len(a) < len(b):
        a, b = b, a
    previous = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        current = [i]
        for j, cb in enumerate(b, 1):
            current.append(min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (ca != cb)))
        previous = current
    return previous[-1]


def registrable(domain: str) -> str:
    """'login.paypal.co.uk' -> 'paypal.co.uk', 'a.b.example.com' -> 'example.com'."""
    labels = domain.strip(".").split(".")
    if len(labels) >= 3 and ".".join(labels[-2:]) in _TWO_PART_SUFFIXES:
        return ".".join(labels[-3:])
    return ".".join(labels[-2:])


def _name(domain: str) -> str:
    return registrable(domain).split(".")[0]


def decode_punycode(domain: str) -> str:
    try:
        return domain.encode("ascii").decode("idna")
    except (UnicodeError, ValueError):
        return domain


def domain_of(address: str) -> str:
    return address.rsplit("@", 1)[-1].strip().strip(">").lower() if address else ""


def is_trusted(domain: str) -> bool:
    return any(domain == p or domain.endswith("." + p) for p in PROTECTED_DOMAINS)


def check_domain(domain: str, where: str = "sender") -> list[dict]:
    """Return at most one finding describing why `domain` imitates a trusted domain."""
    domain = (domain or "").lower().strip(".")
    if not domain or "." not in domain:
        return []
    findings = []

    if any(label.startswith("xn--") for label in domain.split(".")):
        decoded = decode_punycode(domain)
        findings.append(finding(
            "lookalike", "medium", 15, "Encoded (punycode) domain",
            f"The {where} domain '{domain}' is an encoded international name that displays as '{decoded}'. "
            "Attackers use this to show letters from other alphabets that look identical to normal ones.",
        ))
        domain = decoded

    if is_trusted(domain):
        return findings

    non_ascii = any(ord(c) > 127 for c in domain)
    reg, name = registrable(domain), _name(domain)

    for protected in PROTECTED_DOMAINS:
        p_name = _name(protected)
        if reg == protected:
            continue
        if skeleton(reg) == skeleton(protected) or (len(p_name) >= 4 and skeleton(name) == skeleton(p_name) and name != p_name):
            kind = "letters from another alphabet" if non_ascii else "swapped characters (like 1 for l or 0 for o)"
            return findings + [finding(
                "lookalike", "high", 35, f"Imitates {protected}",
                f"The {where} domain '{domain}' uses {kind} to look like '{protected}'.",
            )]
        if name == p_name:
            return findings + [finding(
                "lookalike", "high", 30, f"Fake extension of {protected}",
                f"The {where} domain '{domain}' has the same name as '{protected}' but a different ending.",
            )]
        dist = levenshtein(name, p_name)
        if (dist == 1 and len(p_name) >= 6) or (dist == 2 and len(p_name) >= 9):
            return findings + [finding(
                "lookalike", "high", 30, f"Typo of {protected}",
                f"The {where} domain '{domain}' is only {dist} letter(s) different from '{protected}' (typosquatting).",
            )]
        labels = domain.split(".")
        if len(p_name) >= 5 and (p_name in labels[:-2] or (p_name in skeleton(name) and name != p_name)):
            return findings + [finding(
                "lookalike", "medium", 20, f"Uses the brand name '{p_name}'",
                f"The {where} domain '{domain}' contains '{p_name}' but is not owned by '{protected}'.",
            )]

    if non_ascii:
        findings.append(finding(
            "lookalike", "medium", 15, "Unusual characters in domain",
            f"The {where} domain '{domain}' contains non-latin characters that can hide a fake address.",
        ))
    return findings
