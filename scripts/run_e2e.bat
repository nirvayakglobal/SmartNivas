@echo off
chcp 65001 >nul
title Smart Nivas E2E - Setup ^& Menu
setlocal EnableDelayedExpansion

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI\"
set "CONSOLE_LOG=%ROOT_DIR%logs\e2e_console_output.txt"
if not "%E2E_LOGGED%"=="1" (
    if not exist "%ROOT_DIR%logs" mkdir "%ROOT_DIR%logs"
    set "E2E_LOGGED=1"
    echo [INFO] Logging full console output to "%CONSOLE_LOG%"
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0e2e_console_logger.ps1" -BatchPath "%~f0" -LogPath "%CONSOLE_LOG%" %*
    exit /b !ERRORLEVEL!
)

echo =====================================================================
echo  SMART NIVAS - ISOLATED E2E AUTOMATION RUNNER
echo  Local Test DB: smart_nivas_e2e (127.0.0.1:3306) ^| Flask: :5002
echo  Production DB is NEVER modified.
echo =====================================================================
echo.

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI\"
set "E2E_DIR=%ROOT_DIR%e2e"
set "ISOLATED_E2E_DIR=%ROOT_DIR%tests\e2e"

if not exist "%E2E_DIR%\package.json" (
    echo [ERROR] e2e\package.json not found.
    pause
    exit /b 1
)

cd /d "%E2E_DIR%"

REM 1. Ensure dependencies and Chromium browser are installed
if not exist "node_modules\@playwright\test" (
    echo [1/5] Installing E2E dependencies...
    call npm.cmd install
    if errorlevel 1 goto :error
) else (
    echo [1/5] E2E dependencies already installed.
)

if not exist "%LOCALAPPDATA%\ms-playwright\chromium*" (
    echo [1/5] Installing Playwright Chromium browser...
    call npx.cmd playwright install chromium
    if errorlevel 1 goto :error
)

if exist "%ISOLATED_E2E_DIR%\package.json" (
    if not exist "%ISOLATED_E2E_DIR%\node_modules\@playwright\test" (
        echo [1/5] Installing isolated tests\e2e dependencies...
        pushd "%ISOLATED_E2E_DIR%"
        call npm.cmd install --no-audit --no-fund
        popd
        if errorlevel 1 goto :error
    )
)

REM 2. Ensure local smart_nivas_e2e DB schema is synced with production (schema-only, 0 data copied)
echo.
echo [2/5] Checking schema parity between Production DB and local smart_nivas_e2e...
python "%E2E_DIR%\scripts\sync_test_db.py" --diff >nul 2>&1
if errorlevel 1 (
    echo   -^> Syncing schema from production to local smart_nivas_e2e...
    python "%E2E_DIR%\scripts\sync_test_db.py" --sync
    if errorlevel 1 (
        python -c "import pymysql, sys; c=pymysql.connect(host='127.0.0.1',user='root',password='',database='smart_nivas_e2e'); cur=c.cursor(); cur.execute('SHOW TABLES'); sys.exit(0 if len(cur.fetchall()) > 0 else 1)" >nul 2>&1
        if errorlevel 1 goto :error
        echo   -^> [WARN] Production DB unreachable/rate-limited; continuing with existing local smart_nivas_e2e schema.
    )
) else (
    echo   -^> Local smart_nivas_e2e schema matches production.
)

REM 2.5. Build Web Application (web_application\dist) so Flask :5002 serves latest UI
echo.
echo [2.5/5] Building web_application bundle...
pushd "%ROOT_DIR%web_application"
call npm.cmd run build
set "WEB_BUILD_EXIT=!ERRORLEVEL!"
popd
if not "%WEB_BUILD_EXIT%"=="0" goto :error

REM 3. Start isolated E2E Flask (:5002 -> smart_nivas_e2e) and Expo Web (:8081)
echo.
echo [3/5] Starting isolated E2E servers (Flask :5002 + Expo Web :8081)...
if not exist "%ROOT_DIR%logs" mkdir "%ROOT_DIR%logs"

powershell -NoProfile -Command "if ((New-Object System.Net.Sockets.TcpClient).ConnectAsync('127.0.0.1', 5002).Wait(300)) { exit 0 } else { exit 1 }" >nul 2>&1
if errorlevel 1 (
    echo   -^> Starting E2E Flask ^(port 5002 -^> 127.0.0.1/smart_nivas_e2e^)...
    start "" /b powershell -NoProfile -Command "Set-Location '%ROOT_DIR%'; python '%E2E_DIR%\scripts\run_e2e_flask.py' *> '%ROOT_DIR%logs\e2e_flask_5002.log'"
) else (
    echo   -^> E2E Flask ^(port 5002^) is already running.
)

powershell -NoProfile -Command "if ((New-Object System.Net.Sockets.TcpClient).ConnectAsync('127.0.0.1', 8081).Wait(300)) { exit 0 } else { exit 1 }" >nul 2>&1
if errorlevel 1 (
    echo   -^> Starting Mobile Expo Web ^(port 8081 -^> http://127.0.0.1:5002^)...
    start "" /b powershell -NoProfile -Command "Set-Location '%ROOT_DIR%mobile_application'; $env:EXPO_PUBLIC_API_URL='http://127.0.0.1:5002'; npx.cmd expo start --web --port 8081 *> '%ROOT_DIR%logs\e2e_expo_8081.log'"
) else (
    echo   -^> Expo Web ^(port 8081^) is already running.
)

echo   -^> Waiting for ports 5002 and 8081 to be ready...
powershell -NoProfile -Command "$deadline = (Get-Date).AddSeconds(90); while ((Get-Date) -lt $deadline) { $p1 = (New-Object System.Net.Sockets.TcpClient).ConnectAsync('127.0.0.1', 5002).Wait(300); $p2 = (New-Object System.Net.Sockets.TcpClient).ConnectAsync('127.0.0.1', 8081).Wait(300); if ($p1 -and $p2) { Write-Host '   -> Both E2E servers are ready.'; exit 0 }; Start-Sleep -Milliseconds 500 }; Write-Host '   -> [WARN] Timed out waiting for servers; proceeding anyway...'"

set "E2E_ADMIN_BASE_URL=http://127.0.0.1:5002"
set "E2E_WEB_BASE_URL=http://127.0.0.1:5002"
set "E2E_API_BASE_URL=http://127.0.0.1:5002"
set "E2E_MOBILE_WEB_URL=http://localhost:8081"

set "REPORT_DIR=%ROOT_DIR%logs\reports"
if not exist "%REPORT_DIR%" mkdir "%REPORT_DIR%"

REM Clear stale JSON/HTML/Maestro reports ONCE at startup (never between menu selections)
del /q "%REPORT_DIR%\pw-*.json" >nul 2>&1
del /q "%REPORT_DIR%\playwright-*-results.json" >nul 2>&1
del /q "%REPORT_DIR%\pytest-gate-push.xml" >nul 2>&1
del /q "%REPORT_DIR%\smartnivas-e2e-summary.html" >nul 2>&1
del /q "%REPORT_DIR%\maestro-report.html" >nul 2>&1
if exist "%REPORT_DIR%\maestro-artifacts" rmdir /s /q "%REPORT_DIR%\maestro-artifacts" >nul 2>&1

set "CHOICE=%~1"
:select_mode
REM 4. Choose test mode
if "%CHOICE%"=="" (
    echo.
    echo [4/5] Select E2E Mode:
    echo   1.  Complete End-to-End Suite ^(Headless Browser + Android Emulator + 100%% Verification^) [Default]
    echo   2.  Complete End-to-End Suite ^(Visible Browser + Android Emulator + 100%% Verification^)
    echo   3.  Backend Gate Push Tests ^(pytest^)
    echo   4.  Primary Lifecycle Suite ^(e2e/ full-lifecycle^)
    echo   5.  Web Public Website ^(W-01^)
    echo   6.  Web Unified ^& Super Admin Login ^(W-02, W-03^)
    echo   7.  Central Super Admin CRM ^(W-05 to W-09^)
    echo   8.  Society Admin Portal ^(W-04, W-10 to W-26^)
    echo   9.  Mobile Expo Web E2E
    echo   10. API Contracts ^(A-01 to A-14^)
    echo   11. Security, PII, IDOR ^& API Contracts
    echo   12. Mobile Web Features Completion
    echo   13. Mobile OS ^& Viewport Compatibility
    echo   14. Full Coverage ^& Responsiveness
    echo   15. Cross-Platform Flows Web ^<^--^> Mobile ^(CP-01 to CP-12^)
    echo   16. Mobile Native Flows ^(Android Emulator Maestro M-01 to M-19^)
    echo   17. All Mobile ^(Expo Web + Compatibility + Maestro^)
    echo   18. Complete End-to-End Suite without Mobile Emulator
    echo.
    echo Enter choice [1-18, default 1]:
    set /p CHOICE=
    if "!CHOICE!"=="" set "CHOICE=1"
)

set "CI_MODE=0"
if /i "%~2"=="--ci" set "CI_MODE=1"
if /i "%~1"=="--ci" (
    set "CHOICE=all"
    set "CI_MODE=1"
)

set "RUN_ISOLATED=0"
set "ISOLATED_PROJECT="
set "ISOLATED_LABEL="
set "RUN_PRIMARY=0"
set "RUN_PYTEST=0"
set "RUN_EMULATOR=0"
set "HEADED_FLAG="
set "PW_CMD=npx.cmd playwright test --project=full-lifecycle --retries=0"

if /i "%CHOICE%"=="1" (
    set "RUN_PYTEST=1"
    set "RUN_PRIMARY=1"
    set "RUN_ISOLATED=1"
    set "RUN_EMULATOR=1"
)
if /i "%CHOICE%"=="all" (
    set "RUN_PYTEST=1"
    set "RUN_PRIMARY=1"
    set "RUN_ISOLATED=1"
    set "RUN_EMULATOR=1"
)
if /i "%CHOICE%"=="full" (
    set "RUN_PYTEST=1"
    set "RUN_PRIMARY=1"
    set "RUN_ISOLATED=1"
    set "RUN_EMULATOR=1"
)
if /i "%CHOICE%"=="2" (
    set "RUN_PYTEST=1"
    set "RUN_PRIMARY=1"
    set "RUN_ISOLATED=1"
    set "RUN_EMULATOR=1"
    set "HEADED_FLAG=--headed"
    set "PW_CMD=npx.cmd playwright test --project=full-lifecycle --headed --retries=0"
)
if /i "%CHOICE%"=="visual" (
    set "RUN_PYTEST=1"
    set "RUN_PRIMARY=1"
    set "RUN_ISOLATED=1"
    set "RUN_EMULATOR=1"
    set "HEADED_FLAG=--headed"
    set "PW_CMD=npx.cmd playwright test --project=full-lifecycle --headed --retries=0"
)
if /i "%CHOICE%"=="headed" (
    set "RUN_PYTEST=1"
    set "RUN_PRIMARY=1"
    set "RUN_ISOLATED=1"
    set "RUN_EMULATOR=1"
    set "HEADED_FLAG=--headed"
    set "PW_CMD=npx.cmd playwright test --project=full-lifecycle --headed --retries=0"
)
if /i "%CHOICE%"=="3" set "RUN_PYTEST=1"
if /i "%CHOICE%"=="pytest" set "RUN_PYTEST=1"
if /i "%CHOICE%"=="4" set "RUN_PRIMARY=1"
if /i "%CHOICE%"=="full-lifecycle" set "RUN_PRIMARY=1"
if /i "%CHOICE%"=="5" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=web-public"
    set "ISOLATED_LABEL=Web Public Website (W-01)"
)
if /i "%CHOICE%"=="web-public" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=web-public"
    set "ISOLATED_LABEL=Web Public Website (W-01)"
)
if /i "%CHOICE%"=="6" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=web-auth"
    set "ISOLATED_LABEL=Web Unified and Super Admin Login (W-02, W-03)"
)
if /i "%CHOICE%"=="web-auth" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=web-auth"
    set "ISOLATED_LABEL=Web Unified and Super Admin Login (W-02, W-03)"
)
if /i "%CHOICE%"=="7" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=web-crm"
    set "ISOLATED_LABEL=Central Super Admin CRM (W-05 to W-09)"
)
if /i "%CHOICE%"=="web-crm" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=web-crm"
    set "ISOLATED_LABEL=Central Super Admin CRM (W-05 to W-09)"
)
if /i "%CHOICE%"=="8" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=web-admin"
    set "ISOLATED_LABEL=Society Admin Portal (W-04, W-10 to W-26)"
)
if /i "%CHOICE%"=="web-admin" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=web-admin"
    set "ISOLATED_LABEL=Society Admin Portal (W-04, W-10 to W-26)"
)
if /i "%CHOICE%"=="9" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=mobile-expo-web"
    set "ISOLATED_LABEL=Mobile Expo Web E2E"
)
if /i "%CHOICE%"=="mobile-expo-web" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=mobile-expo-web"
    set "ISOLATED_LABEL=Mobile Expo Web E2E"
)
if /i "%CHOICE%"=="10" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=api-contracts"
    set "ISOLATED_LABEL=API Contracts (A-01 to A-14)"
)
if /i "%CHOICE%"=="api-contracts" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=api-contracts"
    set "ISOLATED_LABEL=API Contracts (A-01 to A-14)"
)
if /i "%CHOICE%"=="11" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=security"
    set "ISOLATED_LABEL=API Contracts, Security, PII and IDOR (A-01 to A-14)"
)
if /i "%CHOICE%"=="security" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=security"
    set "ISOLATED_LABEL=API Contracts, Security, PII and IDOR (A-01 to A-14)"
)
if /i "%CHOICE%"=="12" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=features"
    set "ISOLATED_LABEL=Mobile Web Features Completion"
)
if /i "%CHOICE%"=="features" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=features"
    set "ISOLATED_LABEL=Mobile Web Features Completion"
)
if /i "%CHOICE%"=="13" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=mobile-compat"
    set "ISOLATED_LABEL=Mobile OS and Viewport Compatibility"
)
if /i "%CHOICE%"=="mobile-compat" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=mobile-compat"
    set "ISOLATED_LABEL=Mobile OS and Viewport Compatibility"
)
if /i "%CHOICE%"=="14" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=full-coverage"
    set "ISOLATED_LABEL=Full Coverage and Responsiveness"
)
if /i "%CHOICE%"=="full-coverage" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=full-coverage"
    set "ISOLATED_LABEL=Full Coverage and Responsiveness"
)
if /i "%CHOICE%"=="15" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=cross-platform"
    set "ISOLATED_LABEL=Cross-Platform Flows Web to Mobile (CP-01 to CP-12)"
)
if /i "%CHOICE%"=="cross-platform" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=cross-platform"
    set "ISOLATED_LABEL=Cross-Platform Flows Web to Mobile (CP-01 to CP-12)"
)
if /i "%CHOICE%"=="16" set "RUN_EMULATOR=1"
if /i "%CHOICE%"=="maestro" set "RUN_EMULATOR=1"
if /i "%CHOICE%"=="17" (
    set "RUN_PYTEST=1"
    set "RUN_ISOLATED=1"
    set "RUN_EMULATOR=1"
    set "ISOLATED_PROJECT=MOBILE_PRESET"
)
if /i "%CHOICE%"=="mobile" (
    set "RUN_PYTEST=1"
    set "RUN_ISOLATED=1"
    set "RUN_EMULATOR=1"
    set "ISOLATED_PROJECT=MOBILE_PRESET"
)
if /i "%CHOICE%"=="18" (
    set "RUN_PYTEST=1"
    set "RUN_PRIMARY=1"
    set "RUN_ISOLATED=1"
    set "RUN_EMULATOR=0"
)
if /i "%CHOICE%"=="no-emulator" (
    set "RUN_PYTEST=1"
    set "RUN_PRIMARY=1"
    set "RUN_ISOLATED=1"
    set "RUN_EMULATOR=0"
)
if /i "%CHOICE%"=="expo-web" (
    set "RUN_PYTEST=1"
    set "RUN_PRIMARY=1"
    set "RUN_ISOLATED=1"
    set "RUN_EMULATOR=0"
)

if "%RUN_PYTEST%%RUN_PRIMARY%%RUN_ISOLATED%%RUN_EMULATOR%"=="0000" (
    echo [ERROR] Invalid selection: "%CHOICE%".
    set "CHOICE="
    if "%CI_MODE%"=="0" goto :select_mode
    goto :error
)

echo.
echo =====================================================================
echo  EXECUTION PLAN ^(Selected Mode: %CHOICE%^)
echo =====================================================================
if "%RUN_PYTEST%"=="1" echo   - Backend Gate Push Tests ^(pytest^)
if "%RUN_PRIMARY%"=="1" echo   - Primary Lifecycle Suite ^(e2e/ full-lifecycle^)
if "%RUN_ISOLATED%"=="1" if "%ISOLATED_PROJECT%"=="" (
    echo   - Web Public Website ^(W-01^)
    echo   - Web Unified ^& Super Admin Login ^(W-02, W-03^)
    echo   - Central Super Admin CRM ^(W-05 to W-09^)
    echo   - Society Admin Portal ^(W-04, W-10 to W-26^)
    echo   - API Contracts, Security, PII ^& IDOR ^(A-01 to A-14^)
    echo   - Mobile Web Features Completion
    echo   - Mobile OS ^& Viewport Compatibility
    echo   - Full Coverage ^& Responsiveness
    echo   - Cross-Platform Flows Web ^<^--^> Mobile ^(CP-01 to CP-12^)
)
if "%RUN_ISOLATED%"=="1" if "%ISOLATED_PROJECT%"=="MOBILE_PRESET" (
    echo   - Mobile Expo Web E2E
    echo   - Mobile OS ^& Viewport Compatibility
)
if "%RUN_ISOLATED%"=="1" if not "%ISOLATED_PROJECT%"=="" if not "%ISOLATED_PROJECT%"=="MOBILE_PRESET" (
    echo   - !ISOLATED_LABEL! ^(!ISOLATED_PROJECT!^)
)
if "%RUN_EMULATOR%"=="1" (
    echo   - Mobile Native Flows ^(Maestro M-01 to M-19 on Android Emulator^)
) else (
    echo   - [SKIP] Mobile Native Flows
)
echo   - Final Consolidated HTML Summary Report ^(logs\reports\smartnivas-e2e-summary.html^)
echo =====================================================================

set "TEST_EXIT=0"
if "%RUN_PYTEST%"=="1" if exist "%ROOT_DIR%tests\test_gate_push_approval.py" (
    title Smart Nivas E2E - Backend Gate Push ^(pytest^)
    echo.
    echo =====================================================================
    echo  [SECTION] Backend Gate Push Tests ^(pytest^)
    echo =====================================================================
    pushd "%ROOT_DIR%"
    call pytest "%ROOT_DIR%tests\test_gate_push_approval.py" -v --junitxml="%REPORT_DIR%\pytest-gate-push.xml"
    set "SEC_EXIT=!ERRORLEVEL!"
    popd
    if "!SEC_EXIT!"=="0" (
        echo  --^> [PASS] Backend Gate Push Tests completed successfully.
    ) else (
        echo  --^> [FAIL] Backend Gate Push Tests failed ^(exit code !SEC_EXIT!^). Continuing to next section...
        set "TEST_EXIT=!SEC_EXIT!"
    )
)

if "%RUN_PRIMARY%"=="1" (
    title Smart Nivas E2E - Primary Lifecycle Suite
    echo.
    echo =====================================================================
    echo  [SECTION] Primary Lifecycle Suite ^(e2e/ full-lifecycle^)
    echo =====================================================================
    call %PW_CMD%
    set "SEC_EXIT=!ERRORLEVEL!"
    if "!SEC_EXIT!"=="0" (
        echo  --^> [PASS] Primary Lifecycle Suite completed successfully.
    ) else (
        echo  --^> [FAIL] Primary Lifecycle Suite failed ^(exit code !SEC_EXIT!^). Continuing to next section...
        set "TEST_EXIT=!SEC_EXIT!"
    )
)

if "%RUN_ISOLATED%"=="1" (
    if exist "%ISOLATED_E2E_DIR%\playwright.config.ts" (
        pushd "%ISOLATED_E2E_DIR%"
        if "%ISOLATED_PROJECT%"=="" (
            for %%S in (
                "web-public|Web Public Website (W-01)"
                "web-auth|Web Unified and Super Admin Login (W-02, W-03)"
                "web-crm|Central Super Admin CRM (W-05 to W-09)"
                "web-admin|Society Admin Portal (W-04, W-10 to W-26)"
                "security|API Contracts, Security, PII and IDOR (A-01 to A-14)"
                "features|Mobile Web Features Completion"
                "mobile-compat|Mobile OS and Viewport Compatibility"
                "full-coverage|Full Coverage and Responsiveness"
                "cross-platform|Cross-Platform Flows Web to Mobile (CP-01 to CP-12)"
            ) do (
                for /f "tokens=1,2 delims=|" %%A in ("%%~S") do (
                    title Smart Nivas E2E - %%B
                    echo.
                    echo =====================================================================
                    echo  [SECTION] %%B
                    echo  Project: %%A
                    echo =====================================================================
                    set "PLAYWRIGHT_JSON_OUTPUT_NAME=%REPORT_DIR%\pw-%%A.json"
                    call npx.cmd playwright test --project=%%A %HEADED_FLAG% --retries=0
                    set "SEC_EXIT=!ERRORLEVEL!"
                    if "!SEC_EXIT!"=="0" (
                        echo  --^> [PASS] %%B completed successfully.
                    ) else (
                        echo  --^> [FAIL] %%B failed ^(exit code !SEC_EXIT!^). Details saved to logs\reports\pw-%%A.json. Continuing...
                        set "TEST_EXIT=!SEC_EXIT!"
                    )
                )
            )
        ) else if "%ISOLATED_PROJECT%"=="MOBILE_PRESET" (
            for %%S in (
                "mobile-expo-web|Mobile Expo Web E2E"
                "mobile-compat|Mobile OS and Viewport Compatibility"
            ) do (
                for /f "tokens=1,2 delims=|" %%A in ("%%~S") do (
                    title Smart Nivas E2E - %%B
                    echo.
                    echo =====================================================================
                    echo  [SECTION] %%B
                    echo  Project: %%A
                    echo =====================================================================
                    set "PLAYWRIGHT_JSON_OUTPUT_NAME=%REPORT_DIR%\pw-%%A.json"
                    call npx.cmd playwright test --project=%%A %HEADED_FLAG% --retries=0
                    set "SEC_EXIT=!ERRORLEVEL!"
                    if "!SEC_EXIT!"=="0" (
                        echo  --^> [PASS] %%B completed successfully.
                    ) else (
                        echo  --^> [FAIL] %%B failed ^(exit code !SEC_EXIT!^). Details saved to logs\reports\pw-%%A.json. Continuing...
                        set "TEST_EXIT=!SEC_EXIT!"
                    )
                )
            )
        ) else (
            title Smart Nivas E2E - !ISOLATED_LABEL!
            echo.
            echo =====================================================================
            echo  [SECTION] !ISOLATED_LABEL!
            echo  Project: !ISOLATED_PROJECT!
            echo =====================================================================
            set "PLAYWRIGHT_JSON_OUTPUT_NAME=!REPORT_DIR!\pw-!ISOLATED_PROJECT!.json"
            call npx.cmd playwright test --project=!ISOLATED_PROJECT! %HEADED_FLAG% --retries=0
            set "SEC_EXIT=!ERRORLEVEL!"
            if "!SEC_EXIT!"=="0" (
                echo  --^> [PASS] !ISOLATED_LABEL! completed successfully.
            ) else (
                echo  --^> [FAIL] !ISOLATED_LABEL! failed ^(exit code !SEC_EXIT!^). Details saved to logs\reports\pw-!ISOLATED_PROJECT!.json.
                set "TEST_EXIT=!SEC_EXIT!"
            )
        )
        popd
    )
)

if "%RUN_EMULATOR%"=="0" (
    echo [INFO] Mobile Emulator skipped ^(no-emulator / Expo Web only mode^).
) else (
where maestro >nul 2>&1
if not "!ERRORLEVEL!"=="0" (
    if exist "C:\maestro\bin\maestro.bat" set "PATH=C:\maestro\bin;!PATH!"
    if exist "%USERPROFILE%\.maestro\bin\maestro.bat" set "PATH=%USERPROFILE%\.maestro\bin;!PATH!"
)
where maestro >nul 2>&1
if "!ERRORLEVEL!"=="0" (
    if "%RUN_EMULATOR%"=="1" (
        powershell -NoProfile -Command "$devs = (& adb devices 2>$null | Select-String '\tdevice$'); if ($devs) { exit 0 } else { exit 1 }" >nul 2>&1
        if not "!ERRORLEVEL!"=="0" (
            set "ANDROID_EMULATOR_EXE="
            if exist "%LOCALAPPDATA%\Android\Sdk\emulator\emulator.exe" set "ANDROID_EMULATOR_EXE=%LOCALAPPDATA%\Android\Sdk\emulator\emulator.exe"
            if "!ANDROID_EMULATOR_EXE!"=="" if defined ANDROID_HOME if exist "%ANDROID_HOME%\emulator\emulator.exe" set "ANDROID_EMULATOR_EXE=%ANDROID_HOME%\emulator\emulator.exe"
            if "!ANDROID_EMULATOR_EXE!"=="" (
                for /f "delims=" %%E in ('where emulator 2^>nul') do if "!ANDROID_EMULATOR_EXE!"=="" set "ANDROID_EMULATOR_EXE=%%E"
            )
            if not "!ANDROID_EMULATOR_EXE!"=="" (
                set "TARGET_AVD=%E2E_AVD_NAME%"
                if "!TARGET_AVD!"=="" (
                    for /f "usebackq delims=" %%A in (`"!ANDROID_EMULATOR_EXE!" -list-avds 2^>nul`) do (
                        if "!TARGET_AVD!"=="" set "TARGET_AVD=%%A"
                    )
                )
                if not "!TARGET_AVD!"=="" (
                    echo.
                    echo [INFO] Starting Android Emulator AVD "!TARGET_AVD!" ^(timeout: 300s^)...
                    start "" /b "!ANDROID_EMULATOR_EXE!" -avd "!TARGET_AVD!" -no-boot-anim -gpu auto > "%ROOT_DIR%logs\e2e_android_emulator.log" 2>&1
                    powershell -NoProfile -Command "$timeoutSec = 300; $start = Get-Date; $deadline = $start.AddSeconds($timeoutSec); $lastPhase = ''; $lastReport = $start.AddSeconds(-10); while ((Get-Date) -lt $deadline) { $elapsed = [int]((Get-Date) - $start).TotalSeconds; $devLine = (& adb devices 2>$null | Select-String '^emulator-\d+\s+(\S+)' | Select-Object -First 1); $state = if ($devLine) { $devLine.Matches[0].Groups[1].Value } else { 'not_detected' }; $boot = ''; if ($state -eq 'device') { $boot = (& adb shell getprop sys.boot_completed 2>$null | Out-String).Trim() }; if ($boot -eq '1') { Write-Host ('   -> [' + $elapsed + 's/' + $timeoutSec + 's] Android Emulator booted and ready.'); exit 0 }; $phase = if ($state -eq 'not_detected') { 'Waiting for emulator process to register with ADB' } elseif ($state -eq 'offline') { 'Emulator detected (offline); booting Android kernel' } elseif ($state -eq 'device') { 'ADB online; waiting for Android sys.boot_completed' } else { 'Emulator state: ' + $state }; if ($phase -ne $lastPhase -or ((Get-Date) - $lastReport).TotalSeconds -ge 10) { Write-Host ('   -> [' + $elapsed + 's/' + $timeoutSec + 's] ' + $phase + '...'); $lastPhase = $phase; $lastReport = Get-Date }; Start-Sleep -Seconds 2 }; Write-Host ('   -> [WARN] Timed out after ' + $timeoutSec + 's waiting for Android Emulator boot (check logs\e2e_android_emulator.log).'); exit 1"
                ) else (
                    echo [INFO] No Android AVD found in "!ANDROID_EMULATOR_EXE!" -list-avds. Create one in Android Studio Device Manager.
                )
            ) else (
                echo [INFO] Android Emulator binary not found; skipping auto-launch.
            )
        )
        powershell -NoProfile -Command "$devs = (& adb devices 2>$null | Select-String '\tdevice$'); if ($devs) { exit 0 } else { exit 1 }" >nul 2>&1
        if "!ERRORLEVEL!"=="0" (
            adb reverse tcp:5002 tcp:5002 >nul 2>&1
            echo.
            echo [5/5] Preparing Android APK ^(com.smartnivas.app^) on emulator...
            powershell -NoProfile -Command "$pkg = (& adb shell pm list packages com.smartnivas.app 2>$null | Out-String); if ($pkg -match 'package:com\.smartnivas\.app') { Write-Host '   -> Uninstalling existing com.smartnivas.app...'; & adb uninstall com.smartnivas.app }"

            set "APK_READY=0"
            set "SCRIPTS_DIR=%~dp0"
            set "RESOLVED_APK_PATH=%E2E_APK_PATH%"
            if "!RESOLVED_APK_PATH!"=="" (
                for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "$d = '!SCRIPTS_DIR!'.TrimEnd('\'); $appRel = Join-Path $d 'app-release.apk'; if (Test-Path $appRel -PathType Leaf) { $appRel } else { Get-ChildItem -Path $d -Filter *.apk -Recurse -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1 -ExpandProperty FullName }"`) do set "RESOLVED_APK_PATH=%%P"
            )

            if not "!RESOLVED_APK_PATH!"=="" (
                for /f "usebackq delims=" %%B in (`adb shell getprop ro.product.cpu.abi 2^>nul`) do set "EMU_ABI=%%B"
                set "APK_ABI_OK=1"
                if not "!EMU_ABI!"=="" (
                    python -c "import sys, zipfile; z=zipfile.ZipFile(r'!RESOLVED_APK_PATH!'); abis={n.split('/')[1] for n in z.namelist() if n.startswith('lib/')}; sys.exit(0 if '!EMU_ABI!' in abis else 1)" >nul 2>&1
                    if errorlevel 1 (
                        echo   -^> [WARN] "!RESOLVED_APK_PATH!" does not support emulator ABI "!EMU_ABI!"; building from source instead...
                        set "RESOLVED_APK_PATH="
                        set "APK_ABI_OK=0"
                    )
                )
            )
            if not "!RESOLVED_APK_PATH!"=="" (
                echo   -^> Using APK from scripts folder: "!RESOLVED_APK_PATH!"
                call adb install -r "!RESOLVED_APK_PATH!"
                if "!ERRORLEVEL!"=="0" (
                    set "APK_READY=1"
                ) else (
                    echo [FAIL] Failed to install APK from "!RESOLVED_APK_PATH!".
                    set "TEST_EXIT=!ERRORLEVEL!"
                )
            ) else (
                echo   -^> No .apk found in scripts folder; building from source...
                if not defined ANDROID_HOME if exist "%LOCALAPPDATA%\Android\Sdk" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
                if not defined ANDROID_SDK_ROOT if defined ANDROID_HOME set "ANDROID_SDK_ROOT=!ANDROID_HOME!"
                if not exist "%ROOT_DIR%mobile_application\android\local.properties" if defined ANDROID_HOME (
                    powershell -NoProfile -Command "$p = '!ANDROID_HOME!'.Replace('\','\\'); Set-Content -Path '%ROOT_DIR%mobile_application\android\local.properties' -Value ('sdk.dir=' + $p) -Encoding ASCII"
                )
                set "SHORT_DRIVE="
                for %%D in (S T U V W X Y Z) do (
                    if not exist "%%D:\" if "!SHORT_DRIVE!"=="" set "SHORT_DRIVE=%%D:"
                )
                if not "!SHORT_DRIVE!"=="" (
                    subst !SHORT_DRIVE! "%ROOT_DIR%mobile_application" >nul 2>&1
                    if errorlevel 1 set "SHORT_DRIVE="
                )
                if not "!SHORT_DRIVE!"=="" (
                    pushd "!SHORT_DRIVE!\android"
                ) else (
                    pushd "%ROOT_DIR%mobile_application\android"
                )
                set "GRADLE_OPTS=-Djava.net.preferIPv4Stack=true"
                set "EXPO_PUBLIC_API_URL=http://10.0.2.2:5002"
                set "GRADLE_NDK_ARG="
                if defined ANDROID_HOME if not exist "!ANDROID_HOME!\ndk\27.1.12297006\source.properties" if exist "!ANDROID_HOME!\ndk\27.0.12077973\source.properties" set "GRADLE_NDK_ARG=-PndkVersionOverride=27.0.12077973"
                set "GRADLE_ABI_ARG="
                if not "!EMU_ABI!"=="" set "GRADLE_ABI_ARG=-PreactNativeArchitectures=!EMU_ABI!"
                call gradlew.bat assembleRelease !GRADLE_NDK_ARG! !GRADLE_ABI_ARG!
                set "GRADLE_EXIT=!ERRORLEVEL!"
                popd
                if not "!SHORT_DRIVE!"=="" subst !SHORT_DRIVE! /d >nul 2>&1
                if "!GRADLE_EXIT!"=="0" (
                    if exist "%ROOT_DIR%mobile_application\android\app\build\outputs\apk\release\app-release.apk" (
                        call adb install -r "%ROOT_DIR%mobile_application\android\app\build\outputs\apk\release\app-release.apk"
                        if "!ERRORLEVEL!"=="0" (
                            set "APK_READY=1"
                        ) else (
                            set "TEST_EXIT=!ERRORLEVEL!"
                        )
                    ) else (
                        echo [WARN] app-release.apk not found after Gradle build.
                        set "TEST_EXIT=1"
                    )
                ) else (
                    echo [FAIL] Android APK build failed.
                    set "TEST_EXIT=1"
                )
            )
            if "!APK_READY!"=="1" (
                if exist "%ISOLATED_E2E_DIR%\mobile\test_gate_push_adb.ps1" (
                    echo [INFO] Granting Android notification ^& Full-Screen Intent permissions on emulator...
                    powershell -NoProfile -ExecutionPolicy Bypass -File "%ISOLATED_E2E_DIR%\mobile\test_gate_push_adb.ps1" -Mode Setup
                )
                for /f "usebackq delims=" %%L in (`python -c "import json, os; p=r'%E2E_DIR%\.auth\run-state.json'; d=json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}; print(f'E2E_SOCIETY_CODE={os.environ.get(\"E2E_SOCIETY_CODE\") or d.get(\"societyCode\",\"\")}'); print(f'E2E_GUARD_PASSCODE={os.environ.get(\"E2E_GUARD_PASSCODE\") or d.get(\"guardPasscode\",\"\")}'); print(f'E2E_RESIDENT_PHONE={os.environ.get(\"E2E_RESIDENT_PHONE\") or d.get(\"residentPhone\",\"\")}'); print(f'E2E_RESIDENT_PASSWORD={os.environ.get(\"E2E_RESIDENT_PASSWORD\") or d.get(\"residentPassword\",\"\")}'); print(f'E2E_FLAT_ID={os.environ.get(\"E2E_FLAT_ID\") or d.get(\"flatId\",\"\")}')" 2^>nul`) do set "%%L"
                title Smart Nivas E2E - Maestro Mobile Flows ^(M-01 to M-19^)
                echo.
                echo [5/5] Running Maestro mobile flows ^(tests\e2e\mobile\flows^)...
                call maestro test --format HTML-DETAILED --output "%REPORT_DIR%\maestro-report.html" --test-output-dir "%REPORT_DIR%\maestro-artifacts" "%ISOLATED_E2E_DIR%\mobile\flows"
                if not "!ERRORLEVEL!"=="0" set "TEST_EXIT=!ERRORLEVEL!"
            ) else (
                echo [FAIL] Skipping Maestro flows because com.smartnivas.app APK build/install failed.
            )
        ) else (
            echo [INFO] No Android emulator/device connected; skipping native Maestro flows ^(Expo Web already tested via Playwright^).
        )
    )
) else (
    echo [INFO] Maestro CLI not found on PATH; skipping native mobile YAML flows.
)
)

if exist "%ISOLATED_E2E_DIR%\scripts\generate_e2e_summary_report.py" (
    python "%ISOLATED_E2E_DIR%\scripts\generate_e2e_summary_report.py"
)

echo.
if not "%TEST_EXIT%"=="0" (
    title Smart Nivas E2E - FAILED ^(see HTML report^)
    echo [FAIL] Some E2E tests failed ^(exit code %TEST_EXIT%^). Review the Failed Tests section in smartnivas-e2e-summary.html.
) else (
    title Smart Nivas E2E - PASSED
    echo [PASS] All selected E2E tests passed!
)

echo.
echo ---------------------------------------------------------------------
echo  Generated Test Reports:
if exist "%REPORT_DIR%\smartnivas-e2e-summary.html" echo    CONSOLIDATED SUMMARY:  %REPORT_DIR%\smartnivas-e2e-summary.html
if "%RUN_PYTEST%"=="1" if exist "%REPORT_DIR%\pytest-gate-push.xml" echo    Pytest JUnit XML:      %REPORT_DIR%\pytest-gate-push.xml
if "%RUN_PRIMARY%"=="1" if exist "%E2E_DIR%\playwright-report\index.html" echo    Playwright (Primary):  %E2E_DIR%\playwright-report\index.html
if "%RUN_ISOLATED%"=="1" if exist "%ISOLATED_E2E_DIR%\playwright-report\index.html" echo    Playwright (Isolated): %ISOLATED_E2E_DIR%\playwright-report\index.html
if exist "%REPORT_DIR%\maestro-report.html" echo    Maestro Mobile HTML:   %REPORT_DIR%\maestro-report.html
echo    Full Console Text Log: %CONSOLE_LOG%
echo ---------------------------------------------------------------------

if "%CI_MODE%"=="0" (
    set "DEFAULT_RPT=Y"
    set "SHOW_RPT="
    echo Open generated HTML reports? ^(Y/N^) [!DEFAULT_RPT!]:
    set /p SHOW_RPT=
    if "!SHOW_RPT!"=="" set "SHOW_RPT=!DEFAULT_RPT!"
    if /i "!SHOW_RPT!"=="Y" (
        if exist "%REPORT_DIR%\smartnivas-e2e-summary.html" start "" "%REPORT_DIR%\smartnivas-e2e-summary.html"
        if exist "%REPORT_DIR%\maestro-report.html" start "" "%REPORT_DIR%\maestro-report.html"
    )
)

echo.
echo ---------------------------------------------------------------------
echo  Inspect live UI on E2E server:
echo    CRM:           http://127.0.0.1:5002/CRM/login
echo    Society Admin: http://127.0.0.1:5002/Society/Admin/login
echo    Mobile Web:    http://localhost:8081
echo ---------------------------------------------------------------------
if "%CI_MODE%"=="0" (
    echo.
    echo What would you like to do next?
    echo   1. Select another test option ^(keeps current logs ^& reports^)
    echo   2. Exit console ^(clear E2E test data, reports ^& stop servers^)
    echo   3. Exit console ^(keep E2E test data ^& reports for inspection^)
    set "NEXT_ACTION="
    echo Enter choice [1-3, default 1]:
    set /p NEXT_ACTION=
    if "!NEXT_ACTION!"=="" set "NEXT_ACTION=1"
    if "!NEXT_ACTION!"=="1" (
        set "CHOICE="
        goto :select_mode
    )
    if "!NEXT_ACTION!"=="2" (
        echo.
        echo [CLEANUP 1/3] Removing E2E test data from local smart_nivas_e2e database...
        python "%E2E_DIR%\scripts\sync_test_db.py" --cleanup
        echo [CLEANUP 2/3] Clearing generated reports ^& stopping E2E servers ^(ports 5002, 8081^)...
        del /q "%REPORT_DIR%\pw-*.json" >nul 2>&1
        del /q "%REPORT_DIR%\playwright-*-results.json" >nul 2>&1
        del /q "%REPORT_DIR%\pytest-gate-push.xml" >nul 2>&1
        del /q "%REPORT_DIR%\smartnivas-e2e-summary.html" >nul 2>&1
        del /q "%REPORT_DIR%\maestro-report.html" >nul 2>&1
        if exist "%REPORT_DIR%\maestro-artifacts" rmdir /s /q "%REPORT_DIR%\maestro-artifacts" >nul 2>&1
        powershell -NoProfile -Command "$pids = Get-NetTCPConnection -LocalPort 5002,8081 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; if ($pids) { foreach ($p in $pids) { Write-Host ('  -> Stopping PID ' + $p + '...'); Stop-Process -Id $p -Force -ErrorAction SilentlyContinue } } else { Write-Host '  -> No active E2E servers found on ports 5002/8081.' }"
        echo [CLEANUP 3/3] Cleanup complete.
        exit /b %TEST_EXIT%
    )
    echo [INFO] E2E test data ^& reports kept for inspection.
) else (
    echo [INFO] CI mode: E2E test data kept in local smart_nivas_e2e.
)
exit /b %TEST_EXIT%

:error
echo.
echo [ERROR] E2E setup failed. Check output above.
if "%CI_MODE%"=="0" pause
exit /b 1
