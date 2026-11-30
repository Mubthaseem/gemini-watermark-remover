@echo off
title Video Cleaner & 4K Studio
cd /d "%~dp0"
echo =======================================================
echo   Launching Video Cleaner ^& 4K Studio...
echo =======================================================
echo.
start "" http://localhost:4000
node server.js
pause
