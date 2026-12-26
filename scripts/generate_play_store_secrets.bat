@echo off
setlocal EnableDelayedExpansion

REM ============================================================================
REM SmartNivas - Generate Google Play Upload Keystore & Upload GitHub Secrets
REM ============================================================================

set "SCRIPT_DIR=%~dp0"
for %%I in ("%SCRIPT_DIR%..") do set "PROJECT_ROOT=%%~fI"

set "GOOGLE_SERVICES=%PROJECT_ROOT%\mobile_application\google-services.json"
set "KEYSTORE_PATH=%USERPROFILE%\smartnivas-upload-key.keystore"
set "KEY_ALIAS=smartnivas-upload"
set "OUT_DIR=%USERPROFILE%\smartnivas-github-secrets"

echo.
echo ============================================================================
echo   SmartNivas - Play Store Keystore ^& GitHub Secrets Setup
echo ============================================================================
echo   Project Root : %PROJECT_ROOT%
echo   Keystore Out : %KEYSTORE_PATH%
echo ============================================================================
echo.

if not exist "%OUT_DIR%" mkdir "%OUT_DIR%"

REM --- 1. Locate keytool.exe --------------------------------------------------
set "KEYTOOL_EXE="
where keytool >nul 2>&1
if %errorlevel%==0 set "KEYTOOL_EXE=keytool"
if not defined KEYTOOL_EXE if defined JAVA_HOME if exist "%JAVA_HOME%\bin\keytool.exe" set "KEYTOOL_EXE=%JAVA_HOME%\bin\keytool.exe"
if not defined KEYTOOL_EXE if exist "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" set "KEYTOOL_EXE=C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe"
if not defined KEYTOOL_EXE (
    for /d %%D in ("C:\Program Files\Java\jdk*") do if exist "%%~fD\bin\keytool.exe" set "KEYTOOL_EXE=%%~fD\bin\keytool.exe"
)
if not defined KEYTOOL_EXE (
    for /d %%D in ("C:\Program Files\Eclipse Adoptium\jdk*") do if exist "%%~fD\bin\keytool.exe" set "KEYTOOL_EXE=%%~fD\bin\keytool.exe"
)

if not defined KEYTOOL_EXE (
    echo [ERROR] Could not find keytool.exe.
    echo Please install Java JDK 17 or Android Studio, or add keytool to PATH.
    pause
    exit /b 1
)
echo [OK] Using keytool: "%KEYTOOL_EXE%"
echo.

REM --- 2. Prompt passwords & generate keystore if needed ----------------------
set "STORE_PASS="
set "KEY_PASS="

if exist "%KEYSTORE_PATH%" goto :reuse_keystore

echo [STEP 1/4] Creating new Android upload keystore...
echo            (Note: Characters you type below WILL be visible in this prompt.)
echo.
set /p "STORE_PASS=Choose a keystore password - min 6 chars: "
if "!STORE_PASS!"=="" (
    echo [ERROR] Password cannot be empty.
    pause
    exit /b 1
)
set /p "KEY_PASS=Choose a key password - press Enter to use same password: "
if "!KEY_PASS!"=="" set "KEY_PASS=!STORE_PASS!"
echo.
echo Enter certificate details when prompted ^(e.g. SmartNivas / Niravayak Global / IN^):
"%KEYTOOL_EXE%" -genkeypair -v -storetype PKCS12 -keystore "%KEYSTORE_PATH%" -alias "%KEY_ALIAS%" -keyalg RSA -keysize 2048 -validity 10000 -storepass "!STORE_PASS!" -keypass "!KEY_PASS!"
if errorlevel 1 (
    echo [ERROR] keytool failed. Aborting.
    pause
    exit /b 1
)
echo.
echo [OK] Keystore created at: %KEYSTORE_PATH%
goto :after_keystore

:reuse_keystore
echo [INFO] Keystore already exists at: %KEYSTORE_PATH%
echo        Reusing existing keystore.
echo.
set /p "STORE_PASS=Enter existing keystore password: "
set /p "KEY_PASS=Enter existing key password - press Enter if same: "
if "!KEY_PASS!"=="" set "KEY_PASS=!STORE_PASS!"

:after_keystore
echo.

REM --- 3. Encode google-services.json -----------------------------------------
echo [STEP 2/4] Encoding google-services.json to Base64...
set "HAS_GOOGLE_SERVICES=0"
if not exist "%GOOGLE_SERVICES%" (
    echo [WARN] Not found: "%GOOGLE_SERVICES%"
    echo        Skipping GOOGLE_SERVICES_JSON_BASE64.
    goto :after_google_services
)

powershell -NoProfile -Command "[Convert]::ToBase64String([IO.File]::ReadAllBytes('%GOOGLE_SERVICES%')) | Set-Content -NoNewline '%OUT_DIR%\GOOGLE_SERVICES_JSON_BASE64.txt'"
if errorlevel 1 (
    echo [ERROR] Failed to encode google-services.json
    pause
    exit /b 1
)
set "HAS_GOOGLE_SERVICES=1"
echo [OK] Encoded google-services.json

:after_google_services
echo.

REM --- 4. Encode upload keystore ----------------------------------------------
echo [STEP 3/4] Encoding upload keystore to Base64...
powershell -NoProfile -Command "[Convert]::ToBase64String([IO.File]::ReadAllBytes('%KEYSTORE_PATH%')) | Set-Content -NoNewline '%OUT_DIR%\ANDROID_UPLOAD_KEYSTORE_BASE64.txt'"
if errorlevel 1 (
    echo [ERROR] Failed to encode keystore
    pause
    exit /b 1
)
echo [OK] Encoded upload keystore
echo.

REM --- 5. Upload directly to GitHub via gh CLI (if available) -----------------
echo [STEP 4/4] GitHub Secrets Upload
where gh >nul 2>&1
if not %errorlevel%==0 (
    echo [INFO] GitHub CLI is not installed.
    echo        To enable auto-upload next time, run: winget install GitHub.cli
    goto :manual_summary
)

set /p "DO_UPLOAD=Upload all secrets directly to GitHub now? [Y/N]: "
if /i not "%DO_UPLOAD%"=="Y" goto :manual_summary

pushd "%PROJECT_ROOT%"

gh auth status >nul 2>&1
if not %errorlevel%==0 (
    echo [INFO] Please sign in to GitHub CLI in this console:
    gh auth login
    if errorlevel 1 (
        echo [ERROR] GitHub login failed. Falling back to manual summary.
        popd
        goto :manual_summary
    )
)

echo.
echo Uploading secrets to GitHub repository...

if "%HAS_GOOGLE_SERVICES%"=="1" (
    gh secret set GOOGLE_SERVICES_JSON_BASE64 < "%OUT_DIR%\GOOGLE_SERVICES_JSON_BASE64.txt"
    if errorlevel 1 goto :upload_failed
    echo   [OK] GOOGLE_SERVICES_JSON_BASE64
)

gh secret set ANDROID_UPLOAD_KEYSTORE_BASE64 < "%OUT_DIR%\ANDROID_UPLOAD_KEYSTORE_BASE64.txt"
if errorlevel 1 goto :upload_failed
echo   [OK] ANDROID_UPLOAD_KEYSTORE_BASE64

gh secret set ANDROID_UPLOAD_STORE_PASSWORD --body "!STORE_PASS!"
if errorlevel 1 goto :upload_failed
echo   [OK] ANDROID_UPLOAD_STORE_PASSWORD

gh secret set ANDROID_UPLOAD_KEY_ALIAS --body "%KEY_ALIAS%"
if errorlevel 1 goto :upload_failed
echo   [OK] ANDROID_UPLOAD_KEY_ALIAS

gh secret set ANDROID_UPLOAD_KEY_PASSWORD --body "!KEY_PASS!"
if errorlevel 1 goto :upload_failed
echo   [OK] ANDROID_UPLOAD_KEY_PASSWORD

popd

rmdir /s /q "%OUT_DIR%" >nul 2>&1

echo.
echo ============================================================================
echo   ALL SECRETS UPLOADED TO GITHUB!
echo ============================================================================
echo   Next steps:
echo   1. Back up your keystore safely: %KEYSTORE_PATH%
echo   2. Push .github\workflows\build-android-aab.yml to GitHub
echo   3. Go to GitHub -^> Actions -^> Build_Android_AAB -^> Run workflow
echo ============================================================================
echo.
pause
exit /b 0

:upload_failed
popd
echo.
echo [ERROR] Failed to upload one or more secrets via gh CLI.
echo         Falling back to manual instructions...

:manual_summary
echo.
echo ============================================================================
echo   Manual Setup: Add these 5 secrets in GitHub
echo   Repo -^> Settings -^> Secrets and variables -^> Actions
echo ============================================================================
echo   1. GOOGLE_SERVICES_JSON_BASE64
echo      Value: contents of %OUT_DIR%\GOOGLE_SERVICES_JSON_BASE64.txt
echo.
echo   2. ANDROID_UPLOAD_KEYSTORE_BASE64
echo      Value: contents of %OUT_DIR%\ANDROID_UPLOAD_KEYSTORE_BASE64.txt
echo.
echo   3. ANDROID_UPLOAD_STORE_PASSWORD
echo      Value: the keystore password you entered
echo.
echo   4. ANDROID_UPLOAD_KEY_ALIAS
echo      Value: %KEY_ALIAS%
echo.
echo   5. ANDROID_UPLOAD_KEY_PASSWORD
echo      Value: the key password you entered
echo ============================================================================
echo   SECURITY REMINDER:
echo   - Keep a safe backup of: %KEYSTORE_PATH%
echo   - Delete %OUT_DIR% after pasting the secrets into GitHub.
echo ============================================================================
echo.
explorer "%OUT_DIR%"
pause
