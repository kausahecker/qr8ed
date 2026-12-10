<#
.SYNOPSIS
    Builds self-contained qr8ed browser extension installers for Windows.
    Each installer downloads the extension from GitHub and installs via registry policy.
.USAGE
    powershell -ExecutionPolicy Bypass -File build.ps1
#>

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$OutDir = Join-Path $ScriptDir "dist"

$REPO = "kausahecker/qr8ed"
$BRANCH = "main"
$RAW_BASE = "https://raw.githubusercontent.com/$REPO/$BRANCH/extension"

if (Test-Path $OutDir) {
    Remove-Item -Recurse -Force $OutDir
}
New-Item -ItemType Directory -Force $OutDir | Out-Null

$ExtFiles = @(
    "manifest.json"
    "background.js"
    "sidepanel.html"
    "sidepanel.js"
    "icons/icon16.png"
    "icons/icon32.png"
    "icons/icon48.png"
    "icons/icon128.png"
    "content-scripts/spotify.js"
    "content-scripts/youtube.js"
    "content-scripts/overlay.js"
)

$Browsers = @(
    @{ Name = "Chrome"; Slug = "chrome"; PolicyRoot = "SOFTWARE\Policies\Google\Chrome" }
    @{ Name = "Edge";   Slug = "edge";   PolicyRoot = "SOFTWARE\Policies\Microsoft\Edge" }
    @{ Name = "Brave";  Slug = "brave";  PolicyRoot = "SOFTWARE\Policies\BraveSoftware\Brave" }
    @{ Name = "Opera";  Slug = "opera";  PolicyRoot = "SOFTWARE\Policies\Opera" }
)

foreach ($browser in $Browsers) {
    $installerName = "qr8ed-$($browser.Slug)-windows.bat"
    $uninstallerName = "qr8ed-$($browser.Slug)-windows-uninstall.bat"

    # Build the download commands for each extension file
    $downloadCmds = ""
    foreach ($f in $ExtFiles) {
        $url = "$RAW_BASE/$f"
        $dest = "%INSTALL_DIR%\$($f -replace '/','\') "
        $downloadCmds += "powershell -Command ""Invoke-WebRequest -Uri '$url' -OutFile '$($dest.Trim())'"" >nul 2>&1`r`nif %errorlevel% neq 0 ( echo    Failed to download $f & goto :error )`r`n"
    }

    $installerContent = @"
@echo off
setlocal enabledelayedexpansion

:: =======================================================
::  qr8ed Extension Installer - $($browser.Name) / Windows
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
echo  Browser: $($browser.Name) / Windows
echo  ----------------------------------------
echo.

set "INSTALL_DIR=%ProgramFiles%\qr8ed\extension"

:: Create directories
if not exist "%INSTALL_DIR%\icons" mkdir "%INSTALL_DIR%\icons"
if not exist "%INSTALL_DIR%\content-scripts" mkdir "%INSTALL_DIR%\content-scripts"

echo [1/4] Downloading extension from GitHub...
$downloadCmds
echo        Download complete.

echo [2/4] Configuring extension...
powershell -Command "& { `$m = Get-Content '%INSTALL_DIR%\manifest.json' -Raw | ConvertFrom-Json; `$m | Add-Member -NotePropertyName 'update_url' -NotePropertyValue 'https://clients2.google.com/service/update2/crx' -Force; `$m | ConvertTo-Json -Depth 10 | Set-Content '%INSTALL_DIR%\manifest.json' -Encoding utf8 }"

echo [3/4] Setting $($browser.Name) registry policies...
set "POLICY_ROOT=HKLM\$($browser.PolicyRoot)"

reg add "%POLICY_ROOT%" /f >nul 2>&1
reg add "%POLICY_ROOT%" /v DeveloperToolsAvailability /t REG_DWORD /d 1 /f >nul 2>&1
reg add "%POLICY_ROOT%\ExtensionInstallSources" /f >nul 2>&1
reg add "%POLICY_ROOT%\ExtensionInstallSources" /v 1 /t REG_SZ /d "%INSTALL_DIR%" /f >nul 2>&1

echo [4/4] Creating uninstaller shortcut...
powershell -Command "& {
    `$startMenu = [Environment]::GetFolderPath('CommonStartMenu')
    `$dir = Join-Path `$startMenu 'Programs\qr8ed'
    if (-not (Test-Path `$dir)) { New-Item -ItemType Directory -Force `$dir | Out-Null }
    `$ws = New-Object -ComObject WScript.Shell
    `$sc = `$ws.CreateShortcut((Join-Path `$dir 'Uninstall qr8ed ($($browser.Name)).lnk'))
    `$sc.TargetPath = '%INSTALL_DIR%\uninstall.bat'
    `$sc.Description = 'Uninstall qr8ed extension for $($browser.Name)'
    `$sc.Save()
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
echo echo Uninstalling qr8ed extension for $($browser.Name)...
echo set "INSTALL_DIR=%%ProgramFiles%%\qr8ed\extension"
echo set "POLICY_ROOT=HKLM\$($browser.PolicyRoot)"
echo reg delete "%%POLICY_ROOT%%\ExtensionInstallSources" /f ^>nul 2^>^&1
echo reg delete "%%POLICY_ROOT%%\ExtensionSettings" /f ^>nul 2^>^&1
echo powershell -Command "& { `$d = Join-Path ([Environment]::GetFolderPath('CommonStartMenu')) 'Programs\qr8ed'; if (Test-Path `$d) { Remove-Item -Recurse -Force `$d } }"
echo rmdir /s /q "%%INSTALL_DIR%%" 2^>nul
echo dir /b "%%ProgramFiles%%\qr8ed" 2^>nul ^| findstr . ^>nul ^|^| rmdir "%%ProgramFiles%%\qr8ed" 2^>nul
echo echo.
echo echo qr8ed extension for $($browser.Name) has been removed.
echo echo Please restart $($browser.Name) for changes to take effect.
echo pause
) > "%INSTALL_DIR%\uninstall.bat"

echo.
echo  ----------------------------------------
echo  Installation complete!
echo.
echo  1. Close and reopen $($browser.Name)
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
"@

    $batPath = Join-Path $OutDir $installerName
    Set-Content -Path $batPath -Value $installerContent -Encoding ASCII

    # Compile .bat into a self-contained .exe using C# compiler
    $exeName = "qr8ed-$($browser.Slug)-windows.exe"
    $exePath = Join-Path $OutDir $exeName

    # Base64-encode the bat content so it can be embedded in the C# source
    $batBytes = [System.IO.File]::ReadAllBytes($batPath)
    $b64 = [Convert]::ToBase64String($batBytes)

    $csPath = Join-Path $OutDir "temp-$($browser.Slug).cs"
    $csContent = @"
using System;
using System.Diagnostics;
using System.IO;

class Program {
    static void Main() {
        string bat = Convert.FromBase64String("$b64").Length > 0
            ? System.Text.Encoding.ASCII.GetString(Convert.FromBase64String("$b64"))
            : "";
        string tmp = Path.Combine(Path.GetTempPath(), "qr8ed-$($browser.Slug)-install.bat");
        File.WriteAllText(tmp, bat);
        var p = Process.Start(new ProcessStartInfo {
            FileName = "cmd.exe",
            Arguments = "/c \"" + tmp + "\"",
            UseShellExecute = true
        });
        if (p != null) p.WaitForExit();
        try { File.Delete(tmp); } catch {}
    }
}
"@

    Set-Content -Path $csPath -Value $csContent -Encoding UTF8

    # Find csc.exe from .NET Framework
    $csc = Join-Path ([System.Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()) "csc.exe"
    if (-not (Test-Path $csc)) {
        Write-Host "ERROR: csc.exe not found" -ForegroundColor Red
        continue
    }

    & $csc /nologo /target:winexe /out:$exePath $csPath 2>&1 | Out-Null
    Remove-Item $csPath -ErrorAction SilentlyContinue
    Remove-Item $batPath -ErrorAction SilentlyContinue

    if (Test-Path $exePath) {
        Write-Host "Built: $exeName"
    } else {
        Write-Host "ERROR: Failed to build $exeName" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "All installers built to: $OutDir"
