@echo off
rem start-gate-setup.cmd -- start the gate and show the setup page (home Wi-Fi only, 30 minutes). KEEP ASCII + CRLF.
cd /d "%~dp0"
call "%~dp0start-gate.cmd" --setup
