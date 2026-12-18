param([int]$Port = 8766)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

$py = $null
foreach ($cand in @('py', 'python', 'python3')) {
  $cmd = Get-Command $cand -ErrorAction SilentlyContinue
  if ($cmd) { $py = $cand; break }
}
if (-not $py) {
  Write-Host "没有找到 Python。请安装 Python 3.10+ 后重试；也可以直接双击 index.html 使用离线本机模式（不能生成加密链接/写卡）。"
  Read-Host "按回车退出"
  exit 1
}

Write-Host "Mark印 · 时间胶囊 本机服务：http://127.0.0.1:$Port/"
Write-Host "正在启动；约 1.4 秒后会打开浏览器。按 Ctrl+C 停止。"
Start-Job -ScriptBlock { param($u) Start-Sleep -Milliseconds 1400; Start-Process $u } -ArgumentList "http://127.0.0.1:$Port/" | Out-Null

if ($py -eq 'py') {
  & py -3 server.py $Port
} else {
  & $py server.py $Port
}
