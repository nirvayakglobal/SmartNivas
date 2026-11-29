@echo off
title Smart Nivas - Public Production Server (Waitress)

echo =====================================================================
echo  SMART NIVAS - PRODUCTION WSGI SERVER (NO DEBUG MODE)
echo  Listening locally on http://127.0.0.1:5000 for Cloudflare Tunnel
echo =====================================================================
echo.

cd /d "%~dp0"

echo [Step 1/2] Checking MySQL InnoDB database and initializing schema...
python backend_api\database\initialize_database.py
echo.

echo [Step 2/2] Starting Waitress WSGI Server on 127.0.0.1:5000 ...
echo  Public URL (once Cloudflare Tunnel is running):
echo  https://smartnivas.nirvayakglobal.com
echo =====================================================================
echo.

waitress-serve --host=127.0.0.1 --port=5000 --threads=8 passenger_wsgi:application

pause
