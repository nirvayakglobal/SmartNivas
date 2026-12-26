@echo off
title Smart Nivas - Local Dev Server (Port 5001 + Hostinger DB)

echo =====================================================================
echo  SMART NIVAS - LOCAL DEV SERVER (Port 5001 / Hostinger DB)
echo  Live IIS continues unaffected on Port 5000
echo =====================================================================
echo.

for %%I in ("%~dp0..") do set "ROOT_DIR=%%~fI"
cd /d "%ROOT_DIR%"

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

echo Starting Mobile App (Expo Web) in the same console...
start "" /b cmd /c "cd /d "%ROOT_DIR%\mobile_application" && (if not exist node_modules call npm install) && npx expo start --web --port 8081"

echo Waiting for Backend (5001) and Mobile Web (8081) to be ready before opening browser...
start "" /b powershell -NoProfile -Command "$deadline = (Get-Date).AddSeconds(90); while ((Get-Date) -lt $deadline) { $p1 = (New-Object System.Net.Sockets.TcpClient).ConnectAsync('127.0.0.1', 5001).Wait(300); $p2 = (New-Object System.Net.Sockets.TcpClient).ConnectAsync('127.0.0.1', 8081).Wait(300); if ($p1 -and $p2) { break }; Start-Sleep -Milliseconds 500 }; Start-Process 'http://127.0.0.1:5001/CRM/login'; Start-Process 'http://127.0.0.1:5001/Society/Admin/login'; Start-Process 'http://127.0.0.1:5001/api/docs'; $browser = @('C:\Program Files\Google\Chrome\Application\chrome.exe','C:\Program Files (x86)\Google\Chrome\Application\chrome.exe','C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe','C:\Program Files\Microsoft\Edge\Application\msedge.exe') | Where-Object { Test-Path $_ } | Select-Object -First 1; if ($browser) { Start-Process $browser -ArgumentList '--app=http://localhost:8081','--window-size=412,915',\"--user-data-dir=$env:TEMP\smartnivas_mobile_profile\" } else { Start-Process 'http://localhost:8081' }"

python -c "from passenger_wsgi import application; application.run(host='127.0.0.1', port=5001, debug=True)"

pause
