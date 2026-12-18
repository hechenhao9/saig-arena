@echo off
chcp 65001 >nul
title SAIG09-query - 一键启动
setlocal EnableDelayedExpansion
set "APP=SAIG09-query"
set "PORT=8019"
set "ZIPURL=https://github.com/hechenhao9/saig-arena/releases/download/desktop-20261218/SAIG09-query.zip"
set "IMPORTS=numpy, cv2, PIL, torch, ultralytics, cn_clip"
set "AUTOOPEN=1"
set "PRECHECK=models/clip_cn_vit-b-16.pt"
set "PRECMD=tools/fetch_models.py"
set "EXTRAPIP=--no-deps cn-clip==1.6.0"

rem ---------- 1. 找应用目录（本文件旁 / 下载文件夹） ----------
set "APPDIR="
if exist "%~dp0app.py" set "APPDIR=%~dp0"
if not defined APPDIR if exist "%~dp0%APP%\app.py" set "APPDIR=%~dp0%APP%\"
if not defined APPDIR if exist "%USERPROFILE%\Downloads\%APP%\app.py" set "APPDIR=%USERPROFILE%\Downloads\%APP%\"
if not defined APPDIR if exist "%~dp0..\%APP%\app.py" set "APPDIR=%~dp0..\%APP%\"
if not defined APPDIR if exist "%~dp0..\..\%APP%\app.py" set "APPDIR=%~dp0..\..\%APP%\"
if defined APPDIR goto :have_dir

rem ---------- 2. 没有就自动下载完整包并解压 ----------
echo.
echo   没找到 %APP% 文件夹，正在下载完整包（约 15.4 MB）...
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $ProgressPreference='SilentlyContinue'; Invoke-WebRequest -UseBasicParsing -Uri '%ZIPURL%' -OutFile '%TEMP%\%APP%.zip'; exit 0 } catch { exit 1 }"
if errorlevel 1 goto :dlfail
echo   下载完成，正在解压...
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { Expand-Archive -LiteralPath '%TEMP%\%APP%.zip' -DestinationPath '%USERPROFILE%\Downloads' -Force; exit 0 } catch { exit 1 }"
if errorlevel 1 goto :dlfail
if exist "%USERPROFILE%\Downloads\%APP%\app.py" set "APPDIR=%USERPROFILE%\Downloads\%APP%\"
if not defined APPDIR if exist "%USERPROFILE%\Downloads\app.py" set "APPDIR=%USERPROFILE%\Downloads\"
if not defined APPDIR goto :dlfail

:have_dir
rem ---------- 3. 找 Python ----------
set "PY="
where python >nul 2>nul && python -c "import sys" >nul 2>nul && set "PY=python"
if not defined PY ( where py >nul 2>nul && py -c "import sys" >nul 2>nul && set "PY=py" )
if not defined PY goto :nopython

cd /d "%APPDIR%"

rem ---------- 4. 首次运行装依赖（只有 01/02/03 需要） ----------
if not "%IMPORTS%"=="" (
  %PY% -c "import %IMPORTS%" >nul 2>nul
  if errorlevel 1 (
    echo.
    echo   首次运行：正在安装依赖（只装一次，可能要几分钟）...
    echo.
    %PY% -m pip install -r requirements.txt
    if errorlevel 1 goto :pipfail
  )
)

rem ---------- 4b. 额外pip 与首次模型下载 ----------
if not "%EXTRAPIP%"=="" (
  %PY% -c "import cn_clip" >nul 2>nul
  if errorlevel 1 (
    echo.
    echo   首次运行：正在安装中文 CLIP 依赖 cn-clip ...
    echo.
    %PY% -m pip install %EXTRAPIP%
  )
)
if not "%PRECHECK%"=="" if not exist "%PRECHECK%" (
  echo.
  echo   首次运行：正在下载模型权重（约 760 MB，只下一次，请耐心等待）...
  echo.
  %PY% %PRECMD%
)

rem ---------- 5. 启动 ----------
if "%AUTOOPEN%"=="1" start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:%PORT%/'"
echo   启动中：http://127.0.0.1:%PORT%/   （关闭本窗口 = 停止服务）
%PY% app.py --port %PORT%
echo.
echo   服务已停止。下次直接双击本文件即可。
pause
exit /b 0

:dlfail
echo.
echo   自动下载失败。请检查网络，或手动打开下面的地址下载 zip：
echo   %ZIPURL%
echo   解压后双击 start.cmd（若没有，可在解压目录里运行： python app.py --port %PORT%）
pause
exit /b 1

:nopython
echo.
echo   没有检测到 Python 3。请先安装一次 Python 3.10 以上版本：
echo     https://www.python.org/downloads/windows/
echo   安装时勾选 "Add python.exe to PATH"，装好后重新双击本文件。
start "" "https://www.python.org/downloads/windows/"
pause
exit /b 1

:pipfail
echo.
echo   依赖安装失败（多半是网络）。已经装了一部分，重新双击本文件会继续。
echo   也可以手动执行： cd /d "%APPDIR%" ^&^& %PY% -m pip install -r requirements.txt
pause
exit /b 1
