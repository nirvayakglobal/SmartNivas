param(
    [Parameter(Mandatory = $true)]
    [string]$BatchPath,

    [Parameter(Mandatory = $true)]
    [string]$LogPath,

    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$BatchArgs
)

[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$Host.UI.RawUI.WindowTitle = 'Smart Nivas E2E - Setup & Menu'

$logDir = Split-Path -Parent $LogPath
if ($logDir -and -not (Test-Path $logDir)) {
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}

# Clear previous console/server/emulator logs at the start of each run
$logsToClear = @(
    $LogPath,
    (Join-Path $logDir 'e2e_flask_5002.log'),
    (Join-Path $logDir 'e2e_expo_8081.log'),
    (Join-Path $logDir 'e2e_android_emulator.log')
)
foreach ($f in $logsToClear) {
    if (Test-Path $f) {
        Remove-Item $f -Force -ErrorAction SilentlyContinue
    }
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$sw = New-Object System.IO.StreamWriter($LogPath, $false, $utf8NoBom)
$sw.AutoFlush = $true

$ansiRegex = '\x1B\[[0-9;?]*[ -/]*[@-~]|\x1B\][^\x07]*\x07'
$cmdLine = '"' + $BatchPath + '"'
if ($BatchArgs -and $BatchArgs.Count -gt 0) {
    $cmdLine += ' ' + ($BatchArgs -join ' ')
}

$desiredTitle = 'Smart Nivas E2E - Setup & Menu'
$Host.UI.RawUI.WindowTitle = $desiredTitle

try {
    & cmd.exe /c $cmdLine 2>&1 | ForEach-Object {
        if ($_ -is [System.Management.Automation.ErrorRecord]) {
            $line = $_.Exception.Message -replace '\r?\n$', ''
        } else {
            $line = ($_ | Out-String) -replace '\r?\n$', ''
        }
        $clean = [regex]::Replace($line, $ansiRegex, '')

        # Keep the visible window title in sync with the active section
        if ($clean -match '\[4/5\]\s+Select E2E Mode') {
            $desiredTitle = 'Smart Nivas E2E - Select Option'
        } elseif ($clean -match '\[SECTION\]\s+(.+)') {
            $desiredTitle = 'Smart Nivas E2E - ' + $matches[1].Trim()
        } elseif ($clean -match '^\[5/5\]\s+Running Maestro') {
            $desiredTitle = 'Smart Nivas E2E - Maestro Mobile Flows (M-01 to M-19)'
        } elseif ($clean -match '^\[PASS\]\s+All selected E2E tests passed') {
            $desiredTitle = 'Smart Nivas E2E - PASSED'
        } elseif ($clean -match '^\[FAIL\]\s+Some E2E tests failed') {
            $desiredTitle = 'Smart Nivas E2E - FAILED'
        } elseif ($clean -match '^\[ERROR\]\s+E2E setup failed') {
            $desiredTitle = 'Smart Nivas E2E - ERROR'
        }
        if ($Host.UI.RawUI.WindowTitle -ne $desiredTitle) {
            $Host.UI.RawUI.WindowTitle = $desiredTitle
        }

        # Color output (high-contrast for black console):
        # Playwright per-test lines: "  ok  1 [...]" -> bright Green OK, "  x  1 [...]" -> bright Red FAILED
        if ($clean -match '^(\s*)ok(\s+\d+\s+\[.*)$') {
            Write-Host -NoNewline $matches[1] -ForegroundColor White
            Write-Host -NoNewline 'OK' -ForegroundColor Green
            Write-Host $matches[2] -ForegroundColor White
        } elseif ($clean -match '^(\s*)(?:x|✘|×)(\s+\d+\s+\[.*)$') {
            Write-Host -NoNewline $matches[1] -ForegroundColor White
            Write-Host -NoNewline 'Failed' -ForegroundColor Red
            Write-Host $matches[2] -ForegroundColor Red
        } elseif ($clean -match 'Fail(?:ed)?:\s*0\b' -and $clean -notmatch 'Fail(?:ed)?:\s*[1-9]\d*\b' -and $clean -notmatch '\[FAIL|\[ERROR\]') {
            # Summary line with zero failures (e.g. "[PASS   ] ... | Fail: 0" or "OVERALL : ... | Failed: 0")
            if ($clean -match '\[PASS\s*\]|\bPassed:\s*[1-9]\d*\b|\bPass:\s*[1-9]\d*\b') {
                Write-Host $clean -ForegroundColor Green
            } else {
                Write-Host $clean -ForegroundColor White
            }
        } elseif ($clean -match '\[FAIL\s*\]|\[ERROR\]|Fail(?:ed)?:\s*[1-9]\d*\b|\bFAILED\b|\bFAIL\b|\bError:|TimeoutError|AssertionError|✘|×|^\s*[1-9]\d*\s+failed') {
            Write-Host $clean -ForegroundColor Red
        } elseif ($clean -match '\[PASS\s*\]|\bPASSED\b|\bPASS\b|completed successfully|All selected E2E tests passed|✓|^\s*\d+\s+passed|^\s*=*\s*\d+\s+passed') {
            Write-Host $clean -ForegroundColor Green
        } else {
            Write-Host $clean -ForegroundColor White
        }

        if ($clean.Trim().Length -gt 0) {
            $sw.WriteLine('[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $clean)
        } else {
            $sw.WriteLine('')
        }
    }
} finally {
    $sw.Dispose()
}

exit $LASTEXITCODE
