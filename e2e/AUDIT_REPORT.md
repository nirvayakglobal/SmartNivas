# Smart Nivas — E2E Execution & Functionality Audit Report

**Environment Verified:** Isolated Local MySQL (`smart_nivas_e2e`, 43 tables synced schema-only from production) + E2E Flask (`http://127.0.0.1:5002`) + Expo Web (`http://localhost:8081`).  
**Latest Full-Lifecycle Run:** `6 passed (20.6s)` via `run_e2e.bat full` (CRUD verified across CRM Onboarding, Resident Directory, Gates & Guards, Notice Board, and Mobile Guard Portal).

---

## 1. Issues & Bugs Discovered (With Fixes)

### Issue 1: Hardcoded `selectedPlanId = 2` in Society Onboarding Modal (Confirmed Bug)
- **Where:** [OnboardedSocietyClientsAndEntitlementsPage.jsx](file:///d:/Projects/Nirvayak/SmartNivas/web_application/src/sub_modules/niravayak_central_crm/OnboardedSocietyClientsAndEntitlementsPage.jsx)
- **What Happens:** In the **Onboard New Society Client** modal, the `Subscribed Plan *` `<select>` displays the first plan from `/api/central/plans` (e.g. `plan_id = 1` on a fresh DB), but React state defaults `selectedPlanId` to `2`. Submitting the form without manually changing the dropdown sends `subscribed_plan_id: 2`, failing with:
  `Subscription plan with ID 2 does not exist.`
- **Recommended Fix:** Initialize `selectedPlanId` to `""` and set `setSelectedPlanId(plansJson.data[0].plan_id)` inside `fetchSocietiesAndPlans()` when `plansJson.data?.length > 0`.

### Issue 2: Hardcoded Production DB Fallbacks in `environment_configuration.py`
- **Where:** [environment_configuration.py](file:///d:/Projects/Nirvayak/SmartNivas/backend_api/environment_configuration.py#L55-L61)
- **What Happens:** `ApplicationEnvironmentConfiguration` falls back to hardcoded Hostinger production DB host/user/password (`srv1328.hstgr.io`, `u721775120_smartnivas`, ...) whenever `MYSQL_DATABASE_*` env vars are unset or empty (for example, in PowerShell where `$env:MYSQL_DATABASE_PASSWORD=''` deletes the variable).
- **Recommended Fix:** Remove hardcoded production credentials from `environment_configuration.py` and raise a clear startup error if required `MYSQL_DATABASE_*` variables are missing. (For E2E, [run_e2e_flask.py](file:///d:/Projects/Nirvayak/SmartNivas/e2e/scripts/run_e2e_flask.py) now sets `os.environ` explicitly in Python.)

### Issue 3: Pre-filled Default Credentials in Login Pages
- **Where:**
  - [SocietyAdminLoginPage.jsx](file:///d:/Projects/Nirvayak/SmartNivas/web_application/src/sub_modules/society_admin_portal/SocietyAdminLoginPage.jsx#L9-L10) (`9825000000` / `Admin@Shilp2026!`)
  - [CentralSuperAdminLoginPage.jsx](file:///d:/Projects/Nirvayak/SmartNivas/web_application/src/sub_modules/niravayak_central_crm/CentralSuperAdminLoginPage.jsx) (`9999999999` / `SuperAdmin@Niravayak2026!`)
- **What Happens:** Production builds pre-fill sample credentials on the login screens.
- **Recommended Fix:** Gate `defaultIdentifier` and `defaultPassword` behind `import.meta.env.DEV ? "..." : ""` so production builds ship with empty login fields.

### Issue 4: Production MariaDB vs. Local MySQL Collation Drift
- **Where:** Production Hostinger schema (`utf8mb4_uca1400_ai_ci`) vs. local MySQL (`Unknown collation: 'utf8mb4_uca1400_ai_ci'`).
- **Fix Applied:** [sync_test_db.py](file:///d:/Projects/Nirvayak/SmartNivas/e2e/scripts/sync_test_db.py) normalizes `utf8mb4_uca1400_ai_ci` to `utf8mb4_unicode_ci` during `--sync` while keeping all 43 tables, columns, indexes, and foreign keys in parity (`--diff` verifies 0 drift).

### Issue 5: Amenities & Vehicle Parking in Mobile App Have No Backend API Persistence (Fixed)
- **Where:**
  - [amenities_and_vehicles_schema.sql](file:///d:/Projects/Nirvayak/SmartNivas/backend_api/database/amenities_and_vehicles_schema.sql) & [apply_amenities_and_vehicles_migration.py](file:///d:/Projects/Nirvayak/SmartNivas/backend_api/database/apply_amenities_and_vehicles_migration.py)
  - [amenity_and_vehicle_repository.py](file:///d:/Projects/Nirvayak/SmartNivas/backend_api/repositories/amenity_and_vehicle_repository.py) & [amenity_and_vehicle_service.py](file:///d:/Projects/Nirvayak/SmartNivas/backend_api/services/amenity_and_vehicle_service.py)
  - [resident_member_app_controller.py](file:///d:/Projects/Nirvayak/SmartNivas/backend_api/controllers/resident_member_app_controller.py) & [society_admin_portal_controller.py](file:///d:/Projects/Nirvayak/SmartNivas/backend_api/controllers/society_admin_portal_controller.py)
  - [ResidentMemberHomeScreen.js](file:///d:/Projects/Nirvayak/SmartNivas/mobile_application/src/screens/member/ResidentMemberHomeScreen.js)
- **Fix Applied:** Added MySQL InnoDB tables (`amenity_bookings`, `flat_vehicles`, `visitor_parking_passes`), REST endpoints for both Member and Society Admin, and wired `ResidentMemberHomeScreen.js` to persist and load bookings, vehicles, and visitor parking passes via `mobileApiRequest`.

---

## 2. Current E2E Coverage & Expansion Roadmap

| Spec | Covered Now | Next Deep Assertions to Add |
| :--- | :--- | :--- |
| [01-crm-onboarding.spec.ts](file:///d:/Projects/Nirvayak/SmartNivas/e2e/tests/full-lifecycle/01-crm-onboarding.spec.ts) | Super Admin login, all 5 CRM routes, society onboarding, Admin bootstrap activation | Lead creation & conversion in `/CRM/leads`, B2B invoice check in `/CRM/invoices` |
| [02-society-topology-and-residents.spec.ts](file:///d:/Projects/Nirvayak/SmartNivas/e2e/tests/full-lifecycle/02-society-topology-and-residents.spec.ts) | Admin login, Dashboard, Wings/Flats, Resident Directory render | Bulk wing/flat generation, CSV resident import, resident creation & approval |
| [03-gates-guards-and-visitors.spec.ts](file:///d:/Projects/Nirvayak/SmartNivas/e2e/tests/full-lifecycle/03-gates-guards-and-visitors.spec.ts) | Gates & Guards, Visitor Logs, Daily Staff render | Create gate + guard passcode, log visitor entry, add daily helper |
| [04-billing-expenses-and-reports.spec.ts](file:///d:/Projects/Nirvayak/SmartNivas/e2e/tests/full-lifecycle/04-billing-expenses-and-reports.spec.ts) | Billing, Accounts Payable, Financial Reports render | Generate maintenance bill, record payment, add expense & verify report totals |
| [05-helpdesk-notices-and-committee.spec.ts](file:///d:/Projects/Nirvayak/SmartNivas/e2e/tests/full-lifecycle/05-helpdesk-notices-and-committee.spec.ts) | Helpdesk, Notices, Committee, Roles Matrix render | Publish notice, assign committee role & verify RBAC restriction |
| [06-mobile-app-e2e.spec.ts](file:///d:/Projects/Nirvayak/SmartNivas/e2e/tests/full-lifecycle/06-mobile-app-e2e.spec.ts) | Expo Web app load & Member login (when configured) | Member sees Admin notice, submits Helpdesk ticket, Guard passcode login |
| [member_login.yaml](file:///d:/Projects/Nirvayak/SmartNivas/e2e/maestro/member_login.yaml) | Native Android/iOS login flow | Guard geofence (`setLocation`), camera QR scan, push notification checks |
