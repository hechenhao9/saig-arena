param([int]$Port = 8765)
# 一句话开店 · 本机服务启动脚本（Windows）
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here

$py = $null
foreach ($cand in @('py', 'python', 'python3')) {
  try {
    $cmd = Get-Command $cand -ErrorAction SilentlyContinue
    if ($cmd) { $py = $cmd.Source; break }
  } catch { }
}
if (-not $py) {
  Write-Host '没找到 Python 3。可以直接双击 index.html 离线使用；手机扫码需要有 Python 3.' -ForegroundColor Yellow
  Read-Host '按回车退出'
  exit 1
}

$argList = @('server.py', $Port)
if ((Split-Path -Leaf $py) -eq 'py.exe' -or (Split-Path -Leaf $py) -eq 'py') { $argList = @('-3', 'server.py', $Port) }

Write-Host '正在启动一句话开店本地服务...' -ForegroundColor Cyan
# 延迟 1.2 秒后打开电脑端页面；服务窗口保持运行
Start-Job -ScriptBlock { param($u) Start-Sleep -Milliseconds 1400; Start-Process $u } -ArgumentList "http://127.0.0.1:$Port/" | Out-Null
& $py @argList
