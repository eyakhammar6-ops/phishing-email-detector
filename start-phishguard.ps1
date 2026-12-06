# Starts PhishGuard Mail: backend, inbound server, frontend and the public tunnel, each in its own window.
# Run:  right-click this file -> "Run with PowerShell"   (or: powershell -ExecutionPolicy Bypass -File start-phishguard.ps1)
# Stop: close the 4 windows.

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root "backend"
$python = Join-Path $backend ".venv\Scripts\python.exe"
$cloudflared = "C:\Program Files (x86)\cloudflared\cloudflared.exe"

function Start-Window($title, $command) {
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$Host.UI.RawUI.WindowTitle = '$title'; $command"
}

if (-not (Test-Path $python)) { Write-Host "Backend not installed: see README.md (Installation)." -ForegroundColor Red; Read-Host "Press Enter"; exit 1 }

Write-Host "Starting PhishGuard Mail..." -ForegroundColor Cyan
Start-Window "PhishGuard - backend (8000)" "Set-Location '$backend'; & '$python' -m uvicorn app.main:app --port 8000"
Start-Window "PhishGuard - inbound (8001)" "Set-Location '$backend'; & '$python' -m uvicorn app.inbound_server:app --port 8001"
Start-Window "PhishGuard - frontend (5173)" "Set-Location '$(Join-Path $root "frontend")'; npm run dev"

if (Test-Path $cloudflared) {
    $log = Join-Path $env:TEMP "phishguard-tunnel.log"
    Remove-Item $log -ErrorAction SilentlyContinue
    Start-Window "PhishGuard - tunnel" "& '$cloudflared' tunnel --no-autoupdate --url http://localhost:8001 2>&1 | Tee-Object -FilePath '$log'"
    Write-Host "Waiting for the public tunnel URL..."
    $url = $null
    for ($i = 0; $i -lt 40 -and -not $url; $i++) {
        Start-Sleep 1
        $m = Select-String -Path $log -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($m) { $url = $m.Matches[0].Value }
    }
    if ($url) {
        $target = "$url/api/inbound/cloudmailin"
        Set-Clipboard $target
        Write-Host ""
        Write-Host "CloudMailin target URL (copied to clipboard):" -ForegroundColor Yellow
        Write-Host "  $target" -ForegroundColor Green
        Write-Host "Paste it in CloudMailin -> your address -> Target, if it changed since last time."
    } else {
        Write-Host "Tunnel URL not found yet: look in the 'PhishGuard - tunnel' window." -ForegroundColor Yellow
    }
} else {
    Write-Host "cloudflared not installed: internet email (CloudMailin) won't arrive, the rest works." -ForegroundColor Yellow
}

Start-Sleep 4
Start-Process "http://localhost:5173"
Write-Host ""
Write-Host "App: http://localhost:5173   (close the 4 windows to stop)" -ForegroundColor Cyan
Read-Host "Press Enter to close this window"
