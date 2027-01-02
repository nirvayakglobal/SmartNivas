# SmartNivas — Test Coverage Matrix (Web + Mobile + API + Cross-Platform)

## Overall Progress
| Category | Total | `[PENDING]` | `[GENERATED]` | `[VERIFIED]` | `[BLOCKED]` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Web Modules (Playwright)** | 26 | 0 | 26 | 0 | 0 |
| **Mobile Modules (Maestro)** | 19 | 0 | 19 | 0 | 0 |
| **Backend API Controllers** | 14 | 0 | 14 | 0 | 0 |
| **Cross-Platform Flows (Web ↔ Mobile)** | 12 | 0 | 12 | 0 | 0 |
| **Grand Total** | **71** | **0** | **71** | **0** | **0** |

### Status Legend
- `[PENDING]` — Not yet started.
- `[GENERATED]` — Selectors hardened, specs written, `tsc --noEmit` & `--list` / YAML checks passed.
- `[VERIFIED]` — Full E2E executed and passed twice consecutively with zero flakiness.
- `[BLOCKED]` — Blocked by a real application bug logged in `QA_BUG_REPORT.md`.

---

## Part 1: Web Application Modules (Playwright)

### Domain 1A: Public & Authentication (W-01 to W-04)
| ID | Module Name | Component / File | Status | Specs | Selectors | Notes / Bug Ref |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| W-01 | Public Website | `SmartNivasProductWebsite` | `[GENERATED]` | 34 | ✅ | `tests/e2e/web/specs/w01-public-website.spec.ts` |
| W-02 | Unified Portal Login | `UnifiedPortalLoginPage` | `[GENERATED]` | 41 | ✅ | `tests/e2e/web/specs/w02-unified-portal-login.spec.ts` |
| W-03 | Central Super Admin Login | `CentralSuperAdminLoginPage` | `[GENERATED]` | 33 | ✅ | `tests/e2e/web/specs/w03-central-super-admin-login.spec.ts` |
| W-04 | Society Admin Login | `SocietyAdminLoginPage` | `[GENERATED]` | 44 | ✅ | `tests/e2e/web/specs/w04-society-admin-login.spec.ts` |

### Domain 1B: Central Super Admin CRM (W-05 to W-09)
| ID | Module Name | Component / File | Status | Specs | Selectors | Notes / Bug Ref |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| W-05 | Niravayak Lead Pipeline | `NiravayakLeadPipelinePage` | `[GENERATED]` | 32 | ✅ | `tests/e2e/web/specs/w05-crm-niravayak-lead-pipeline.spec.ts` |
| W-06 | Subscription Plan Master | `SubscriptionPlanMasterPage` | `[GENERATED]` | 38 | ✅ | `tests/e2e/web/specs/w06-crm-subscription-plan-master.spec.ts` |
| W-07 | Onboarded Society Clients & Entitlements | `OnboardedSocietyClientsAndEntitlementsPage` | `[GENERATED]` | 37 | ✅ | `tests/e2e/web/specs/w07-crm-onboarded-society-clients.spec.ts` |
| W-08 | Central Wing & Flat Provisioner | `CentralWingAndFlatProvisionerPage` | `[GENERATED]` | 42 | ✅ | `tests/e2e/web/specs/w08-crm-central-wing-flat-provisioner.spec.ts` (Note: unrouted in `DesktopApplicationRouter.jsx`; `POST` endpoints return `403 CRM_PROVISIONING_DISABLED`) |
| W-09 | B2B GST Invoicing & Renewals | `B2bGstInvoicingAndRenewalsPage` | `[GENERATED]` | 35 | ✅ | `tests/e2e/web/specs/w09-crm-b2b-gst-invoicing-renewals.spec.ts` (Note: unrouted in `DesktopApplicationRouter.jsx`) |

### Domain 1C: Society Onboarding, Setup & Operations (W-10 to W-17)
| ID | Module Name | Component / File | Status | Specs | Selectors | Notes / Bug Ref |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| W-10 | Society Admin Bootstrap Activation | `SocietyAdminBootstrapActivationPage` | `[GENERATED]` | 29 | ✅ | `tests/e2e/web/specs/w10-society-admin-bootstrap-activation.spec.ts` |
| W-11 | Society Dashboard Overview | `SocietyDashboardOverviewPage` | `[GENERATED]` | 49 | ✅ | `tests/e2e/web/specs/w11-society-admin-dashboard-overview.spec.ts` |
| W-12 | Wing & Flat Bulk Generator | `WingAndFlatBulkGeneratorPage` | `[GENERATED]` | 24 | ✅ | `tests/e2e/web/specs/w12-admin-wing-and-flat-bulk-generator.spec.ts` (Note: unrouted in `DesktopApplicationRouter.jsx`; `/Society/Admin/topology` redirects to `/Society/Admin/residents?tab=WINGS_AND_FLATS`) |
| W-13 | Resident Directory, Matrix, CSV Import/Export, Ownership Transfer & Mobile App Approvals | `ResidentDirectoryAndCsvImportPage` | `[GENERATED]` | 35 | ✅ | `tests/e2e/web/specs/w13-residents-directory-and-csv-import.spec.ts` |
| W-14 | Gates, Security Guard Setup & Geofencing | `GateAndSecurityGuardSetupPage` | `[GENERATED]` | 48 | ✅ | `tests/e2e/web/specs/w14-gates-and-security-guard-setup.spec.ts` |
| W-15 | Visitor Log Register | `SocietyVisitorLogRegisterPage` | `[GENERATED]` | 43 | ✅ | `tests/e2e/web/specs/w15-society-admin-visitor-log-register.spec.ts` |
| W-16 | Daily Staff & Helpers | `DailyStaffAndHelperManagementPage` | `[GENERATED]` | 27 | ✅ | `tests/e2e/web/specs/w16-society-admin-daily-staff-and-helpers.spec.ts` |
| W-17 | Amenities & Vehicles Management | `AmenitiesAndVehiclesManagementPage` | `[GENERATED]` | 22 | ✅ | `tests/e2e/web/specs/w17-society-admin-amenities-and-vehicles.spec.ts` |

### Domain 1D: Society Finance & Accounting (W-18 to W-20)
| ID | Module Name | Component / File | Status | Specs | Selectors | Notes / Bug Ref |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| W-18 | Maintenance & Billing Management | `FinancialAndBillingManagementPage` | `[GENERATED]` | 26 | ✅ | `tests/e2e/web/specs/w18-society-admin-maintenance-and-billing.spec.ts` |
| W-19 | Expense Management, Vendors, AMC & Accounting | `ExpenseManagementAndAccountingPage` | `[GENERATED]` | 33 | ✅ | `tests/e2e/web/specs/w19-society-admin-expense-management-and-accounting.spec.ts` |
| W-20 | Financial Reports | `FinancialReportsPage` | `[GENERATED]` | 39 | ✅ | `tests/e2e/web/specs/w20-society-admin-financial-reports.spec.ts` |

### Domain 1E: Community, Helpdesk & Governance (W-21 to W-26)
| ID | Module Name | Component / File | Status | Specs | Selectors | Notes / Bug Ref |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| W-21 | Helpdesk & Complaint Management | `HelpdeskAndComplaintManagementPage` | `[GENERATED]` | 32 | ✅ | `tests/e2e/web/specs/w21-society-admin-helpdesk-and-complaints.spec.ts` |
| W-22 | Digital Notice Board | `SocietyDigitalNoticeBoardPage` | `[GENERATED]` | 32 | ✅ | `tests/e2e/web/specs/w22-society-admin-digital-notice-board.spec.ts` |
| W-23 | Polls & Documents Management | `PollsAndDocumentsManagementPage` | `[GENERATED]` | 32 | ✅ | `tests/e2e/web/specs/w23-society-admin-polls-and-documents.spec.ts` |
| W-24 | Society Advertisement Management | `SocietyAdvertisementManagementPage` | `[GENERATED]` | 33 | ✅ | `tests/e2e/web/specs/w24-society-admin-advertisements.spec.ts` |
| W-25 | Committee Management | `CommitteeManagementPage` | `[GENERATED]` | 38 | ✅ | `tests/e2e/web/specs/w25-society-admin-committee-management.spec.ts` |
| W-26 | Roles & Access Matrix | `RolesAndAccessMatrixPage` / `CommitteeAndRoleAccessPage` | `[GENERATED]` | 30 | ✅ | `tests/e2e/web/specs/w26-society-admin-roles-and-access-matrix.spec.ts` (Note: `CommitteeAndRoleAccessPage` is unrouted in `DesktopApplicationRouter.jsx`) |

---

## Part 2: Mobile Application Modules (Maestro)

### Domain 2A: Mobile Entry, Auth & Onboarding (M-01 to M-08)
| ID | Module Name | Screen / Component | Status | Flows | Selectors | Notes / Bug Ref |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| M-01 | Portal Selection | `PortalSelectionScreen` | `[GENERATED]` | 9 | ✅ | `tests/e2e/mobile/flows/m01_portal_selection_e2e.yaml` |
| M-02 | Mobile Login Shell | `MobileLoginPage` | `[GENERATED]` | 5 | ✅ | `tests/e2e/mobile/flows/m02_*.yaml` (5 flows) |
| M-03 | Guard Society Code Login | `GuardSocietyCodeScreen` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m03_guard_society_code_*.yaml` (4 flows, 13 scenarios) |
| M-04 | Member Phone & OTP Login | `MemberPhoneOtpScreen` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m04_member_phone_otp_*.yaml` (4 flows, 21 scenarios) |
| M-05 | Member Existing Account Login | `MemberExistingAccountScreen` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m05_existing_account_*.yaml` (4 flows) |
| M-06 | Member Society & Flat Selection | `MemberSocietySelectionScreen` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m06_society_selection_*.yaml` (4 flows, 20 scenarios) |
| M-07 | Member Registration Details | `MemberRegistrationDetailsScreen` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m07_member_reg_details_*.yaml` (4 flows, 17 scenarios) |
| M-08 | Member Approval Pending | `MemberApprovalPendingScreen` | `[GENERATED]` | 3 | ✅ | `tests/e2e/mobile/flows/m08_member_approval_pending_*.yaml` (3 flows, 11 scenarios) |

### Domain 2B: Security Guard App (M-09)
| ID | Module Name | Screen / Component | Status | Flows | Selectors | Notes / Bug Ref |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| M-09 | Security Guard Terminal | `SecurityGuardMainScreen` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m09_*.yaml` (4 flows, 21 scenarios) |

### Domain 2C: Resident & Committee Member App (M-10 to M-19)
| ID | Module Name | Screen / Component | Status | Flows | Selectors | Notes / Bug Ref |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| M-10 | Resident Member Home Shell | `ResidentMemberHomeScreen` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m10_member_home_shell_*.yaml` (4 flows) |
| M-11 | Home Dashboard & Pre-Approvals | `HomeDashboardSection` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m11_*.yaml` (4 flows) |
| M-12 | Maintenance Payments & Proof Submission | `MaintenancePaymentsSection` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m12_*.yaml` (4 flows) |
| M-13 | Committee Maintenance Approvals | `CommitteeMaintenanceApprovalsSection` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m13_*.yaml` (4 flows) |
| M-14 | Helpdesk & Complaints | `HelpdeskComplaintsSection` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m14_*.yaml` (4 flows) |
| M-15 | Daily Staff & Helpers | `DailyStaffHelpersSection` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m15_*.yaml` (4 flows) |
| M-16 | Family Members | `FamilyMembersSection` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m16_*.yaml` (4 flows) |
| M-17 | Amenity Booking | `AmenityBookingSection` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m17_*.yaml` (4 flows) |
| M-18 | Vehicle & Parking | `VehicleParkingSection` | `[GENERATED]` | 4 | ✅ | `tests/e2e/mobile/flows/m18_*.yaml` (4 flows) |
| M-19 | Notices, Polls & Documents | `NoticesPollsDocsSection` | `[GENERATED]` | 5 | ✅ | `tests/e2e/mobile/flows/m19_*.yaml` (5 flows) |

---

## Part 3: Backend API Controllers (API & Contract Tests)
| ID | Controller Name | Primary Scope | Status | Specs | Notes / Bug Ref |
| :---: | :--- | :--- | :---: | :---: | :--- |
| A-01 | `authentication_controller` | Login, OTP, tokens, refresh, RBAC guards | `[GENERATED]` | 53 | `tests/e2e/web/specs/a01-api-contracts-authentication-controller.spec.ts` |
| A-02 | `niravayak_central_crm_controller` | Leads, plans, society onboarding, GST billing | `[GENERATED]` | 55 | `tests/e2e/web/specs/a02-api-contracts-niravayak-central-crm-controller.spec.ts` |
| A-03 | `society_admin_portal_controller` | Wings, flats, residents, CSV, approvals | `[GENERATED]` | 107 | `tests/e2e/web/specs/a03-api-contracts-society-admin-portal-controller.spec.ts` |
| A-04 | `resident_member_app_controller` | Member profile, family, pre-approvals, vehicles | `[GENERATED]` | 80 | `tests/e2e/web/specs/a04-api-contracts-resident-member-app-controller.spec.ts` |
| A-05 | `security_guard_gate_controller` | Guard login, geofence, visitor entry/exit | `[GENERATED]` | 62 | `tests/e2e/web/specs/a05-api-contracts-security-guard-gate-controller.spec.ts` |
| A-06 | `society_billing_controller` | Maintenance bills, payment proofs, receipts | `[GENERATED]` | 74 | `tests/e2e/web/specs/a06-api-contracts-society-billing-controller.spec.ts` |
| A-07 | `society_accounts_payable_controller` | Expenses, vendors, AMC, ledger reports | `[GENERATED]` | 48 | `tests/e2e/web/specs/a07-api-contracts-society-accounts-payable-controller.spec.ts` |
| A-08 | `society_daily_staff_controller` | Daily helpers, attendance, passcodes | `[GENERATED]` | 48 | `tests/e2e/web/specs/a08-api-contracts-society-daily-staff-controller.spec.ts` |
| A-09 | `society_helpdesk_controller` | Complaints, status updates, escalations | `[GENERATED]` | 36 | `tests/e2e/web/specs/a09-api-contracts-society-helpdesk-controller.spec.ts` |
| A-10 | `community_engagement_controller` | Notices, polls, voting, documents | `[GENERATED]` | 49 | `tests/e2e/web/specs/a10-api-contracts-community-engagement-controller.spec.ts` |
| A-11 | `society_committee_rbac_controller` | Committee members, roles, permissions | `[GENERATED]` | 37 | `tests/e2e/web/specs/a11-api-contracts-society-committee-rbac-controller.spec.ts` |
| A-12 | `society_advertisement_controller` | Ad campaigns, placement, impressions | `[GENERATED]` | 34 | `tests/e2e/web/specs/a12-api-contracts-society-advertisement-controller.spec.ts` |
| A-13 | `mobile_push_notifications_controller` | FCM/APNs triggers, device tokens | `[GENERATED]` | 47 | `tests/e2e/web/specs/a13-api-contracts-mobile-push-notifications-controller.spec.ts` |
| A-14 | `swagger_docs_controller` | OpenAPI schema availability & validity | `[GENERATED]` | 36 | `tests/e2e/web/specs/a14-api-contracts-swagger-docs-controller.spec.ts` |

---

## Part 4: Cross-Platform Linked Flows (Web ↔ Mobile)
| Flow ID | Linked Modules | Direction | End-to-End Journey | Status | Spec File |
| :---: | :--- | :---: | :--- | :---: | :--- |
| CP-01 | W-07, W-08 → W-10 | Web → Web | Super Admin provisions society & wings → Society Admin activates via bootstrap | `[GENERATED]` | `tests/e2e-cross-platform/cp01-society-onboarding.spec.ts` |
| CP-02 | M-06, M-07, M-08 ↔ W-13 | Mobile → Web → Mobile | Resident registers on Mobile (Pending) → Admin approves on Web → Resident enters Home on Mobile | `[GENERATED]` | `tests/e2e-cross-platform/cp02-resident-approval.spec.ts` |
| CP-03 | W-14 ↔ M-03, M-09 | Web → Mobile | Admin creates Gate & Guard credentials on Web → Guard logs in with Society Code on Mobile | `[GENERATED]` | `tests/e2e-cross-platform/cp03-guard-setup-login.spec.ts` |
| CP-04 | M-11 ↔ M-09 ↔ W-15 | Mobile → Mobile → Web | Resident pre-approves visitor → Guard verifies entry at Gate → Entry appears in Web Visitor Log | `[GENERATED]` | `tests/e2e-cross-platform/cp04-visitor-preapproval.spec.ts` |
| CP-05 | M-09 ↔ M-11 ↔ W-15 | Mobile → Mobile → Web | Guard logs walk-in visitor → Resident approves/rejects on Mobile → Status syncs to Web Visitor Log | `[GENERATED]` | `tests/e2e-cross-platform/cp05-walkin-visitor-approval.spec.ts` |
| CP-06 | W-16 ↔ M-09 ↔ M-15 | Web → Mobile → Mobile | Admin adds Daily Staff on Web → Guard checks staff in → Resident sees staff attendance on Mobile | `[GENERATED]` | `tests/e2e-cross-platform/cp06-daily-staff-sync.spec.ts` |
| CP-07 | W-18 ↔ M-12 ↔ M-13 | Web → Mobile → Web | Admin generates maintenance bill → Resident submits payment proof → Committee/Admin approves & receipt syncs | `[GENERATED]` | `tests/e2e-cross-platform/cp07-maintenance-payment.spec.ts` |
| CP-08 | M-14 ↔ W-21 | Mobile → Web → Mobile | Resident raises complaint on Mobile → Admin assigns/resolves on Web → Resolved status shows on Mobile | `[GENERATED]` | `tests/e2e-cross-platform/cp08-helpdesk-lifecycle.spec.ts` |
| CP-09 | W-22, W-23 ↔ M-19 | Web → Mobile → Web | Admin publishes Notice/Poll/Doc on Web → Resident views & votes on Mobile → Poll results update on Web | `[GENERATED]` | `tests/e2e-cross-platform/cp09-notices-polls-sync.spec.ts` |
| CP-10 | W-17 ↔ M-17, M-18 | Web → Mobile → Web | Admin configures Amenities/Parking on Web → Resident books amenity & adds vehicle → Appears on Web | `[GENERATED]` | `tests/e2e-cross-platform/cp10-amenity-vehicle-sync.spec.ts` |
| CP-11 | W-25, W-26 ↔ M-13 | Web → Mobile | Admin grants/revokes Committee RBAC role on Web → `CommitteeMaintenanceApprovalsSection` appears/hides on Mobile | `[GENERATED]` | `tests/e2e-cross-platform/cp11-committee-rbac-sync.spec.ts` |
| CP-12 | W-24 ↔ M-10 | Web → Mobile | Admin publishes/deactivates Society Ad on Web → Ad renders/hides on Mobile Home Shell | `[GENERATED]` | `tests/e2e-cross-platform/cp12-society-ads-sync.spec.ts` |
