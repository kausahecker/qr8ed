@echo off
title qr8ed dev server
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get it from https://nodejs.org
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

start "" /min cmd /c "timeout /t 4 >nul & start http://localhost:3000"
call npm run dev
pause
