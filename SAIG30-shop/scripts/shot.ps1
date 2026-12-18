param(
  [Parameter(Mandatory = $true)][string]$Url,
  [Parameter(Mandatory = $true)][string]$Out,
  [int]$Width = 1440,
  [int]$Height = 900,
  [int]$Budget = 4500
)
$ErrorActionPreference = 'Stop'
$edge = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles}\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $edge) { Write-Error 'Edge not found'; exit 2 }
$outPath = [System.IO.Path]::GetFullPath($Out)
$outDir = Split-Path -Parent $outPath
if (-not (Test-Path -LiteralPath $outDir)) { New-Item -ItemType Directory -Force -Path $outDir | Out-Null }
if (Test-Path -LiteralPath $outPath) { Remove-Item -LiteralPath $outPath -Force }
$profileDir = Join-Path $env:TEMP ('saig30-edge-' + [guid]::NewGuid().ToString('N'))
$args = @(
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--disable-background-networking', '--hide-scrollbars',
  '--force-device-scale-factor=1', "--window-size=$Width,$Height",
  "--virtual-time-budget=$Budget", "--screenshot=$outPath", $Url
)
try {
  $ErrorActionPreference = 'Continue'
  & $edge @args 2>$null | Out-Null
  for ($i = 0; $i -lt 40 -and -not (Test-Path -LiteralPath $outPath); $i++) { Start-Sleep -Milliseconds 200 }
} finally {
  if (Test-Path -LiteralPath $profileDir) { Remove-Item -LiteralPath $profileDir -Recurse -Force -ErrorAction SilentlyContinue }
}
if (-not (Test-Path -LiteralPath $outPath)) { Write-Error "screenshot failed: $outPath"; exit 1 }
$len = (Get-Item -LiteralPath $outPath).Length
"OK $outPath ($len bytes)"
