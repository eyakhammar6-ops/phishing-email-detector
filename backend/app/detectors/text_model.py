"""Text normalisation + model wrapper shared by training (ml/train_evaluate.py) and the app.

Using the exact same clean_text() at training and prediction time avoids "train/serve skew".
"""
import html
import re

import numpy as np

URL_RE = re.compile(r"(https?://\S+|www\.\S+)", re.I)
EMAIL_RE = re.compile(r"\b[\w.+-]+@[\w-]+\.[\w.-]+\b")
NUM_RE = re.compile(r"\b\d[\d.,:/-]*\b")
TAG_RE = re.compile(r"<[^>]+>")
STYLE_RE = re.compile(r"<(script|style)[^>]*>.*?</\1>", re.I | re.S)
SPACE_RE = re.compile(r"\s+")


def clean_text(text: str) -> str:
    text = str(text or "")
    text = STYLE_RE.sub(" ", text)          # drop <script>/<style> blocks
    text = TAG_RE.sub(" ", text)            # remove HTML tags
    text = html.unescape(text)              # &amp; -> &
    text = URL_RE.sub(" urltoken ", text)   # every link becomes the same token
    text = EMAIL_RE.sub(" emailtoken ", text)
    text = NUM_RE.sub(" numtoken ", text)
    text = text.lower()
    return SPACE_RE.sub(" ", text).strip()


class PhishGuardTextModel:
    """Receives raw text, applies clean_text(), then the TF-IDF + logistic regression pipeline."""

    def __init__(self, pipeline, labels: dict):
        self.pipeline = pipeline
        self.classes_ = np.array([labels[c] for c in pipeline.classes_])

    def predict_proba(self, texts):
        return self.pipeline.predict_proba([clean_text(t) for t in texts])
