<#
  Engine smoke: load one memoQ URL in the Engine view and print only the verdict.

  Why this exists
  ---------------
  The failure that started this ("服务器不可用") has three very different causes:
  the wrong binary, a navigation failure (DNS/TLS/certificate), or a page that
  loads but whose bridge never starts. `did-fail-load` prints one line that tells
  them apart, but it is buried in a GUI app's stdout.

  Privacy
  -------
  The URL is read from the local config (or -Url) and is never printed: every
  http(s) URL in the captured output is replaced with <redacted-url>.

  Usage (normal shell, not the agent sandbox: the Chromium profile lives under
  %LOCALAPPDATA% and the agent sandbox denies writes there)
  -------
    powershell -ExecutionPolicy Bypass -File electron\scripts\engine-smoke.ps1
    powershell -ExecutionPolicy Bypass -File electron\scripts\engine-smoke.ps1 -Url https://host/memoqweb

  Exit codes: 0 = bridge ready, 2 = navigation failure, 3 = loaded but no bridge,
  4 = no URL / no electron.exe / timed out.
#>
param(
  [string]$Url = '',
  [string]$Electron = '',
  [int]$TimeoutSeconds = 60
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

# Some CI/harness shells export ELECTRON_RUN_AS_NODE=1. Under it electron.exe
# behaves like plain Node, require('electron') returns a path string, and the
# app dies with "Cannot read properties of undefined (reading 'getPath')".
# The packaged launcher clears it; this helper must too.
$env:ELECTRON_RUN_AS_NODE = ''

if (-not $Url) {
  $cfgPath = Join-Path $env:USERPROFILE '.memodesk\app.json'
  if (Test-Path $cfgPath) {
    try { $Url = [string](Get-Content $cfgPath -Raw | ConvertFrom-Json).memoq_url } catch { $Url = '' }
  }
}
if (-not $Url) {
  Write-Host 'NOURL: pass -Url or save a server in Serapi first'
  exit 4
}
if (-not $Electron) { $Electron = Join-Path $root 'node_modules\electron\dist\electron.exe' }
if (-not (Test-Path $Electron)) {
  Write-Host "NOELECTRON: $Electron (run npm install in electron/)"
  exit 4
}

$sha = 'unknown'
try { $sha = (Get-FileHash $Electron -Algorithm SHA256).Hash.Substring(0, 12) } catch {}
$version = 'unknown'
try { $version = (Get-Item $Electron).VersionInfo.ProductVersion } catch {}

$env:SERAPI_ENGINE_URL = $Url
$env:SERAPI_ENGINE_SMOKE = '1'
$env:SERAPI_SMOKE_EXIT = '1'
$env:SERAPI_DEBUG = '1'
$env:SERAPI_GRACEFUL_QUIT_MS = [string]($TimeoutSeconds * 1000)

$stdout = Join-Path $env:TEMP ('serapi-smoke-out-' + [guid]::NewGuid().ToString('N') + '.log')
$stderr = Join-Path $env:TEMP ('serapi-smoke-err-' + [guid]::NewGuid().ToString('N') + '.log')

$proc = Start-Process -FilePath $Electron `
  -ArgumentList @('.', '--no-sandbox') `
  -WorkingDirectory $root `
  -RedirectStandardOutput $stdout `
  -RedirectStandardError $stderr `
  -PassThru

$deadline = (Get-Date).AddSeconds($TimeoutSeconds + 20)
while (-not $proc.HasExited -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 300 }
$timedOut = -not $proc.HasExited
if ($timedOut) {
  try { & taskkill.exe /PID $proc.Id /T /F | Out-Null } catch {}
  try { $proc.Kill() } catch {}
}

function Read-Redacted([string]$path) {
  if (-not (Test-Path $path)) { return @() }
  return @(Get-Content $path -ErrorAction SilentlyContinue |
    ForEach-Object { $_ -replace 'https?://[^\s''"]+', '<redacted-url>' })
}

$all = @(Read-Redacted $stdout) + @(Read-Redacted $stderr)
$interesting = @($all | Where-Object {
  $_ -match 'ENGINE_SMOKE|engine load failed|engine bridge|engine-nav-failed|sidecar|Error'
})

Write-Host "electron: $version ($sha)"
# dist\win-unpacked is a *frozen* copy: it does not follow a newer Electron
# install. Print it so nobody debugs the wrong binary.
$packaged = Join-Path $root 'dist\win-unpacked\Serapi.exe'
if (Test-Path $packaged) {
  $pv = 'unknown'
  try { $pv = (Get-Item $packaged).VersionInfo.ProductVersion } catch {}
  $mt = (Get-Item $packaged).LastWriteTime.ToString('yyyy-MM-dd HH:mm')
  Write-Host "packaged dist: $pv (built $mt) - launch Serapi.exe directly, not the dev tree"
}
if ($interesting.Count -gt 0) {
  Write-Host '--- captured (URLs redacted) ---'
  foreach ($line in $interesting) { Write-Host $line }
  Write-Host '--------------------------------'
}

$ready = @($all | Where-Object { $_ -match 'ENGINE_SMOKE: ready' }).Count -gt 0
$failedLine = @($all | Where-Object { $_ -match 'engine load failed' }) | Select-Object -First 1
$bridgeLine = @($all | Where-Object { $_ -match 'engine bridge injected' }).Count -gt 0

$code = 3
if ($ready) {
  Write-Host 'VERDICT: ready (page loaded, bridge injected). Transport is fine.'
  $code = 0
} elseif ($failedLine) {
  Write-Host "VERDICT: navigation failure -> $failedLine"
  Write-Host 'Map: -202/-200/-201 certificate, -105 DNS, -102 refused, -118 timeout, -379 HTTP status.'
  $code = 2
} elseif ($bridgeLine) {
  Write-Host 'VERDICT: page loaded and bridge injected, but no ready signal (bridge-ready lost).'
} elseif ($timedOut) {
  Write-Host "VERDICT: timed out after $TimeoutSeconds s; no load failure was reported."
} else {
  Write-Host 'VERDICT: no ready and no navigation failure: page loaded without the bridge (UA / login page shape) or the window never appeared.'
}
if ($proc.HasExited) { Write-Host "exit code: $($proc.ExitCode)" }

Remove-Item $stdout, $stderr -ErrorAction SilentlyContinue
exit $code
