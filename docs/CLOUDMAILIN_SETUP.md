# A real internet address without a domain (CloudMailin)

CloudMailin gives you a free address like `1a2b3c4d5e@cloudmailin.net`. Every email sent to it is
POSTed to PhishGuard, scanned, and put in your mailbox. No domain needed.

```
Anyone (Gmail, Outlook...) ──► 1a2b3c4d5e@cloudmailin.net
                                   │ CloudMailin POSTs the raw email (HTTPS, Authorization header)
                                   ▼
            Cloudflare quick tunnel ──► inbound-only server (port 8001) ──► same database as the app
```

Security: the tunnel points to `backend/app/inbound_server.py`, which ONLY has `/api/inbound/*`.
Login, mailbox and chat (port 8000) are never reachable from the internet. Every delivery must carry
`Authorization: Bearer <INBOUND_SECRET>`.

## 1. Start the servers and the tunnel

`start-phishguard.ps1` does everything, or manually:

```powershell
cd backend; .\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
cd backend; .\.venv\Scripts\python.exe -m uvicorn app.inbound_server:app --port 8001
& "C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --url http://localhost:8001
```

cloudflared prints a public URL like `https://some-random-words.trycloudflare.com`.
A quick tunnel needs no Cloudflare account, but **its URL changes every time you restart it**:
update the target in CloudMailin when that happens.

## 2. Create the CloudMailin address

1. Sign up for free at https://www.cloudmailin.com
2. **Receive (Inbound) → Addresses** → create an address.
3. In the address settings:
   - **Target URL:** `https://<your-tunnel>.trycloudflare.com/api/inbound/cloudmailin`
   - **POST format:** **Raw** (JSON also works)
   - **Authorization header:** `Bearer ` followed by the `INBOUND_SECRET` value from `backend/.env`

## 3. Tell PhishGuard the address

In `backend/.env`:
```
CLOUDMAILIN_ADDRESS=1a2b3c4d5e@cloudmailin.net
CLOUDMAILIN_USER=<your PhishGuard username>
```
Restart the backend. Your address appears in the sidebar.

## 4. Test and troubleshoot

Send an email to your CloudMailin address: it appears in PhishGuard within seconds.
CloudMailin's dashboard shows each delivery and its HTTP status:
- `401`: the Authorization header doesn't match `INBOUND_SECRET`
- `404`: `CLOUDMAILIN_USER` is empty or that username doesn't exist
- `422`: the POST format isn't Raw or JSON
- no response: the tunnel or the inbound server isn't running, or the tunnel URL changed

`1a2b3c4d5e+bob@cloudmailin.net` is delivered to the PhishGuard user `bob` if it exists (plus addressing).
