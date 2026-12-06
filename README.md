# PhishGuard Mail

An email application with an AI security assistant. Every incoming e-mail is scanned and explained in
plain language. PhishGuard detects **phishing, business email compromise (BEC / CEO fraud), spam,
look-alike domains, prompt injection and tracking pixels**.

University project. Free and local: Python + FastAPI, SQLite, React + Tailwind, scikit-learn,
optional local LLM with Ollama.

![Reading a phishing e-mail](docs/screenshots/mail-light.png)

| Security dashboard (dark mode) | AI assistant |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Assistant](docs/screenshots/mail-dark-assistant.png) |

## Features

- **Modern interface**: light / dark / automatic theme, French / English, responsive (phone and desktop),
  collapsible sidebar, security dashboard, risk gauge, new-mail notifications, keyboard shortcuts (`?`).
- **Full mailbox**: accounts, inbox, suspicious folder, sent, trash, search, compose.
- **Security scan of every e-mail**, with a 0–100 risk score and an explanation for each finding:
  - SPF / DKIM / DMARC failures, Reply-To tricks, colleague impersonation (BEC)
  - look-alike domains: typosquatting, homoglyphs (Cyrillic letters), punycode, combosquatting
  - deceptive links (shown text ≠ real destination), IP links, shorteners, risky extensions
  - phishing / BEC / spam wording in English and French, dangerous attachments (`.pdf.exe`…)
  - prompt injection aimed at AI assistants, hidden text, invisible characters
  - tracking pixels
  - a trained **TF-IDF + logistic regression** model (English e-mails)
- **Safe display**: sandboxed HTML without scripts, no remote images are ever loaded, link clicks show
  the real destination instead of opening it.
- **AI assistant**: explains e-mails, answers security questions, creates reminders
  ("remind me to… tomorrow" / "rappelle-moi de…"), drafts replies, auto-reply. It treats e-mail
  content as untrusted data and can never send anything by itself.
- **Real e-mail reception** through CloudMailin (free address) or your own domain, via an isolated
  inbound server that is the only part exposed to the internet.

## How it works

```
New message
  ├─ rule-based detectors (headers, domains, links, content, attachments, injection, tracking)
  ├─ TF-IDF + logistic regression model (English only)
  └─ risk score 0-100 → safe (Inbox) or suspicious / dangerous (Suspicious folder)
                       └─ the assistant (local LLM or rule-based fallback) explains the findings
```

## Installation

Requirements: **Python 3.11+** and **Node.js 20+**. Optional: `cloudflared` (real e-mail reception),
Ollama (full AI assistant).

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe seed.py --reset
```

```powershell
cd frontend
npm install
```

Copy `backend/.env.example` to `backend/.env` and fill it in if you want to receive real e-mail.

## Running

Right-click `start-phishguard.ps1` → **Run with PowerShell**. It opens the backend (8000), the
inbound server (8001), the frontend (5173) and the tunnel, then the app at http://localhost:5173.

Manual alternative (one PowerShell window each):

```powershell
cd backend; .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
cd backend; .\.venv\Scripts\python.exe -m uvicorn app.inbound_server:app --port 8001
cd frontend; npm run dev
```

Demo accounts are created by `backend/seed.py` (see its docstring). Forgot a password?
`cd backend; .\.venv\Scripts\python.exe reset_password.py <username>`

### AI assistant (optional)

Install Ollama (https://ollama.com), run `ollama pull qwen2.5:3b`, restart the backend. Without it,
the assistant answers from the scanner's results.

### Real e-mail

- Without a domain: [docs/CLOUDMAILIN_SETUP.md](docs/CLOUDMAILIN_SETUP.md)
- With your own domain: [docs/OWN_EMAIL_SETUP.md](docs/OWN_EMAIL_SETUP.md)

## Machine learning

`ml/train_evaluate.py` cleans the datasets, trains TF-IDF + logistic regression (compared with Naive
Bayes) and evaluates it on a random split, across corpora and on recent / French e-mails.
Datasets are not included: see [ml/README.md](ml/README.md), which also lists the results.
Main finding: 98.8 % accuracy on a random split, but only 70.7 % on recent real e-mails, so the model is
one detector among others.

## Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest
```

## Project structure

```
backend/app/            FastAPI API, assistant (llm.py), inbound server, Gmail connector
backend/app/detectors/  all detectors and the analyzer
backend/tests/          automated tests
frontend/src/           React interface
ml/                     data cleaning, training and evaluation
cloudflare/             Email Worker for the own-domain option
docs/                   setup guides
```

## Troubleshooting

| Problem | Fix |
|---|---|
| "Request failed (500)" | The backend isn't running: start it (port 8000). |
| "address already in use" | The app is already running: close all PhishGuard windows and start again once. |
| App opens on `localhost:5174` | An old frontend is still running: close it and restart. |
| Scripts are disabled | `powershell -ExecutionPolicy Bypass -File start-phishguard.ps1` |
| E-mails from Gmail don't arrive | The tunnel URL changed: paste the new one in CloudMailin. |
| CloudMailin shows 401 / 404 / 422 | Wrong secret / unknown `CLOUDMAILIN_USER` / format not Raw. |
| "AI model offline" | Normal without Ollama: answers come from the rules. |
