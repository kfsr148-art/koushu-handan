@echo off
rem start-gate.cmd -- THE ONE start file (Windows). Double-click it and keep this window open. KEEP ASCII + CRLF.
rem   It finds Node.js 22+ (or fetches the official one into .\node), fetches cloudflared if missing, starts the gate,
rem   shows the setup page + QR while the iPhone is not set up yet, and keeps the PC awake while it runs.
chcp 65001 >nul
cd /d "%~dp0"
title PHONE GATE
set "NODE_EXE="
if exist "%~dp0node\node.exe" "%~dp0node\node.exe" -e "process.exit(+process.versions.node.split('.')[0]>=22?0:1)" 2>nul
if not errorlevel 1 if exist "%~dp0node\node.exe" set "NODE_EXE=%~dp0node\node.exe"
if defined NODE_EXE goto havenode
where node >nul 2>nul
if errorlevel 1 goto getnode
node -e "process.exit(+process.versions.node.split('.')[0]>=22?0:1)" 2>nul
if errorlevel 1 goto getnode
set "NODE_EXE=node"
goto havenode
:getnode
echo Node.js 22 or later was not found. Getting the official Node.js 22 from nodejs.org (checked with SHASUMS256.txt) ...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0lib\get-node.ps1" -Dest "%~dp0node"
if errorlevel 1 goto nonode
set "NODE_EXE=%~dp0node\node.exe"
goto havenode
:nonode
echo Could not get Node.js. Install Node.js 22 or later from https://nodejs.org/ and open this file again.
pause
exit /b 1
:havenode
if exist "%~dp0cloudflared.exe" goto havecf
where cloudflared >nul 2>nul
if not errorlevel 1 goto havecf
echo Downloading cloudflared from the official GitHub release ...
curl -L --fail -o "%~dp0cloudflared.exe" https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
if errorlevel 1 goto nocf
goto havecf
:nocf
del "%~dp0cloudflared.exe" 2>nul
echo Could not download cloudflared.
pause
exit /b 1
:havecf
if not exist "%~dp0data" mkdir "%~dp0data"
del "%~dp0data\off.txt" 2>nul
:loop
"%NODE_EXE%" "%~dp0phone-gate.js" --auto-setup %*
if errorlevel 3 goto handed
if exist "%~dp0data\off.txt" goto end
echo The gate stopped. Restarting in 20 seconds (close this window to stop) ...
timeout /t 20 /nobreak >nul
goto loop
:handed
rem Exit code 3 = a gate is already running on this PC. It was asked to open its setup page; the QR is shown above. Nothing was restarted.
echo A gate is already running on this PC. Its setup page (home Wi-Fi only, 30 minutes) and the QR are shown above. The running gate was not stopped.
if /i "%~1"=="--autostart" exit /b 0
if defined PHONE_GATE_NOPAUSE exit /b 0
pause
exit /b 0
:end
echo The gate is stopped.
if /i "%~1"=="--autostart" exit /b 0
if defined PHONE_GATE_NOPAUSE exit /b 0
pause
