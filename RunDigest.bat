@echo off
cd /d "%~dp0"
echo Building today's AI Daily Digest... this takes about 6 minutes.
echo You can keep using your PC.
echo.
call npm start
echo.
pause