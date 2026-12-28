@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 06urger
echo 06urger baslatiliyor: http://127.0.0.1:8606
start "" /b cmd /c "timeout /t 2 /nobreak >nul & start "" http://127.0.0.1:8606/"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 server.py --host 127.0.0.1 --port 8606
) else (
  python server.py --host 127.0.0.1 --port 8606
)
echo.
echo Sunucu durdu.
pause
