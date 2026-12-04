@echo off
title qr8ed push
cd /d "%~dp0"

git add -A
if errorlevel 1 goto :err

set /p msg="Commit message: "
if "%msg%"=="" set msg=update

git commit -m "%msg%"
if errorlevel 1 (
  echo Nothing to commit.
  pause
  exit /b 0
)

git push
if errorlevel 1 goto :err

echo.
echo Pushed. Vercel will auto-deploy.
pause
exit /b 0

:err
echo.
echo Push failed.
pause
exit /b 1
