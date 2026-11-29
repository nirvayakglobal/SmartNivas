# Smart Nivas — Project Context, Design Grounding & Society Admin Goals

## 1. Codebase Purpose & Architecture
**Smart Nivas (by Niravayak Global)** is a residential society management platform separated into:
- `backend_api/` — Python REST API following SOLID layered architecture (`controllers/` → `services/` → `repositories/` → `database/`) with ACID MySQL InnoDB transactions.
- `web_application/` — Desktop React + Tailwind CSS web portals (`DesktopApplicationRouter.jsx`, `layouts/DesktopWebPortalLayout.jsx`) serving:
  - **Niravayak Global B2B CRM & Licensing** (`sub_modules/niravayak_central_crm/`)
  - **Society Committee ERP / Society Admin Portal** (`sub_modules/society_admin_portal/`)

Always read `SPEC.md`, `DESIGN.md`, and `SKILL.md` before designing or modifying features.

---

## 2. Source-of-Truth & Content Grounding Rules
- **Read the codebase before designing.** The repository is the source of truth.
- **Use real content only.** Pull product names, labels, status enums, and terminology directly from `SPEC.md`, `backend_api/database/phase1_mysql_innodb_schema.sql`, backend controllers/services, and existing UI components. Nothing invented, nothing placeholder.
- **Let data structures dictate layout.** Read the core logic and data models first—organize each page around its native shape (e.g., wing/floor/flat topology matrices, resident & household directories, billing/expense ledgers, visitor registers, and approval queues) rather than generic section templates.
- **Prioritize what matters first.** Lead with the primary operational workflow (tabs, search/filters, and action buttons) before secondary summary chrome.

---

## 3. Visual Identity & Design System
Inherit the **Enterprise Light Theme** defined in `DESIGN.md`, `web_application/tailwind.config.js`, and `web_application/src/index.css`:

- **Brand & Action Colors**:
  - `primary`: `#2563EB` (`blue-600`) | `primary-hover`: `#1D4ED8` (`blue-700`) | `primary-accent`: `#3B82F6` (`blue-500`) | `primary-tint`: `#EFF6FF` (`blue-50`) | `primary-deep`: `#004AC6`
- **Surfaces**:
  - `surface-canvas`: `#FFFFFF` | `surface-base`: `#F7F9FB` | `surface-muted`: `#F1F5F9` | `surface-subtle`: `#ECEEF0`
- **Ink & Borders**:
  - `ink-primary`: `#0F172A` | `ink-secondary`: `#334155` | `ink-muted`: `#64748B` | `ink-placeholder`: `#94A3B8`
  - `border-subtle`: `#E2E8F0` | `border-strong`: `#CBD5E1` | `border-focus`: `#93C5FD`
- **Typography**:
  - Headings: `Hanken Grotesk` (`font-heading`)
  - Body / UI: `Inter` (`font-body`, `font-sans`)
  - Codes / Unit & Flat IDs: `JetBrains Mono` (`font-mono`)
- **Elevation**: `shadow-card`, `shadow-floating`, `shadow-modal`

---

## 4. Critical Files for Society Admin Improvements
- **Routing & Shell**:
  - `web_application/src/DesktopApplicationRouter.jsx`
  - `web_application/src/layouts/DesktopWebPortalLayout.jsx`
- **Society Admin Pages** (`web_application/src/sub_modules/society_admin_portal/`):
  - `SocietyDashboardOverviewPage.jsx` — Overview & telemetry
  - `ResidentDirectoryAndCsvImportPage.jsx` — Wings & flats matrix, residents directory, CSV import/export, ownership transfer, mobile app approvals
  - `WingAndFlatBulkGeneratorPage.jsx` — Wing/floor/flat provisioning
  - `GateAndSecurityGuardSetupPage.jsx` — Gates & security guard setup
  - `SocietyVisitorLogRegisterPage.jsx` — Visitor entry register
  - `DailyStaffAndHelperManagementPage.jsx` — Daily staff & helpers
  - `FinancialAndBillingManagementPage.jsx` — Maintenance & billing
  - `ExpenseManagementAndAccountingPage.jsx` — Expense & accounting
  - `FinancialReportsPage.jsx` — Financial reports
  - `HelpdeskAndComplaintManagementPage.jsx` — Helpdesk & complaints
  - `SocietyDigitalNoticeBoardPage.jsx` — Digital notice board
- **Backend Counterparts** (`backend_api/`):
  - `controllers/society_admin_portal_controller.py`
  - `services/society_administration_service.py`
  - `repositories/society_topology_and_user_repository.py`
  - `database/phase1_mysql_innodb_schema.sql`

---

## 5. Society Admin UI/UX Goals
- **Eliminate redundant chrome**: The top shell bar (`DesktopWebPortalLayout.jsx`) already shows the active page title—avoid repeating large hero headers, subtitles, or duplicate counts inside page bodies.
- **Compact, action-ready top bars**: Combine primary page tabs and key action buttons into a single compact toolbar where possible so operational data is visible above the fold.
- **Verify changes**: Build `web_application` (`npm.cmd run build`) after UI edits and visually inspect updated pages in the browser.
