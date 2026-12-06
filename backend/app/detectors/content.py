"""Text content checks for phishing, BEC, spam and dangerous attachments (English + French)."""
import re

from . import finding

# (category, severity, points, title, explanation, phrases)
RULES = [
    ("phishing", "medium", 10, "Pressure and urgency",
     "Scammers rush you so you don't take time to think.",
     ["urgent", "immediately", "within 24 hours", "within 48 hours", "account will be suspended",
      "account has been suspended", "act now", "final notice", "last warning", "expires today",
      "action required", "immédiatement", "sous 24 heures", "sous 24h", "dernier avertissement",
      "sera suspendu", "a été suspendu", "action requise", "expire aujourd'hui"]),
    ("phishing", "high", 15, "Asks for your login or personal data",
     "Real companies never ask you to confirm your password or card details by email.",
     ["verify your account", "confirm your password", "confirm your identity", "login details",
      "update your payment", "enter your password", "your password", "card number", "security code",
      "vérifiez votre compte", "confirmez votre mot de passe", "votre mot de passe", "identifiants",
      "confirmez votre identité", "numéro de carte", "mettre à jour vos informations"]),
    ("bec", "high", 20, "Money transfer or gift card request",
     "Requests to pay, buy gift cards or change bank details are the heart of BEC fraud.",
     ["wire transfer", "bank transfer", "gift card", "gift cards", "new bank details", "change of bank",
      "updated bank details", "iban", "payment details have changed", "urgent payment", "itunes cards",
      "virement", "carte cadeau", "cartes cadeaux", "nouvelles coordonnées bancaires", "nouveau rib",
      "changement de rib", "paiement urgent"]),
    ("bec", "medium", 15, "Secrecy or unusual personal request",
     "Fraudsters pretending to be a boss ask you to keep things secret or do a 'quick favor'.",
     ["keep this confidential", "keep this between us", "don't tell", "do not tell", "between us",
      "are you at your desk", "are you available", "quick favor", "quick favour", "i'm in a meeting",
      "i am in a meeting", "can't talk now", "reste confidentiel", "entre nous", "êtes-vous disponible",
      "es-tu disponible", "petit service", "je suis en réunion"]),
    ("spam", "medium", 12, "Typical spam wording",
     "Prizes, free offers and 'click here' are classic spam and scam bait.",
     ["you have won", "you've won", "winner", "congratulations", "free money", "click here",
      "100% free", "limited time offer", "lottery", "claim your prize", "risk-free", "make money fast",
      "vous avez gagné", "félicitations", "gratuit", "cliquez ici", "offre limitée", "gagnant"]),
    ("spam", "medium", 10, "Crypto or investment bait",
     "Promises of easy money with crypto or investments are almost always scams.",
     ["bitcoin", "crypto", "double your money", "guaranteed return", "investment opportunity",
      "doublez votre argent", "rendement garanti"]),
]

DANGEROUS_EXTENSIONS = {"exe", "scr", "js", "jse", "vbs", "vbe", "bat", "cmd", "com", "pif", "msi", "iso",
                        "img", "lnk", "hta", "html", "htm", "docm", "xlsm", "pptm", "jar", "ps1", "wsf"}


def _contains(text: str, phrase: str) -> bool:
    return re.search(r"(?<!\w)" + re.escape(phrase) + r"(?!\w)", text) is not None


def analyze_content(subject: str, text: str) -> list[dict]:
    full = f"{subject}\n{text}".lower()
    findings, matched = [], set()
    for category, severity, points, title, explanation, phrases in RULES:
        hits = [p for p in phrases if _contains(full, p)]
        if hits:
            matched.add(title)
            quoted = ", ".join(f"'{h}'" for h in hits[:4])
            findings.append(finding(category, severity, points, title, f"{explanation} Found: {quoted}."))

    if "Money transfer or gift card request" in matched and "Secrecy or unusual personal request" in matched:
        findings.append(finding(
            "bec", "high", 20, "Classic CEO fraud pattern",
            "Money request + secrecy/urgency is the exact pattern of Business Email Compromise. "
            "Call the person on a known phone number before doing anything.",
        ))

    letters = [c for c in subject if c.isalpha()]
    if (len(letters) >= 10 and sum(c.isupper() for c in letters) / len(letters) > 0.7) or full.count("!") >= 5:
        findings.append(finding("spam", "low", 5, "Shouting style",
                                "Lots of capital letters or exclamation marks is typical of spam."))
    return findings


def analyze_attachments(names: list[str]) -> list[dict]:
    findings = []
    for name in names or []:
        parts = name.lower().rsplit(".", 2)
        ext = parts[-1] if len(parts) > 1 else ""
        if len(parts) == 3 and ext in DANGEROUS_EXTENSIONS and parts[1] in {"pdf", "doc", "docx", "xls", "xlsx", "jpg", "png", "txt"}:
            findings.append(finding("malware", "high", 40, "Disguised dangerous attachment",
                                    f"'{name}' pretends to be a .{parts[1]} file but is really a .{ext} program."))
        elif ext in DANGEROUS_EXTENSIONS:
            findings.append(finding("malware", "high", 30, "Dangerous attachment",
                                    f"'{name}' is a file type that can run code on your computer. Don't open it."))
    return findings
