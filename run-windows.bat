@echo off
cd /d "%~dp0"
where npm >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js is required. Install it or run the packaged Desk Pet executable.
  pause
  exit /b 1
)
npm start
