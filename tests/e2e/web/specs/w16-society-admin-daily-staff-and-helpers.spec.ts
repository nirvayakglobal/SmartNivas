import { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import { DailyStaffAndHelperManagementPageObject } from "../pages/DailyStaffAndHelperManagementPage";

interface AssignedFlatRecord {
  assignment_id: number;
  flat_id?: number;
  flat_number: string;
}

interface StaffMemberRecord {
  staff_id: number;
  society_id: number;
  full_name: string;
  phone_number: string;
  role_category: string;
  gender: string;
  photo_url: string;
  id_proof_type: string;
  id_proof_number: string;
  id_proof_document_url: string;
  is_id_proof_verified: boolean;
  police_verification_status: string;
  police_verification_doc_url: string;
  status: "Active" | "Pending_KYC" | "Inactive" | "Blacklisted";
  pass_code: string | null;
  is_currently_inside: boolean;
  current_entry_timestamp: string | null;
  current_entry_gate: string | null;
  assigned_flats: AssignedFlatRecord[];
}

interface AttendanceLogRecord {
  log_id: number;
  staff_id: number;
  staff_name: string;
  phone_number: string;
  role_category: string;
  entry_timestamp: string;
  exit_timestamp: string | null;
  total_minutes_logged: number;
  flats_visited: string;
  status_label: string;
}

interface BlacklistAuditRecord {
  audit_id: number;
  staff_id: number;
  staff_name: string;
  phone_number: string;
  role_category: string;
  action_type: "Blacklist" | "Unblacklist";
  reason: string;
  reported_by_admin_name: string;
  action_timestamp: string;
}

const TINY_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

const TINY_PDF_BUFFER = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");

const OVERSIZED_PDF_BUFFER = Buffer.alloc(50 * 1024, "A");

const SAMPLE_ROSTER: StaffMemberRecord[] = [
  {
    staff_id: 101,
    society_id: 1,
    full_name: "Meena Devi",
    phone_number: "9876543210",
    role_category: "Maid",
    gender: "Female",
    photo_url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    id_proof_type: "Aadhaar",
    id_proof_number: "5432-1111-2222",
    id_proof_document_url: JSON.stringify([
      {
        document_id: "doc-101-aadhaar",
        document_title: "Aadhaar Card",
        document_type: "Aadhaar",
        file_name: "meena_aadhaar.png",
        file_path_or_url:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      },
    ]),
    is_id_proof_verified: true,
    police_verification_status: "Verified",
    police_verification_doc_url: "data:application/pdf;base64,JVBERi0xLjQK",
    status: "Active",
    pass_code: "4821",
    is_currently_inside: true,
    current_entry_timestamp: "2027-01-02T08:15:00Z",
    current_entry_gate: "Main Gate",
    assigned_flats: [
      { assignment_id: 1, flat_id: 11, flat_number: "A-101" },
      { assignment_id: 2, flat_id: 12, flat_number: "B-204" },
    ],
  },
  {
    staff_id: 102,
    society_id: 1,
    full_name: "Ramesh Kumar",
    phone_number: "9876543211",
    role_category: "Driver",
    gender: "Male",
    photo_url: "",
    id_proof_type: "Driving License",
    id_proof_number: "GJ01-2020-001",
    id_proof_document_url: "",
    is_id_proof_verified: false,
    police_verification_status: "Pending",
    police_verification_doc_url: "",
    status: "Pending_KYC",
    pass_code: null,
    is_currently_inside: false,
    current_entry_timestamp: null,
    current_entry_gate: null,
    assigned_flats: [{ assignment_id: 3, flat_id: 13, flat_number: "C-301" }],
  },
  {
    staff_id: 103,
    society_id: 1,
    full_name: "Suresh Yadav",
    phone_number: "9876543212",
    role_category: "Electrician",
    gender: "Male",
    photo_url: "",
    id_proof_type: "Voter ID",
    id_proof_number: "VOT-889900",
    id_proof_document_url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    is_id_proof_verified: true,
    police_verification_status: "Verified",
    police_verification_doc_url: "",
    status: "Active",
    pass_code: "7390",
    is_currently_inside: false,
    current_entry_timestamp: null,
    current_entry_gate: null,
    assigned_flats: [],
  },
  {
    staff_id: 104,
    society_id: 1,
    full_name: "Karan Singh",
    phone_number: "9876543213",
    role_category: "Security",
    gender: "Male",
    photo_url: "",
    id_proof_type: "PAN Card",
    id_proof_number: "ABCDE1234F",
    id_proof_document_url: "",
    is_id_proof_verified: false,
    police_verification_status: "Pending",
    police_verification_doc_url: "",
    status: "Blacklisted",
    pass_code: null,
    is_currently_inside: false,
    current_entry_timestamp: null,
    current_entry_gate: null,
    assigned_flats: [],
  },
];

const SAMPLE_ATTENDANCE_LOGS: AttendanceLogRecord[] = [
  {
    log_id: 501,
    staff_id: 101,
    staff_name: "Meena Devi",
    phone_number: "9876543210",
    role_category: "Maid",
    entry_timestamp: "2027-01-02T08:15:00Z",
    exit_timestamp: null,
    total_minutes_logged: 135,
    flats_visited: "A-101, B-204",
    status_label: "Inside Society",
  },
  {
    log_id: 502,
    staff_id: 103,
    staff_name: "Suresh Yadav",
    phone_number: "9876543212",
    role_category: "Electrician",
    entry_timestamp: "2027-01-01T10:00:00Z",
    exit_timestamp: "2027-01-01T12:30:00Z",
    total_minutes_logged: 150,
    flats_visited: "D-402",
    status_label: "Checked Out",
  },
];

const SAMPLE_BLACKLIST_AUDITS: BlacklistAuditRecord[] = [
  {
    audit_id: 901,
    staff_id: 104,
    staff_name: "Karan Singh",
    phone_number: "9876543213",
    role_category: "Security",
    action_type: "Blacklist",
    reason: "Forged identity documents submitted at gate",
    reported_by_admin_name: "Ketanbhai Shah",
    action_timestamp: "2027-01-01T14:20:00Z",
  },
];

async function seedAdminSession(
  page: Page,
  options?: {
    token?: string | null;
    userProfile?: Record<string, unknown> | null;
  }
): Promise<void> {
  const authToken =
    options?.token === undefined ? "mock-society-admin-jwt-token" : options.token;
  const userProfile =
    options?.userProfile === undefined
      ? {
          user_id: 1,
          full_name: "Ketanbhai Shah",
          user_role: "SOCIETY_ADMIN",
          is_admin_role: true,
          society_id: 101,
        }
      : options.userProfile;

  await page.addInitScript(
    ({ tokenValue, userValue }) => {
      if (tokenValue !== null) {
        window.localStorage.setItem("smart_nivas_auth_token", tokenValue);
      } else {
        window.localStorage.removeItem("smart_nivas_auth_token");
      }

      if (userValue !== null) {
        window.localStorage.setItem(
          "smart_nivas_user_profile",
          JSON.stringify(userValue)
        );
      } else {
        window.localStorage.removeItem("smart_nivas_user_profile");
      }
    },
    {
      tokenValue: authToken,
      userValue: userProfile,
    }
  );
}

async function mockRosterEndpoint(
  page: Page,
  rosterData: StaffMemberRecord[] = SAMPLE_ROSTER
): Promise<void> {
  await page.route("**/api/admin/staff?*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: rosterData,
        count: rosterData.length,
      }),
    });
  });
}

async function mockReportsEndpoints(
  page: Page,
  attendanceData: AttendanceLogRecord[] = SAMPLE_ATTENDANCE_LOGS,
  blacklistData: BlacklistAuditRecord[] = SAMPLE_BLACKLIST_AUDITS
): Promise<void> {
  await page.route("**/api/admin/staff/reports/attendance-log*", async (route) => {
    const url = route.request().url();
    if (url.includes("format=csv")) {
      await route.fulfill({
        status: 200,
        contentType: "text/csv",
        body: "Staff Name,Role,Phone\nMeena Devi,Maid,9876543210\n",
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: attendanceData,
        count: attendanceData.length,
      }),
    });
  });

  await page.route("**/api/admin/staff/reports/blacklist-audit*", async (route) => {
    const url = route.request().url();
    if (url.includes("format=csv")) {
      await route.fulfill({
        status: 200,
        contentType: "text/csv",
        body: "Staff Name,Action,Reason\nKaran Singh,Blacklist,Forged ID\n",
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: blacklistData,
        count: blacklistData.length,
      }),
    });
  });
}

test.describe("W-16: Daily Staff & Helpers — Roster, KYC, Gate Attendance, Blacklist & Reports", () => {
  test("redirects unauthenticated user to /Society/Admin/login", async ({ page }) => {
    await seedAdminSession(page, { token: null, userProfile: null });
    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    await expect(page).toHaveURL(/\/Society\/Admin\/login/);
  });

  test("redirects committee user lacking staff permission away from /Society/Admin/staff", async ({
    page,
  }) => {
    await seedAdminSession(page, {
      userProfile: {
        user_id: 22,
        full_name: "Billing Member",
        user_role: "COMMITTEE_MEMBER",
        is_admin_role: false,
        web_permissions: ["dashboard", "billing"],
        society_id: 101,
      },
    });
    await page.route("**/api/admin/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: {} }),
      });
    });

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    await expect(page).not.toHaveURL(/\/Society\/Admin\/staff/);
  });

  test("renders page for user with explicit staff permission and sends Bearer token", async ({
    page,
  }) => {
    let capturedAuthHeader: string | undefined;
    await seedAdminSession(page, {
      token: "token-w16-staff-777",
      userProfile: {
        user_id: 23,
        full_name: "Staff Coordinator",
        user_role: "COMMITTEE_MEMBER",
        is_admin_role: false,
        web_permissions: ["staff"],
        society_id: 101,
      },
    });

    await page.route("**/api/admin/staff?*", async (route) => {
      capturedAuthHeader = route.request().headers()["authorization"];
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: SAMPLE_ROSTER }),
      });
    });

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    await expect(staffPage.rootContainer).toBeVisible();
    await expect(staffPage.rosterTable).toBeVisible();
    expect(capturedAuthHeader).toBe("Bearer token-w16-staff-777");
  });

  test("displays accurate KPI counts and filters/switches tabs when KPI cards are clicked", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockRosterEndpoint(page, SAMPLE_ROSTER);
    await mockReportsEndpoints(page);

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    await expect(staffPage.kpiRegisteredCard).toContainText("4");
    await expect(staffPage.kpiInsideCard).toContainText("1");
    await expect(staffPage.kpiPendingKycCard).toContainText("1");
    await expect(staffPage.kpiBlacklistedCard).toContainText("1");

    await staffPage.kpiPendingKycCard.click();
    await expect(staffPage.statusFilterSelect).toHaveValue("Pending_KYC");

    await staffPage.kpiBlacklistedCard.click();
    await expect(staffPage.statusFilterSelect).toHaveValue("Blacklisted");

    await staffPage.kpiRegisteredCard.click();
    await expect(staffPage.categoryFilterSelect).toHaveValue("ALL");
    await expect(staffPage.statusFilterSelect).toHaveValue("ALL");

    await staffPage.kpiInsideCard.click();
    await expect(staffPage.attendanceTable).toBeVisible();
    await expect(staffPage.blacklistAuditTable).toBeVisible();
  });

  test("shows loading indicator while roster request is in-flight and empty state when no staff exist", async ({
    page,
  }) => {
    await seedAdminSession(page);
    let resolveRoster!: () => void;
    const gate = new Promise<void>((resolve) => {
      resolveRoster = resolve;
    });

    await page.route("**/api/admin/staff?*", async (route) => {
      await gate;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: [] }),
      });
    });

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    await expect(staffPage.rosterLoading).toBeVisible();
    resolveRoster();
    await expect(staffPage.rosterEmpty).toBeVisible();
    await expect(staffPage.rosterEmpty).toContainText("No staff members found");
  });

  test("passes search, category, and status filters to GET /api/admin/staff and refreshes on demand", async ({
    page,
  }) => {
    await seedAdminSession(page);
    const capturedUrls: string[] = [];

    await page.route("**/api/admin/staff?*", async (route) => {
      capturedUrls.push(route.request().url());
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: SAMPLE_ROSTER }),
      });
    });

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();
    await expect(staffPage.rosterTable).toBeVisible();

    await staffPage.searchInput.fill("Meena");
    await expect
      .poll(() => capturedUrls.some((url) => url.includes("search=Meena")))
      .toBe(true);

    await staffPage.categoryFilterSelect.selectOption("Driver");
    await expect
      .poll(() => capturedUrls.some((url) => url.includes("category=Driver")))
      .toBe(true);

    await staffPage.statusFilterSelect.selectOption("Active");
    await expect
      .poll(() => capturedUrls.some((url) => url.includes("status=Active")))
      .toBe(true);

    const countBeforeRefresh = capturedUrls.length;
    await staffPage.refreshButton.click();
    await expect.poll(() => capturedUrls.length).toBeGreaterThan(countBeforeRefresh);
  });

  test("renders roster row badges and conditional actions for Active, Inside, Pending_KYC, and Blacklisted staff", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockRosterEndpoint(page, SAMPLE_ROSTER);

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    // Staff 101: Active + Currently Inside -> Log Exit + View Docs + Blacklist
    await expect(staffPage.rosterRow(101)).toContainText("Meena Devi");
    await expect(staffPage.rosterRow(101)).toContainText("Code: 4821");
    await expect(staffPage.rosterRow(101)).toContainText("Inside");
    await expect(staffPage.checkOutButton(101)).toBeVisible();
    await expect(staffPage.blacklistButton(101)).toBeVisible();

    // Staff 102: Pending_KYC -> Approve & Gen Code + View Docs + Blacklist
    await expect(staffPage.rosterRow(102)).toContainText("KYC Pending");
    await expect(staffPage.approveButton(102)).toBeVisible();

    // Staff 103: Active + Outside -> Log Entry + View Docs + Blacklist
    await expect(staffPage.rosterRow(103)).toContainText("Active");
    await expect(staffPage.checkInButton(103)).toBeVisible();

    // Staff 104: Blacklisted -> Revoke Ban + View Docs (no Blacklist button)
    await expect(staffPage.rosterRow(104)).toContainText("Blacklisted");
    await expect(staffPage.unblacklistButton(104)).toBeVisible();
    await expect(staffPage.blacklistButton(104)).toBeHidden();
  });

  // Parameterized Field & Form Validation Suite
  const registerValidationCases = [
    {
      name: "blocks submission when photo is missing",
      fillName: "Anita Sharma",
      fillPhone: "9988776655",
      uploadPhoto: false,
      uploadDoc: true,
      expectedError: "Staff photo is compulsory.",
    },
    {
      name: "blocks submission when identity proof document is missing",
      fillName: "Anita Sharma",
      fillPhone: "9988776655",
      uploadPhoto: true,
      uploadDoc: false,
      expectedError: "At least one identity proof document is compulsory.",
    },
    {
      name: "rejects whitespace-only name via backend 400 validation",
      fillName: "   ",
      fillPhone: "9988776655",
      uploadPhoto: true,
      uploadDoc: true,
      mockStatus: 400,
      mockMessage: "Full name is required.",
      expectedError: "Full name is required.",
    },
    {
      name: "rejects duplicate phone number via backend 400 validation",
      fillName: "Meena Duplicate",
      fillPhone: "9876543210",
      uploadPhoto: true,
      uploadDoc: true,
      mockStatus: 400,
      mockMessage:
        "A daily staff member with this mobile number is already registered.",
      expectedError:
        "A daily staff member with this mobile number is already registered.",
    },
  ];

  for (const testCase of registerValidationCases) {
    test(`Register Staff validation: ${testCase.name}`, async ({ page }) => {
      await seedAdminSession(page);
      await mockRosterEndpoint(page, SAMPLE_ROSTER);

      if (testCase.mockStatus) {
        await page.route("**/api/admin/staff", async (route) => {
          if (route.request().method() === "POST") {
            await route.fulfill({
              status: testCase.mockStatus!,
              contentType: "application/json",
              body: JSON.stringify({
                success: false,
                message: testCase.mockMessage,
              }),
            });
            return;
          }
          await route.continue();
        });
      }

      const staffPage = new DailyStaffAndHelperManagementPageObject(page);
      await staffPage.goto();
      await staffPage.registerOpenButton.click();
      await expect(staffPage.registerModal).toBeVisible();

      await staffPage.registerNameInput.fill(testCase.fillName);
      await staffPage.registerPhoneInput.fill(testCase.fillPhone);

      if (testCase.uploadPhoto) {
        await staffPage.registerPhotoInput.setInputFiles({
          name: "staff-photo.png",
          mimeType: "image/png",
          buffer: TINY_PNG_BUFFER,
        });
      }

      if (testCase.uploadDoc) {
        await staffPage.registerDocInput.setInputFiles({
          name: "aadhaar.pdf",
          mimeType: "application/pdf",
          buffer: TINY_PDF_BUFFER,
        });
      }

      await staffPage.registerSubmitButton.click();
      await expect(staffPage.errorAlert).toBeVisible();
      await expect(staffPage.errorAlert).toContainText(testCase.expectedError);
    });
  }

  test("rejects oversized PDF (> 48 KB) during document upload", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockRosterEndpoint(page, SAMPLE_ROSTER);

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();
    await staffPage.registerOpenButton.click();

    await staffPage.registerDocInput.setInputFiles({
      name: "huge-document.pdf",
      mimeType: "application/pdf",
      buffer: OVERSIZED_PDF_BUFFER,
    });

    await expect(staffPage.errorAlert).toBeVisible();
    await expect(staffPage.errorAlert).toContainText(
      "PDF file is too large (max 48 KB)"
    );
  });

  test("registers a new staff member with photo, multiple docs, flats, and refreshes roster", async ({
    page,
  }) => {
    await seedAdminSession(page);
    const dynamicRoster = [...SAMPLE_ROSTER];
    const capturedPayloads: Array<Record<string, unknown>> = [];

    await page.route("**/api/admin/staff?*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: dynamicRoster }),
      });
    });

    await page.route("**/api/admin/staff", async (route) => {
      if (route.request().method() === "POST") {
        const postBody = route.request().postDataJSON() as Record<string, unknown>;
        capturedPayloads.push(postBody);
        const createdStaff: StaffMemberRecord = {
          staff_id: 205,
          society_id: 1,
          full_name: String(postBody.full_name),
          phone_number: String(postBody.phone_number),
          role_category: String(postBody.role_category),
          gender: String(postBody.gender),
          photo_url: String(postBody.photo_url || ""),
          id_proof_type: String(postBody.id_proof_type),
          id_proof_number: String(postBody.id_proof_number || ""),
          id_proof_document_url: String(postBody.id_proof_document_url || ""),
          is_id_proof_verified: Boolean(postBody.is_id_proof_verified),
          police_verification_status: "Pending",
          police_verification_doc_url: "",
          status: "Pending_KYC",
          pass_code: null,
          is_currently_inside: false,
          current_entry_timestamp: null,
          current_entry_gate: null,
          assigned_flats: [{ assignment_id: 99, flat_number: "A-101" }],
        };
        dynamicRoster.push(createdStaff);
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: createdStaff }),
        });
        return;
      }
      await route.continue();
    });

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();
    await staffPage.registerOpenButton.click();

    await staffPage.registerNameInput.fill("  Kavita Patel  ");
    await staffPage.registerPhoneInput.fill("9123456789");
    await staffPage.registerCategorySelect.selectOption("Cook");
    await staffPage.registerGenderSelect.selectOption("Female");
    await staffPage.registerFlatsInput.fill("A-101, B-202");
    await staffPage.registerIdTypeSelect.selectOption("PAN Card");
    await staffPage.registerIdNumberInput.fill("ABCDE9999K");

    await staffPage.registerPhotoInput.setInputFiles({
      name: "kavita.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BUFFER,
    });
    await expect(staffPage.registerPhotoRemoveButton).toBeVisible();

    await staffPage.registerDocTypeSelect.selectOption("Police Verification");
    await staffPage.registerDocInput.setInputFiles({
      name: "police-cert.pdf",
      mimeType: "application/pdf",
      buffer: TINY_PDF_BUFFER,
    });
    await expect(staffPage.registerDocRemoveButton(0)).toBeVisible();

    await staffPage.registerIdVerifiedCheckbox.check();
    await staffPage.registerSubmitButton.click();

    await expect(staffPage.registerModal).toBeHidden();
    await expect(staffPage.successAlert).toContainText(
      "registered successfully"
    );
    await expect(staffPage.rosterRow(205)).toBeVisible();
    expect(capturedPayloads[0]?.role_category).toBe("Cook");
    expect(capturedPayloads[0]?.assigned_flats).toEqual([
      { flat_number: "A-101" },
      { flat_number: "B-202" },
    ]);
  });

  test("supports removing uploaded photo/doc and closing Register modal via Cancel and X buttons", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockRosterEndpoint(page, SAMPLE_ROSTER);

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    await staffPage.registerOpenButton.click();
    await staffPage.registerPhotoInput.setInputFiles({
      name: "temp.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BUFFER,
    });
    await staffPage.registerPhotoRemoveButton.click();
    await expect(staffPage.registerPhotoRemoveButton).toBeHidden();

    await staffPage.registerDocInput.setInputFiles({
      name: "temp.pdf",
      mimeType: "application/pdf",
      buffer: TINY_PDF_BUFFER,
    });
    await staffPage.registerDocRemoveButton(0).click();
    await expect(staffPage.registerDocRemoveButton(0)).toBeHidden();

    await staffPage.registerCancelButton.click();
    await expect(staffPage.registerModal).toBeHidden();

    await staffPage.registerOpenButton.click();
    await staffPage.registerCloseButton.click();
    await expect(staffPage.registerModal).toBeHidden();
  });

  test("approves Pending_KYC staff, records gate check-in and gate check-out", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockRosterEndpoint(page, SAMPLE_ROSTER);

    await page.route("**/api/admin/staff/102/approve", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Staff approved. 4-digit gate code: 5512",
          data: { ...SAMPLE_ROSTER[1], status: "Active", pass_code: "5512" },
        }),
      });
    });

    await page.route("**/api/admin/staff/gate-checkin", async (route) => {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { log_id: 700 } }),
      });
    });

    await page.route("**/api/admin/staff/gate-checkout", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { log_id: 501 } }),
      });
    });

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    await staffPage.approveButton(102).click();
    await expect(staffPage.successAlert).toContainText("5512");

    await staffPage.checkInButton(103).click();
    await expect(staffPage.successAlert).toContainText("Gate Check-in recorded.");

    await staffPage.checkOutButton(101).click();
    await expect(staffPage.successAlert).toContainText("Gate Check-out recorded.");
  });

  const blacklistReasonCases = [
    {
      name: "rejects empty blacklist reason",
      reason: "",
      expectedError: "A mandatory reason of at least 5 characters is required.",
    },
    {
      name: "rejects whitespace-only blacklist reason",
      reason: "    ",
      expectedError: "A mandatory reason of at least 5 characters is required.",
    },
    {
      name: "rejects 4-character blacklist reason (min - 1)",
      reason: "abcd",
      expectedError: "A mandatory reason of at least 5 characters is required.",
    },
  ];

  for (const testCase of blacklistReasonCases) {
    test(`Blacklist validation: ${testCase.name}`, async ({ page }) => {
      await seedAdminSession(page);
      await mockRosterEndpoint(page, SAMPLE_ROSTER);

      const staffPage = new DailyStaffAndHelperManagementPageObject(page);
      await staffPage.goto();

      await staffPage.blacklistButton(103).click();
      await expect(staffPage.blacklistModal).toBeVisible();
      await staffPage.blacklistReasonTextarea.fill(testCase.reason);
      await staffPage.blacklistConfirmButton.click();

      await expect(staffPage.errorAlert).toContainText(testCase.expectedError);
      await expect(staffPage.blacklistModal).toBeVisible();
    });
  }

  test("executes blacklist with loading state and supports cancelling blacklist modal", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockRosterEndpoint(page, SAMPLE_ROSTER);

    let resolveBan!: () => void;
    const banGate = new Promise<void>((resolve) => {
      resolveBan = resolve;
    });

    await page.route("**/api/admin/staff/103/blacklist", async (route) => {
      await banGate;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: { ...SAMPLE_ROSTER[2], status: "Blacklisted" },
        }),
      });
    });

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    await staffPage.blacklistButton(103).click();
    await staffPage.blacklistCancelButton.click();
    await expect(staffPage.blacklistModal).toBeHidden();

    await staffPage.blacklistButton(103).click();
    await staffPage.blacklistReasonTextarea.fill("Theft reported at Wing C");
    await staffPage.blacklistConfirmButton.click();

    await expect(staffPage.blacklistConfirmButton).toBeDisabled();
    await expect(staffPage.blacklistConfirmButton).toContainText("Enforcing Ban...");

    resolveBan();
    await expect(staffPage.blacklistModal).toBeHidden();
    await expect(staffPage.successAlert).toContainText("blacklisted");
  });

  test("unblacklists staff via prompt dialog and handles invalid short reason", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockRosterEndpoint(page, SAMPLE_ROSTER);

    let unblacklistCalled = false;
    await page.route("**/api/admin/staff/104/unblacklist", async (route) => {
      unblacklistCalled = true;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: { ...SAMPLE_ROSTER[3], status: "Inactive" },
        }),
      });
    });

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    // First attempt: short reason -> triggers alert, does not call API
    page.once("dialog", async (dialog) => {
      if (dialog.type() === "prompt") {
        await dialog.accept("abc");
      }
    });
    page.once("dialog", async (dialog) => {
      if (dialog.type() === "alert") {
        await dialog.accept();
      }
    });
    await staffPage.unblacklistButton(104).click();
    expect(unblacklistCalled).toBe(false);

    // Second attempt: valid reason -> calls API
    page.once("dialog", async (dialog) => {
      await dialog.accept("Verified original documents in person");
    });
    await staffPage.unblacklistButton(104).click();
    await expect(staffPage.successAlert).toContainText("Blacklist lifted");
    expect(unblacklistCalled).toBe(true);
  });

  test("opens View Docs modal, previews documents, verifies ID & Police docs, and activates profile", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockRosterEndpoint(page, SAMPLE_ROSTER);

    const putPayloads: Array<Record<string, unknown>> = [];
    await page.route("**/api/admin/staff/102", async (route) => {
      if (route.request().method() === "PUT") {
        putPayloads.push(route.request().postDataJSON() as Record<string, unknown>);
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: SAMPLE_ROSTER[1] }),
        });
        return;
      }
      await route.continue();
    });

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    // Staff 101 has JSON docs, photo, and police doc
    await staffPage.viewDocsButton(101).click();
    await expect(staffPage.docsModal).toBeVisible();
    await expect(staffPage.docsItem("doc-101-aadhaar")).toBeVisible();
    await expect(staffPage.docsItem("photo-doc")).toBeVisible();
    await expect(staffPage.docsItem("police-doc")).toBeVisible();

    await staffPage.docsPreviewButton("doc-101-aadhaar").click();
    await expect(staffPage.docPreviewModal).toBeVisible();
    await expect(staffPage.docPreviewDownloadLink).toBeVisible();
    await staffPage.docPreviewFooterCloseButton.click();
    await expect(staffPage.docPreviewModal).toBeHidden();

    await staffPage.docsFooterCloseButton.click();
    await expect(staffPage.docsModal).toBeHidden();

    // Staff 102 has no docs + Pending_KYC -> verify ID, verify police, activate
    await staffPage.viewDocsButton(102).click();
    await expect(staffPage.docsEmpty).toBeVisible();

    await staffPage.docsVerifyIdButton.click();
    await expect(staffPage.successAlert).toContainText("ID Proof verified.");

    await staffPage.docsVerifyPoliceButton.click();
    await expect(staffPage.successAlert).toContainText(
      "Police Verification verified."
    );

    await staffPage.docsActivateButton.click();
    await expect(staffPage.successAlert).toContainText("Profile activated.");
    await expect(staffPage.docsModal).toBeHidden();
    expect(putPayloads).toEqual([
      { is_id_proof_verified: true },
      { police_verification_status: "Verified" },
      { status: "Active" },
    ]);
  });

  test("renders Reports tab attendance & blacklist audit tables, filters by date/category, and downloads CSVs", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockRosterEndpoint(page, SAMPLE_ROSTER);
    const reportUrls: string[] = [];

    await page.route("**/api/admin/staff/reports/attendance-log*", async (route) => {
      const url = route.request().url();
      reportUrls.push(url);
      if (url.includes("format=csv")) {
        await route.fulfill({
          status: 200,
          contentType: "text/csv",
          body: "Staff Name,Role\nMeena Devi,Maid\n",
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: SAMPLE_ATTENDANCE_LOGS }),
      });
    });

    await page.route("**/api/admin/staff/reports/blacklist-audit*", async (route) => {
      const url = route.request().url();
      reportUrls.push(url);
      if (url.includes("format=csv")) {
        await route.fulfill({
          status: 200,
          contentType: "text/csv",
          body: "Staff Name,Action\nKaran Singh,Blacklist\n",
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: SAMPLE_BLACKLIST_AUDITS }),
      });
    });

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    await staffPage.reportsTab.click();
    await expect(staffPage.attendanceRow(501)).toContainText("Meena Devi");
    await expect(staffPage.attendanceRow(502)).toContainText("2h 30m");
    await expect(staffPage.blacklistAuditRow(901)).toContainText(
      "Forged identity documents submitted at gate"
    );

    await staffPage.reportStartDateInput.fill("2027-01-01");
    await staffPage.reportEndDateInput.fill("2027-01-02");
    await staffPage.reportCategorySelect.selectOption("Maid");

    await expect
      .poll(() =>
        reportUrls.some(
          (url) =>
            url.includes("start_date=2027-01-01") &&
            url.includes("end_date=2027-01-02") &&
            url.includes("category=Maid")
        )
      )
      .toBe(true);

    await staffPage.downloadAttendanceCsvButton.click();
    await expect
      .poll(() => reportUrls.some((url) => url.includes("attendance-log?format=csv")))
      .toBe(true);

    await staffPage.downloadBlacklistCsvButton.click();
    await expect
      .poll(() => reportUrls.some((url) => url.includes("blacklist-audit?format=csv")))
      .toBe(true);
  });

  test("renders empty states in Reports tab when no attendance or blacklist records exist", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockRosterEndpoint(page, SAMPLE_ROSTER);
    await mockReportsEndpoints(page, [], []);

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();
    await staffPage.reportsTab.click();

    await expect(staffPage.attendanceEmpty).toBeVisible();
    await expect(staffPage.blacklistAuditEmpty).toBeVisible();
  });

  const apiErrorCases = [
    { status: 401, message: "Unauthorized session" },
    { status: 403, message: "Forbidden: missing staff permission" },
    { status: 500, message: "Internal Server Error" },
  ];

  for (const errorCase of apiErrorCases) {
    test(`displays error alert when GET /api/admin/staff returns ${errorCase.status}`, async ({
      page,
    }) => {
      await seedAdminSession(page);
      await page.route("**/api/admin/staff?*", async (route) => {
        await route.fulfill({
          status: errorCase.status,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: errorCase.message,
          }),
        });
      });

      const staffPage = new DailyStaffAndHelperManagementPageObject(page);
      await staffPage.goto();

      await expect(staffPage.errorAlert).toBeVisible();
      await expect(staffPage.errorAlert).toContainText(errorCase.message);
      await staffPage.errorAlertCloseButton.click();
      await expect(staffPage.errorAlert).toBeHidden();
    });
  }

  test("displays network error alert when GET /api/admin/staff aborts", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await page.route("**/api/admin/staff?*", async (route) => {
      await route.abort("failed");
    });

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();

    await expect(staffPage.errorAlert).toBeVisible();
    await expect(staffPage.errorAlert).toContainText(
      "Network error loading staff roster."
    );
  });
});
