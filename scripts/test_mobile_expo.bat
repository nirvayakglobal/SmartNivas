@echo off
title Smart Nivas - Mobile Expo Testing
setlocal EnableDelayedExpansion

echo =====================================================================
echo  SMART NIVAS - MOBILE APP EXPO TESTING
echo =====================================================================
echo.

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI\"
cd /d "%ROOT_DIR%mobile_application"

if not exist node_modules\expo-location (
    echo [1/3] Installing mobile_application dependencies...
    call npm.cmd install
    if errorlevel 1 goto :error
) else (
    echo [1/3] Dependencies already installed.
)

echo.
echo [2/3] Backend API Configuration:
echo   - Default (No / Enter): Production API (https://smartnivas.nirvayakglobal.com)
echo   - Local (y):            Local Flask API on port 5001 (or custom tunnel URL)
echo.
set "USE_LOCAL="
set /p USE_LOCAL="Do you want to test against the local backend API? (y/N) [N]: "
if "%USE_LOCAL%"=="" set "USE_LOCAL=N"

set "EXPO_PUBLIC_API_URL="
if /i "%USE_LOCAL%"=="y" (
    set "LAN_IP="
    for /f "usebackq delims=" %%i in (`powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notlike '*Loopback*' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1 -ExpandProperty IPAddress)"`) do set "LAN_IP=%%i"
    if "!LAN_IP!"=="" set "LAN_IP=127.0.0.1"

    set "DEFAULT_LOCAL_API=http://!LAN_IP!:5001"
    echo.
    echo   Detected LAN IP: !LAN_IP!
    echo   Press Enter to use !DEFAULT_LOCAL_API! ^(same Wi-Fi^),
    echo   or paste an ngrok/tunnel URL if testing over mobile data.
    set "CUSTOM_API="
    set /p CUSTOM_API="Local API URL [!DEFAULT_LOCAL_API!]: "
    if "!CUSTOM_API!"=="" set "CUSTOM_API=!DEFAULT_LOCAL_API!"
    set "EXPO_PUBLIC_API_URL=!CUSTOM_API!"
    echo   -> Using Local API: !EXPO_PUBLIC_API_URL!

    powershell -NoProfile -Command "if ((New-Object System.Net.Sockets.TcpClient).ConnectAsync('127.0.0.1', 5001).Wait(300)) { exit 0 } else { exit 1 }" >nul 2>&1
    if errorlevel 1 (
        echo   -> Starting Local Flask ^(port 5001^) in the same console...
        if not exist "%ROOT_DIR%logs" mkdir "%ROOT_DIR%logs"
        start "" /b powershell -NoProfile -Command "Set-Location '%ROOT_DIR%'; $cfg = if (Test-Path 'Publish\web.config') { 'Publish\web.config' } else { 'web.config' }; [xml]$x = Get-Content $cfg; $x.SelectNodes('//environmentVariable') | Where-Object { $_.name -like 'MYSQL_*' } | ForEach-Object { [Environment]::SetEnvironmentVariable($_.name, $_.value, 'Process') }; python -m flask --app passenger_wsgi:application run --host 0.0.0.0 --port 5001 *> '%ROOT_DIR%logs\local_api_5001.log'"
        powershell -NoProfile -Command "$deadline = (Get-Date).AddSeconds(20); while ((Get-Date) -lt $deadline) { if ((New-Object System.Net.Sockets.TcpClient).ConnectAsync('127.0.0.1', 5001).Wait(300)) { Write-Host '   -> Local Flask API is ready on port 5001.'; exit 0 }; Start-Sleep -Milliseconds 400 }; Write-Host '   -> [WARN] Local Flask still starting; continuing to Expo...'"
    ) else (
        echo   -> Local Flask ^(port 5001^) is already running.
    )
) else (
    echo   -> Using Production API: https://smartnivas.nirvayakglobal.com
)

echo.
echo [3/3] Choose how to test on your mobile device:
echo   [1] Expo Go - Tunnel Mode (ngrok) [Default - Works on any network]
echo   [2] Expo Go - Same Wi-Fi (LAN)
echo   [3] Android USB / Emulator (Native build: expo run:android)
echo.
set "MODE="
set /p MODE="Enter choice (1, 2, or 3) [1]: "
if "%MODE%"=="" set "MODE=1"

echo.
if "%MODE%"=="1" (
    echo  - Starting Expo in Tunnel Mode ^(ngrok^)...
    echo  - Open the "Expo Go" app on your phone and scan the QR code below.
    echo  - Press "r" in this window anytime to reload the app.
    echo =====================================================================
    echo.
    call npx.cmd expo start --tunnel ngrok --clear
) else if "%MODE%"=="2" (
    echo  - Starting Expo in LAN Mode...
    echo  - Open the "Expo Go" app on your phone ^(same Wi-Fi as this PC^).
    echo  - Scan the QR code below ^(Android: inside Expo Go; iOS: Camera app^).
    echo  - Press "r" in this window anytime to reload the app.
    echo =====================================================================
    echo.
    call npx.cmd expo start --clear
) else if "%MODE%"=="3" (
    echo  - Make sure USB Debugging is enabled on your Android phone ^(or emulator is running^).
    echo =====================================================================
    echo.
    call npx.cmd expo run:android
) else (
    echo [ERROR] Invalid choice "%MODE%". Please enter 1, 2, or 3.
    goto :error
)

if errorlevel 1 goto :error
exit /b 0

:error
echo.
echo =====================================================================
echo  EXPO LAUNCH FAILED. Check the error output above.
echo =====================================================================
pause
exit /b 1
