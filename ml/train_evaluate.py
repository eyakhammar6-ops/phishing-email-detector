"""PhishGuard - data cleaning, training and evaluation of the text classifier.

Pipeline:
  1. load CEAS_08, Enron (Enron-Spam) and Nazario (Kaggle "Phishing Email Dataset")
  2. clean: drop broken rows, keep 0/1 labels, merge subject + body, strip HTML, replace URLs / emails /
     numbers by tokens, lowercase, remove too-short texts, remove duplicates (inside and across sources)
  3. TF-IDF (single words) + Logistic Regression, compared with Multinomial Naive Bayes
  4. evaluate: stratified 80/20 split, cross-source tests (train on one corpus, test on another),
     external tests on PhishPLENS (recent, real .eml) and Sicurre (French) when available
  5. save the model to backend/models/classifier.joblib, metrics and figures to ml/results/

Datasets are NOT included in this repository (size and licences), see ml/README.md.
Put them in ml/data/ (or set DATA_DIR), then run in isolated mode, datasets are untrusted:
    backend\\.venv\\Scripts\\python.exe -I ml\\train_evaluate.py
"""
import email
import email.policy
import json
import os
import sys
import time
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))  # shared cleaning code, so the saved model loads in the app
from app.detectors.text_model import PhishGuardTextModel, clean_text  # noqa: E402

import joblib  # noqa: E402
import matplotlib  # noqa: E402

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
from sklearn.feature_extraction.text import TfidfVectorizer  # noqa: E402
from sklearn.linear_model import LogisticRegression  # noqa: E402
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score, precision_score,  # noqa: E402
                             recall_score, roc_auc_score)
from sklearn.model_selection import train_test_split  # noqa: E402
from sklearn.naive_bayes import MultinomialNB  # noqa: E402
from sklearn.pipeline import Pipeline  # noqa: E402

DATA = Path(os.getenv("DATA_DIR", ROOT / "ml" / "data"))
RESULTS = ROOT / "ml" / "results"
FIGURES = RESULTS / "figures"
MODEL_OUT = ROOT / "backend" / "models" / "classifier.joblib"
SEED = 42
LABELS = {0: "safe", 1: "malicious"}
SOURCES = ("CEAS_08", "Enron", "Nazario")

FIGURES.mkdir(parents=True, exist_ok=True)
MODEL_OUT.parent.mkdir(parents=True, exist_ok=True)
missing = [s for s in SOURCES if not (DATA / f"{s}.csv").exists()]
if missing:
    sys.exit(f"Missing datasets in {DATA}: {', '.join(m + '.csv' for m in missing)} (see ml/README.md)")


# ----------------------------------------------------------------------------------------------
# 1-2. Loading and cleaning
# ----------------------------------------------------------------------------------------------
def load_source(name: str):
    df = pd.read_csv(DATA / f"{name}.csv")
    raw = len(df)
    df["label"] = pd.to_numeric(df["label"], errors="coerce")
    df = df[df["label"].isin([0, 1])].copy()   # drops broken rows (text in the label column)
    df["label"] = df["label"].astype(int)
    df["text"] = df["subject"].fillna("").astype(str) + " \n " + df["body"].fillna("").astype(str)
    df["source"] = name
    return df[["text", "label", "source"]], {"raw": raw, "valid_label": len(df)}


def clean_frame(df: pd.DataFrame, min_chars: int = 20):
    n0 = len(df)
    df = df.copy()
    df["clean"] = df["text"].map(clean_text).str.slice(0, 5000)  # first 5,000 characters are enough
    df = df[df["clean"].str.len() >= min_chars]
    n_short = n0 - len(df)
    before = len(df)
    df = df.drop_duplicates(subset=["clean", "label"])            # duplicates with the same label
    n_dup = before - len(df)
    conflict = df.duplicated(subset=["clean"], keep=False)       # same text, two labels: ambiguous
    n_conflict = int(conflict.sum())
    df = df[~conflict]
    return df, {"too_short": n_short, "duplicates": n_dup, "label_conflicts": n_conflict}


t0 = time.time()
frames, report_stats = [], {}
for name in SOURCES:
    df, st = load_source(name)
    frames.append(df)
    report_stats[name] = st
data, clean_stats = clean_frame(pd.concat(frames, ignore_index=True))
for name in SOURCES:
    part = data[data.source == name]
    report_stats[name].update({"after_cleaning": len(part), "safe": int((part.label == 0).sum()),
                               "malicious": int((part.label == 1).sum())})
print("cleaning:", clean_stats, "| sources:", report_stats)


# ----------------------------------------------------------------------------------------------
# 3. Models
# ----------------------------------------------------------------------------------------------
def make_tfidf():
    # Single words (unigrams): word pairs needed more RAM than an 8 GB laptop has
    return TfidfVectorizer(ngram_range=(1, 1), min_df=3, max_df=0.95, sublinear_tf=True,
                           max_features=50_000, strip_accents="unicode", dtype=np.float32)


def make_lr():
    return Pipeline([("tfidf", make_tfidf()),
                     ("clf", LogisticRegression(C=4.0, max_iter=3000, class_weight="balanced", solver="liblinear"))])


def make_nb():
    return Pipeline([("tfidf", make_tfidf()), ("clf", MultinomialNB(alpha=0.1))])


def scores(y_true, y_pred, y_prob=None) -> dict:
    out = {"n": int(len(y_true)),
           "accuracy": accuracy_score(y_true, y_pred),
           "precision": precision_score(y_true, y_pred, zero_division=0),
           "recall": recall_score(y_true, y_pred, zero_division=0),
           "f1": f1_score(y_true, y_pred, zero_division=0)}
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    out.update({"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp),
                "false_positive_rate": fp / (fp + tn) if (fp + tn) else None})
    if y_prob is not None and len(set(y_true)) == 2:
        out["roc_auc"] = roc_auc_score(y_true, y_prob)
    return {k: (round(float(v), 4) if isinstance(v, float) else v) for k, v in out.items()}


# 4a. In-distribution: stratified 80/20 split (stratified on source + label)
strata = data["source"] + "_" + data["label"].astype(str)
X_tr, X_te, y_tr, y_te, s_tr, s_te = train_test_split(
    data["clean"], data["label"], data["source"], test_size=0.2, random_state=SEED, stratify=strata)

results = {"cleaning": clean_stats, "sources": report_stats, "split": {"train": len(X_tr), "test": len(X_te)}}
models = {"logreg": make_lr(), "naive_bayes": make_nb()}
for key, model in models.items():
    t = time.time()
    model.fit(X_tr, y_tr)
    prob = model.predict_proba(X_te)[:, 1]
    pred = (prob >= 0.5).astype(int)
    results[f"holdout_{key}"] = scores(y_te.values, pred, prob)
    results[f"holdout_{key}"]["train_seconds"] = round(time.time() - t, 1)
    results[f"holdout_{key}_per_source"] = {
        s: scores(y_te[s_te == s].values, pred[(s_te == s).values]) for s in sorted(s_te.unique())}
    print(key, results[f"holdout_{key}"])

cm = confusion_matrix(y_te, models["logreg"].predict(X_te), labels=[0, 1])

# 4b. Cross-source: train on one two-class corpus, test on the other
cross = {}
for train_src, test_src in (("CEAS_08", "Enron"), ("Enron", "CEAS_08")):
    tr, te = data[data.source == train_src], data[data.source == test_src]
    m = make_lr().fit(tr["clean"], tr["label"])
    p = m.predict_proba(te["clean"])[:, 1]
    cross[f"{train_src} -> {test_src}"] = scores(te["label"].values, (p >= 0.5).astype(int), p)
tr, naz = data[data.source != "Nazario"], data[data.source == "Nazario"]
m = make_lr().fit(tr["clean"], tr["label"])
cross["CEAS_08+Enron -> Nazario (recall only)"] = scores(naz["label"].values, m.predict(naz["clean"]))
results["cross_source"] = cross
print("cross-source:", {k: (v["accuracy"], v["recall"]) for k, v in cross.items()})

# Final model: trained on ALL cleaned data (used by the app)
final = make_lr().fit(data["clean"], data["label"])


# 4c. External tests (never used for training), only if the files are present
def eml_text(raw: bytes) -> str:
    msg = email.message_from_bytes(raw, policy=email.policy.default)
    part = msg.get_body(preferencelist=("plain", "html"))
    try:
        body = part.get_content() if part else ""
    except (LookupError, UnicodeDecodeError, AssertionError):
        body = ""
    return f"{msg.get('Subject', '')} \n {body}"


external = {}
phishplens = DATA / "PhishPLENS.zip"
if phishplens.exists():
    z = zipfile.ZipFile(phishplens)
    paths = {n.split("/")[0] + "/" + n.split("/")[-1]: n for n in z.namelist() if n.endswith(".eml")}
    lab = pd.read_csv(z.open("university/labels_university.csv"))
    lab["text"] = [eml_text(z.read(paths[f"university/{f}"])) if f"university/{f}" in paths else "" for f in lab["file"]]
    lab["y"] = (lab["classification"] != "ham").astype(int)
    english = lab[lab["language"].astype(str).str.lower().str.startswith("en")]
    for subset, frame in (("all languages", lab), ("English only", english)):
        frame = frame[frame["text"].str.len() > 0]
        p = final.predict_proba(frame["text"].map(clean_text))[:, 1]
        external[f"PhishPLENS university ({subset})"] = scores(frame["y"].values, (p >= 0.5).astype(int), p)

sicurre = DATA / "sicurre_synthetic_fr.csv"
if sicurre.exists():
    fr = pd.read_csv(sicurre)
    fr["y"] = (fr["label"] != "legitimate").astype(int)
    p = final.predict_proba(fr["text"].map(clean_text))[:, 1]
    external["Sicurre (French, synthetic)"] = scores(fr["y"].values, (p >= 0.5).astype(int), p)
results["external"] = external
print("external:", {k: (v["accuracy"], v["recall"], v.get("false_positive_rate")) for k, v in external.items()})

# Most informative words of the final model
vec, clf = final.named_steps["tfidf"], final.named_steps["clf"]
names = np.array(vec.get_feature_names_out())
coefs = clf.coef_[0]
top_bad = [(names[i], round(float(coefs[i]), 3)) for i in np.argsort(coefs)[-15:][::-1]]
top_good = [(names[i], round(float(coefs[i]), 3)) for i in np.argsort(coefs)[:15]]
results["top_features"] = {"malicious": top_bad, "safe": top_good, "vocabulary_size": int(len(names))}

joblib.dump(PhishGuardTextModel(final, LABELS), MODEL_OUT)
results["total_seconds"] = round(time.time() - t0, 1)
(RESULTS / "metrics.json").write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")

# ----------------------------------------------------------------------------------------------
# 5. Figures
# ----------------------------------------------------------------------------------------------
plt.rcParams.update({"font.size": 11, "axes.spines.top": False, "axes.spines.right": False})
BLUE, RED, GREY = "#4f46e5", "#dc2626", "#94a3b8"

fig, ax = plt.subplots(figsize=(7, 3.6))
x = np.arange(len(SOURCES))
safe = [report_stats[s]["safe"] for s in SOURCES]
bad = [report_stats[s]["malicious"] for s in SOURCES]
ax.bar(x - 0.2, safe, 0.4, label="Legitimate", color=BLUE)
ax.bar(x + 0.2, bad, 0.4, label="Malicious (spam / phishing)", color=RED)
ax.set_xticks(x, SOURCES)
ax.set_ylabel("E-mails after cleaning")
ax.legend(frameon=False)
fig.tight_layout()
fig.savefig(FIGURES / "dataset.png", dpi=200)
plt.close(fig)

fig, ax = plt.subplots(figsize=(4.4, 3.8))
ax.imshow(cm, cmap="Blues")
for (i, j), v in np.ndenumerate(cm):
    ax.text(j, i, f"{v:,}", ha="center", va="center", color="white" if v > cm.max() / 2 else "black", fontsize=12)
ax.set_xticks([0, 1], ["Legitimate", "Malicious"])
ax.set_yticks([0, 1], ["Legitimate", "Malicious"])
ax.set_xlabel("Predicted")
ax.set_ylabel("Actual")
fig.tight_layout()
fig.savefig(FIGURES / "confusion.png", dpi=200)
plt.close(fig)

fig, axes = plt.subplots(1, 2, figsize=(9, 4.2))
for ax, (title, feats, col) in zip(axes, (("Malicious clues", top_bad[:12], RED), ("Legitimate clues", top_good[:12], BLUE))):
    ax.barh([w for w, _ in feats][::-1], [abs(v) for _, v in feats][::-1], color=col)
    ax.set_title(title)
    ax.set_xlabel("|weight| in the logistic regression")
fig.tight_layout()
fig.savefig(FIGURES / "features.png", dpi=200)
plt.close(fig)

print(f"done in {results['total_seconds']} s -> {MODEL_OUT}")
