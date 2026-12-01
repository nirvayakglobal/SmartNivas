@echo off
title Smart Nivas - Local Dev Server (Port 5001 + Hostinger DB)

echo =====================================================================
echo  SMART NIVAS - LOCAL DEV SERVER (Port 5001 / Hostinger DB)
echo  Live IIS continues unaffected on Port 5000
echo =====================================================================
echo.

cd /d "%~dp0"

powershell -NoProfile -Command ^
  "$cfg = if (Test-Path 'Publish\web.config') { 'Publish\web.config' } else { 'web.config' };" ^
  "[xml]$x = Get-Content $cfg;" ^
  "$lines = $x.SelectNodes('//environmentVariable') | Where-Object { $_.name -like 'MYSQL_*' } | ForEach-Object { 'set \"' + $_.name + '=' + $_.value + '\"' };" ^
  "Set-Content -Path '%TEMP%\smartnivas_dev_env.bat' -Value $lines -Encoding ASCII"

call "%TEMP%\smartnivas_dev_env.bat"
del "%TEMP%\smartnivas_dev_env.bat" >nul 2>&1

echo [DB] Connected target: %MYSQL_DATABASE_NAME% @ %MYSQL_DATABASE_HOST%
echo.
echo Starting Flask Dev Server (auto-reload ON) at http://127.0.0.1:5001 ...
echo  - Backend API / Built UI: http://127.0.0.1:5001/CRM/login
echo  - Swagger Docs:           http://127.0.0.1:5001/api/docs
echo  - For UI hot-reload, run `npm run dev` in web_application\ (http://localhost:3000)
echo =====================================================================
echo.

echo Opening CRM, Society Admin, and Swagger API Docs in your browser...
start "" /b cmd /c "timeout /t 2 /nobreak >nul && start "" "http://127.0.0.1:5001/CRM/login" && start "" "http://127.0.0.1:5001/Society/Admin/login" && start "" "http://127.0.0.1:5001/api/docs""

python -c "from passenger_wsgi import application; application.run(host='127.0.0.1', port=5001, debug=True)"

pause
