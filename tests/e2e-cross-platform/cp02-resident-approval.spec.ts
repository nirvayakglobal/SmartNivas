import { Page } from "../e2e/node_modules/@playwright/test";
import { test, expect } from "../fixtures/baseFixtures";
import { ResidentDirectoryPage } from "../e2e/web/pages/ResidentDirectoryPage";
import {
  resolveApiBaseUrl,
  authenticateSuperAdminViaApi,
  injectWebAdminSession,
  AuthenticatedSession,
} from "../e2e/shared/api-fixtures/apiClient";
import {
  seedSocietyViaApi,
  activateSocietyAdminViaApi,
  seedWingsAndFlatsViaApi,
  deleteResidentViaApi,
} from "../fixtures/apiSeedHelpers";

interface MockDocItem {
  document_id: number;
  document_type: string;
  document_title: string;
  file_name: string;
  file_path_or_url: string;
  file_size_bytes: number;
  created_at: string;
}

interface MockResidentItem {
  user_id: number;
  full_name: string;
  phone_number: string;
  wing_name: string;
  flat_number: string;
  flat_id: number;
  resident_type: "OWNER" | "TENANT" | "OWNER_FAMILY" | "TENANT_FAMILY";
  approval_status: "PENDING" | "APPROVED" | "REJECTED";
  stays_regularly: boolean;
  receive_security_alerts: boolean;
  is_active: boolean;
  created_at: string;
  documents: MockDocItem[];
}

const SAMPLE_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

async function seedMockWebAdminSession(
  page: Page,
  overrides?: {
    web_permissions?: string[];
    is_admin_role?: boolean;
    role_name?: string;
  }
): Promise<void> {
  await page.addInitScript((sessionOverrides) => {
    window.localStorage.setItem(
      "smart_nivas_auth_token",
      "e2e-cp02-society-admin-token"
    );
    window.localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify({
        user_id: 901,
        full_name: "CP02 Society Admin",
        user_role: "SOCIETY_ADMIN",
        society_id: 501,
        is_admin_role: sessionOverrides?.is_admin_role ?? true,
        role_name: sessionOverrides?.role_name ?? "Secretary",
        web_permissions: sessionOverrides?.web_permissions ?? [
          "residents",
          "dashboard",
          "billing",
        ],
      })
    );
    window.localStorage.setItem(
      "smart_nivas_society_profile",
      JSON.stringify({
        society_id: 501,
        society_legal_name: "CP02 Test Residency",
        society_unique_code: "CP02RES",
        max_flats_allowed: 100,
      })
    );
  }, overrides);
}

function createInitialMockResidents(): MockResidentItem[] {
  return [
    {
      user_id: 201,
      full_name: "Aarav Mehta",
      phone_number: "9876500201",
      wing_name: "A",
      flat_number: "101",
      flat_id: 11,
      resident_type: "OWNER",
      approval_status: "PENDING",
      stays_regularly: true,
      receive_security_alerts: true,
      is_active: true,
      created_at: "2026-03-01T10:00:00Z",
      documents: [
        {
          document_id: 701,
          document_type: "AADHAAR_CARD",
          document_title: "Aadhaar Card",
          file_name: "aarav_aadhaar.png",
          file_path_or_url: SAMPLE_PNG_DATA_URL,
          file_size_bytes: 20480,
          created_at: "2026-03-01T10:00:00Z",
        },
        {
          document_id: 702,
          document_type: "FLAT_INDEX_COPY",
          document_title: "Index Copy",
          file_name: "aarav_index.png",
          file_path_or_url: SAMPLE_PNG_DATA_URL,
          file_size_bytes: 31200,
          created_at: "2026-03-01T10:00:00Z",
        },
        {
          document_id: 703,
          document_type: "OWNER_PHOTO",
          document_title: "Passport Photo",
          file_name: "aarav_photo.png",
          file_path_or_url: SAMPLE_PNG_DATA_URL,
          file_size_bytes: 15100,
          created_at: "2026-03-01T10:00:00Z",
        },
      ],
    },
    {
      user_id: 202,
      full_name: "Neha Kulkarni",
      phone_number: "9876500202",
      wing_name: "B",
      flat_number: "201",
      flat_id: 21,
      resident_type: "TENANT",
      approval_status: "PENDING",
      stays_regularly: true,
      receive_security_alerts: true,
      is_active: true,
      created_at: "2026-03-02T11:30:00Z",
      documents: [
        {
          document_id: 704,
          document_type: "AADHAAR_CARD",
          document_title: "Aadhaar Card",
          file_name: "neha_aadhaar.png",
          file_path_or_url: SAMPLE_PNG_DATA_URL,
          file_size_bytes: 19400,
          created_at: "2026-03-02T11:30:00Z",
        },
        {
          document_id: 705,
          document_type: "OWNER_PHOTO",
          document_title: "Passport Photo",
          file_name: "neha_photo.png",
          file_path_or_url: SAMPLE_PNG_DATA_URL,
          file_size_bytes: 14200,
          created_at: "2026-03-02T11:30:00Z",
        },
        {
          document_id: 706,
          document_type: "RENT_AGREEMENT",
          document_title: "Rent Agreement",
          file_name: "neha_rent.png",
          file_path_or_url: SAMPLE_PNG_DATA_URL,
          file_size_bytes: 42000,
          created_at: "2026-03-02T11:30:00Z",
        },
        {
          document_id: 707,
          document_type: "POLICE_VERIFICATION",
          document_title: "Police Verification",
          file_name: "neha_police.png",
          file_path_or_url: SAMPLE_PNG_DATA_URL,
          file_size_bytes: 38000,
          created_at: "2026-03-02T11:30:00Z",
        },
      ],
    },
    {
      user_id: 203,
      full_name: "Vikram Desai",
      phone_number: "9876500203",
      wing_name: "A",
      flat_number: "102",
      flat_id: 12,
      resident_type: "OWNER",
      approval_status: "APPROVED",
      stays_regularly: true,
      receive_security_alerts: true,
      is_active: true,
      created_at: "2026-02-15T09:00:00Z",
      documents: [
        {
          document_id: 708,
          document_type: "AADHAAR_CARD",
          document_title: "Aadhaar Card",
          file_name: "vikram_aadhaar.png",
          file_path_or_url: SAMPLE_PNG_DATA_URL,
          file_size_bytes: 21000,
          created_at: "2026-02-15T09:00:00Z",
        },
      ],
    },
  ];
}

async function mockWebApprovalPortalApis(
  page: Page,
  options?: {
    residents?: MockResidentItem[];
    approvalErrorStatus?: number;
    approvalErrorMessage?: string;
    abortApprovalRequest?: boolean;
    approvalDelayMs?: number;
    onApprovalRequest?: (userId: number, status: string) => void;
  }
): Promise<MockResidentItem[]> {
  const residentsState: MockResidentItem[] = structuredClone(
    options?.residents ?? createInitialMockResidents()
  );

  const wingsState = [
    { wing_id: 1, wing_name: "A" },
    { wing_id: 2, wing_name: "B" },
  ];

  const flatsState = [
    {
      flat_id: 11,
      wing_name: "A",
      floor_number: 1,
      flat_number: "101",
      occupancy_status: "OWNER_OCCUPIED",
      flat_type: "3BHK",
    },
    {
      flat_id: 12,
      wing_name: "A",
      floor_number: 1,
      flat_number: "102",
      occupancy_status: "OWNER_OCCUPIED",
      flat_type: "2BHK",
    },
    {
      flat_id: 21,
      wing_name: "B",
      floor_number: 2,
      flat_number: "201",
      occupancy_status: "TENANT_OCCUPIED",
      flat_type: "2BHK",
    },
  ];

  await page.route("**/api/auth/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          user: {
            user_id: 901,
            full_name: "CP02 Society Admin",
            user_role: "SOCIETY_ADMIN",
            society_id: 501,
            is_admin_role: true,
            web_permissions: ["residents", "dashboard", "billing"],
          },
          society: {
            society_id: 501,
            society_legal_name: "CP02 Test Residency",
            max_flats_allowed: 100,
          },
        },
      }),
    });
  });

  await page.route("**/api/admin/topology", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          wings: wingsState,
          flats: flatsState,
          max_flats_allowed: 100,
        },
      }),
    });
  });

  await page.route("**/api/admin/residents", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: residentsState,
        }),
      });
      return;
    }
    await route.fallback();
  });

  await page.route("**/api/admin/residents/*/approval", async (route) => {
    if (options?.abortApprovalRequest) {
      await route.abort("failed");
      return;
    }

    if (options?.approvalDelayMs) {
      await new Promise((resolve) =>
        setTimeout(resolve, options.approvalDelayMs)
      );
    }

    const requestUrl = route.request().url();
    const match = requestUrl.match(/\/api\/admin\/residents\/(\d+)\/approval/);
    const targetUserId = match ? Number(match[1]) : 0;
    const payload = route.request().postDataJSON() as {
      approval_status?: string;
    };
    const nextStatus = String(payload?.approval_status || "").toUpperCase();
    options?.onApprovalRequest?.(targetUserId, nextStatus);

    if (options?.approvalErrorStatus) {
      await route.fulfill({
        status: options.approvalErrorStatus,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_code: "APPROVAL_STATUS_ERROR",
          message:
            options.approvalErrorMessage ||
            `Simulated ${options.approvalErrorStatus} approval failure`,
        }),
      });
      return;
    }

    const targetResident = residentsState.find(
      (residentItem) => residentItem.user_id === targetUserId
    );
    if (!targetResident) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Resident not found",
        }),
      });
      return;
    }

    if (nextStatus === "APPROVED" || nextStatus === "REJECTED") {
      targetResident.approval_status = nextStatus;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: `Resident ${nextStatus.toLowerCase()} successfully.`,
      }),
    });
  });

  return residentsState;
}

test.describe("CP-02: Cross-Platform Resident Registration & Approval Sync (M-06, M-07, M-08 <-> W-13)", () => {
  test.describe("1. End-to-End Mobile -> Web -> Mobile Round-Trip Flows", () => {
    test("CP-02.1: Resident registers on Mobile (Pending) -> Admin approves on Web -> Resident enters Home on Mobile", async ({
      page,
      request,
      runMaestro,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const uniqueSuffix = `${Date.now()}${Math.floor(Math.random() * 100)}`.slice(-8);
      const residentPhone = `94${uniqueSuffix}`;
      const residentEmail = `cp02.resident.${uniqueSuffix}@smartnivas.test`;
      const residentName = `CP02 Resident ${uniqueSuffix}`;
      const residentPassword = "Member@1234";
      const adminPassword = "AdminPassword@123";

      const superAdminSession = await authenticateSuperAdminViaApi(request);
      const seededSociety = await seedSocietyViaApi(
        request,
        superAdminSession.accessToken
      );
      await activateSocietyAdminViaApi(
        request,
        seededSociety.bootstrapActivationToken,
        adminPassword
      );

      const adminLoginResponse = await request.post(
        `${apiBaseUrl}/api/auth/login`,
        {
          data: {
            phone_number: seededSociety.adminPhone,
            password: adminPassword,
          },
        }
      );
      expect(adminLoginResponse.ok()).toBeTruthy();
      const adminLoginBody = await adminLoginResponse.json();
      const adminSession: AuthenticatedSession = {
        accessToken: adminLoginBody.data.access_token,
        userRecord: adminLoginBody.data.user,
        societyProfile: adminLoginBody.data.society,
      };

      await seedWingsAndFlatsViaApi(request, adminSession.accessToken, {
        wing_names: ["A"],
        start_floor_number: 1,
        end_floor_number: 1,
        flats_per_floor_count: 2,
      });

      // Step 1 (Mobile: M-06 -> M-07 -> M-08): Register resident & verify PENDING login block
      runMaestro(
        "tests/e2e/mobile/flows/m08_member_approval_pending_login_block.yaml",
        {
          E2E_PENDING_MEMBER_PHONE: residentPhone,
          E2E_PENDING_MEMBER_EMAIL: residentEmail,
          E2E_PENDING_MEMBER_NAME: residentName,
          E2E_PENDING_MEMBER_PASSWORD: residentPassword,
        }
      );

      // Step 2 (Web: W-13): Locate newly registered pending resident & approve
      const residentsListResponse = await request.get(
        `${apiBaseUrl}/api/admin/residents`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        }
      );
      expect(residentsListResponse.ok()).toBeTruthy();
      const residentsBody = await residentsListResponse.json();
      const pendingResident = (residentsBody.data || []).find(
        (item: { phone_number?: string; approval_status?: string }) =>
          item.phone_number === residentPhone &&
          item.approval_status === "PENDING"
      );
      expect(pendingResident).toBeTruthy();
      const pendingUserId = pendingResident.user_id as number;

      try {
        await injectWebAdminSession(page, adminSession);
        const directoryPage = new ResidentDirectoryPage(page);
        await directoryPage.goto("MOBILE_APP_APPROVAL");

        await expect(
          page.getByTestId(`approve-resident-${pendingUserId}`)
        ).toBeVisible();
        await page.getByTestId(`approve-resident-${pendingUserId}`).click();

        await expect(directoryPage.feedbackAlert).toBeVisible();
        await expect(
          page.getByTestId(`approve-resident-${pendingUserId}`)
        ).toHaveCount(0);

        await page.getByTestId("approvals-subtab-history").click();
        await expect(page.getByText(residentName)).toBeVisible();

        // Step 3 (Mobile: M-10): Approved resident signs in & enters ResidentMemberHomeScreen
        runMaestro(
          "tests/e2e/mobile/flows/m10_member_home_shell_navigation.yaml",
          {
            E2E_RESIDENT_PHONE: residentPhone,
            E2E_RESIDENT_PASSWORD: residentPassword,
          }
        );
      } finally {
        await deleteResidentViaApi(
          request,
          adminSession.accessToken,
          pendingUserId
        );
      }
    });

    test("CP-02.2: Resident registers on Mobile (Pending) -> Admin rejects on Web -> Mobile login remains blocked", async ({
      page,
      request,
      runMaestro,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const uniqueSuffix = `${Date.now()}${Math.floor(Math.random() * 100)}`.slice(-8);
      const residentPhone = `95${uniqueSuffix}`;
      const residentEmail = `cp02.rejected.${uniqueSuffix}@smartnivas.test`;
      const residentName = `CP02 Rejected ${uniqueSuffix}`;
      const residentPassword = "Member@1234";
      const adminPassword = "AdminPassword@123";

      const superAdminSession = await authenticateSuperAdminViaApi(request);
      const seededSociety = await seedSocietyViaApi(
        request,
        superAdminSession.accessToken
      );
      await activateSocietyAdminViaApi(
        request,
        seededSociety.bootstrapActivationToken,
        adminPassword
      );

      const adminLoginResponse = await request.post(
        `${apiBaseUrl}/api/auth/login`,
        {
          data: {
            phone_number: seededSociety.adminPhone,
            password: adminPassword,
          },
        }
      );
      expect(adminLoginResponse.ok()).toBeTruthy();
      const adminLoginBody = await adminLoginResponse.json();
      const adminSession: AuthenticatedSession = {
        accessToken: adminLoginBody.data.access_token,
        userRecord: adminLoginBody.data.user,
        societyProfile: adminLoginBody.data.society,
      };

      await seedWingsAndFlatsViaApi(request, adminSession.accessToken, {
        wing_names: ["A"],
        start_floor_number: 1,
        end_floor_number: 1,
        flats_per_floor_count: 2,
      });

      // Step 1 (Mobile): Register resident -> reaches MemberApprovalPendingScreen
      runMaestro("tests/e2e/mobile/subflows/m08_reach_approval_pending.yaml", {
        E2E_PENDING_MEMBER_PHONE: residentPhone,
        E2E_PENDING_MEMBER_EMAIL: residentEmail,
        E2E_PENDING_MEMBER_NAME: residentName,
        E2E_PENDING_MEMBER_PASSWORD: residentPassword,
      });

      const residentsListResponse = await request.get(
        `${apiBaseUrl}/api/admin/residents`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        }
      );
      expect(residentsListResponse.ok()).toBeTruthy();
      const residentsBody = await residentsListResponse.json();
      const pendingResident = (residentsBody.data || []).find(
        (item: { phone_number?: string }) =>
          item.phone_number === residentPhone
      );
      expect(pendingResident).toBeTruthy();
      const targetUserId = pendingResident.user_id as number;

      try {
        // Step 2 (Web): Reject resident in MOBILE_APP_APPROVAL tab
        await injectWebAdminSession(page, adminSession);
        const directoryPage = new ResidentDirectoryPage(page);
        await directoryPage.goto("MOBILE_APP_APPROVAL");

        await expect(
          page.getByTestId(`reject-resident-${targetUserId}`)
        ).toBeVisible();
        await page.getByTestId(`reject-resident-${targetUserId}`).click();

        await expect(directoryPage.feedbackAlert).toBeVisible();
        await expect(
          page.getByTestId(`reject-resident-${targetUserId}`)
        ).toHaveCount(0);

        // Step 3 (API & Mobile Sync Verification): Rejected resident login is blocked
        const blockedLoginResponse = await request.post(
          `${apiBaseUrl}/api/auth/login`,
          {
            data: {
              phone_number: residentPhone,
              password: residentPassword,
              society_code: seededSociety.societyUniqueCode,
            },
          }
        );
        expect(blockedLoginResponse.ok()).toBeFalsy();
      } finally {
        await deleteResidentViaApi(
          request,
          adminSession.accessToken,
          targetUserId
        );
      }
    });
  });

  test.describe("2. Web Approval Queue Controls, KYC Inspection & Persistence (W-13)", () => {
    test("displays pending Owner (3 KYC docs) & Tenant (4 KYC docs), opens/closes document preview modal via button and Escape", async ({
      page,
    }) => {
      await seedMockWebAdminSession(page);
      await mockWebApprovalPortalApis(page);

      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto("MOBILE_APP_APPROVAL");

      await expect(page.getByText("Aarav Mehta")).toBeVisible();
      await expect(page.getByText("(3 uploaded)")).toBeVisible();
      await expect(page.getByText("Neha Kulkarni")).toBeVisible();
      await expect(page.getByText("(4 uploaded)")).toBeVisible();

      // Open document preview modal for Tenant's Rent Agreement
      await page.getByRole("button", { name: /Rent Agreement/i }).click();
      await expect(page.getByText("neha_rent.png")).toBeVisible();

      // Close via Escape
      await page.keyboard.press("Escape");
      await expect(page.getByText("neha_rent.png")).toHaveCount(0);
    });

    test("switches between Pending Approvals and Approved Documents sub-tabs and persists approval across reload", async ({
      page,
    }) => {
      await seedMockWebAdminSession(page);
      await mockWebApprovalPortalApis(page);

      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto("MOBILE_APP_APPROVAL");

      await expect(page.getByTestId("approvals-subtab-pending")).toContainText(
        "Pending Approvals (2)"
      );
      await expect(page.getByTestId("approvals-subtab-history")).toContainText(
        "Approved Documents (1)"
      );

      // Approve Aarav Mehta
      await page.getByTestId("approve-resident-201").click();
      await expect(directoryPage.feedbackAlert).toBeVisible();
      await expect(page.getByTestId("approvals-subtab-pending")).toContainText(
        "Pending Approvals (1)"
      );
      await expect(page.getByTestId("approvals-subtab-history")).toContainText(
        "Approved Documents (2)"
      );

      // Reload & verify persistence
      await page.reload();
      await expect(page.getByTestId("approve-resident-201")).toHaveCount(0);
      await page.getByTestId("approvals-subtab-history").click();
      await expect(page.getByText("Aarav Mehta")).toBeVisible();
    });

    test("approving and rejecting all pending residents reveals the All Member Registrations Approved empty state", async ({
      page,
    }) => {
      await seedMockWebAdminSession(page);
      await mockWebApprovalPortalApis(page);

      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto("MOBILE_APP_APPROVAL");

      await page.getByTestId("approve-resident-201").click();
      await expect(directoryPage.feedbackAlert).toBeVisible();

      await page.getByTestId("reject-resident-202").click();
      await expect(directoryPage.feedbackAlert).toBeVisible();

      await expect(
        page.getByText("All Member Registrations Approved")
      ).toBeVisible();
    });

    test("supports quick-approve from Members tab with search, wing, and resident-type filters", async ({
      page,
    }) => {
      await seedMockWebAdminSession(page);
      await mockWebApprovalPortalApis(page);

      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto("MEMBERS_PER_FLAT");

      await page.getByTestId("residents-wing-filter").selectOption("B");
      await page.getByTestId("residents-type-filter").selectOption("TENANT");
      await page.getByTestId("residents-search-input").fill("Neha");

      await expect(page.getByTestId("quick-approve-resident-202")).toBeVisible();
      await page.getByTestId("quick-approve-resident-202").click();

      await expect(directoryPage.feedbackAlert).toBeVisible();
      await expect(page.getByTestId("quick-approve-resident-202")).toHaveCount(
        0
      );
    });

    test("prevents duplicate approval requests on rapid double-click while request is in-flight", async ({
      page,
    }) => {
      let approvalRequestCount = 0;
      await seedMockWebAdminSession(page);
      await mockWebApprovalPortalApis(page, {
        approvalDelayMs: 400,
        onApprovalRequest: () => {
          approvalRequestCount += 1;
        },
      });

      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto("MOBILE_APP_APPROVAL");

      const approveBtn = page.getByTestId("approve-resident-201");
      await approveBtn.dblclick();

      await expect(directoryPage.feedbackAlert).toBeVisible();
      expect(approvalRequestCount).toBe(1);
    });
  });

  test.describe("3. Parameterized Registration & Approval Validation Cases", () => {
    const registrationValidationCases: Array<{
      label: string;
      payload: Record<string, unknown>;
    }> = [
      {
        label: "missing phone_number",
        payload: {
          verification_token: "tok",
          society_id: 1,
          flat_id: 1,
          full_name: "Test User",
          resident_type: "OWNER",
          password: "Password@1",
        },
      },
      {
        label: "missing verification_token",
        payload: {
          phone_number: "9876543210",
          society_id: 1,
          flat_id: 1,
          full_name: "Test User",
          resident_type: "OWNER",
          password: "Password@1",
        },
      },
      {
        label: "empty full_name",
        payload: {
          phone_number: "9876543210",
          verification_token: "tok",
          society_id: 1,
          flat_id: 1,
          full_name: "",
          resident_type: "OWNER",
          password: "Password@1",
        },
      },
      {
        label: "whitespace-only full_name",
        payload: {
          phone_number: "9876543210",
          verification_token: "tok",
          society_id: 1,
          flat_id: 1,
          full_name: "   ",
          resident_type: "OWNER",
          password: "Password@1",
        },
      },
      {
        label: "non-numeric society_id",
        payload: {
          phone_number: "9876543210",
          verification_token: "tok",
          society_id: "abc",
          flat_id: 1,
          full_name: "Test User",
          resident_type: "OWNER",
          password: "Password@1",
        },
      },
      {
        label: "non-numeric flat_id",
        payload: {
          phone_number: "9876543210",
          verification_token: "tok",
          society_id: 1,
          flat_id: "xyz",
          full_name: "Test User",
          resident_type: "OWNER",
          password: "Password@1",
        },
      },
      {
        label: "password shorter than 4 characters",
        payload: {
          phone_number: "9876543210",
          verification_token: "tok",
          society_id: 1,
          flat_id: 1,
          full_name: "Test User",
          resident_type: "OWNER",
          password: "123",
        },
      },
      {
        label: "invalid documents non-array format",
        payload: {
          phone_number: "9876543210",
          verification_token: "tok",
          society_id: 1,
          flat_id: 1,
          full_name: "Test User",
          resident_type: "OWNER",
          password: "Password@1",
          documents: "not-an-array",
        },
      },
    ];

    for (const testCase of registrationValidationCases) {
      test(`POST /api/auth/member/register rejects ${testCase.label}`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const response = await request.post(
          `${apiBaseUrl}/api/auth/member/register`,
          { data: testCase.payload }
        );
        expect(response.status()).toBe(400);
        const body = await response.json();
        expect(body.success).toBe(false);
      });
    }

    const approvalValidationCases: Array<{
      label: string;
      payload: Record<string, unknown>;
    }> = [
      { label: "missing approval_status", payload: {} },
      { label: "empty approval_status", payload: { approval_status: "" } },
      {
        label: "invalid approval_status enum",
        payload: { approval_status: "INVALID_ENUM" },
      },
    ];

    for (const testCase of approvalValidationCases) {
      test(`PATCH /api/admin/residents/:id/approval rejects ${testCase.label}`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const superAdminSession = await authenticateSuperAdminViaApi(request);
        const seededSociety = await seedSocietyViaApi(
          request,
          superAdminSession.accessToken
        );
        await activateSocietyAdminViaApi(
          request,
          seededSociety.bootstrapActivationToken,
          "AdminPassword@123"
        );
        const adminLogin = await request.post(`${apiBaseUrl}/api/auth/login`, {
          data: {
            phone_number: seededSociety.adminPhone,
            password: "AdminPassword@123",
          },
        });
        expect(adminLogin.ok()).toBeTruthy();
        const adminToken = (await adminLogin.json()).data.access_token as string;

        const response = await request.patch(
          `${apiBaseUrl}/api/admin/residents/999999/approval`,
          {
            headers: { Authorization: `Bearer ${adminToken}` },
            data: testCase.payload,
          }
        );
        expect(response.status()).toBe(400);
        const body = await response.json();
        expect(body.success).toBe(false);
      });
    }
  });

  test.describe("4. Negative API Error Paths, Network Failure & RBAC Guards", () => {
    const errorStatusCodes = [400, 401, 403, 404, 500];

    for (const statusCode of errorStatusCodes) {
      test(`displays error banner and preserves pending resident on HTTP ${statusCode} approval error`, async ({
        page,
      }) => {
        await seedMockWebAdminSession(page);
        await mockWebApprovalPortalApis(page, {
          approvalErrorStatus: statusCode,
          approvalErrorMessage: `Server returned HTTP ${statusCode}`,
        });

        const directoryPage = new ResidentDirectoryPage(page);
        await directoryPage.goto("MOBILE_APP_APPROVAL");

        await page.getByTestId("approve-resident-201").click();

        await expect(directoryPage.errorAlert).toBeVisible();
        await expect(directoryPage.errorAlert).toContainText(
          `Server returned HTTP ${statusCode}`
        );
        await expect(page.getByTestId("approve-resident-201")).toBeVisible();
      });
    }

    test("handles offline/network failure gracefully during approval", async ({
      page,
    }) => {
      await seedMockWebAdminSession(page);
      await mockWebApprovalPortalApis(page, {
        abortApprovalRequest: true,
      });

      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto("MOBILE_APP_APPROVAL");

      await page.getByTestId("approve-resident-201").click();

      await expect(directoryPage.errorAlert).toBeVisible();
      await expect(page.getByTestId("approve-resident-201")).toBeVisible();
    });

    test("redirects unauthenticated user away from MOBILE_APP_APPROVAL tab to Society Admin login", async ({
      page,
    }) => {
      await page.goto("/Society/Admin/residents?tab=MOBILE_APP_APPROVAL");
      await expect(page).toHaveURL(/\/Society\/Admin\/login/);
    });

    test("blocks unauthenticated API call to PATCH /api/admin/residents/:id/approval with 401", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const response = await request.patch(
        `${apiBaseUrl}/api/admin/residents/1/approval`,
        {
          data: { approval_status: "APPROVED" },
        }
      );
      expect(response.status()).toBe(401);
    });
  });
});
