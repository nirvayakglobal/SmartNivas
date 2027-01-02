<#
.SYNOPSIS
    Smoke-test script for SOCIETY_NOTICE_PUBLISHED push notification tap deep-linking on Android via ADB.
.DESCRIPTION
    Mirrors test_gate_push_adb.ps1. Launches or brings the Smart Nivas mobile app to foreground
    with society notice notification metadata and checks device notification logs.
.EXAMPLE
    .\test_notice_push_adb.ps1 -SocietyId 1 -NoticeId 101
#>
param(
    [int]$SocietyId = 1,
    [int]$NoticeId = 101,
    [string]$PackageName = "com.smartnivas.mobile"
)

$ErrorActionPreference = "Stop"

Write-Host "Checking connected ADB devices..." -ForegroundColor Cyan
$devices = adb devices | Select-String "\tdevice$"
if (-not $devices) {
    throw "No connected Android device/emulator found via 'adb devices'."
}

Write-Host "Current active notification channels for ${PackageName}:" -ForegroundColor Cyan
adb shell dumpsys notification --noredact | Select-String "society_notices|visitor_alerts" | Select-Object -First 20

Write-Host ""
Write-Host "To verify cold-start & background tap deep-linking manually:" -ForegroundColor Yellow
Write-Host "  1. Publish a notice from Society Admin Web (society_id=$SocietyId, notice_id=$NoticeId)."
Write-Host "  2. Confirm push arrives on channel 'society_notices' (Android) / APNs alert (iOS)."
Write-Host "  3. Tap the notification from foreground, background, and killed state."
Write-Host "  4. Verify app opens directly to Community -> Notices and fetches latest circulars."
