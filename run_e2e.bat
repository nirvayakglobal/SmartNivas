@echo off
title Smart Nivas - Isolated E2E Test Runner
setlocal EnableDelayedExpansion

echo =====================================================================
echo  SMART NIVAS - ISOLATED E2E AUTOMATION RUNNER
echo  Local Test DB: smart_nivas_e2e (127.0.0.1:3306) ^| Flask: :5002
echo  Production DB is NEVER modified.
echo =====================================================================
echo.

set "ROOT_DIR=%~dp0"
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
    if errorlevel 1 goto :error
) else (
    echo   -^> Local smart_nivas_e2e schema matches production.
)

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

REM 4. Choose test mode (supports CLI arg: all | security | features | mobile-compat | ui)
set "CHOICE=%~1"
if "%CHOICE%"=="" (
    echo.
    echo [4/5] Select E2E Mode:
    echo   1. Complete End-to-End Suite ^(All 4 Phases in Sequence: Security -^> Features -^> Mobile Compat -^> Lifecycle^) [Default]
    echo   2. Security, PII/KYC ^& IDOR Suite only
    echo   3. Feature Completion Suite only ^(CRM, Admin, Member, Guard^)
    echo   4. Android ^& iOS Compatibility Suite only
    echo   5. Interactive Playwright UI Mode
    echo.
    set /p CHOICE="Enter choice [1-5, default 1]: "
    if "!CHOICE!"=="" set "CHOICE=1"
)

set "RUN_ISOLATED=0"
set "ISOLATED_PROJECT="
set "RUN_PRIMARY=0"
set "PW_CMD=npx.cmd playwright test --project=full-lifecycle"

if /i "%CHOICE%"=="1" (
    set "RUN_PRIMARY=1"
    set "RUN_ISOLATED=1"
)
if /i "%CHOICE%"=="all" (
    set "RUN_PRIMARY=1"
    set "RUN_ISOLATED=1"
)
if /i "%CHOICE%"=="full" (
    set "RUN_PRIMARY=1"
    set "RUN_ISOLATED=1"
)
if /i "%CHOICE%"=="2" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=--project=security"
)
if /i "%CHOICE%"=="security" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=--project=security"
)
if /i "%CHOICE%"=="3" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=--project=features"
)
if /i "%CHOICE%"=="features" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=--project=features"
)
if /i "%CHOICE%"=="4" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=--project=mobile-compat"
)
if /i "%CHOICE%"=="mobile-compat" (
    set "RUN_ISOLATED=1"
    set "ISOLATED_PROJECT=--project=mobile-compat"
)
if /i "%CHOICE%"=="5" (
    set "RUN_PRIMARY=1"
    set "PW_CMD=npx.cmd playwright test --ui"
)
if /i "%CHOICE%"=="ui" (
    set "RUN_PRIMARY=1"
    set "PW_CMD=npx.cmd playwright test --ui"
)

set "TEST_EXIT=0"
if "%RUN_PRIMARY%"=="1" (
    echo.
    echo [5/5] Running e2e: %PW_CMD%
    echo =====================================================================
    call %PW_CMD%
    if not "!ERRORLEVEL!"=="0" set "TEST_EXIT=!ERRORLEVEL!"
)

if "%RUN_ISOLATED%"=="1" (
    if exist "%ISOLATED_E2E_DIR%\playwright.config.ts" (
        echo.
        echo [5/5] Running isolated POM ^& API suite ^(tests\e2e %ISOLATED_PROJECT%^)...
        echo =====================================================================
        pushd "%ISOLATED_E2E_DIR%"
        if "%ISOLATED_PROJECT%"=="" (
            call npx.cmd playwright test --project=security --project=features --project=mobile-compat --project=web-crm --project=web-admin
        ) else (
            call npx.cmd playwright test %ISOLATED_PROJECT%
        )
        if not "!ERRORLEVEL!"=="0" set "TEST_EXIT=!ERRORLEVEL!"
        popd
    )
)

where maestro >nul 2>&1
if "%ERRORLEVEL%"=="0" (
    if "%RUN_ISOLATED%"=="1" (
        powershell -NoProfile -Command "$devs = (& adb devices 2>$null | Select-String '\tdevice$'); if ($devs) { exit 0 } else { exit 1 }" >nul 2>&1
        if "!ERRORLEVEL!"=="0" (
            echo.
            echo [5/5] Running Maestro mobile flows ^(tests\e2e\mobile\flows^)...
            call maestro test "%ISOLATED_E2E_DIR%\mobile\flows"
            if not "!ERRORLEVEL!"=="0" set "TEST_EXIT=!ERRORLEVEL!"
        ) else (
            echo [INFO] No Android emulator/device connected; skipping native Maestro flows ^(Expo Web already tested via Playwright^).
        )
    )
) else (
    echo [INFO] Maestro CLI not found on PATH; skipping native mobile YAML flows.
)

echo.
if not "%TEST_EXIT%"=="0" (
    echo [FAIL] Some E2E tests failed ^(exit code %TEST_EXIT%^).
    set "SHOW_RPT="
    set /p SHOW_RPT="Open Playwright HTML report? (Y/n) [Y]: "
    if "!SHOW_RPT!"=="" set "SHOW_RPT=Y"
    if /i "!SHOW_RPT!"=="Y" call npm.cmd run report
) else (
    echo [PASS] All selected E2E tests passed!
)

echo.
echo ---------------------------------------------------------------------
echo  Inspect live UI on E2E server:
echo    CRM:           http://127.0.0.1:5002/CRM/login
echo    Society Admin: http://127.0.0.1:5002/Society/Admin/login
echo    Mobile Web:    http://localhost:8081
echo ---------------------------------------------------------------------
set "KEEP_CHOICE="
set /p KEEP_CHOICE="Keep E2E test data in smart_nivas_e2e to inspect in UI, or remove it now? [K/r, default K]: "
if /i "%KEEP_CHOICE%"=="r" (
    python "%E2E_DIR%\scripts\sync_test_db.py" --cleanup
) else (
    echo [INFO] E2E test data kept in local smart_nivas_e2e for UI inspection.
)

pause
exit /b %TEST_EXIT%

:error
echo.
echo [ERROR] E2E setup failed. Check output above.
pause
exit /b 1
