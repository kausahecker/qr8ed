@echo off
title qr8ed — all clients
cd /d "%~dp0"
start "qr8ed web" cmd /c web.bat
start "qr8ed windows" cmd /c windows.bat
start "qr8ed extension" cmd /c extension.bat
