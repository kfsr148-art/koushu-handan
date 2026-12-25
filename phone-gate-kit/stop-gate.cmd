@echo off
rem stop-gate.cmd -- stop the gate (also stops the restart loop of start-gate.cmd). KEEP ASCII + CRLF.
if not exist "%~dp0data" mkdir "%~dp0data"
echo off> "%~dp0data\off.txt"
echo stop> "%~dp0data\stop.txt"
echo Stopping the phone gate.
pause
