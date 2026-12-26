<#
.SYNOPSIS
  ADB helper script for testing SmartNivas Gate Push & Full-Screen Ringing on a physical Android device.
.EXAMPLE
  .\tests\e2e\mobile\test_gate_push_adb.ps1 -Mode Killed
  .\tests\e2e\mobile\test_gate_push_adb.ps1 -Mode Locked
  .\tests\e2e\mobile\test_gate_push_adb.ps1 -Mode Logs
#>
param(
    [ValidateSet("Setup", "Killed", "Locked", "Logs")]
    [string]$Mode = "Setup"
)

$PackageId = "com.nirvayakglobal.smartnivas"

$devices = adb devices | Select-String "\tdevice$"
if (-not $devices) {
    Write-Error "No connected Android device found. Enable USB Debugging and run 'adb devices'."
    exit 1
}

Write-Host "Connected Android device detected." -ForegroundColor Green

switch ($Mode) {
    "Setup" {
        Write-Host "Granting notification permission & checking Full-Screen Intent..." -ForegroundColor Cyan
        adb shell pm grant $PackageId android.permission.POST_NOTIFICATIONS 2>$null
        adb shell appops set $PackageId USE_FULL_SCREEN_INTENT allow 2>$null
        adb shell dumpsys deviceidle whitelist +$PackageId 2>$null
        Write-Host "Done. Device is ready for TC-MOB-01 through TC-MOB-05." -ForegroundColor Green
    }
    "Killed" {
        Write-Host "Force-stopping $PackageId (simulates swiped-away killed app)..." -ForegroundColor Yellow
        adb shell am force-stop $PackageId
        Write-Host "App killed. Now submit a walk-in visitor from the Guard app to verify TC-MOB-04." -ForegroundColor Cyan
    }
    "Locked" {
        Write-Host "Force-stopping $PackageId and locking screen..." -ForegroundColor Yellow
        adb shell am force-stop $PackageId
        adb shell input keyevent 26
        Write-Host "Screen locked. Now submit a walk-in visitor from the Guard app to verify TC-MOB-05." -ForegroundColor Cyan
    }
    "Logs" {
        Write-Host "Streaming SmartNivas Gate Push logs (Ctrl+C to stop)..." -ForegroundColor Cyan
        adb logcat -c
        adb logcat -v time ReactNativeJS:V Notifee:V FirebaseMessaging:V *:S
    }
}
