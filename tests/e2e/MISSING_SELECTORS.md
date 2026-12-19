# Missing Stable Selectors (`MISSING_SELECTORS.md`)

Per strict Phase 2 boundaries, production UI files were **not** modified. Below are the critical UI elements across Web (`web_application/`) and Mobile (`mobile_application/`) that currently lack explicit `data-testid` or `accessibilityLabel` / `testID` attributes and rely on placeholder text, visible text, or positional `nth()` locators:

## 1. Web App (`web_application/`)

| Component / File | Element | Current Fallback Locator | Recommended Attribute |
| :--- | :--- | :--- | :--- |
| [SocietyAdvertisementManagementPage.jsx](file:///d:/Projects/Nirvayak/SmartNivas/web_application/src/sub_modules/society_admin_portal/SocietyAdvertisementManagementPage.jsx) | Payment Status `<select>` | `modalForm.getByRole("combobox").first()` | `data-testid="ad-payment-status-select"` |
| [SocietyAdvertisementManagementPage.jsx](file:///d:/Projects/Nirvayak/SmartNivas/web_application/src/sub_modules/society_admin_portal/SocietyAdvertisementManagementPage.jsx) | Payment Received Date, Start Date, End Date inputs | `modalForm.locator('input[type="date"]').nth(0..2)` | `data-testid="ad-payment-received-date"`, `data-testid="ad-start-date"`, `data-testid="ad-end-date"` |
| [SocietyAdvertisementManagementPage.jsx](file:///d:/Projects/Nirvayak/SmartNivas/web_application/src/sub_modules/society_admin_portal/SocietyAdvertisementManagementPage.jsx) | Active Campaign checkbox | `locator('input[type="checkbox"]')` | `data-testid="ad-is-active-checkbox"` |
| [FinancialReportsPage.jsx](file:///d:/Projects/Nirvayak/SmartNivas/web_application/src/sub_modules/society_admin_portal/FinancialReportsPage.jsx) | Start/End date filter inputs & Export CSV button | Positional date inputs / button text | `data-testid="report-start-date"`, `data-testid="report-end-date"`, `data-testid="report-export-csv"` |
| [ResidentDirectoryAndCsvImportPage.jsx](file:///d:/Projects/Nirvayak/SmartNivas/web_application/src/sub_modules/society_admin_portal/ResidentDirectoryAndCsvImportPage.jsx) | Pending mobile registration Approve / Reject row actions | Row button text | `data-testid="approve-resident-<user_id>"`, `data-testid="reject-resident-<user_id>"` |

## 2. Mobile App (`mobile_application/`)

| Screen / Section | Element | Current Fallback Locator | Recommended Attribute |
| :--- | :--- | :--- | :--- |
| [GuardSocietyCodeScreen.js](file:///d:/Projects/Nirvayak/SmartNivas/mobile_application/src/screens/auth/GuardSocietyCodeScreen.js) | Society Code text input | `locator("input").first()` / `inputText` | `testID="guard-society-code-input"` / `accessibilityLabel="Society Code"` |
| [MobileLoginPage.js](file:///d:/Projects/Nirvayak/SmartNivas/mobile_application/src/screens/auth/MobileLoginPage.js) | Password input | `locator('input[type="password"]').first()` | `testID="member-password-input"` / `accessibilityLabel="Password"` |
| [HomeDashboardSection.js](file:///d:/Projects/Nirvayak/SmartNivas/mobile_application/src/screens/member/sections/HomeDashboardSection.js) | Ad carousel cards & Useful / Not Useful feedback buttons | Visible title / regex text | `testID="society-ad-card-<ad_id>"`, `testID="ad-feedback-useful"`, `testID="ad-feedback-not-useful"` |
| [SecurityGuardMainScreen.js](file:///d:/Projects/Nirvayak/SmartNivas/mobile_application/src/screens/guard/SecurityGuardMainScreen.js) | Language switcher pills (`EN`, `हिं`, `ગુ`) & Walk-in / Passcode / Inside / Staff tabs | Exact text characters | `testID="guard-lang-<code_>"`, `testID="guard-tab-<tab>"` |
| [NoticesPollsDocsSection.js](file:///d:/Projects/Nirvayak/SmartNivas/mobile_application/src/screens/member/sections/NoticesPollsDocsSection.js) | Poll option radio/checkboxes & Cast Vote button | Option label text | `testID="poll-option-<id>"`, `testID="poll-cast-vote-btn"` |
