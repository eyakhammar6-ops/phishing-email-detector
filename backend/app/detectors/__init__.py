"""Threat detectors. Each detector returns a list of findings (plain dicts):

    {"category": "phishing", "severity": "high", "points": 20,
     "title": "Short title", "detail": "Explanation a normal user understands"}

The analyzer adds up the points into a 0-100 risk score.
"""


def finding(category: str, severity: str, points: int, title: str, detail: str) -> dict:
    return {"category": category, "severity": severity, "points": points, "title": title, "detail": detail}
