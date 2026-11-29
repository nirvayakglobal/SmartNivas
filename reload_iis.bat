@echo off
title Smart Nivas - Build FE & Reload IIS BE

echo =====================================================================
echo  SMART NIVAS - RELOAD FRONTEND AND BACKEND (IIS)
echo =====================================================================
echo.

cd /d "%~dp0"

echo [1/2] Building Frontend (web_application)...
cd web_application
call npm run build
if errorlevel 1 (
    echo.
    echo [ERROR] Frontend build failed! Backend was NOT restarted.
    pause
    exit /b 1
)
cd ..

echo.
echo [2/2] Reloading Backend in IIS (SmartNivas)...
powershell -NoProfile -Command "try { Import-Module WebAdministration -ErrorAction Stop; Restart-WebAppPool -Name 'SmartNivas' -ErrorAction Stop; Write-Host 'IIS App Pool SmartNivas restarted.' } catch { (Get-Item 'web.config').LastWriteTime = Get-Date; Write-Host 'Touched web.config to trigger IIS reload.' }"

echo.
echo =====================================================================
echo  Done! Live at: https://smartnivas.nirvayakglobal.com
echo =====================================================================
pause
