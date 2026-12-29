@echo off
title Smart Nivas - Publish Production Package

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"
set "PUBLISH_DIR=%ROOT_DIR%\Publish"

echo =====================================================================
echo  SMART NIVAS - PUBLISH TO %PUBLISH_DIR%
echo =====================================================================
echo.

cd /d "%ROOT_DIR%"

echo [1/5] Building Frontend (web_application)...
cd web_application
call npm run build
if errorlevel 1 (
    echo [ERROR] Frontend build failed! Publish aborted.
    pause
    exit /b 1
)
cd ..

echo.
echo [2/5] Syncing runtime files to %PUBLISH_DIR%...
if not exist "%PUBLISH_DIR%" mkdir "%PUBLISH_DIR%"
if not exist "%PUBLISH_DIR%\logs" mkdir "%PUBLISH_DIR%\logs"

copy /Y "passenger_wsgi.py" "%PUBLISH_DIR%\passenger_wsgi.py" >nul

robocopy "backend_api" "%PUBLISH_DIR%\backend_api" /MIR /XD __pycache__ .pytest_cache /XF test_*.py verification_*.py /NFL /NDL /NJH /NJS /NC /NS
if errorlevel 8 (
    echo [ERROR] Failed to sync backend_api.
    pause
    exit /b 1
)

robocopy "web_application\dist" "%PUBLISH_DIR%\web_application\dist" /MIR /NFL /NDL /NJH /NJS /NC /NS
if errorlevel 8 (
    echo [ERROR] Failed to sync web_application\dist.
    pause
    exit /b 1
)

echo.
echo [3/5] Checking web.config in %PUBLISH_DIR%...
if not exist "%PUBLISH_DIR%\web.config" (
    copy /Y "web.config" "%PUBLISH_DIR%\web.config" >nul
    echo Copied initial web.config to %PUBLISH_DIR%.
) else (
    echo Preserved existing %PUBLISH_DIR%\web.config.
)

echo.
echo [4/5] Migrating Hostinger Database (additive schema only, preserving all data)...
set "PYTHON_BIN=python"
if exist "%ROOT_DIR%\backend_api\venv\Scripts\python.exe" set "PYTHON_BIN=%ROOT_DIR%\backend_api\venv\Scripts\python.exe"
if /i "%~1"=="--skip-db" (
    echo Skipped database migration via --skip-db.
) else (
    "%PYTHON_BIN%" -m backend_api.database.run_production_migrations --web-config "%PUBLISH_DIR%\web.config"
    if errorlevel 1 (
        echo [ERROR] Hostinger database migration failed! IIS reload aborted.
        if not "%~1"=="--no-pause" pause
        exit /b 1
    )
)

echo.
echo [5/5] Reloading IIS (SmartNivas)...
powershell -NoProfile -Command "try { Import-Module WebAdministration -ErrorAction Stop; Restart-WebAppPool -Name 'SmartNivas' -ErrorAction Stop; Write-Host 'IIS App Pool SmartNivas restarted.' } catch { (Get-Item '%PUBLISH_DIR%\web.config').LastWriteTime = Get-Date; Write-Host 'Touched published web.config to trigger IIS reload.' }"

echo.
echo =====================================================================
echo  Published! Live at: https://smartnivas.nirvayakglobal.com
echo =====================================================================
if "%~1"=="--no-pause" exit /b 0
pause
