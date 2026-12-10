@echo off
setlocal enabledelayedexpansion

:: =======================================================
::  qr8ed Extension Installer - Brave / Windows
::  Downloads extension from GitHub and installs via policy
:: =======================================================

:: Check for admin privileges
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting administrator privileges...
    powershell -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

echo.
echo  qr8ed Extension Installer
echo  Browser: Brave / Windows
echo  ----------------------------------------
echo.

set "INSTALL_DIR=%ProgramFiles%\qr8ed\extension"

:: Create directories
if not exist "%INSTALL_DIR%\icons" mkdir "%INSTALL_DIR%\icons"
if not exist "%INSTALL_DIR%\content-scripts" mkdir "%INSTALL_DIR%\content-scripts"

echo [1/4] Downloading extension from GitHub...
powershell -Command "Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/kausahecker/qr8ed/main/extension/manifest.json' -OutFile '%INSTALL_DIR%\manifest.json'" >nul 2>&1
if %errorlevel% neq 0 ( echo    Failed to download manifest.json & goto :error )
powershell -Command "Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/kausahecker/qr8ed/main/extension/background.js' -OutFile '%INSTALL_DIR%\background.js'" >nul 2>&1
if %errorlevel% neq 0 ( echo    Failed to download background.js & goto :error )
powershell -Command "Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/kausahecker/qr8ed/main/extension/sidepanel.html' -OutFile '%INSTALL_DIR%\sidepanel.html'" >nul 2>&1
if %errorlevel% neq 0 ( echo    Failed to download sidepanel.html & goto :error )
powershell -Command "Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/kausahecker/qr8ed/main/extension/sidepanel.js' -OutFile '%INSTALL_DIR%\sidepanel.js'" >nul 2>&1
if %errorlevel% neq 0 ( echo    Failed to download sidepanel.js & goto :error )
powershell -Command "Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/kausahecker/qr8ed/main/extension/icons/icon16.png' -OutFile '%INSTALL_DIR%\icons\icon16.png'" >nul 2>&1
if %errorlevel% neq 0 ( echo    Failed to download icons/icon16.png & goto :error )
powershell -Command "Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/kausahecker/qr8ed/main/extension/icons/icon32.png' -OutFile '%INSTALL_DIR%\icons\icon32.png'" >nul 2>&1
if %errorlevel% neq 0 ( echo    Failed to download icons/icon32.png & goto :error )
powershell -Command "Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/kausahecker/qr8ed/main/extension/icons/icon48.png' -OutFile '%INSTALL_DIR%\icons\icon48.png'" >nul 2>&1
if %errorlevel% neq 0 ( echo    Failed to download icons/icon48.png & goto :error )
powershell -Command "Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/kausahecker/qr8ed/main/extension/icons/icon128.png' -OutFile '%INSTALL_DIR%\icons\icon128.png'" >nul 2>&1
if %errorlevel% neq 0 ( echo    Failed to download icons/icon128.png & goto :error )
powershell -Command "Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/kausahecker/qr8ed/main/extension/content-scripts/spotify.js' -OutFile '%INSTALL_DIR%\content-scripts\spotify.js'" >nul 2>&1
if %errorlevel% neq 0 ( echo    Failed to download content-scripts/spotify.js & goto :error )
powershell -Command "Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/kausahecker/qr8ed/main/extension/content-scripts/youtube.js' -OutFile '%INSTALL_DIR%\content-scripts\youtube.js'" >nul 2>&1
if %errorlevel% neq 0 ( echo    Failed to download content-scripts/youtube.js & goto :error )
powershell -Command "Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/kausahecker/qr8ed/main/extension/content-scripts/overlay.js' -OutFile '%INSTALL_DIR%\content-scripts\overlay.js'" >nul 2>&1
if %errorlevel% neq 0 ( echo    Failed to download content-scripts/overlay.js & goto :error )

echo        Download complete.

echo [2/4] Configuring extension...
powershell -Command "& { $m = Get-Content '%INSTALL_DIR%\manifest.json' -Raw | ConvertFrom-Json; $m | Add-Member -NotePropertyName 'update_url' -NotePropertyValue 'https://clients2.google.com/service/update2/crx' -Force; $m | ConvertTo-Json -Depth 10 | Set-Content '%INSTALL_DIR%\manifest.json' -Encoding utf8 }"

echo [3/4] Setting Brave registry policies...
set "POLICY_ROOT=HKLM\SOFTWARE\Policies\BraveSoftware\Brave"

reg add "%POLICY_ROOT%" /f >nul 2>&1
reg add "%POLICY_ROOT%" /v DeveloperToolsAvailability /t REG_DWORD /d 1 /f >nul 2>&1
reg add "%POLICY_ROOT%\ExtensionInstallSources" /f >nul 2>&1
reg add "%POLICY_ROOT%\ExtensionInstallSources" /v 1 /t REG_SZ /d "%INSTALL_DIR%" /f >nul 2>&1

echo [4/4] Creating uninstaller shortcut...
powershell -Command "& {
    $startMenu = [Environment]::GetFolderPath('CommonStartMenu')
    $dir = Join-Path $startMenu 'Programs\qr8ed'
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
    $ws = New-Object -ComObject WScript.Shell
    $sc = $ws.CreateShortcut((Join-Path $dir 'Uninstall qr8ed (Brave).lnk'))
    $sc.TargetPath = '%INSTALL_DIR%\uninstall.bat'
    $sc.Description = 'Uninstall qr8ed extension for Brave'
    $sc.Save()
}"

:: Write embedded uninstaller next to extension
(
echo @echo off
echo setlocal
echo net session ^>nul 2^>^&1
echo if %%errorlevel%% neq 0 ^(
echo     powershell -Command "Start-Process -FilePath '%%~f0' -Verb RunAs"
echo     exit /b
echo ^)
echo echo Uninstalling qr8ed extension for Brave...
echo set "INSTALL_DIR=%%ProgramFiles%%\qr8ed\extension"
echo set "POLICY_ROOT=HKLM\SOFTWARE\Policies\BraveSoftware\Brave"
echo reg delete "%%POLICY_ROOT%%\ExtensionInstallSources" /f ^>nul 2^>^&1
echo reg delete "%%POLICY_ROOT%%\ExtensionSettings" /f ^>nul 2^>^&1
echo powershell -Command "& { $d = Join-Path ([Environment]::GetFolderPath('CommonStartMenu')) 'Programs\qr8ed'; if (Test-Path $d) { Remove-Item -Recurse -Force $d } }"
echo rmdir /s /q "%%INSTALL_DIR%%" 2^>nul
echo dir /b "%%ProgramFiles%%\qr8ed" 2^>nul ^| findstr . ^>nul ^|^| rmdir "%%ProgramFiles%%\qr8ed" 2^>nul
echo echo.
echo echo qr8ed extension for Brave has been removed.
echo echo Please restart Brave for changes to take effect.
echo pause
) > "%INSTALL_DIR%\uninstall.bat"

echo.
echo  ----------------------------------------
echo  Installation complete!
echo.
echo  1. Close and reopen Brave
echo  2. The qr8ed extension will appear
echo     in your extensions bar
echo.
echo  To uninstall: Start Menu ^> qr8ed ^> Uninstall
echo  ----------------------------------------
echo.
pause
exit /b

:error
echo.
echo  Installation failed - could not download extension files.
echo  Check your internet connection and try again.
pause
exit /b 1
