@echo off
setlocal

title Smart Nivas - Hostinger DB Reset & CRM Admin Setup

set "SCRIPT_DIR=%~dp0"
for %%I in ("%SCRIPT_DIR%..") do set "ROOT_DIR=%%~fI"
cd /d "%ROOT_DIR%"

echo ============================================================================
echo  SMART NIVAS - HOSTINGER DATABASE RESET ^& CRM ADMIN SETUP
echo ============================================================================
echo.
echo Select an action:
echo   1. Clean-slate reset (truncate all operational data; keep subscription_plans ^& SUPER_ADMIN)
echo   2. Full wipe         (truncate ALL tables including subscription_plans ^& users)
echo   3. Create / Update CRM Super Admin user ONLY (no data cleared)
echo.
set /p "ACTION_CHOICE=Enter choice [1/2/3]: "

set "RESET_MODE=none"
set "RUN_ADMIN_STEP=0"
set "ASK_ADMIN=0"

if "%ACTION_CHOICE%"=="1" (
    set "RESET_MODE=clean"
    set "ASK_ADMIN=1"
) else if "%ACTION_CHOICE%"=="2" (
    set "RESET_MODE=full"
    set "ASK_ADMIN=1"
) else if "%ACTION_CHOICE%"=="3" (
    set "RESET_MODE=none"
    set "RUN_ADMIN_STEP=1"
) else (
    echo [ERROR] Invalid selection "%ACTION_CHOICE%".
    pause
    exit /b 1
)

echo.
echo --- Target MySQL Connection (Hostinger / Remote / Local) ---
set /p "MYSQL_DATABASE_HOST=MySQL Host [127.0.0.1]: "
if "%MYSQL_DATABASE_HOST%"=="" set "MYSQL_DATABASE_HOST=127.0.0.1"

set /p "MYSQL_DATABASE_PORT=MySQL Port [3306]: "
if "%MYSQL_DATABASE_PORT%"=="" set "MYSQL_DATABASE_PORT=3306"

set /p "MYSQL_DATABASE_USER=MySQL User [root]: "
if "%MYSQL_DATABASE_USER%"=="" set "MYSQL_DATABASE_USER=root"

set /p "MYSQL_DATABASE_NAME=MySQL Database Name [smart_nivas_local]: "
if "%MYSQL_DATABASE_NAME%"=="" set "MYSQL_DATABASE_NAME=smart_nivas_local"

if not "%RESET_MODE%"=="none" (
    echo.
    echo [WARNING] You are about to run "%RESET_MODE%" reset on:
    echo           Host: %MYSQL_DATABASE_HOST%:%MYSQL_DATABASE_PORT%  DB: %MYSQL_DATABASE_NAME%
    set /p "CONFIRM_RESET=Type YES to confirm: "
)

if not "%RESET_MODE%"=="none" (
    if /i not "%CONFIRM_RESET%"=="YES" (
        echo Cancelled. No changes made.
        pause
        exit /b 0
    )
)

if "%ASK_ADMIN%"=="1" (
    echo.
    set /p "ADD_ADMIN_AFTER=Create/Update a CRM Super Admin user after reset? [Y/N]: "
)
if "%ASK_ADMIN%"=="1" (
    if /i "%ADD_ADMIN_AFTER%"=="Y" set "RUN_ADMIN_STEP=1"
)

set "ADMIN_FLAG="
if "%RUN_ADMIN_STEP%"=="1" set "ADMIN_FLAG=--create-crm-admin"

set "PYTHON_BIN=python"
if exist "%ROOT_DIR%\backend_api\venv\Scripts\python.exe" set "PYTHON_BIN=%ROOT_DIR%\backend_api\venv\Scripts\python.exe"

echo.
"%PYTHON_BIN%" -m backend_api.database.db_reset_and_crm_admin --mode %RESET_MODE% %ADMIN_FLAG%
set "EXIT_CODE=%ERRORLEVEL%"

set "MYSQL_DATABASE_PASSWORD="

if not "%EXIT_CODE%"=="0" (
    echo.
    echo [FAIL] Operation failed with exit code %EXIT_CODE%.
    pause
    exit /b %EXIT_CODE%
)

echo.
echo [DONE] Operation completed successfully.
pause
exit /b 0
