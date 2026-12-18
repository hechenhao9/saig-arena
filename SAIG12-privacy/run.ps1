# run.ps1 — 一条命令启动本机服务（L1，Python 标准库 + SQLite，零 pip 依赖）
# 用法： powershell -NoProfile -ExecutionPolicy Bypass -File run.ps1
#        powershell -NoProfile -ExecutionPolicy Bypass -File run.ps1 --port 8100
#        powershell -NoProfile -ExecutionPolicy Bypass -File run.ps1 --reset
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here
if (-not (Test-Path (Join-Path $here 'server.py'))) {
    Write-Host '缺少 server.py —— 请确认压缩包已完整解压后再运行。' -ForegroundColor Red
    exit 1
}

$py = $null
if (Get-Command py -ErrorAction SilentlyContinue) {
    & py -3 -c "import sys; assert sys.version_info[0] >= 3" 2>$null
    if ($LASTEXITCODE -eq 0) { $py = 'py3' }
}
if (-not $py) {
    foreach ($c in @('python', 'python3')) {
        if (Get-Command $c -ErrorAction SilentlyContinue) {
            & $c -c "import sys; assert sys.version_info[0] >= 3" 2>$null
            if ($LASTEXITCODE -eq 0) { $py = $c; break }
        }
    }
}
if (-not $py) {
    Write-Host '没找到可用的 Python 3。到 https://www.python.org/downloads/ 装 Python 3.12（安装时勾选 Add python.exe to PATH），再运行本脚本。' -ForegroundColor Red
    exit 1
}

if ($py -eq 'py3') { & py -3 server.py @args } else { & $py server.py @args }
