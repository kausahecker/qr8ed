@echo off
setlocal

:: =======================================================
::  qr8ed Extension Uninstaller ??? Chrome / Windows
:: =======================================================

:: Check for admin privileges
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting administrator privileges...
    powershell -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

echo.
echo  Uninstalling qr8ed extension for Chrome...
echo.

:: Remove extension files
set "INSTALL_DIR=%ProgramFiles%\qr8ed\extension"
if exist "%INSTALL_DIR%" (
    echo [1/3] Removing extension files...
    rmdir /s /q "%INSTALL_DIR%"
)

:: Remove parent dir if empty
dir /b "%ProgramFiles%\qr8ed" 2>nul | findstr . >nul || rmdir "%ProgramFiles%\qr8ed" 2>nul

:: Remove registry policies
echo [2/3] Removing registry policies...
reg delete "HKLM\SOFTWARE\Policies\Google\Chrome\ExtensionInstallForcelist" /f >nul 2>&1
reg delete "HKLM\SOFTWARE\Policies\Google\Chrome\ExtensionSettings" /f >nul 2>&1

:: Remove registry entries for install sources
set "SOURCES_KEY=HKLM\SOFTWARE\Policies\Google\Chrome\ExtensionInstallSources"
reg delete "%SOURCES_KEY%" /f >nul 2>&1

:: Remove Start Menu shortcut
echo [3/3] Removing shortcuts...
powershell -Command "& {
    $startMenu = [Environment]::GetFolderPath('CommonStartMenu')
    $shortcutDir = Join-Path $startMenu 'Programs\qr8ed'
    $link = Join-Path $shortcutDir 'Uninstall qr8ed (Chrome).lnk'
    if (Test-Path $link) { Remove-Item $link -Force }
    if ((Test-Path $shortcutDir) -and -not (Get-ChildItem $shortcutDir)) { Remove-Item $shortcutDir -Force }
}"

echo.
echo  qr8ed extension for Chrome has been uninstalled.
echo  Please restart Chrome for changes to take effect.
echo.
pause
