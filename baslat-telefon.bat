@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 06urger (telefon)
echo 06urger ag uzerinde baslatiliyor. Telefonda acilacak adres asagida "Telefondan:" satirinda.
echo Windows Guvenlik Duvari sorarsa "Ozel aglar" icin izin ver.
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 server.py --host 0.0.0.0 --port 8606
) else (
  python server.py --host 0.0.0.0 --port 8606
)
echo.
echo Sunucu durdu.
pause
