# Your own email domain (optional)

Goal: anyone can write to `you@your-domain.me` and the email lands in PhishGuard, scanned.

```
Sender ──► Cloudflare Email Routing (your domain's MX)
              │ runs cloudflare/email-worker.js
              ▼
   Cloudflare Tunnel (only /api/inbound/*) ──► PhishGuard inbound server (port 8001)
```

1. **Get a domain** (free `.me` with the GitHub Student Developer Pack, or a few euros a year).
2. **Add it to Cloudflare** (free plan) and set Cloudflare's two nameservers at your registrar.
3. **Create a named tunnel**: Zero Trust → Networks → Tunnels → Create (type Cloudflared), install it
   with the given command, then add a public hostname `mail-api.your-domain.me` with
   **path `api/inbound/.*`** and service `HTTP localhost:8001`. Only the inbound route becomes public.
4. **Email Routing** → enable it → Email Workers → create a worker with the code of
   `cloudflare/email-worker.js` → set the variables `PHISHGUARD_URL`, `INBOUND_SECRET` (secret) and
   optionally `FALLBACK_EMAIL` → Routing rules → catch-all → send to the worker.
5. In `backend/.env`: `MAIL_DOMAIN=your-domain.me` and `INBOUND_SECRET=...`, then restart.
   Accounts become `username@your-domain.me`.

## Sending from your domain

Email Routing only receives. To send, use a free SMTP relay such as Brevo: add its DNS records
(DKIM, and merge it into your SPF record), then set `SMTP_RELAY_HOST`, `SMTP_RELAY_PORT`,
`SMTP_RELAY_USER` and `SMTP_RELAY_PASSWORD` in `backend/.env`.
