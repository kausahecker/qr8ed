<#
.SYNOPSIS
    Builds qr8ed browser extension installers for Windows.
    Generates one installer per browser: Chrome, Edge, Brave, Opera.
.USAGE
    powershell -ExecutionPolicy Bypass -File build.ps1
#>

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ExtensionDir = Join-Path (Split-Path -Parent $ScriptDir) "extension"
$OutDir = Join-Path $ScriptDir "dist"

if (-not (Test-Path $ExtensionDir)) {
    Write-Error "Extension directory not found at $ExtensionDir"
    exit 1
}

if (Test-Path $OutDir) {
    Remove-Item -Recurse -Force $OutDir
}
New-Item -ItemType Directory -Force $OutDir | Out-Null

$Browsers = @(
    @{ Name = "Chrome";  Slug = "chrome";  RegistryRoot = "HKLM:\SOFTWARE\Policies\Google\Chrome\ExtensionInstallForcelist"; ExtPath = "HKLM:\SOFTWARE\Policies\Google\Chrome\ExtensionSettings" }
    @{ Name = "Edge";    Slug = "edge";    RegistryRoot = "HKLM:\SOFTWARE\Policies\Microsoft\Edge\ExtensionInstallForcelist"; ExtPath = "HKLM:\SOFTWARE\Policies\Microsoft\Edge\ExtensionSettings" }
    @{ Name = "Brave";   Slug = "brave";   RegistryRoot = "HKLM:\SOFTWARE\Policies\BraveSoftware\Brave\ExtensionInstallForcelist"; ExtPath = "HKLM:\SOFTWARE\Policies\BraveSoftware\Brave\ExtensionSettings" }
    @{ Name = "Opera";   Slug = "opera";   RegistryRoot = "HKLM:\SOFTWARE\Policies\Opera\ExtensionInstallForcelist"; ExtPath = "HKLM:\SOFTWARE\Policies\Opera\ExtensionSettings" }
)

foreach ($browser in $Browsers) {
    $installerName = "qr8ed-$($browser.Slug)-windows.bat"
    $uninstallerName = "qr8ed-$($browser.Slug)-windows-uninstall.bat"
    $installerPath = Join-Path $OutDir $installerName
    $uninstallerPath = Join-Path $OutDir $uninstallerName

    # --- INSTALLER ---
    $installerContent = @"
@echo off
setlocal enabledelayedexpansion

:: =======================================================
::  qr8ed Extension Installer — $($browser.Name) / Windows
:: =======================================================

:: Check for admin privileges
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting administrator privileges...
    powershell -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

echo.
echo  ╔══════════════════════════════════════════╗
echo  ║   qr8ed Extension Installer              ║
echo  ║   Browser: $($browser.Name.PadRight(32))║
echo  ║   OS: Windows                            ║
echo  ╚══════════════════════════════════════════╝
echo.

:: Set install directory
set "INSTALL_DIR=%ProgramFiles%\qr8ed\extension"

:: Create install directory
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"
if not exist "%INSTALL_DIR%\icons" mkdir "%INSTALL_DIR%\icons"
if not exist "%INSTALL_DIR%\content-scripts" mkdir "%INSTALL_DIR%\content-scripts"

:: Copy extension files
echo [1/3] Copying extension files...
copy /y "%~dp0..\extension\manifest.json" "%INSTALL_DIR%\" >nul
copy /y "%~dp0..\extension\background.js" "%INSTALL_DIR%\" >nul
copy /y "%~dp0..\extension\sidepanel.html" "%INSTALL_DIR%\" >nul
copy /y "%~dp0..\extension\sidepanel.js" "%INSTALL_DIR%\" >nul
copy /y "%~dp0..\extension\icons\*.*" "%INSTALL_DIR%\icons\" >nul
copy /y "%~dp0..\extension\content-scripts\*.*" "%INSTALL_DIR%\content-scripts\" >nul

:: Write the update_url into manifest for policy-based install
powershell -Command "& { `$m = Get-Content '%INSTALL_DIR%\manifest.json' -Raw | ConvertFrom-Json; `$m | Add-Member -NotePropertyName 'update_url' -NotePropertyValue 'https://clients2.google.com/service/update2/crx' -Force; `$m | ConvertTo-Json -Depth 10 | Set-Content '%INSTALL_DIR%\manifest.json' -Encoding utf8 }"

echo [2/3] Configuring $($browser.Name) extension policy...

:: Create registry path for ExtensionSettings
reg add "$($browser.ExtPath -replace 'HKLM:\\','HKLM\')" /f >nul 2>&1

:: Generate the extension ID from the install path
:: For unpacked extensions loaded via policy, we use the path-based approach
:: Set ExtensionSettings to allow the extension from the install path
powershell -ExecutionPolicy Bypass -Command "& {
    `$extDir = '%INSTALL_DIR%'

    # Create the ExtensionInstallForcelist key
    `$forcelistPath = '$($browser.RegistryRoot -replace 'HKLM:\\','HKLM\')'
    reg add `$forcelistPath /f 2>`$null | Out-Null

    # Find next available index
    `$idx = 1
    while (`$true) {
        `$val = reg query `$forcelistPath /v `$idx 2>`$null
        if (`$LASTEXITCODE -ne 0) { break }
        `$idx++
    }

    # For developer/unpacked extensions, we use a different approach
    # We'll set up the extension via ExtensionSettings with installation_mode
    `$settingsPath = '$($browser.ExtPath -replace 'HKLM:\\','HKLM\')'

    # Use the wildcard policy to allow all unpacked extensions from the install dir
    # Then load via developer mode registry key
    `$devToolsPath = '$($browser.RegistryRoot -replace 'ExtensionInstallForcelist','DeveloperToolsAvailability' -replace 'HKLM:\\','HKLM\')'
    `$parentPath = Split-Path `$devToolsPath
    reg add `$parentPath /f 2>`$null | Out-Null
    reg add `$parentPath /v DeveloperToolsAvailability /t REG_DWORD /d 1 /f 2>`$null | Out-Null

    # Set the unpacked extension load path
    `$loadPath = '$($browser.RegistryRoot -replace 'ExtensionInstallForcelist','ExtensionInstallSources' -replace 'HKLM:\\','HKLM\')'
    reg add `$loadPath /f 2>`$null | Out-Null
    reg add `$loadPath /v 1 /t REG_SZ /d `$extDir /f 2>`$null | Out-Null

    Write-Host '       Registry policies configured.'
}"

echo [3/3] Creating Start Menu shortcut...
powershell -Command "& {
    `$startMenu = [Environment]::GetFolderPath('CommonStartMenu')
    `$shortcutDir = Join-Path `$startMenu 'Programs\qr8ed'
    if (-not (Test-Path `$shortcutDir)) { New-Item -ItemType Directory -Force `$shortcutDir | Out-Null }

    `$ws = New-Object -ComObject WScript.Shell
    `$sc = `$ws.CreateShortcut((Join-Path `$shortcutDir 'Uninstall qr8ed ($($browser.Name)).lnk'))
    `$sc.TargetPath = '%~dp0$uninstallerName'
    `$sc.Description = 'Uninstall qr8ed extension for $($browser.Name)'
    `$sc.Save()
}"

echo.
echo  ╔══════════════════════════════════════════╗
echo  ║   Installation complete!                  ║
echo  ║                                            ║
echo  ║   Next steps:                              ║
echo  ║   1. Close and reopen $($browser.Name.PadRight(22))║
echo  ║   2. The qr8ed extension will appear       ║
echo  ║      in your extensions bar                 ║
echo  ║                                            ║
echo  ║   To uninstall, run:                        ║
echo  ║   $($uninstallerName.PadRight(40))║
echo  ╚══════════════════════════════════════════╝
echo.
pause
"@

    # --- UNINSTALLER ---
    $uninstallerContent = @"
@echo off
setlocal

:: =======================================================
::  qr8ed Extension Uninstaller — $($browser.Name) / Windows
:: =======================================================

:: Check for admin privileges
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting administrator privileges...
    powershell -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

echo.
echo  Uninstalling qr8ed extension for $($browser.Name)...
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
reg delete "$($browser.RegistryRoot -replace 'HKLM:\\','HKLM\')" /f >nul 2>&1
reg delete "$($browser.ExtPath -replace 'HKLM:\\','HKLM\')" /f >nul 2>&1

:: Remove registry entries for install sources
set "SOURCES_KEY=$($browser.RegistryRoot -replace 'ExtensionInstallForcelist','ExtensionInstallSources' -replace 'HKLM:\\','HKLM\')"
reg delete "%SOURCES_KEY%" /f >nul 2>&1

:: Remove Start Menu shortcut
echo [3/3] Removing shortcuts...
powershell -Command "& {
    `$startMenu = [Environment]::GetFolderPath('CommonStartMenu')
    `$shortcutDir = Join-Path `$startMenu 'Programs\qr8ed'
    `$link = Join-Path `$shortcutDir 'Uninstall qr8ed ($($browser.Name)).lnk'
    if (Test-Path `$link) { Remove-Item `$link -Force }
    if ((Test-Path `$shortcutDir) -and -not (Get-ChildItem `$shortcutDir)) { Remove-Item `$shortcutDir -Force }
}"

echo.
echo  qr8ed extension for $($browser.Name) has been uninstalled.
echo  Please restart $($browser.Name) for changes to take effect.
echo.
pause
"@

    Set-Content -Path $installerPath -Value $installerContent -Encoding ASCII
    Set-Content -Path $uninstallerPath -Value $uninstallerContent -Encoding ASCII

    Write-Host "Built: $installerName"
    Write-Host "Built: $uninstallerName"
}

# Build the launcher/picker UI
$pickerContent = @"
@echo off
setlocal

:: =======================================================
::  qr8ed Extension Installer
::  Select your browser and OS
:: =======================================================

echo.
echo  ╔══════════════════════════════════════════╗
echo  ║        qr8ed Extension Installer          ║
echo  ║                                            ║
echo  ║   Select your browser:                     ║
echo  ║                                            ║
echo  ║   [1] Google Chrome                        ║
echo  ║   [2] Microsoft Edge                       ║
echo  ║   [3] Brave                                ║
echo  ║   [4] Opera                                ║
echo  ║                                            ║
echo  ║   [0] Exit                                 ║
echo  ╚══════════════════════════════════════════╝
echo.

set /p choice="  Enter your choice (1-4): "

if "%choice%"=="1" (
    call "%~dp0dist\qr8ed-chrome-windows.bat"
) else if "%choice%"=="2" (
    call "%~dp0dist\qr8ed-edge-windows.bat"
) else if "%choice%"=="3" (
    call "%~dp0dist\qr8ed-brave-windows.bat"
) else if "%choice%"=="4" (
    call "%~dp0dist\qr8ed-opera-windows.bat"
) else if "%choice%"=="0" (
    exit /b
) else (
    echo  Invalid choice. Please try again.
    pause
    call "%~f0"
)
"@

$pickerPath = Join-Path $ScriptDir "install-qr8ed.bat"
Set-Content -Path $pickerPath -Value $pickerContent -Encoding ASCII
Write-Host "Built: install-qr8ed.bat (launcher)"

Write-Host ""
Write-Host "All installers built to: $OutDir"
Write-Host "Run install-qr8ed.bat to start."
