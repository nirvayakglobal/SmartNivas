import { Page } from "../e2e/node_modules/@playwright/test";
import { test, expect } from "../fixtures/baseFixtures";
import { SocietyVisitorLogRegisterPageObject } from "../e2e/web/pages/SocietyVisitorLogRegisterPage";

interface WalkinVisitorLogRecord {
  visit_log_id: number;
  society_id: number;
  flat_id: number;
  entry_gate_id: number | null;
  entry_guard_user_id: number | null;
  visitor_full_name: string;
  visitor_phone_number: string;
  visitor_category: "DELIVERY" | "GUEST" | "CAB" | "SERVICE";
  company_brand_name: string | null;
  vehicle_registration_number: string | null;
  visitor_photo_url: string | null;
  approval_status: "PENDING" | "APPROVED" | "DENIED" | "LEAVE_AT_GATE";
  decided_by_resident_user_id: number | null;
  parcel_pickup_otp: string | null;
  entry_timestamp: string | null;
  exit_timestamp: string | null;
  created_at: string;
  flat_number: string;
  wing_name: string;
  gate_name: string | null;
}

interface MockWalkinSyncState {
  logs: WalkinVisitorLogRecord[];
  nextVisitLogId: number;
}

const SOCIETY_CODE = process.env.E2E_SOCIETY_CODE || "SN-DEMO-01";
const GUARD_PASSCODE = process.env.E2E_GUARD_PASSCODE || "123456";
const RESIDENT_PHONE = process.env.E2E_RESIDENT_PHONE || "9876500101";
const RESIDENT_PASSWORD = process.env.E2E_RESIDENT_PASSWORD || "Pass@123";
const TARGET_FLAT = process.env.E2E_TARGET_FLAT || "101";

async function authenticateSocietyAdmin(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.localStorage.setItem("smart_nivas_access_token", "e2e-admin-token");
    window.localStorage.setItem("smart_nivas_user_role", "SOCIETY_ADMIN");
    window.localStorage.setItem("smart_nivas_society_id", "101");
  });
}

async function setupWalkinSyncApiRoutes(
  page: Page,
  state: MockWalkinSyncState
): Promise<void> {
  await page.route("**/api/guard/walkin-entry", async (route) => {
    const body = route.request().postDataJSON() as {
      flat_id?: number;
      visitor_full_name?: string;
      visitor_phone_number?: string;
      visitor_category?: "DELIVERY" | "GUEST" | "CAB" | "SERVICE";
      vehicle_registration_number?: string | null;
      company_brand_name?: string | null;
    };

    if (!body?.flat_id || !body?.visitor_full_name?.trim()) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "flat_id and visitor_full_name are required.",
        }),
      });
      return;
    }

    const newLog: WalkinVisitorLogRecord = {
      visit_log_id: state.nextVisitLogId++,
      society_id: 101,
      flat_id: body.flat_id,
      entry_gate_id: 1,
      entry_guard_user_id: 21,
      visitor_full_name: body.visitor_full_name.trim(),
      visitor_phone_number: body.visitor_phone_number || "9876543210",
      visitor_category: body.visitor_category || "GUEST",
      company_brand_name: body.company_brand_name || null,
      vehicle_registration_number: body.vehicle_registration_number || null,
      visitor_photo_url: null,
      approval_status: "PENDING",
      decided_by_resident_user_id: null,
      parcel_pickup_otp: null,
      entry_timestamp: null,
      exit_timestamp: null,
      created_at: new Date().toISOString(),
      flat_number: TARGET_FLAT,
      wing_name: "A",
      gate_name: "North Main Gate",
    };

    state.logs.unshift(newLog);
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: newLog }),
    });
  });

  await page.route("**/api/member/pending-visitors", async (route) => {
    const pending = state.logs.filter((log) => log.approval_status === "PENDING");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: pending }),
    });
  });

  await page.route("**/api/member/decide-visitor", async (route) => {
    const body = route.request().postDataJSON() as {
      visit_log_id?: number;
      decision?: string;
    };

    if (!body?.visit_log_id || !body?.decision) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "visit_log_id and decision are required.",
        }),
      });
      return;
    }

    const target = state.logs.find(
      (log) => log.visit_log_id === body.visit_log_id
    );
    if (!target) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Visitor log not found.",
        }),
      });
      return;
    }

    const normalizedDecision = body.decision.toUpperCase().trim() as
      | "APPROVED"
      | "DENIED"
      | "LEAVE_AT_GATE";
    target.approval_status = normalizedDecision;
    target.decided_by_resident_user_id = 501;
    if (normalizedDecision === "APPROVED") {
      target.entry_timestamp = new Date().toISOString();
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: `Visitor ${normalizedDecision}`,
      }),
    });
  });

  await page.route("**/api/society/visitor-logs*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: state.logs }),
    });
  });

  await page.route("**/api/guard/checkout/*", async (route) => {
    const urlParts = route.request().url().split("/");
    const visitLogId = Number(urlParts[urlParts.length - 1]);
    const target = state.logs.find((log) => log.visit_log_id === visitLogId);
    if (!target) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Not found" }),
      });
      return;
    }
    target.exit_timestamp = new Date().toISOString();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: target }),
    });
  });
}

test.describe("CP-05: Walk-In Visitor Approval (Guard Mobile -> Resident Mobile -> Admin Web)", () => {
  test("Cross-platform round-trip: Guard logs walk-in -> Resident approves -> Web Visitor Log shows APPROVED", async ({
    page,
    runMaestro,
  }) => {
    const visitorName = `WalkIn Approve ${Date.now()}`;
    const visitorPhone = "9876511122";
    const visitorVehicle = "GJ01CP0501";

    runMaestro("tests/e2e/mobile/flows/cp05_guard_log_walkin_visitor.yaml", {
      E2E_SOCIETY_CODE: SOCIETY_CODE,
      E2E_GUARD_PASSCODE: GUARD_PASSCODE,
      E2E_TARGET_FLAT: TARGET_FLAT,
      E2E_VISITOR_NAME: visitorName,
      E2E_VISITOR_PHONE: visitorPhone,
      E2E_VISITOR_VEHICLE: visitorVehicle,
    });

    runMaestro("tests/e2e/mobile/flows/cp05_resident_approve_walkin.yaml", {
      E2E_RESIDENT_PHONE: RESIDENT_PHONE,
      E2E_RESIDENT_PASSWORD: RESIDENT_PASSWORD,
      E2E_VISITOR_NAME: visitorName,
    });

    const visitorLogPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorLogPage.goto();
    await expect(visitorLogPage.rootContainer).toBeVisible();
    await visitorLogPage.searchInput.fill(visitorName);
    await expect(visitorLogPage.table).toContainText(visitorName);
    await expect(visitorLogPage.table).toContainText("APPROVED");
  });

  test("Cross-platform round-trip: Guard logs walk-in -> Resident denies -> Web Visitor Log shows DENIED", async ({
    page,
    runMaestro,
  }) => {
    const visitorName = `WalkIn Deny ${Date.now()}`;
    const visitorPhone = "9876511133";
    const visitorVehicle = "GJ01CP0502";

    runMaestro("tests/e2e/mobile/flows/cp05_guard_log_walkin_visitor.yaml", {
      E2E_SOCIETY_CODE: SOCIETY_CODE,
      E2E_GUARD_PASSCODE: GUARD_PASSCODE,
      E2E_TARGET_FLAT: TARGET_FLAT,
      E2E_VISITOR_NAME: visitorName,
      E2E_VISITOR_PHONE: visitorPhone,
      E2E_VISITOR_VEHICLE: visitorVehicle,
    });

    runMaestro("tests/e2e/mobile/flows/cp05_resident_deny_walkin.yaml", {
      E2E_RESIDENT_PHONE: RESIDENT_PHONE,
      E2E_RESIDENT_PASSWORD: RESIDENT_PASSWORD,
      E2E_VISITOR_NAME: visitorName,
    });

    const visitorLogPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorLogPage.goto();
    await expect(visitorLogPage.rootContainer).toBeVisible();
    await visitorLogPage.searchInput.fill(visitorName);
    await expect(visitorLogPage.table).toContainText(visitorName);
    await expect(visitorLogPage.table).toContainText("DENIED");
  });

  test("State sync: Guard walk-in entry -> Resident APPROVED / DENIED / LEAVE_AT_GATE -> Web Register & Checkout", async ({
    page,
  }) => {
    const state: MockWalkinSyncState = { logs: [], nextVisitLogId: 7001 };
    await authenticateSocietyAdmin(page);
    await setupWalkinSyncApiRoutes(page, state);

    const visitorLogPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorLogPage.goto();
    await expect(visitorLogPage.emptyStateRow).toBeVisible();

    // 1. Guard logs 3 walk-in visitors
    const createRes1 = await page.request.post("/api/guard/walkin-entry", {
      data: {
        flat_id: 11,
        visitor_full_name: "Arjun Mehta",
        visitor_phone_number: "9876500111",
        visitor_category: "GUEST",
        vehicle_registration_number: "GJ01AA1001",
      },
    });
    expect(createRes1.status()).toBe(201);

    const createRes2 = await page.request.post("/api/guard/walkin-entry", {
      data: {
        flat_id: 11,
        visitor_full_name: "Unknown Solicitor",
        visitor_phone_number: "9876500222",
        visitor_category: "SERVICE",
      },
    });
    expect(createRes2.status()).toBe(201);

    const createRes3 = await page.request.post("/api/guard/walkin-entry", {
      data: {
        flat_id: 11,
        visitor_full_name: "Flipkart Courier",
        visitor_phone_number: "9876500333",
        visitor_category: "DELIVERY",
        company_brand_name: "Flipkart",
      },
    });
    expect(createRes3.status()).toBe(201);

    // 2. Resident sees 3 pending visitors and decides each
    const pendingRes = await page.request.get("/api/member/pending-visitors");
    expect(pendingRes.status()).toBe(200);
    const pendingJson = await pendingRes.json();
    expect(pendingJson.data).toHaveLength(3);

    await page.request.post("/api/member/decide-visitor", {
      data: { visit_log_id: 7001, decision: "APPROVED" },
    });
    await page.request.post("/api/member/decide-visitor", {
      data: { visit_log_id: 7002, decision: "DENIED" },
    });
    await page.request.post("/api/member/decide-visitor", {
      data: { visit_log_id: 7003, decision: "LEAVE_AT_GATE" },
    });

    // 3. Web Visitor Log Register reflects all 3 synced statuses
    await visitorLogPage.refreshButton.click();
    await expect(visitorLogPage.getRow(7001)).toBeVisible();
    await expect(visitorLogPage.getStatusBadge(7001)).toContainText("APPROVED");
    await expect(visitorLogPage.getStatusBadge(7002)).toContainText("DENIED");
    await expect(visitorLogPage.getStatusBadge(7003)).toContainText(
      "LEAVE_AT_GATE"
    );

    // 4. Filter by On Campus & Checkout approved visitor
    await visitorLogPage.statusPillOnCampus.click();
    await expect(visitorLogPage.getRow(7001)).toBeVisible();
    await expect(visitorLogPage.getRow(7002)).toBeHidden();
    await visitorLogPage.getCheckoutButton(7001).click();
    await expect(visitorLogPage.getRow(7001)).toBeHidden();
  });

  test("Negative paths: 400 validation, 404 missing visit_log_id, and 500 Web Visitor Log error", async ({
    page,
  }) => {
    const state: MockWalkinSyncState = { logs: [], nextVisitLogId: 8001 };
    await authenticateSocietyAdmin(page);
    await setupWalkinSyncApiRoutes(page, state);

    const badWalkin = await page.request.post("/api/guard/walkin-entry", {
      data: { flat_id: 11, visitor_full_name: "   " },
    });
    expect(badWalkin.status()).toBe(400);

    const badDecision = await page.request.post("/api/member/decide-visitor", {
      data: { visit_log_id: 8001 },
    });
    expect(badDecision.status()).toBe(400);

    const missingDecision = await page.request.post(
      "/api/member/decide-visitor",
      {
        data: { visit_log_id: 99999, decision: "APPROVED" },
      }
    );
    expect(missingDecision.status()).toBe(404);

    await page.route("**/api/society/visitor-logs*", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Database connection failed",
        }),
      });
    });

    const visitorLogPage = new SocietyVisitorLogRegisterPageObject(page);
    await visitorLogPage.goto();
    await expect(visitorLogPage.feedbackBanner).toBeVisible();
  });
});
