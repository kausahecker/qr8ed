@echo off
title qr8ed — browser extension
cd /d "%~dp0"

echo.
echo  qr8ed Browser Extension
echo  ========================
echo.
echo  To load the extension:
echo    1. Open chrome://extensions
echo    2. Enable "Developer mode" (top right)
echo    3. Click "Load unpacked"
echo    4. Select: %~dp0extension
echo.
echo  Press any key to open chrome://extensions...
pause >nul
start "" "chrome://extensions"
