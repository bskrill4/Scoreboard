# The slate logger (since Dec 5): opens the board in a headless Edge for a few
# minutes, so the day's picks (BONES, MOUSSA, MOUSSA V2, NFL), best bets, injury
# reports and stakes are read and written to data/ledger.json even when nobody has
# the page open. Picks keep updating until each tip and best bets until the night's
# first tip, so running this every hour through the afternoon and evening logs each
# game close to its tip. Starts the local server if it isn't running (and stops it
# again afterwards). Uses its own browser profile, so it never touches yours; the
# ledger file is the shared copy (js/ledger.js merges entry by entry).
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\log-slate.ps1 [-Minutes 5]
param([int]$Minutes = 5, [int]$Port = 5173)

$root = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $root 'data'
$logFile = Join-Path $logDir 'logger.log'
function Write-Log([string]$msg) { "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $msg" | Out-File -FilePath $logFile -Append -Encoding utf8 }

$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { Write-Log 'Edge not found'; exit 1 }

# The local server: reuse a running one, else start it hidden.
$server = $null
$up = $false
try { $up = (Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 "http://localhost:$Port/ledger").StatusCode -eq 200 } catch {}
if (-not $up) {
  $py = (Get-Command python -ErrorAction SilentlyContinue).Source
  if (-not $py) { Write-Log 'python not found'; exit 1 }
  $server = Start-Process -FilePath $py -ArgumentList 'server.py', $Port -WorkingDirectory $root -WindowStyle Hidden -PassThru
  Start-Sleep -Seconds 3
}

function Get-LedgerSize { try { (Get-Item (Join-Path $logDir 'ledger.json')).Length } catch { 0 } }
$before = Get-LedgerSize
$profileDir = Join-Path $env:LOCALAPPDATA 'ScoreboardLogger'
$edgeArgs = @('--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--mute-audio', "--user-data-dir=$profileDir", "http://localhost:$Port/")
$browser = Start-Process -FilePath $edge -ArgumentList $edgeArgs -PassThru
Start-Sleep -Seconds ($Minutes * 60)
# The page writes the ledger every minute; the wait covers at least a few writes.
& taskkill.exe /PID $browser.Id /T /F | Out-Null
if ($server) { & taskkill.exe /PID $server.Id /T /F | Out-Null }
Write-Log "ran $Minutes min; ledger $before -> $(Get-LedgerSize) bytes$(if ($server) { '; server started and stopped' })"
