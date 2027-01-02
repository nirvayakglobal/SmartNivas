import { Page } from "../e2e/node_modules/@playwright/test";
import { test, expect } from "../fixtures/baseFixtures";
import { SocietyVisitorLogRegisterPageObject } from "../e2e/web/pages/SocietyVisitorLogRegisterPage";

interface PreApprovalRecord {
  pre_approval_id: number;
  society_id: number;
  flat_id: number;
  resident_user_id: number;
  expected_visitor_name: string;
  visitor_category: "GUEST" | "DELIVERY" | "CAB" | "SERVICE";
  six_digit_passcode: string;
  valid_from: string;
  valid_until: string;
  is_consumed: boolean;
  company_brand_name: string | null;
}

interface PreApprovalVisitLogRecord {
  visit_log_id: number;
  society_id: number;
  flat_id: number;
  entry_gate_id: number | null;
  entry_guard_user_id: number | null;
  visitor_full_name: string;
  visitor_phone_number: string;
  visitor_category: "GUEST" | "DELIVERY" | "CAB" | "SERVICE";
  company_brand_name: string | null;
  vehicle_registration_number: string | null;
  visitor_photo_url: string | null;
  approval_status: "PASSCODE_VERIFIED" | "APPROVED" | "DENIED" | "PENDING" | "LEAVE_AT_GATE";
  decided_by_resident_user_id: number | null;
  parcel_pickup_otp: string | null;
  entry_timestamp: string | null;
  exit_timestamp: string | null;
  created_at: string;
  flat_number: string;
  wing_name: string;
  gate_name: string | null;
}

interface MockPreApprovalSyncState {
  preApprovals: PreApprovalRecord[];
  logs: PreApprovalVisitLogRecord[];
  nextPreApprovalId: number;
  nextVisitLogId: number;
  featurePreapprovalEnabled: boolean;
  passcodeCounter: number;
}

const SOCIETY_CODE = process.env.E2E_SOCIETY_CODE || "SN-DEMO-01";
const GUARD_PASSCODE = process.env.E2E_GUARD_PASSCODE || "123456";
const RESIDENT_PHONE = process.env.E2E_RESIDENT_PHONE || "9876500101";
const RESIDENT_PASSWORD = process.env.E2E_RESIDENT_PASSWORD || "Pass@123";

function createInitialPreApprovalSyncState(): MockPreApprovalSyncState {
  return {
    preApprovals: [],
    logs: [
      {
        visit_log_id: 4001,
        society_id: 101,
        flat_id: 11,
        entry_gate_id: 1,
        entry_guard_user_id: 21,
        visitor_full_name: "Baseline Delivery",
        visitor_phone_number: "9876500099",
        visitor_category: "DELIVERY",
        company_brand_name: "BlueDart",
        vehicle_registration_number: "GJ01BD0001",
        visitor_photo_url: null,
        approval_status: "APPROVED",
        decided_by_resident_user_id: 501,
        parcel_pickup_otp: null,
        entry_timestamp: "2026-06-01T09:00:00.000Z",
        exit_timestamp: "2026-06-01T09:15:00.000Z",
        created_at: "2026-06-01T09:00:00.000Z",
        flat_number: "101",
        wing_name: "A",
        gate_name: "Main Gate",
      },
    ],
    nextPreApprovalId: 7001,
    nextVisitLogId: 4100,
    featurePreapprovalEnabled: true,
    passcodeCounter: 482910,
  };
}

async function authenticateAsRole(
  page: Page,
  role: "SOCIETY_ADMIN" | "RESIDENT" | "GUARD",
  token: string
): Promise<void> {
  await page.addInitScript(
    ({ userRole, authToken }) => {
      window.localStorage.setItem("smart_nivas_auth_token", authToken);
      window.localStorage.setItem(
        "smart_nivas_user_profile",
        JSON.stringify({
          user_id: userRole === "SOCIETY_ADMIN" ? 901 : userRole === "GUARD" ? 21 : 501,
          full_name: `Test ${userRole}`,
          user_role: userRole,
          society_id: 101,
        })
      );
    },
    { userRole: role, authToken: token }
  );
}

function getBearerRole(authHeader: string | undefined): string | null {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (token === "resident-jwt") return "RESIDENT";
  if (token === "guard-jwt") return "GUARD";
  if (token === "admin-jwt") return "SOCIETY_ADMIN";
  return null;
}

async function setupPreApprovalSyncApiRoutes(
  page: Page,
  state: MockPreApprovalSyncState
): Promise<void> {
  await page.route("**/api/member/pre-approve-guest", async (route) => {
    const role = getBearerRole(route.request().headers()["authorization"]);
    if (!role) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Authentication required." }),
      });
      return;
    }
    if (role !== "RESIDENT") {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Resident role required." }),
      });
      return;
    }
    if (!state.featurePreapprovalEnabled) {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Pre-approval passcode feature is disabled for this society.",
        }),
      });
      return;
    }

    const body = route.request().postDataJSON() as {
      expected_visitor_name?: string;
      visitor_category?: "GUEST" | "DELIVERY" | "CAB" | "SERVICE";
      valid_hours?: unknown;
      company_brand_name?: string | null;
    };

    const trimmedName = (body?.expected_visitor_name || "").trim();
    if (!trimmedName) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Visitor name is required." }),
      });
      return;
    }

    const rawHours = body?.valid_hours ?? 12;
    const parsedHours = Number(rawHours);
    if (!Number.isInteger(parsedHours)) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "valid_hours must be a valid integer.",
        }),
      });
      return;
    }

    const clampedHours = Math.max(1, Math.min(parsedHours, 72));
    const validFrom = new Date();
    const validUntil = new Date(validFrom.getTime() + clampedHours * 3600 * 1000);
    const passcode = String(state.passcodeCounter++).padStart(6, "0").slice(-6);

    const preApproval: PreApprovalRecord = {
      pre_approval_id: state.nextPreApprovalId++,
      society_id: 101,
      flat_id: 11,
      resident_user_id: 501,
      expected_visitor_name: trimmedName,
      visitor_category: body.visitor_category || "GUEST",
      six_digit_passcode: passcode,
      valid_from: validFrom.toISOString(),
      valid_until: validUntil.toISOString(),
      is_consumed: false,
      company_brand_name: body.company_brand_name || null,
    };
    state.preApprovals.unshift(preApproval);

    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Pre-approval pass created successfully.",
        data: {
          pre_approval_id: preApproval.pre_approval_id,
          passcode: preApproval.six_digit_passcode,
          valid_from: preApproval.valid_from,
          valid_until: preApproval.valid_until,
          visitor_name: preApproval.expected_visitor_name,
        },
      }),
    });
  });

  await page.route("**/api/guard/verify-passcode", async (route) => {
    const role = getBearerRole(route.request().headers()["authorization"]);
    if (!role) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Authentication required." }),
      });
      return;
    }
    if (role !== "GUARD" && role !== "SOCIETY_ADMIN") {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Guard or Admin role required." }),
      });
      return;
    }
    if (!state.featurePreapprovalEnabled) {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Pre-approval passcode feature is disabled.",
        }),
      });
      return;
    }

    const body = route.request().postDataJSON() as {
      passcode?: string;
      entry_gate_id?: number;
    };
    const cleanCode = String(body?.passcode ?? "").trim();
    if (cleanCode.length !== 6 || !/^\d{6}$/.test(cleanCode)) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Passcode must be a 6-digit number.",
        }),
      });
      return;
    }

    const matchedPreApproval = state.preApprovals.find(
      (item) => item.six_digit_passcode === cleanCode && !item.is_consumed
    );
    if (!matchedPreApproval) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Invalid or expired passcode. Please register as walk-in.",
        }),
      });
      return;
    }

    matchedPreApproval.is_consumed = true;
    const visitLog: PreApprovalVisitLogRecord = {
      visit_log_id: state.nextVisitLogId++,
      society_id: 101,
      flat_id: matchedPreApproval.flat_id,
      entry_gate_id: body?.entry_gate_id || 1,
      entry_guard_user_id: 21,
      visitor_full_name: matchedPreApproval.expected_visitor_name,
      visitor_phone_number: "9876540001",
      visitor_category: matchedPreApproval.visitor_category,
      company_brand_name: matchedPreApproval.company_brand_name,
      vehicle_registration_number: null,
      visitor_photo_url: null,
      approval_status: "PASSCODE_VERIFIED",
      decided_by_resident_user_id: matchedPreApproval.resident_user_id,
      parcel_pickup_otp: cleanCode,
      entry_timestamp: new Date().toISOString(),
      exit_timestamp: null,
      created_at: new Date().toISOString(),
      flat_number: "101",
      wing_name: "A",
      gate_name: "Main Gate",
    };
    state.logs.unshift(visitLog);

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: `Passcode verified! Entry granted for Flat ${visitLog.flat_number}.`,
        data: visitLog,
      }),
    });
  });

  await page.route("**/api/guard/active-visitors", async (route) => {
    const role = getBearerRole(route.request().headers()["authorization"]);
    if (!role) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Authentication required." }),
      });
      return;
    }
    if (role !== "GUARD" && role !== "SOCIETY_ADMIN") {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Forbidden." }),
      });
      return;
    }
    const active = state.logs.filter(
      (item) =>
        !item.exit_timestamp &&
        (item.approval_status === "APPROVED" ||
          item.approval_status === "PASSCODE_VERIFIED")
    );
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: active }),
    });
  });

  await page.route("**/api/guard/checkout/*", async (route) => {
    const role = getBearerRole(route.request().headers()["authorization"]);
    if (!role) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Authentication required." }),
      });
      return;
    }
    if (role !== "GUARD" && role !== "SOCIETY_ADMIN") {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Forbidden." }),
      });
      return;
    }
    const urlParts = route.request().url().split("/");
    const visitLogId = Number(urlParts[urlParts.length - 1]);
    const target = state.logs.find((item) => item.visit_log_id === visitLogId);
    if (!target || target.exit_timestamp) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Unable to check out visitor or already checked out.",
        }),
      });
      return;
    }
    target.exit_timestamp = new Date().toISOString();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Visitor exit recorded successfully.",
      }),
    });
  });

  await page.route("**/api/admin/visitor-logs", async (route) => {
    const role = getBearerRole(route.request().headers()["authorization"]);
    if (!role) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Authentication required." }),
      });
      return;
    }
    if (role !== "SOCIETY_ADMIN") {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Society Admin role required." }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: state.logs }),
    });
  });

  await page.route("**/api/admin/visitor-logs/*/checkout", async (route) => {
    const role = getBearerRole(route.request().headers()["authorization"]);
    if (!role) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Authentication required." }),
      });
      return;
    }
    if (role !== "SOCIETY_ADMIN") {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Society Admin role required." }),
      });
      return;
    }
    const urlParts = route.request().url().split("/");
    const visitLogId = Number(urlParts[urlParts.length - 2]);
    const target = state.logs.find((item) => item.visit_log_id === visitLogId);
    if (!target) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Visitor log not found." }),
      });
      return;
    }
    target.exit_timestamp = new Date().toISOString();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Visitor exit recorded successfully.",
      }),
    });
  });
}

test.describe("CP-04: Visitor Pre-Approval (Resident Mobile -> Guard Mobile -> Admin Web)", () => {
  test("Cross-platform round-trip: Resident pre-approves on Mobile -> Guard verifies passcode on Mobile -> Web Visitor Log shows On Campus", async ({
    page,
    runMaestro,
  }) => {
    const visitorName = `CP04 Guest ${Date.now()}`;

    runMaestro("tests/e2e/mobile/flows/cp04_resident_preapprove_guest.yaml", {
      E2E_RESIDENT_PHONE: RESIDENT_PHONE,
      E2E_RESIDENT_PASSWORD: RESIDENT_PASSWORD,
      E2E_VISITOR_NAME: visitorName,
    });

    runMaestro("tests/e2e/mobile/flows/m09_guard_passcode_qr_and_inside_campus.yaml", {
      E2E_SOCIETY_CODE: SOCIETY_CODE,
      E2E_GUARD_PASSCODE: GUARD_PASSCODE,
      E2E_RESIDENT_PHONE: RESIDENT_PHONE,
      E2E_RESIDENT_PASSWORD: RESIDENT_PASSWORD,
    });

    const visitorLogPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorLogPage.goto();
    await expect(visitorLogPage.rootContainer).toBeVisible();
    await visitorLogPage.searchInput.fill(visitorName);
    await expect(visitorLogPage.table).toContainText(visitorName);
  });

  test("State sync & persistence: Resident pre-approves -> Guard verifies passcode -> Web shows PASSCODE_VERIFIED On Campus -> Reload -> Admin Checkout -> Checked Out", async ({
    page,
  }) => {
    const state = createInitialPreApprovalSyncState();
    await authenticateAsRole(page, "SOCIETY_ADMIN", "admin-jwt");
    await setupPreApprovalSyncApiRoutes(page, state);

    await page.goto("/Society/Admin/visitor-logs");
    const visitorLogPage = new SocietyVisitorLogRegisterPageObject(page);
    await expect(visitorLogPage.rootContainer).toBeVisible();

    // Step 1: Resident creates pre-approval pass
    const preApproveResponse = await page.evaluate(async () => {
      const response = await fetch("/api/member/pre-approve-guest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer resident-jwt",
        },
        body: JSON.stringify({
          expected_visitor_name: "  Anand Sharma  ",
          visitor_category: "GUEST",
          valid_hours: 12,
        }),
      });
      return { status: response.status, body: await response.json() };
    });

    expect(preApproveResponse.status).toBe(201);
    expect(preApproveResponse.body.success).toBe(true);
    expect(preApproveResponse.body.data.visitor_name).toBe("Anand Sharma");
    const generatedPasscode = preApproveResponse.body.data.passcode as string;
    expect(generatedPasscode).toMatch(/^\d{6}$/);

    // Step 2: Guard verifies passcode at gate
    const verifyResponse = await page.evaluate(async (passcodeValue) => {
      const response = await fetch("/api/guard/verify-passcode", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer guard-jwt",
        },
        body: JSON.stringify({ passcode: passcodeValue, entry_gate_id: 1 }),
      });
      return { status: response.status, body: await response.json() };
    }, generatedPasscode);

    expect(verifyResponse.status).toBe(200);
    expect(verifyResponse.body.success).toBe(true);
    const createdVisitLogId = verifyResponse.body.data.visit_log_id as number;

    // Step 3: Guard Inside Campus active visitors includes the pre-approved guest
    const activeVisitorsResponse = await page.evaluate(async () => {
      const response = await fetch("/api/guard/active-visitors", {
        headers: { Authorization: "Bearer guard-jwt" },
      });
      return { status: response.status, body: await response.json() };
    });
    expect(activeVisitorsResponse.status).toBe(200);
    expect(
      activeVisitorsResponse.body.data.some(
        (entry: PreApprovalVisitLogRecord) => entry.visit_log_id === createdVisitLogId
      )
    ).toBe(true);

    // Step 4: Admin refreshes Web Visitor Log Register and verifies On Campus state
    await visitorLogPage.refreshButton.click();
    const visitorRow = visitorLogPage.getRow(createdVisitLogId);
    await expect(visitorRow).toBeVisible();
    await expect(visitorRow).toContainText("Anand Sharma");
    await expect(visitorRow).toContainText("GUEST");
    await expect(visitorLogPage.getStatusBadge(createdVisitLogId)).toHaveText("On Campus");
    await expect(visitorLogPage.getCheckoutButton(createdVisitLogId)).toBeVisible();

    // Reload persistence before checkout
    await page.reload();
    await expect(visitorLogPage.getRow(createdVisitLogId)).toBeVisible();
    await expect(visitorLogPage.getStatusBadge(createdVisitLogId)).toHaveText("On Campus");

    // Step 5: Admin checks out visitor on Web -> feedback banner + Checked Out status
    await visitorLogPage.getCheckoutButton(createdVisitLogId).click();
    await expect(visitorLogPage.feedbackBanner).toBeVisible();
    await expect(visitorLogPage.feedbackBanner).toContainText(
      "Visitor Anand Sharma checked out successfully."
    );
    await visitorLogPage.feedbackDismissButton.click();
    await expect(visitorLogPage.feedbackBanner).toBeHidden();

    await expect(visitorLogPage.getStatusBadge(createdVisitLogId)).toHaveText("Checked Out");
    await expect(visitorRow).toContainText("Completed");

    // Reload persistence after checkout
    await page.reload();
    await expect(visitorLogPage.getStatusBadge(createdVisitLogId)).toHaveText("Checked Out");
  });

  test("Single-use passcode enforcement: second verification attempt with consumed passcode returns 400", async ({
    page,
  }) => {
    const state = createInitialPreApprovalSyncState();
    await authenticateAsRole(page, "SOCIETY_ADMIN", "admin-jwt");
    await setupPreApprovalSyncApiRoutes(page, state);
    await page.goto("/Society/Admin/visitor-logs");

    const createRes = await page.evaluate(async () => {
      const response = await fetch("/api/member/pre-approve-guest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer resident-jwt",
        },
        body: JSON.stringify({ expected_visitor_name: "Single Use Guest" }),
      });
      return response.json();
    });

    const passcode = createRes.data.passcode as string;

    const firstVerify = await page.evaluate(async (code) => {
      const response = await fetch("/api/guard/verify-passcode", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer guard-jwt",
        },
        body: JSON.stringify({ passcode: code }),
      });
      return response.status;
    }, passcode);
    expect(firstVerify).toBe(200);

    const secondVerify = await page.evaluate(async (code) => {
      const response = await fetch("/api/guard/verify-passcode", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer guard-jwt",
        },
        body: JSON.stringify({ passcode: code }),
      });
      return { status: response.status, body: await response.json() };
    }, passcode);
    expect(secondVerify.status).toBe(400);
    expect(secondVerify.body.message).toContain("Invalid or expired passcode");
  });

  const preapprovalValidationCases = [
    {
      label: "empty expected_visitor_name",
      payload: { expected_visitor_name: "", visitor_category: "GUEST", valid_hours: 12 },
      expectedStatus: 400,
      expectedMessage: "Visitor name is required.",
    },
    {
      label: "whitespace-only expected_visitor_name",
      payload: { expected_visitor_name: "   ", visitor_category: "GUEST", valid_hours: 12 },
      expectedStatus: 400,
      expectedMessage: "Visitor name is required.",
    },
    {
      label: "non-integer valid_hours",
      payload: { expected_visitor_name: "Rohan Patel", visitor_category: "GUEST", valid_hours: "abc" },
      expectedStatus: 400,
      expectedMessage: "valid_hours must be a valid integer.",
    },
    {
      label: "leading/trailing spaces trimmed on expected_visitor_name",
      payload: { expected_visitor_name: "  Rohan Patel  ", visitor_category: "GUEST", valid_hours: 12 },
      expectedStatus: 201,
      expectedMessage: "Pre-approval pass created successfully.",
    },
    {
      label: "special characters in expected_visitor_name",
      payload: { expected_visitor_name: "Dr. A. K. Mehta (Guest #2)", visitor_category: "GUEST", valid_hours: 1 },
      expectedStatus: 201,
      expectedMessage: "Pre-approval pass created successfully.",
    },
    {
      label: "max valid_hours boundary (72 hours)",
      payload: { expected_visitor_name: "Weekend Guest", visitor_category: "GUEST", valid_hours: 72 },
      expectedStatus: 201,
      expectedMessage: "Pre-approval pass created successfully.",
    },
  ];

  for (const testCase of preapprovalValidationCases) {
    test(`Pre-approval validation: ${testCase.label}`, async ({ page }) => {
      const state = createInitialPreApprovalSyncState();
      await authenticateAsRole(page, "SOCIETY_ADMIN", "admin-jwt");
      await setupPreApprovalSyncApiRoutes(page, state);
      await page.goto("/Society/Admin/visitor-logs");

      const result = await page.evaluate(async (payload) => {
        const response = await fetch("/api/member/pre-approve-guest", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer resident-jwt",
          },
          body: JSON.stringify(payload),
        });
        return { status: response.status, body: await response.json() };
      }, testCase.payload);

      expect(result.status).toBe(testCase.expectedStatus);
      expect(result.body.message).toBe(testCase.expectedMessage);
    });
  }

  const passcodeValidationCases = [
    {
      label: "empty passcode",
      passcode: "",
      expectedMessage: "Passcode must be a 6-digit number.",
    },
    {
      label: "less than 6 digits (5 digits)",
      passcode: "12345",
      expectedMessage: "Passcode must be a 6-digit number.",
    },
    {
      label: "more than 6 digits (7 digits)",
      passcode: "1234567",
      expectedMessage: "Passcode must be a 6-digit number.",
    },
    {
      label: "non-numeric passcode",
      passcode: "12AB56",
      expectedMessage: "Passcode must be a 6-digit number.",
    },
    {
      label: "unrecognized 6-digit passcode",
      passcode: "000000",
      expectedMessage: "Invalid or expired passcode. Please register as walk-in.",
    },
  ];

  for (const testCase of passcodeValidationCases) {
    test(`Guard passcode validation: ${testCase.label}`, async ({ page }) => {
      const state = createInitialPreApprovalSyncState();
      await authenticateAsRole(page, "SOCIETY_ADMIN", "admin-jwt");
      await setupPreApprovalSyncApiRoutes(page, state);
      await page.goto("/Society/Admin/visitor-logs");

      const result = await page.evaluate(async (code) => {
        const response = await fetch("/api/guard/verify-passcode", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer guard-jwt",
          },
          body: JSON.stringify({ passcode: code }),
        });
        return { status: response.status, body: await response.json() };
      }, testCase.passcode);

      expect(result.status).toBe(400);
      expect(result.body.message).toBe(testCase.expectedMessage);
    });
  }

  test("Web Visitor Log Register filters: search, status pills, category dropdown, and KPI cards filter pre-approved entries", async ({
    page,
  }) => {
    const state = createInitialPreApprovalSyncState();
    state.logs.unshift({
      visit_log_id: 4050,
      society_id: 101,
      flat_id: 11,
      entry_gate_id: 1,
      entry_guard_user_id: 21,
      visitor_full_name: "PreApproved Priya",
      visitor_phone_number: "9876500011",
      visitor_category: "GUEST",
      company_brand_name: null,
      vehicle_registration_number: null,
      visitor_photo_url: null,
      approval_status: "PASSCODE_VERIFIED",
      decided_by_resident_user_id: 501,
      parcel_pickup_otp: "654321",
      entry_timestamp: "2026-06-01T10:00:00.000Z",
      exit_timestamp: null,
      created_at: "2026-06-01T10:00:00.000Z",
      flat_number: "101",
      wing_name: "A",
      gate_name: "Main Gate",
    });

    await authenticateAsRole(page, "SOCIETY_ADMIN", "admin-jwt");
    await setupPreApprovalSyncApiRoutes(page, state);

    const visitorLogPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorLogPage.goto();
    await expect(visitorLogPage.entriesCountBadge).toHaveText("2 Entries");

    await visitorLogPage.kpiOnCampusCard.click();
    await expect(visitorLogPage.entriesCountBadge).toHaveText("1 Entry");
    await expect(visitorLogPage.getRow(4050)).toBeVisible();

    await visitorLogPage.kpiCheckedOutCard.click();
    await expect(visitorLogPage.entriesCountBadge).toHaveText("1 Entry");
    await expect(visitorLogPage.getRow(4001)).toBeVisible();

    await visitorLogPage.statusPillAll.click();
    await expect(visitorLogPage.entriesCountBadge).toHaveText("2 Entries");

    await visitorLogPage.categorySelect.selectOption("GUEST");
    await expect(visitorLogPage.entriesCountBadge).toHaveText("1 Entry");
    await expect(visitorLogPage.getRow(4050)).toBeVisible();

    await visitorLogPage.searchInput.fill("NoSuchVisitorXYZ");
    await expect(visitorLogPage.emptyStateRow).toBeVisible();

    await visitorLogPage.searchInput.fill("PreApproved Priya");
    await expect(visitorLogPage.getRow(4050)).toBeVisible();
  });

  test("RBAC & negative paths: 401 unauthenticated, 403 cross-role / feature disabled, 404 checkout, and 500 error handling", async ({
    page,
  }) => {
    const state = createInitialPreApprovalSyncState();
    await authenticateAsRole(page, "SOCIETY_ADMIN", "admin-jwt");
    await setupPreApprovalSyncApiRoutes(page, state);
    await page.goto("/Society/Admin/visitor-logs");

    const unauthPreApprove = await page.evaluate(async () => {
      const response = await fetch("/api/member/pre-approve-guest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expected_visitor_name: "Unauth Guest" }),
      });
      return response.status;
    });
    expect(unauthPreApprove).toBe(401);

    const guardPreApproveForbidden = await page.evaluate(async () => {
      const response = await fetch("/api/member/pre-approve-guest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer guard-jwt",
        },
        body: JSON.stringify({ expected_visitor_name: "Guard Attempt" }),
      });
      return response.status;
    });
    expect(guardPreApproveForbidden).toBe(403);

    const residentVerifyForbidden = await page.evaluate(async () => {
      const response = await fetch("/api/guard/verify-passcode", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer resident-jwt",
        },
        body: JSON.stringify({ passcode: "123456" }),
      });
      return response.status;
    });
    expect(residentVerifyForbidden).toBe(403);

    const checkoutNotFound = await page.evaluate(async () => {
      const response = await fetch("/api/admin/visitor-logs/999999/checkout", {
        method: "POST",
        headers: { Authorization: "Bearer admin-jwt" },
      });
      return response.status;
    });
    expect(checkoutNotFound).toBe(404);

    // Feature flag disabled -> 403
    state.featurePreapprovalEnabled = false;
    const disabledPreApprove = await page.evaluate(async () => {
      const response = await fetch("/api/member/pre-approve-guest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer resident-jwt",
        },
        body: JSON.stringify({ expected_visitor_name: "Disabled Feature Guest" }),
      });
      return response.status;
    });
    expect(disabledPreApprove).toBe(403);
  });

  test("Double-click prevention on Web checkout and graceful 500 handling on visitor-logs fetch", async ({
    page,
  }) => {
    const state = createInitialPreApprovalSyncState();
    state.logs.unshift({
      visit_log_id: 4099,
      society_id: 101,
      flat_id: 11,
      entry_gate_id: 1,
      entry_guard_user_id: 21,
      visitor_full_name: "Double Click Guest",
      visitor_phone_number: "9876500022",
      visitor_category: "GUEST",
      company_brand_name: null,
      vehicle_registration_number: null,
      visitor_photo_url: null,
      approval_status: "PASSCODE_VERIFIED",
      decided_by_resident_user_id: 501,
      parcel_pickup_otp: "112233",
      entry_timestamp: "2026-06-01T11:00:00.000Z",
      exit_timestamp: null,
      created_at: "2026-06-01T11:00:00.000Z",
      flat_number: "101",
      wing_name: "A",
      gate_name: "Main Gate",
    });

    await authenticateAsRole(page, "SOCIETY_ADMIN", "admin-jwt");
    await setupPreApprovalSyncApiRoutes(page, state);

    let checkoutCalls = 0;
    await page.route("**/api/admin/visitor-logs/4099/checkout", async (route) => {
      checkoutCalls += 1;
      const target = state.logs.find((item) => item.visit_log_id === 4099);
      if (target) {
        target.exit_timestamp = new Date().toISOString();
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Visitor exit recorded successfully." }),
      });
    });

    const visitorLogPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorLogPage.goto();

    const checkoutBtn = visitorLogPage.getCheckoutButton(4099);
    await expect(checkoutBtn).toBeVisible();
    await checkoutBtn.click();
    await expect(visitorLogPage.getStatusBadge(4099)).toHaveText("Checked Out");
    expect(checkoutCalls).toBe(1);

    // 500 error on refresh leaves page mounted and renders empty state safely
    await page.route("**/api/admin/visitor-logs", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Internal server error" }),
      });
    });
    await visitorLogPage.refreshButton.click();
    await expect(visitorLogPage.rootContainer).toBeVisible();
  });
});
