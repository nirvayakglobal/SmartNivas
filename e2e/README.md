# Smart Nivas E2E Test Suite

End-to-end automation for:
- **Society Admin Portal** (`web_application`) via **Playwright**
- **Mobile Application (Expo Web)** (`mobile_application`) via **Playwright**
- **Mobile Application (Native Android/iOS)** via **Maestro** (`com.nirvayakglobal.smartnivas`)

## 1. Setup

```powershell
cd e2e
npm install
npx playwright install chromium
copy .env.e2e.example .env.e2e
```

Fill in `.env.e2e` with your **Test Society** name/ID and Test Society credentials (`E2E_ADMIN_*`, `E2E_RESIDENT_*`, `E2E_GUARD_PASSCODE`).

> **Safety Guard:** Every Society Admin test calls `assertTestSocietySafety()` and aborts immediately if the authenticated society does not match `E2E_SOCIETY_NAME` / `E2E_SOCIETY_ID`.

## 2. Run Playwright Tests

Start the local servers (or run `run_local.bat` from the repo root so Flask runs on `:5001` and Expo Web runs on `:8081`), then:

```powershell
cd e2e
npm test                  # Run all Playwright projects
npm run test:admin        # Society Admin Portal only
npm run test:mobile-web   # Mobile App (Expo Web) only
npm run test:cross-app    # Society Admin <-> Mobile cross-app tests
npm run test:ui           # Interactive Playwright UI mode
```

## 3. Run Native Mobile Tests (Maestro)

1. Install Maestro CLI and boot an Android Emulator (with the APK from `build_apk.bat` installed).
2. Run:

```bash
maestro test e2e/maestro/member_login.yaml -e E2E_RESIDENT_PHONE=... -e E2E_RESIDENT_PASSWORD=...
```
