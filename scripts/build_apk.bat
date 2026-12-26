@echo off
title Smart Nivas - Local Android APK Build

echo =====================================================================
echo  SMART NIVAS - LOCAL ANDROID APK BUILD
echo =====================================================================
echo.

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"
cd /d "%ROOT_DIR%\mobile_application"

if "%ANDROID_HOME%"=="" (
    if exist "%LOCALAPPDATA%\Android\Sdk" (
        set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
        set "PATH=%LOCALAPPDATA%\Android\Sdk\platform-tools;%PATH%"
    )
)

if not "%JAVA_HOME%"=="" (
    if not exist "%JAVA_HOME%\bin\java.exe" set "JAVA_HOME="
    if not exist "%JAVA_HOME%\lib\jvm.cfg" set "JAVA_HOME="
)

if not exist node_modules (
    echo [1/4] Installing dependencies...
    call npm install
    if errorlevel 1 goto :error
) else (
    echo [1/4] Dependencies already installed.
)

for /f "usebackq delims=" %%v in (`powershell -NoProfile -Command "(Get-Content 'app.json' | ConvertFrom-Json).expo.version"`) do set APP_VERSION=%%v
if "%APP_VERSION%"=="" set APP_VERSION=1.0.0
echo       App Version: v%APP_VERSION%
echo.

if not exist android (
    echo [2/4] Generating native Android project ^(expo prebuild^)...
    call npx expo prebuild --platform android --no-install
    if errorlevel 1 goto :error
) else (
    echo [2/4] Native Android project already exists.
)

echo [3/4] Building Release APK locally with Gradle...
set "GRADLE_OPTS=-Djava.net.preferIPv4Stack=true"
cd android
call gradlew.bat assembleRelease
if errorlevel 1 goto :error
cd ..

set "APK_DIR=%ROOT_DIR%\apk"
if not exist "%APK_DIR%" mkdir "%APK_DIR%"
set APK_SRC=android\app\build\outputs\apk\release\app-release.apk
set APK_DEST=%APK_DIR%\SmartNivas-v%APP_VERSION%.apk

if not exist "%APK_SRC%" (
    echo [ERROR] Expected APK not found at %APK_SRC%
    goto :error
)

echo [4/4] Copying APK to %APK_DEST% ...
copy /y "%APK_SRC%" "%APK_DEST%" >nul

echo.
echo =====================================================================
echo  SUCCESS! APK generated locally:
echo  %APK_DEST%
echo =====================================================================
pause
exit /b 0

:error
echo.
echo =====================================================================
echo  BUILD FAILED. Check the error output above.
echo  Requirements: Java JDK 17+ and Android SDK ^(ANDROID_HOME^) installed.
echo =====================================================================
pause
exit /b 1
