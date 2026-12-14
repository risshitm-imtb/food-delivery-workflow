param(
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"
$PidFile = Join-Path $RootDir ".pulsebite.pids.json"

Write-Host "=== PulseBite Startup ===" -ForegroundColor Cyan

# 1. Verify directory structure
if (-not (Test-Path (Join-Path $BackendDir "app\main.py"))) {
    Write-Error "Backend entry point not found at $BackendDir\app\main.py"
}
if (-not (Test-Path (Join-Path $FrontendDir "package.json"))) {
    Write-Error "Frontend package.json not found at $FrontendDir\package.json"
}

# 2. Check Node.js & npm
try {
    $nodeVer = & node --version
    $npmVer = & npm --version
    Write-Host "Node: $nodeVer | npm: $npmVer" -ForegroundColor DarkGray
} catch {
    Write-Error "Node.js / npm is required but not found in PATH."
}

# 3. Ensure frontend dependencies are installed
if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "Installing frontend dependencies..." -ForegroundColor Yellow
    Push-Location $FrontendDir
    try {
        & npm install
        if ($LASTEXITCODE -ne 0) { throw "npm install failed." }
    } finally {
        Pop-Location
    }
}

# 4. Ensure backend virtual environment exists
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) {
    Write-Host "Creating Python virtual environment in backend\.venv..." -ForegroundColor Yellow
    try {
        & python --version | Out-Null
    } catch {
        Write-Error "Python is required to create backend\.venv but was not found in PATH."
    }
    Push-Location $BackendDir
    try {
        & python -m venv .venv
        & $VenvPython -m pip install -r requirements.txt
        if ($LASTEXITCODE -ne 0) { throw "pip install failed." }
    } finally {
        Pop-Location
    }
}

# 5. Ensure backend .env exists
$BackendEnv = Join-Path $BackendDir ".env"
if (-not (Test-Path $BackendEnv)) {
    $ExampleEnv = Join-Path $BackendDir ".env.example"
    if (Test-Path $ExampleEnv) {
        Copy-Item $ExampleEnv $BackendEnv
        Write-Host "Created backend\.env from .env.example." -ForegroundColor Yellow
    } else {
        Write-Warning "backend\.env not found; using default settings."
    }
}

# 6. Check if already started by start.ps1
if (Test-Path $PidFile) {
    $existing = Get-Content $PidFile -Raw | ConvertFrom-Json
    $bAlive = $existing.backendPid -and (Get-Process -Id $existing.backendPid -ErrorAction SilentlyContinue)
    $fAlive = $existing.frontendPid -and (Get-Process -Id $existing.frontendPid -ErrorAction SilentlyContinue)
    if ($bAlive -or $fAlive) {
        Write-Host "PulseBite servers appear to be running already. Run .\stop.ps1 first if you want to restart." -ForegroundColor Yellow
        exit 0
    }
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}

# 7. Launch FastAPI backend in its own PowerShell window
$backendCmd = "Set-Location '$BackendDir'; Write-Host 'Starting PulseBite FastAPI Backend...' -ForegroundColor Cyan; & '$VenvPython' -m uvicorn app.main:app --reload --port 8000"
$backendProc = Start-Process -FilePath "powershell.exe" -ArgumentList "-NoExit", "-Command", $backendCmd -PassThru

# 8. Launch Vite frontend in its own PowerShell window
$frontendCmd = "Set-Location '$FrontendDir'; Write-Host 'Starting PulseBite Vite Frontend...' -ForegroundColor Cyan; npm run dev -- --port 5173"
$frontendProc = Start-Process -FilePath "powershell.exe" -ArgumentList "-NoExit", "-Command", $frontendCmd -PassThru

# Save tracked PIDs for stop.ps1
@{
    backendPid  = $backendProc.Id
    frontendPid = $frontendProc.Id
    startedAt   = (Get-Date).ToString("o")
} | ConvertTo-Json | Set-Content -Path $PidFile -Encoding UTF8

# 9. Wait for health checks
Write-Host "Waiting for backend and frontend to become ready..." -ForegroundColor DarkGray
$backendReady = $false
$frontendReady = $false

for ($i = 0; $i -lt 25; $i++) {
    if (-not $backendReady) {
        try {
            $resp = Invoke-RestMethod -Uri "http://127.0.0.1:8000/health" -TimeoutSec 2
            if ($resp.status -eq "ok") { $backendReady = $true }
        } catch {}
    }
    if (-not $frontendReady) {
        try {
            $fResp = Invoke-WebRequest -Uri "http://localhost:5173" -UseBasicParsing -TimeoutSec 2
            if ($fResp.StatusCode -eq 200) { $frontendReady = $true }
        } catch {}
    }
    if ($backendReady -and $frontendReady) { break }
    Start-Sleep -Seconds 1
}

if (-not $backendReady) {
    Write-Warning "Backend did not respond at http://127.0.0.1:8000/health within 25s. Check the backend PowerShell window for errors."
}
if (-not $frontendReady) {
    Write-Warning "Frontend did not respond at http://localhost:5173 within 25s. Check the frontend PowerShell window for errors."
}

Write-Host ""
Write-Host "PulseBite is ready:" -ForegroundColor Green
Write-Host "  Frontend : http://localhost:5173" -ForegroundColor White
Write-Host "  Backend  : http://127.0.0.1:8000" -ForegroundColor White
Write-Host "  Swagger  : http://127.0.0.1:8000/docs" -ForegroundColor White
Write-Host "  Stop all : .\stop.ps1" -ForegroundColor DarkGray
Write-Host ""

if (-not $NoBrowser -and $frontendReady) {
    Start-Process "http://localhost:5173"
}
