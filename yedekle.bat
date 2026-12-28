@echo off
rem 06urger yedegi: data klasorunun (veritabani ve yuklenen dosyalar) zip kopyasini alir.
cd /d "%~dp0"
if not exist yedekler mkdir yedekler
where py >nul 2>nul && (set PY=py -3) || (set PY=python)
%PY% -c "import shutil,time;print(shutil.make_archive('yedekler/06urger-'+time.strftime('%Y%m%d-%H%M'),'zip','data'))"
pause
