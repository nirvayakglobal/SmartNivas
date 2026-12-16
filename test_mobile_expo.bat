@echo off
title Smart Nivas - Mobile Expo Testing

echo =====================================================================
echo  SMART NIVAS - MOBILE APP EXPO TESTING
echo =====================================================================
echo.

cd /d "%~dp0mobile_application"

if not exist node_modules\expo-location (
    echo [1/2] Installing mobile_application dependencies...
    call npm install
    if errorlevel 1 goto :error
) else (
    echo [1/2] Dependencies already installed.
)

echo.
echo Choose how to test on your mobile device:
echo   [1] Expo Go - Same Wi-Fi (LAN)  [Default - Fastest]
echo   [2] Expo Go - Tunnel Mode (Different Wi-Fi / Mobile Data)
echo   [3] Android USB / Emulator (Native build: expo run:android)
echo.
set "MODE="
set /p MODE="Enter choice (1, 2, or 3) [1]: "
if "%MODE%"=="" set "MODE=1"

echo.
echo [2/2] Starting Expo...
if "%MODE%"=="1" (
    echo  - Open the "Expo Go" app on your phone ^(same Wi-Fi as this PC^).
    echo  - Scan the QR code below ^(Android: inside Expo Go; iOS: Camera app^).
    echo  - Press "r" in this window anytime to reload the app.
    echo =====================================================================
    echo.
    call npx expo start --clear
) else if "%MODE%"=="2" (
    echo  - Open the "Expo Go" app on your phone.
    echo  - Scan the QR code below once the tunnel URL is ready.
    echo =====================================================================
    echo.
    call npx expo start --tunnel ngrok --clear
) else if "%MODE%"=="3" (
    echo  - Make sure USB Debugging is enabled on your Android phone ^(or emulator is running^).
    echo =====================================================================
    echo.
    call npx expo run:android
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
