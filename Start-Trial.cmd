@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22.12 or newer and retry. & pause & exit /b 1)
cd frontend
call npm ci --no-audit --no-fund
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
cd ..\backend
call npm ci --no-audit --no-fund
if errorlevel 1 goto failed
echo Wait for MongoDB to start. First run requires an internet connection.
node preview.js
:failed
pause
