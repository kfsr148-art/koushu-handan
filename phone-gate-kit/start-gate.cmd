@echo off
rem start-gate.cmd -- start the phone gate and the cloudflared quick tunnel. Keep this window open. KEEP ASCII + CRLF.
cd /d "%~dp0"
title PHONE GATE
where node >nul 2>nul || (echo Node.js 22 or later is needed: https://nodejs.org/ & pause & exit /b 1)
if not exist "%~dp0cloudflared.exe" (
  where cloudflared >nul 2>nul || (
    echo Downloading cloudflared from the official GitHub release ...
    curl -L -o "%~dp0cloudflared.exe" https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe || (echo Could not download cloudflared. & pause & exit /b 1)
  )
)
if not exist "%~dp0data" mkdir "%~dp0data"
del "%~dp0data\off.txt" 2>nul
:loop
node "%~dp0phone-gate.js" %*
if exist "%~dp0data\off.txt" goto end
echo The gate stopped. Restarting in 20 seconds (close this window to stop) ...
timeout /t 20 /nobreak >nul
goto loop
:end
echo The gate is stopped.
pause
