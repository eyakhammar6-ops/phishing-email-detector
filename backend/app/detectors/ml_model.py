"""Trained text classifier (ml/train_evaluate.py). If the model file is absent, it is skipped."""
import logging
import re

from ..config import CLASSIFIER_PATH
from . import finding

log = logging.getLogger(__name__)
SAFE_LABELS = {"ham", "safe", "legit", "legitimate", "0"}
_cache: dict = {"mtime": None, "model": None}


def _load():
    """Loads the model once, and again if the file is (re)trained while the app runs."""
    if not CLASSIFIER_PATH.exists():
        return None
    mtime = CLASSIFIER_PATH.stat().st_mtime
    if _cache["mtime"] != mtime:
        try:
            import joblib  # installed with scikit-learn
            _cache["model"] = joblib.load(CLASSIFIER_PATH)
        except Exception as exc:
            log.warning("Could not load classifier %s: %s", CLASSIFIER_PATH, exc)
            _cache["model"] = None
        _cache["mtime"] = mtime
    return _cache["model"]


_EN = {"the", "and", "you", "your", "to", "of", "is", "for", "this", "that", "with", "are", "we", "please", "have"}
_OTHER = {  # French, plus a few very common words of other languages
    "le", "la", "les", "des", "est", "vous", "pour", "et", "une", "dans", "que", "pas", "avec", "sur", "votre",
    "nous", "bonjour", "merci", "du", "au", "der", "die", "und", "nie", "jest", "się", "na",
}


def is_english(text: str) -> bool:
    """The model was trained on English corpora only: don't apply it to other languages."""
    words = re.findall(r"[a-zà-ÿąćęłńóśźż']+", text.lower())[:400]
    en = sum(w in _EN for w in words)
    other = sum(w in _OTHER for w in words)
    return en >= 2 and en > other


def classify(subject: str, text: str) -> tuple[list[dict], dict | None]:
    model = _load()
    if model is None:
        return [], None
    if not is_english(f"{subject}\n{text}"):
        return [], {"label": "not applied", "confidence": 0.0, "reason": "text is not in English"}
    probabilities = model.predict_proba([f"{subject}\n{text}"])[0]
    best = int(probabilities.argmax())
    label, confidence = str(model.classes_[best]), float(probabilities[best])
    info = {"label": label, "confidence": round(confidence, 3)}
    if label.lower() in SAFE_LABELS or confidence < 0.5:
        return [], info
    category = label.lower() if label.lower() in {"phishing", "spam", "bec"} else "phishing"
    return [finding(
        category, "high" if confidence >= 0.8 else "medium", round(confidence * 40),
        f"AI model: looks like {label}",
        f"The trained classifier thinks this is {label} with {confidence:.0%} confidence.",
    )], info
