# Smart Nivas — Manual QA Functional Testing Guide

This document is a functional testing checklist for QA covering the **4 user-facing portals** of **Smart Nivas**:
1. **CRM** (Niravayak Central CRM)
2. **Society Admin** (Society Admin ERP)
3. **Mobile Application — Member Portal** (Resident)
4. **Mobile Application — Security Guard Portal** (Gate Security)

---

## 1. Portals & Access

| Portal | User Role | Web / App Entry |
| :--- | :--- | :--- |
| **1. CRM** | Super Admin | `/CRM/login` |
| **2. Society Admin** | Society Admin / Committee Members | `/Society/Admin/login` |
| **3. Mobile — Member Portal** | Resident (Owner, Tenant, Family) | Mobile App / Expo Web (Select **Member** portal) |
| **4. Mobile — Security Guard Portal** | Security Guard | Mobile App / Expo Web (Select **Guard** portal) |

---

## 2. Onboarding Workflows (Society, Admin & Mobile App)

### 2.1 Society & Society Admin Onboarding (CRM -> Society Admin)
1. **Create Plan (CRM)**: Log in at `/CRM/login` -> open `/CRM/plans` -> ensure a Subscription Plan exists (billing cycle, max gates, photo retention, feature toggles).
2. **Onboard Society (CRM)**: Open `/CRM/clients` -> click **Onboard New Society** -> enter Society Legal Name, Unique Society Code, City/State, RWA Contact Name/Phone/Email, select Subscription Plan, and save.
3. **Get Activation Link/Token**: Copy the generated Society Admin bootstrap activation link (`/Society/Admin/activate?token=...`) from the CRM onboarding confirmation.
4. **Activate Society Admin**: Open `/Society/Admin/activate?token=...` -> enter Full Name, set a password (minimum 8 characters), confirm password, and submit. Admin is logged in and redirected to `/Society/Admin/dashboard`.
5. **Initial Society Setup**:
   - Open `/Society/Admin/residents` to generate Wings & Flats (or import residents via CSV).
   - Open `/Society/Admin/gates` to configure Gates and Security Guards.

### 2.2 Mobile Application — Member (Resident) Onboarding
- **Option A: Self-Registration from Mobile App**
  1. Open the Mobile App and select the **Member** portal -> tap **Register**.
  2. Enter a valid 10-digit mobile number and email address -> tap **Send OTP** -> enter the 6-digit OTP to verify.
  3. Select the **Society**, **Wing**, and **Flat**, then fill in personal/occupancy details (Owner/Tenant) and password -> submit.
  4. The account enters **Pending Approval** (`MemberApprovalPending` screen).
  5. **Society Admin Approval**: Society Admin opens `/Society/Admin/residents` -> **Mobile App Approvals** -> clicks **Approve**.
  6. The Resident can now log in and access the Member Home dashboard.
- **Option B: Admin CSV Import / Direct Add**
  1. Society Admin adds or imports residents in `/Society/Admin/residents`.
  2. Resident opens the Mobile App -> selects **Member** portal -> signs in using their registered mobile/email and password (or links their existing account via OTP).

### 2.3 Mobile Application — Security Guard Onboarding
1. **Setup in Society Admin**: Open `/Society/Admin/gates` -> create a Gate -> add a Security Guard for that gate and note the **Society Unique Code** and **4-digit Guard Passcode**.
2. **Guard App Setup**: Open the Mobile App -> select the **Guard** portal.
3. **Verify Society Code**: Enter the **Society Unique Code** on the Society Code screen.
4. **Guard Login**: Enter the **4-digit Guard Passcode** on the Login screen to enter the Security Guard main screen.

---

## 3. Functional Test Cases

### Portal 1: CRM (`/CRM/*`)
| ID | Feature | Test Steps | Expected Result |
| :--- | :--- | :--- | :--- |
| **CRM-01** | Super Admin Login | Open `/CRM/login`. Test with invalid credentials, then valid Super Admin credentials. | Invalid login shows an error message. Valid login redirects to `/CRM/leads`. |
| **CRM-02** | Lead Pipeline | Open `/CRM/leads`. Create a new society lead, move it across stages (`NEW_LEAD` -> `DEMO_SCHEDULED` -> `PROPOSAL_SENT` -> `WON` / `LOST`), and add follow-up notes. | Lead is saved, stage updates persist after page refresh, and notes remain visible. |
| **CRM-03** | Subscription Plan Master | Open `/CRM/plans`. Create and edit a subscription plan with billing cycle (`MONTHLY`, `QUARTERLY`, `YEARLY`), base price, max gates allowed, photo retention days, and feature toggles (`Walk-in Approval`, `Pre-approval Passcode`, `Visitor Photo`, `Leave at Gate`, `Notice Board`). | Plan saves cleanly and appears in the plan dropdown when onboarding a society. |
| **CRM-04** | Society Clients & Entitlements | Open `/CRM/clients`. Onboard a new society, assign a subscription plan, toggle feature flags (e.g., turn off `Notice Board`), and test license status changes (`TRIAL`, `ACTIVE`, `GRACE_PERIOD`, `SUSPENDED`). | Society is created; disabled features (like Notice Board) are hidden in that society's Society Admin portal; suspended societies cannot log in. |

---

### Portal 2: Society Admin (`/Society/Admin/*`)
| ID | Feature | Test Steps | Expected Result |
| :--- | :--- | :--- | :--- |
| **ADM-01** | Admin Login & Activation | Test `/Society/Admin/login` with valid/invalid credentials. Test `/Society/Admin/activate` for first-time Society Admin activation. | Valid login opens `/Society/Admin/dashboard`. Invalid credentials show an error. |
| **ADM-02** | Dashboard Overview | Open `/Society/Admin/dashboard`. | Displays society overview cards (flats/occupancy, active visitors, billing summary, open helpdesk tickets) cleanly without errors. |
| **ADM-03** | Wings, Flats & Residents | Open `/Society/Admin/residents`. 1) Bulk-generate wings, floors, and flats. 2) Import residents using a CSV file and export the resident list to CSV. 3) Approve or reject pending Mobile App resident registrations. 4) Perform an ownership transfer on a flat. | Flats and residents display accurately; duplicate CSV entries are handled gracefully; approved residents can log in to the Member portal. |
| **ADM-04** | Roles & Access Matrix & Committee | Open `/Society/Admin/committee` and `/Society/Admin/roles-access`. Assign a resident a committee role and grant/restrict specific web portal permissions. | When that committee member logs into Society Admin, only the permitted sidebar menus and pages are accessible. |
| **ADM-05** | Gates & Guards Setup | Open `/Society/Admin/gates`. Add gates up to the society's allowed limit, try adding one more gate beyond the limit, create a guard with a 4-digit passcode, and set gate geofence coordinates/radius. | Adding a gate beyond the plan limit is blocked. Created guard passcode works in the Security Guard mobile portal. |
| **ADM-06** | Visitor Entry Register | Open `/Society/Admin/visitor-logs`. Filter logs by date, wing/flat, or status; open visitor photos; test adding/removing a visitor from the blacklist. | Walk-in and pre-approved entries show accurate check-in/check-out times and photos. |
| **ADM-07** | Maintenance & Income (Billing) | Open `/Society/Admin/billing`. Generate maintenance bills (per-flat/tiered/yearly), review a resident's submitted payment proof, approve/reject it, and view/download the receipt. | Flat ledger balances update after bill generation and payment approval; approved payments show as `PAID`. |
| **ADM-08** | Expense & Accounting | Open `/Society/Admin/accounts-payable`. Add vendors, record society expenses (including TDS/tax if applicable), manage AMC entries, and mark vendor payments. | Expenses and vendor balances update accurately. |
| **ADM-09** | Financial Reports | Open `/Society/Admin/reports`. View Income vs. Expense, Defaulters, and Collection reports, and test exporting/printing. | Report figures match the Billing and Expense modules. |
| **ADM-10** | Helpdesk & Complaints | Open `/Society/Admin/helpdesk`. View complaints raised by residents, assign a staff/committee owner, change status (`OPEN` -> `IN_PROGRESS` -> `RESOLVED`), and add remarks. | Status and remarks update and reflect in the resident's Member portal. |
| **ADM-11** | Daily Staff & Helpers | Open `/Society/Admin/staff`. Add daily staff (maid, driver, milkman, etc.) with a staff code and assign them to flats. | Staff appears in the Guard portal for check-in/out and in the Member portal for assigned flats. |
| **ADM-12** | Amenities & Vehicles | Open `/Society/Admin/amenities-vehicles`. Add/edit amenities and booking slots, approve/reject resident bookings, and review registered flat vehicles/parking slots. | Approved bookings and vehicle records sync with the Member portal. |
| **ADM-13** | Polls, Vault & Contacts | Open `/Society/Admin/polls-documents`. Create a society poll, upload a document (PDF/image) to the vault, and add emergency contacts. | Disallowed file types are rejected; valid polls, documents, and contacts appear in the Member portal. |
| **ADM-14** | Digital Notice Board | Open `/Society/Admin/notices`. Publish a notice with title, message, priority, and attachment. | Published notice appears in the Member portal. (If Notice Board is disabled in CRM, this page is hidden). |
| **ADM-15** | Advertisements | Open `/Society/Admin/ads`. Create, edit, and toggle active/inactive advertisements. | Active ads display properly in the Member portal. |

---

### Portal 3: Mobile Application — Member Portal (`RESIDENT`)
| ID | Feature | Test Steps | Expected Result |
| :--- | :--- | :--- | :--- |
| **MEM-01** | Registration & Login | Test new member registration (Phone OTP -> Select Society & Flat -> Enter Details -> Pending Approval screen) and existing member login. | Unapproved members stay on the Pending Approval screen until approved in Society Admin; approved members land on the Home screen. |
| **MEM-02** | Multi-Flat Switcher | Log in as a member who owns/rents multiple flats and switch the active flat from the header selector. | Dashboard, Maintenance dues, Vehicles, and Family Members update to show data for the selected flat. |
| **MEM-03** | Home Dashboard | View the Home tab after login. | Displays flat summary, quick actions, recent notices, and upcoming/pending items cleanly. |
| **MEM-04** | Incoming Visitor Ring & Approval | Have a Guard log a walk-in visitor for this member's flat. Wait for the incoming visitor modal/ring, then tap **Approve** or **Deny**. | Modal displays visitor name, purpose, and photo. Approving/denying immediately updates the Guard portal. |
| **MEM-05** | Pre-Approve Guest Pass | Create a guest pre-approval pass (guest name, date/time) and copy/share the generated passcode. | Generates a valid passcode that the Guard can verify at the gate. |
| **MEM-06** | Maintenance & Payments | Open Maintenance section, view pending bills, submit a payment with proof/reference number, and view past receipts. | Payment submission appears in Society Admin Billing for approval; approved payments reflect as paid. |
| **MEM-07** | Committee Maintenance Approvals | Log in as a committee member with payment-approval access and open the Committee Approvals section. | Can approve or reject resident payment submissions; regular residents do not see this section. |
| **MEM-08** | Helpdesk & Complaints | Raise a new complaint with category, description, and photo; check status updates; submit feedback once resolved. | Complaint appears in Society Admin Helpdesk, and admin status changes reflect in the timeline. |
| **MEM-09** | Daily Staff & Helpers | Open Daily Staff section. View helpers assigned to the flat and their check-in/out status. | Shows accurate helper details and today's attendance status. |
| **MEM-10** | Amenity Booking | Open Amenities section, select an amenity and available time slot, and submit a booking. | Booking submits cleanly; double-booking an already taken slot is prevented. |
| **MEM-11** | Vehicle & Parking | Open Vehicles section, add a new vehicle (type, number plate), and view assigned parking. | Vehicle saves and appears in Society Admin's Amenities & Vehicles page. |
| **MEM-12** | Notices, Polls & Documents | View notices from Society Admin, cast a vote in an active poll, and open/download a vault document. | Poll vote is recorded and cannot be cast twice by the same member/flat (per poll rules); documents open cleanly. |
| **MEM-13** | Family Members | Open Family Members section, add a family member to the flat, and remove a family member. | Added family member can log in and access the same flat; removed member loses access. |

---

### Portal 4: Mobile Application — Security Guard Portal (`GUARD`)
| ID | Feature | Test Steps | Expected Result |
| :--- | :--- | :--- | :--- |
| **GRD-01** | Society Code & Guard Login | Select **Guard** portal -> enter Society Code -> enter 4-digit Guard passcode. | Invalid society code or passcode shows an error. Valid passcode opens the Security Guard main screen. |
| **GRD-02** | Language Switcher | Switch the Guard app language between **English**, **Hindi**, and **Gujarati**. | All screen labels, tabs, and buttons translate cleanly with no cut-off text. |
| **GRD-03** | Walk-In Visitor Entry | On the Walk-In tab, select Wing & Flat, enter visitor name, phone, purpose, capture/attach visitor photo, and submit. | Visitor is logged as `PENDING` and triggers the approval prompt on the resident's Member portal. Blacklisted visitors show a warning/block. |
| **GRD-04** | Passcode Verification | On the Passcode tab, enter a pre-approved guest passcode created in the Member portal (`MEM-05`). | Valid passcode verifies the guest and logs entry immediately; invalid or expired passcode is rejected. |
| **GRD-05** | Active Visitors & Mark Exit | Open the Active Visitors tab, find a visitor currently inside, and tap **Mark Exit**. | Visitor is removed from the active list and their exit time is updated in Society Admin's Visitor Entry Register. |
| **GRD-06** | Daily Staff Check-In / Check-Out | Open the Staff tab, search by name or enter staff code, and mark Check-In and Check-Out. | Staff attendance toggles between inside/outside and updates in Society Admin and Member portals. |
| **GRD-07** | Geofence Check (If Enabled) | Test guard actions while inside vs. outside the configured gate geofence radius. | Outside-radius actions display the geofence restriction/warning as configured in Society Admin. |

---

## 4. End-to-End Cross-Portal Smoke Flows

1. **Visitor Walk-In Lifecycle**: Guard logs Walk-In (`GRD-03`) -> Resident approves (`MEM-04`) -> Guard sees Approved & marks Exit (`GRD-05`) -> Society Admin verifies entry & exit timestamps (`ADM-06`).
2. **Pre-Approved Guest Lifecycle**: Resident creates Guest Pass (`MEM-05`) -> Guard verifies Passcode (`GRD-04`) -> Guard marks Exit (`GRD-05`) -> Society Admin sees entry in Visitor Register (`ADM-06`).
3. **Maintenance Payment Lifecycle**: Society Admin generates bill (`ADM-07`) -> Resident submits payment proof (`MEM-06`) -> Society Admin or Committee approves (`ADM-07` / `MEM-07`) -> Resident sees Paid status & receipt.
4. **Notice & Poll Lifecycle**: Society Admin publishes Notice (`ADM-14`) and Poll (`ADM-13`) -> Resident views Notice and votes in Poll (`MEM-12`).

---

## 5. QA Bug Report Template

When logging a bug, please include:
- **Test Case ID & Portal**: (e.g., `GRD-03 / Security Guard Portal`)
- **Device / Browser & Screen Size**: (e.g., Chrome Desktop `1440x900` or Android APK / Pixel 7)
- **Test Society & User Role**: (e.g., `SHILP-SERENITY`, `RESIDENT` Flat `A-101`)
- **Steps to Reproduce**: Clear numbered steps
- **Expected vs. Actual Result**: What should happen vs. what happened
- **Attachments**: Screenshot or screen recording
