$ErrorActionPreference = "Continue"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$PidFile = Join-Path $RootDir ".pulsebite.pids.json"

if (-not (Test-Path $PidFile)) {
    Write-Host "No active PulseBite startup session found (.pulsebite.pids.json not present)." -ForegroundColor Yellow
    exit 0
}

$pids = Get-Content $PidFile -Raw | ConvertFrom-Json
$stopped = @()

foreach ($entry in @(
    @{ Name = "Backend"; Pid = $pids.backendPid },
    @{ Name = "Frontend"; Pid = $pids.frontendPid }
)) {
    $procId = $entry.Pid
    if ($procId -and (Get-Process -Id $procId -ErrorAction SilentlyContinue)) {
        & taskkill /PID $procId /T /F | Out-Null
        $stopped += "$($entry.Name) (PID $procId)"
    }
}

Remove-Item $PidFile -Force -ErrorAction SilentlyContinue

if ($stopped.Count -gt 0) {
    Write-Host "Stopped PulseBite processes: $($stopped -join ', ')" -ForegroundColor Green
} else {
    Write-Host "Tracked PulseBite processes were already closed. Cleaned up session file." -ForegroundColor Yellow
}
