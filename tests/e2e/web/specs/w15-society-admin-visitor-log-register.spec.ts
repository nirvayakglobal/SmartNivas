import { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import { SocietyVisitorLogRegisterPageObject } from "../pages/SocietyVisitorLogRegisterPage";

interface VisitorLogRecord {
  visit_log_id: number;
  society_id: number;
  flat_id: number;
  entry_gate_id: number | null;
  entry_guard_user_id: number | null;
  visitor_full_name: string;
  visitor_phone_number: string;
  visitor_category: "DELIVERY" | "GUEST" | "CAB" | "SERVICE" | string;
  company_brand_name: string | null;
  vehicle_registration_number: string | null;
  visitor_photo_url: string | null;
  approval_status:
    | "APPROVED"
    | "PASSCODE_VERIFIED"
    | "LEAVE_AT_GATE"
    | "DENIED"
    | "PENDING"
    | string;
  decided_by_resident_user_id: number | null;
  parcel_pickup_otp: string | null;
  entry_timestamp: string | null;
  exit_timestamp: string | null;
  created_at: string;
  flat_number: string;
  wing_name: string;
  gate_name: string | null;
}

const SAMPLE_VISITOR_LOGS: VisitorLogRecord[] = [
  {
    visit_log_id: 1001,
    society_id: 101,
    flat_id: 11,
    entry_gate_id: 1,
    entry_guard_user_id: 21,
    visitor_full_name: "Ramesh Kumar",
    visitor_phone_number: "9876500001",
    visitor_category: "DELIVERY",
    company_brand_name: "Amazon",
    vehicle_registration_number: "GJ01AB1234",
    visitor_photo_url: null,
    approval_status: "APPROVED",
    decided_by_resident_user_id: 501,
    parcel_pickup_otp: null,
    entry_timestamp: "2026-05-10T09:15:00.000Z",
    exit_timestamp: null,
    created_at: "2026-05-10T09:15:00.000Z",
    flat_number: "101",
    wing_name: "A",
    gate_name: "North Main Gate",
  },
  {
    visit_log_id: 1002,
    society_id: 101,
    flat_id: 12,
    entry_gate_id: 2,
    entry_guard_user_id: 22,
    visitor_full_name: "Priya Mehta",
    visitor_phone_number: "9876500002",
    visitor_category: "GUEST",
    company_brand_name: null,
    vehicle_registration_number: "GJ05XY9876",
    visitor_photo_url: null,
    approval_status: "PASSCODE_VERIFIED",
    decided_by_resident_user_id: 502,
    parcel_pickup_otp: "4821",
    entry_timestamp: "2026-05-10T10:00:00.000Z",
    exit_timestamp: null,
    created_at: "2026-05-10T10:00:00.000Z",
    flat_number: "204",
    wing_name: "B",
    gate_name: null,
  },
  {
    visit_log_id: 1003,
    society_id: 101,
    flat_id: 13,
    entry_gate_id: 1,
    entry_guard_user_id: 21,
    visitor_full_name: "Suresh Cab Driver",
    visitor_phone_number: "9876500003",
    visitor_category: "CAB",
    company_brand_name: "Uber",
    vehicle_registration_number: "MH02CD5555",
    visitor_photo_url: null,
    approval_status: "APPROVED",
    decided_by_resident_user_id: 503,
    parcel_pickup_otp: null,
    entry_timestamp: "2026-05-10T07:30:00.000Z",
    exit_timestamp: "2026-05-10T08:00:00.000Z",
    created_at: "2026-05-10T07:30:00.000Z",
    flat_number: "305",
    wing_name: "C",
    gate_name: "East Gate",
  },
  {
    visit_log_id: 1004,
    society_id: 101,
    flat_id: 14,
    entry_gate_id: 1,
    entry_guard_user_id: 21,
    visitor_full_name: "Vikram Plumber",
    visitor_phone_number: "9876500004",
    visitor_category: "SERVICE",
    company_brand_name: "Urban Company",
    vehicle_registration_number: null,
    visitor_photo_url: null,
    approval_status: "PENDING",
    decided_by_resident_user_id: null,
    parcel_pickup_otp: null,
    entry_timestamp: null,
    exit_timestamp: null,
    created_at: "2026-05-10T11:00:00.000Z",
    flat_number: "402",
    wing_name: "A",
    gate_name: "North Main Gate",
  },
  {
    visit_log_id: 1005,
    society_id: 101,
    flat_id: 15,
    entry_gate_id: 2,
    entry_guard_user_id: 22,
    visitor_full_name: "Swiggy Courier",
    visitor_phone_number: "9876500005",
    visitor_category: "DELIVERY",
    company_brand_name: "Swiggy",
    vehicle_registration_number: null,
    visitor_photo_url: null,
    approval_status: "LEAVE_AT_GATE",
    decided_by_resident_user_id: 505,
    parcel_pickup_otp: "9191",
    entry_timestamp: null,
    exit_timestamp: null,
    created_at: "2026-05-10T11:20:00.000Z",
    flat_number: "501",
    wing_name: "D",
    gate_name: "South Gate",
  },
  {
    visit_log_id: 1006,
    society_id: 101,
    flat_id: 16,
    entry_gate_id: 1,
    entry_guard_user_id: 21,
    visitor_full_name: "Unknown Solicitor",
    visitor_phone_number: "9876500006",
    visitor_category: "GUEST",
    company_brand_name: null,
    vehicle_registration_number: null,
    visitor_photo_url: null,
    approval_status: "DENIED",
    decided_by_resident_user_id: 506,
    parcel_pickup_otp: null,
    entry_timestamp: null,
    exit_timestamp: null,
    created_at: "2026-05-10T11:45:00.000Z",
    flat_number: "102",
    wing_name: "B",
    gate_name: "North Main Gate",
  },
];

async function seedAdminSession(
  page: Page,
  options?: {
    token?: string | null;
    userProfile?: Record<string, unknown> | string | null;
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

      if (userValue === null) {
        window.localStorage.removeItem("smart_nivas_user_profile");
      } else if (typeof userValue === "string") {
        window.localStorage.setItem("smart_nivas_user_profile", userValue);
      } else {
        window.localStorage.setItem(
          "smart_nivas_user_profile",
          JSON.stringify(userValue)
        );
      }
    },
    {
      tokenValue: authToken,
      userValue: userProfile,
    }
  );
}

async function mockVisitorLogsEndpoint(
  page: Page,
  records: VisitorLogRecord[]
): Promise<void> {
  await page.route("**/api/admin/visitor-logs", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: records }),
    });
  });
}

test.describe("W-15: Visitor Log Register — Auth, RBAC & Data Loading", () => {
  test("sends Authorization Bearer token to GET /api/admin/visitor-logs", async ({
    page,
  }) => {
    let capturedAuthHeader: string | undefined;
    await seedAdminSession(page, { token: "token-w15-verify-777" });

    await page.route("**/api/admin/visitor-logs", async (route) => {
      capturedAuthHeader = route.request().headers()["authorization"];
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: SAMPLE_VISITOR_LOGS }),
      });
    });

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await expect(visitorPage.rootContainer).toBeVisible();
    await expect(visitorPage.getRow(1001)).toBeVisible();
    expect(capturedAuthHeader).toBe("Bearer token-w15-verify-777");
  });

  test("redirects unauthenticated user without profile to /Society/Admin/login", async ({
    page,
  }) => {
    await seedAdminSession(page, { token: null, userProfile: null });
    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await expect(page).toHaveURL(/\/Society\/Admin\/login/);
  });

  test("redirects user with malformed JSON profile to /Society/Admin/login", async ({
    page,
  }) => {
    await seedAdminSession(page, {
      token: "mock-token",
      userProfile: "{invalid-json",
    });
    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await expect(page).toHaveURL(/\/Society\/Admin\/login/);
  });

  test("redirects committee user lacking visitor_logs permission to first permitted route", async ({
    page,
  }) => {
    await seedAdminSession(page, {
      userProfile: {
        user_id: 22,
        full_name: "Committee Treasurer",
        user_role: "COMMITTEE_MEMBER",
        is_admin_role: false,
        society_id: 101,
        web_permissions: ["dashboard"],
      },
    });
    await page.route("**/api/admin/dashboard/metrics", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: {} }),
      });
    });

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);
  });

  test("redirects committee user with empty permissions to /Society/Admin/login", async ({
    page,
  }) => {
    await seedAdminSession(page, {
      userProfile: {
        user_id: 23,
        full_name: "Restricted User",
        user_role: "COMMITTEE_MEMBER",
        is_admin_role: false,
        society_id: 101,
        web_permissions: [],
      },
    });

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await expect(page).toHaveURL(/\/Society\/Admin\/login/);
  });

  test("allows non-admin committee user when web_permissions includes visitor_logs", async ({
    page,
  }) => {
    await seedAdminSession(page, {
      userProfile: {
        user_id: 24,
        full_name: "Security Coordinator",
        user_role: "COMMITTEE_MEMBER",
        is_admin_role: false,
        society_id: 101,
        web_permissions: ["visitor_logs"],
      },
    });
    await mockVisitorLogsEndpoint(page, SAMPLE_VISITOR_LOGS);

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await expect(visitorPage.rootContainer).toBeVisible();
    await expect(visitorPage.getRow(1001)).toBeVisible();
  });

  test("shows loading state and disables Refresh button while fetch is pending", async ({
    page,
  }) => {
    await seedAdminSession(page);

    let releaseResponse: (() => void) | undefined;
    const responseGate = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });

    await page.route("**/api/admin/visitor-logs", async (route) => {
      await responseGate;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: SAMPLE_VISITOR_LOGS }),
      });
    });

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await expect(visitorPage.loadingStateRow).toBeVisible();
    await expect(visitorPage.loadingStateRow).toContainText(
      "Loading visitor logs..."
    );
    await expect(visitorPage.refreshButton).toBeDisabled();

    releaseResponse?.();
    await expect(visitorPage.loadingStateRow).toBeHidden();
    await expect(visitorPage.refreshButton).toBeEnabled();
    await expect(visitorPage.getRow(1001)).toBeVisible();
  });

  test("displays empty state and zero counts when no visitor logs exist", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockVisitorLogsEndpoint(page, []);

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await expect(visitorPage.emptyStateRow).toBeVisible();
    await expect(visitorPage.emptyStateRow).toContainText(
      "No matching visitor entries recorded yet."
    );
    await expect(visitorPage.entriesCountBadge).toHaveText("0 Entries");
    await expect(visitorPage.kpiTotalCard).toContainText("0");
    await expect(visitorPage.kpiOnCampusCard).toContainText("0");
    await expect(visitorPage.kpiCheckedOutCard).toContainText("0");
    await expect(visitorPage.kpiDeliveriesCard).toContainText("0");
  });
});

test.describe("W-15: Visitor Log Register — KPI Metrics, Row Rendering & Status Variants", () => {
  test("computes KPI summary cards and status pill counts accurately", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockVisitorLogsEndpoint(page, SAMPLE_VISITOR_LOGS);

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    // 6 total, 2 on campus (1001 APPROVED, 1002 PASSCODE_VERIFIED), 1 checked out (1003), 2 deliveries (1001, 1005)
    await expect(visitorPage.kpiTotalCard).toContainText("6");
    await expect(visitorPage.kpiOnCampusCard).toContainText("2");
    await expect(visitorPage.kpiCheckedOutCard).toContainText("1");
    await expect(visitorPage.kpiDeliveriesCard).toContainText("2");

    await expect(visitorPage.statusPillAll).toHaveText("All (6)");
    await expect(visitorPage.statusPillOnCampus).toHaveText("On Campus (2)");
    await expect(visitorPage.statusPillCheckedOut).toHaveText("Checked Out (1)");
    await expect(visitorPage.entriesCountBadge).toHaveText("6 Entries");
  });

  test("renders singular '1 Entry' badge when exactly one record matches", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockVisitorLogsEndpoint(page, [SAMPLE_VISITOR_LOGS[0]]);

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await expect(visitorPage.entriesCountBadge).toHaveText("1 Entry");
  });

  test("renders visitor identity, flat, gate fallback, company/walk-in, and all status badges", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockVisitorLogsEndpoint(page, SAMPLE_VISITOR_LOGS);

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    // 1001: APPROVED on campus with gate, company, vehicle, Check Out button
    const row1001 = visitorPage.getRow(1001);
    await expect(row1001).toContainText("Ramesh Kumar");
    await expect(row1001).toContainText("DELIVERY");
    await expect(row1001).toContainText("9876500001");
    await expect(row1001).toContainText("A - 101");
    await expect(row1001).toContainText("North Main Gate");
    await expect(row1001).toContainText("Amazon");
    await expect(row1001).toContainText("GJ01AB1234");
    await expect(visitorPage.getStatusBadge(1001)).toHaveText("On Campus");
    await expect(visitorPage.getCheckoutButton(1001)).toBeVisible();

    // 1002: PASSCODE_VERIFIED on campus, null gate falls back to "Main Gate"
    const row1002 = visitorPage.getRow(1002);
    await expect(row1002).toContainText("Priya Mehta");
    await expect(row1002).toContainText("Main Gate");
    await expect(visitorPage.getStatusBadge(1002)).toHaveText("On Campus");
    await expect(visitorPage.getCheckoutButton(1002)).toBeVisible();

    // 1003: Checked Out with exit_timestamp
    const row1003 = visitorPage.getRow(1003);
    await expect(visitorPage.getStatusBadge(1003)).toHaveText("Checked Out");
    await expect(row1003).toContainText("Out:");
    await expect(row1003).toContainText("Completed");
    await expect(visitorPage.getCheckoutButton(1003)).toBeHidden();

    // 1004: PENDING, null vehicle falls back to "Walk-in"
    const row1004 = visitorPage.getRow(1004);
    await expect(row1004).toContainText("Urban Company");
    await expect(row1004).toContainText("Walk-in");
    await expect(visitorPage.getStatusBadge(1004)).toHaveText("Pending");
    await expect(row1004).toContainText("Completed");

    // 1005: LEAVE_AT_GATE
    await expect(visitorPage.getStatusBadge(1005)).toHaveText("Leave at Gate");
    await expect(visitorPage.getRow(1005)).toContainText("Completed");

    // 1006: DENIED
    await expect(visitorPage.getStatusBadge(1006)).toHaveText("Denied");
    await expect(visitorPage.getRow(1006)).toContainText("Completed");
  });
});

test.describe("W-15: Parameterized Search Field Validations", () => {
  interface SearchValidationCase {
    label: string;
    query: string;
    expectedVisibleIds: number[];
    expectedCountText: string;
  }

  const searchValidationCases: SearchValidationCase[] = [
    {
      label: "empty string shows all entries",
      query: "",
      expectedVisibleIds: [1001, 1002, 1003, 1004, 1005, 1006],
      expectedCountText: "6 Entries",
    },
    {
      label: "whitespace-only query trims to empty and shows all entries",
      query: "     ",
      expectedVisibleIds: [1001, 1002, 1003, 1004, 1005, 1006],
      expectedCountText: "6 Entries",
    },
    {
      label: "leading and trailing spaces around visitor name match correctly",
      query: "  ramesh kumar  ",
      expectedVisibleIds: [1001],
      expectedCountText: "1 Entry",
    },
    {
      label: "matches by visitor phone number",
      query: "9876500002",
      expectedVisibleIds: [1002],
      expectedCountText: "1 Entry",
    },
    {
      label: "matches by flat number",
      query: "305",
      expectedVisibleIds: [1003],
      expectedCountText: "1 Entry",
    },
    {
      label: "matches by company brand name",
      query: "Urban Company",
      expectedVisibleIds: [1004],
      expectedCountText: "1 Entry",
    },
    {
      label: "matches by vehicle registration number case-insensitively",
      query: "gj05xy9876",
      expectedVisibleIds: [1002],
      expectedCountText: "1 Entry",
    },
    {
      label: "special characters with no match render empty state safely",
      query: "@#$%!^&*()",
      expectedVisibleIds: [],
      expectedCountText: "0 Entries",
    },
    {
      label: "excessively long search string (120 chars) renders empty state safely",
      query: "X".repeat(120),
      expectedVisibleIds: [],
      expectedCountText: "0 Entries",
    },
  ];

  for (const testCase of searchValidationCases) {
    test(`search input: ${testCase.label}`, async ({ page }) => {
      await seedAdminSession(page);
      await mockVisitorLogsEndpoint(page, SAMPLE_VISITOR_LOGS);

      const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
      await visitorPage.goto();

      await expect(visitorPage.getRow(1001)).toBeVisible();
      await visitorPage.searchInput.fill(testCase.query);

      await expect(visitorPage.entriesCountBadge).toHaveText(
        testCase.expectedCountText
      );

      if (testCase.expectedVisibleIds.length === 0) {
        await expect(visitorPage.emptyStateRow).toBeVisible();
      } else {
        await expect(visitorPage.getAllRows()).toHaveCount(
          testCase.expectedVisibleIds.length
        );
        for (const visibleId of testCase.expectedVisibleIds) {
          await expect(visitorPage.getRow(visibleId)).toBeVisible();
        }
      }
    });
  }
});

test.describe("W-15: Interactive Filters, KPI Card Shortcuts & Refresh", () => {
  test("status filter pills filter between All, On Campus, and Checked Out", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockVisitorLogsEndpoint(page, SAMPLE_VISITOR_LOGS);

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await visitorPage.statusPillOnCampus.click();
    await expect(visitorPage.getAllRows()).toHaveCount(2);
    await expect(visitorPage.getRow(1001)).toBeVisible();
    await expect(visitorPage.getRow(1002)).toBeVisible();

    await visitorPage.statusPillCheckedOut.click();
    await expect(visitorPage.getAllRows()).toHaveCount(1);
    await expect(visitorPage.getRow(1003)).toBeVisible();

    await visitorPage.statusPillAll.click();
    await expect(visitorPage.getAllRows()).toHaveCount(6);
  });

  const categoryFilterCases = [
    { category: "DELIVERY", expectedIds: [1001, 1005], expectedCount: "2 Entries" },
    { category: "GUEST", expectedIds: [1002, 1006], expectedCount: "2 Entries" },
    { category: "CAB", expectedIds: [1003], expectedCount: "1 Entry" },
    { category: "SERVICE", expectedIds: [1004], expectedCount: "1 Entry" },
    {
      category: "ALL",
      expectedIds: [1001, 1002, 1003, 1004, 1005, 1006],
      expectedCount: "6 Entries",
    },
  ];

  for (const filterCase of categoryFilterCases) {
    test(`category dropdown filters by ${filterCase.category}`, async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockVisitorLogsEndpoint(page, SAMPLE_VISITOR_LOGS);

      const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
      await visitorPage.goto();

      await visitorPage.categorySelect.selectOption(filterCase.category);
      await expect(visitorPage.entriesCountBadge).toHaveText(
        filterCase.expectedCount
      );
      await expect(visitorPage.getAllRows()).toHaveCount(
        filterCase.expectedIds.length
      );
      for (const expectedId of filterCase.expectedIds) {
        await expect(visitorPage.getRow(expectedId)).toBeVisible();
      }
    });
  }

  test("clicking KPI summary cards sets corresponding status/category filters", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockVisitorLogsEndpoint(page, SAMPLE_VISITOR_LOGS);

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await visitorPage.kpiOnCampusCard.click();
    await expect(visitorPage.getAllRows()).toHaveCount(2);

    await visitorPage.kpiCheckedOutCard.click();
    await expect(visitorPage.getAllRows()).toHaveCount(1);
    await expect(visitorPage.getRow(1003)).toBeVisible();

    await visitorPage.kpiDeliveriesCard.click();
    await expect(visitorPage.getAllRows()).toHaveCount(2);
    await expect(visitorPage.getRow(1001)).toBeVisible();
    await expect(visitorPage.getRow(1005)).toBeVisible();
    await expect(visitorPage.categorySelect).toHaveValue("DELIVERY");

    await visitorPage.kpiTotalCard.click();
    await expect(visitorPage.getAllRows()).toHaveCount(6);
    await expect(visitorPage.categorySelect).toHaveValue("ALL");
  });

  test("combines search keyword, status pill, and category filter simultaneously", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockVisitorLogsEndpoint(page, SAMPLE_VISITOR_LOGS);

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await visitorPage.statusPillOnCampus.click();
    await visitorPage.categorySelect.selectOption("DELIVERY");
    await visitorPage.searchInput.fill("Amazon");

    await expect(visitorPage.getAllRows()).toHaveCount(1);
    await expect(visitorPage.getRow(1001)).toBeVisible();
  });

  test("Refresh button re-fetches visitor logs and renders updated entries", async ({
    page,
  }) => {
    await seedAdminSession(page);
    let callCount = 0;

    await page.route("**/api/admin/visitor-logs", async (route) => {
      callCount += 1;
      const records =
        callCount === 1
          ? [SAMPLE_VISITOR_LOGS[0]]
          : [SAMPLE_VISITOR_LOGS[0], SAMPLE_VISITOR_LOGS[1]];
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: records }),
      });
    });

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await expect(visitorPage.getAllRows()).toHaveCount(1);
    await visitorPage.refreshButton.click();

    await expect(visitorPage.getAllRows()).toHaveCount(2);
    await expect(visitorPage.getRow(1002)).toBeVisible();
    expect(callCount).toBe(2);
  });
});

test.describe("W-15: Visitor Checkout Flow, Persistence & Double-Click Guard", () => {
  test("checks out on-campus visitor, persists after reload, and allows dismissing feedback banner", async ({
    page,
  }) => {
    await seedAdminSession(page, { token: "token-checkout-999" });

    let visitorLogsState: VisitorLogRecord[] = SAMPLE_VISITOR_LOGS.map(
      (record) => ({ ...record })
    );
    let capturedCheckoutAuth: string | undefined;

    await page.route("**/api/admin/visitor-logs", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: visitorLogsState }),
      });
    });

    await page.route(
      "**/api/admin/visitor-logs/1001/checkout",
      async (route) => {
        capturedCheckoutAuth = route.request().headers()["authorization"];
        visitorLogsState = visitorLogsState.map((record) =>
          record.visit_log_id === 1001
            ? { ...record, exit_timestamp: "2026-05-10T12:05:00.000Z" }
            : record
        );
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Visitor exit recorded successfully.",
          }),
        });
      }
    );

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await expect(visitorPage.kpiOnCampusCard).toContainText("2");
    await expect(visitorPage.kpiCheckedOutCard).toContainText("1");

    await visitorPage.getCheckoutButton(1001).click();

    expect(capturedCheckoutAuth).toBe("Bearer token-checkout-999");
    await expect(visitorPage.feedbackBanner).toBeVisible();
    await expect(visitorPage.feedbackBanner).toContainText(
      "Visitor Ramesh Kumar checked out successfully."
    );
    await expect(visitorPage.getStatusBadge(1001)).toHaveText("Checked Out");
    await expect(visitorPage.getCheckoutButton(1001)).toBeHidden();
    await expect(visitorPage.kpiOnCampusCard).toContainText("1");
    await expect(visitorPage.kpiCheckedOutCard).toContainText("2");

    // Dismiss feedback banner
    await visitorPage.feedbackDismissButton.click();
    await expect(visitorPage.feedbackBanner).toBeHidden();

    // Reload page and confirm persistence
    await page.reload();
    await expect(visitorPage.getStatusBadge(1001)).toHaveText("Checked Out");
    await expect(visitorPage.getCheckoutButton(1001)).toBeHidden();
    await expect(visitorPage.kpiOnCampusCard).toContainText("1");
    await expect(visitorPage.kpiCheckedOutCard).toContainText("2");
  });

  test("disables Check Out button during in-flight request to prevent duplicate submissions", async ({
    page,
  }) => {
    await seedAdminSession(page);

    let checkoutRequestCount = 0;
    let releaseCheckout: (() => void) | undefined;
    const checkoutGate = new Promise<void>((resolve) => {
      releaseCheckout = resolve;
    });

    await mockVisitorLogsEndpoint(page, [SAMPLE_VISITOR_LOGS[0]]);

    await page.route(
      "**/api/admin/visitor-logs/1001/checkout",
      async (route) => {
        checkoutRequestCount += 1;
        await checkoutGate;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Visitor exit recorded successfully.",
          }),
        });
      }
    );

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    const checkoutButton = visitorPage.getCheckoutButton(1001);
    await checkoutButton.click();

    await expect(checkoutButton).toBeDisabled();
    await expect(checkoutButton).toContainText("Checking Out...");
    expect(checkoutRequestCount).toBe(1);

    releaseCheckout?.();
    await expect(visitorPage.feedbackBanner).toBeVisible();
    expect(checkoutRequestCount).toBe(1);
  });
});

test.describe("W-15: Negative Paths & API Error States", () => {
  test.use({
    errorListenerOptions: {
      allowedServerErrorUrlPatterns: [/\/api\/admin\/visitor-logs/],
      allowedConsoleErrorPatterns: [
        /Failed to load resource/,
        /Failed to load visitor logs/,
        /Error during checkout/,
      ],
    },
  });

  const apiErrorStatuses = [400, 401, 403, 404, 500];

  for (const statusCode of apiErrorStatuses) {
    test(`handles HTTP ${statusCode} from GET /api/admin/visitor-logs gracefully`, async ({
      page,
    }) => {
      await seedAdminSession(page);
      await page.route("**/api/admin/visitor-logs", async (route) => {
        await route.fulfill({
          status: statusCode,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: `Error ${statusCode}`,
          }),
        });
      });

      const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
      await visitorPage.goto();

      await expect(visitorPage.rootContainer).toBeVisible();
      await expect(visitorPage.loadingStateRow).toBeHidden();
      await expect(visitorPage.emptyStateRow).toBeVisible();
    });
  }

  test("handles network failure on GET /api/admin/visitor-logs gracefully", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await page.route("**/api/admin/visitor-logs", async (route) => {
      await route.abort("failed");
    });

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    await expect(visitorPage.rootContainer).toBeVisible();
    await expect(visitorPage.loadingStateRow).toBeHidden();
    await expect(visitorPage.emptyStateRow).toBeVisible();
  });

  for (const statusCode of apiErrorStatuses) {
    test(`re-enables Check Out button without success banner on HTTP ${statusCode} from POST /checkout`, async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockVisitorLogsEndpoint(page, [SAMPLE_VISITOR_LOGS[0]]);

      await page.route(
        "**/api/admin/visitor-logs/1001/checkout",
        async (route) => {
          await route.fulfill({
            status: statusCode,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: `Checkout failed (${statusCode})`,
            }),
          });
        }
      );

      const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
      await visitorPage.goto();

      const checkoutButton = visitorPage.getCheckoutButton(1001);
      await checkoutButton.click();

      await expect(checkoutButton).toBeEnabled();
      await expect(checkoutButton).toContainText("Check Out");
      await expect(visitorPage.feedbackBanner).toBeHidden();
    });
  }

  test("re-enables Check Out button on network failure during POST /checkout", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockVisitorLogsEndpoint(page, [SAMPLE_VISITOR_LOGS[0]]);

    await page.route(
      "**/api/admin/visitor-logs/1001/checkout",
      async (route) => {
        await route.abort("failed");
      }
    );

    const visitorPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorPage.goto();

    const checkoutButton = visitorPage.getCheckoutButton(1001);
    await checkoutButton.click();

    await expect(checkoutButton).toBeEnabled();
    await expect(checkoutButton).toContainText("Check Out");
    await expect(visitorPage.feedbackBanner).toBeHidden();
  });
});
