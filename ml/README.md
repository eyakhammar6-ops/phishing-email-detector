# Training the text classifier

The app works without a trained model (rule-based detectors only). Training one adds an
"AI model" finding to each scan of an English e-mail.

## 1. Datasets (not included in this repository)

Put the files in `ml/data/` (or set the `DATA_DIR` environment variable):

| File | Source | Role |
|---|---|---|
| `CEAS_08.csv`, `Enron.csv`, `Nazario.csv` | Kaggle "Phishing Email Dataset" (Al-Subaiey et al., 2024) | training |
| `PhishPLENS.zip` | PhishPLENS, Zenodo, doi:10.5281/zenodo.23579138 (CC BY 4.0) | optional external test |
| `sicurre_synthetic_fr.csv` | Sicurre synthetic French e-mails, Hugging Face (CC BY 4.0) | optional French test |

These files contain real malicious e-mails: never open their links or attachments, and read them
with Python in isolated mode (`python -I`).

## 2. Train and evaluate

```
backend\.venv\Scripts\python.exe -m pip install -r ml\requirements.txt
backend\.venv\Scripts\python.exe -I ml\train_evaluate.py
```

- Cleaning: broken rows removed, HTML stripped, links / e-mail addresses / numbers replaced by
  tokens, lowercase, texts shorter than 20 characters removed, duplicates removed across sources.
- Model: TF-IDF (single words, 50,000 words) + logistic regression, compared with Naive Bayes.
- Evaluation: 80/20 split, cross-corpus tests and external tests.
- Outputs: `backend/models/classifier.joblib` (picked up by the app without restarting),
  `ml/results/metrics.json` and `ml/results/figures/`.

## 3. Results obtained in the project

| Test | Accuracy | Recall | False alarms |
|---|---|---|---|
| Random 80/20 split | 98.8 % | 99.0 % | 1.5 % |
| Naive Bayes (same split) | 97.6 % | 96.6 % | 1.4 % |
| CEAS_08 → Enron | 78.1 % | 64.1 % | 8.5 % |
| Enron → CEAS_08 | 77.6 % | 99.5 % | 42.9 % |
| CEAS_08 + Enron → Nazario | – | 51.2 % | – |
| PhishPLENS (English) | 70.7 % | 70.7 % | 29.3 % |
| Sicurre (French) | 79.2 % | 100 % | 100 % |

The model is excellent on data similar to its training set but generalizes poorly to new sources,
and it does not understand French. The app therefore applies it only to English e-mails and keeps
the rule-based detectors as the main defence.
