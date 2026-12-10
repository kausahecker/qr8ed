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

    $extensionsUrl = switch ($browser.Slug) {
        "chrome" { "chrome://extensions" }
        "edge"   { "edge://extensions" }
        "brave"  { "brave://extensions" }
        "opera"  { "opera://extensions" }
    }


    $installerContent = @"
@echo off
setlocal enabledelayedexpansion

:: =======================================================
::  qr8ed Extension Installer - $($browser.Name) / Windows
::  Downloads extension from GitHub
:: =======================================================

echo.
echo  qr8ed Extension Installer
echo  Browser: $($browser.Name) / Windows
echo  ========================================
echo.

set "INSTALL_DIR=%LOCALAPPDATA%\qr8ed\extension"

:: Create directories
if not exist "%INSTALL_DIR%\icons" mkdir "%INSTALL_DIR%\icons"
if not exist "%INSTALL_DIR%\content-scripts" mkdir "%INSTALL_DIR%\content-scripts"

echo  [1/2] Downloading extension from GitHub...
echo.
$downloadCmds
echo         Download complete.
echo.

echo  [2/2] Opening $($browser.Name) extensions page...
start $extensionsUrl

echo.
echo  ========================================
echo  Almost done! Complete these steps:
echo.
echo   1. Go to $extensionsUrl
echo      (should have opened automatically)
echo   2. Turn on "Developer mode" (top right)
echo   3. Click "Load unpacked"
echo   4. Select this folder:
echo      %INSTALL_DIR%
echo.
echo  The folder path has been copied to
echo  your clipboard.
echo  ========================================
echo.

echo %INSTALL_DIR%| clip

pause
exit /b

:error
echo.
echo  Installation failed - could not download files.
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
