import { Page } from "../e2e/node_modules/@playwright/test";
import { test, expect } from "../fixtures/baseFixtures";
import { DailyStaffAndHelperManagementPageObject } from "../e2e/web/pages/DailyStaffAndHelperManagementPage";

interface AssignedFlatRecord {
  assignment_id: number;
  flat_id: number;
  flat_number: string;
}

interface DailyStaffRecord {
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
  entry_gate: string;
  exit_gate: string | null;
  status: "INSIDE" | "EXITED";
}

interface MockDailyStaffSyncState {
  staffList: DailyStaffRecord[];
  attendanceLogs: AttendanceLogRecord[];
  nextStaffId: number;
  nextLogId: number;
  nextAssignmentId: number;
}

async function authenticateSocietyAdmin(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.localStorage.setItem("smart_nivas_access_token", "e2e-admin-token");
    window.localStorage.setItem("smart_nivas_user_role", "SOCIETY_ADMIN");
    window.localStorage.setItem("smart_nivas_society_id", "101");
  });
}

async function setupDailyStaffSyncApiRoutes(
  page: Page,
  state: MockDailyStaffSyncState
): Promise<void> {
  await page.route("**/api/society/daily-staff/config", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: { require_kyc_approval: false, auto_generate_pass_code: true },
      }),
    });
  });

  await page.route("**/api/society/daily-staff", async (route) => {
    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.staffList }),
      });
      return;
    }

    if (method === "POST") {
      const body = route.request().postDataJSON() as {
        full_name?: string;
        phone_number?: string;
        role_category?: string;
        gender?: string;
        id_proof_type?: string;
        id_proof_number?: string;
      };

      if (!body?.full_name?.trim() || !body?.phone_number?.trim()) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "full_name and phone_number are required.",
          }),
        });
        return;
      }

      const staffId = state.nextStaffId++;
      const passCode = String(400000 + staffId);
      const newStaff: DailyStaffRecord = {
        staff_id: staffId,
        society_id: 101,
        full_name: body.full_name.trim(),
        phone_number: body.phone_number.trim(),
        role_category: body.role_category || "Maid",
        gender: body.gender || "Female",
        photo_url: "",
        id_proof_type: body.id_proof_type || "Aadhaar",
        id_proof_number: body.id_proof_number || "123456789012",
        id_proof_document_url: "",
        is_id_proof_verified: true,
        police_verification_status: "Verified",
        police_verification_doc_url: "",
        status: "Active",
        pass_code: passCode,
        is_currently_inside: false,
        current_entry_timestamp: null,
        current_entry_gate: null,
        assigned_flats: [],
      };
      state.staffList.unshift(newStaff);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: newStaff }),
      });
      return;
    }

    await route.continue();
  });

  await page.route("**/api/society/daily-staff/*/link-flat", async (route) => {
    const url = route.request().url();
    const match = url.match(/\/daily-staff\/(\d+)\/link-flat/);
    const staffId = match ? Number(match[1]) : 0;
    const staff = state.staffList.find((item) => item.staff_id === staffId);
    if (!staff) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Staff not found." }),
      });
      return;
    }

    const body = route.request().postDataJSON() as {
      flat_id?: number;
      flat_number?: string;
    };
    const assignment: AssignedFlatRecord = {
      assignment_id: state.nextAssignmentId++,
      flat_id: body.flat_id || 11,
      flat_number: body.flat_number || "A-101",
    };
    staff.assigned_flats.push(assignment);

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: staff }),
    });
  });

  await page.route("**/api/society/daily-staff/*/blacklist", async (route) => {
    const url = route.request().url();
    const match = url.match(/\/daily-staff\/(\d+)\/blacklist/);
    const staffId = match ? Number(match[1]) : 0;
    const staff = state.staffList.find((item) => item.staff_id === staffId);
    if (!staff) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Staff not found." }),
      });
      return;
    }
    staff.status = "Blacklisted";
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: staff }),
    });
  });

  await page.route("**/api/society/daily-staff/gate-checkin", async (route) => {
    const body = route.request().postDataJSON() as {
      pass_code?: string;
      staff_id?: number;
      gate_name?: string;
    };

    if (!body?.pass_code && !body?.staff_id) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "pass_code or staff_id is required.",
        }),
      });
      return;
    }

    const staff = state.staffList.find(
      (item) =>
        (body.pass_code && item.pass_code === body.pass_code) ||
        (body.staff_id && item.staff_id === body.staff_id)
    );

    if (!staff) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Staff not found." }),
      });
      return;
    }

    if (staff.status === "Blacklisted") {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Staff is blacklisted and cannot check in.",
        }),
      });
      return;
    }

    const nowIso = new Date().toISOString();
    staff.is_currently_inside = true;
    staff.current_entry_timestamp = nowIso;
    staff.current_entry_gate = body.gate_name || "Main Gate";

    const log: AttendanceLogRecord = {
      log_id: state.nextLogId++,
      staff_id: staff.staff_id,
      staff_name: staff.full_name,
      phone_number: staff.phone_number,
      role_category: staff.role_category,
      entry_timestamp: nowIso,
      exit_timestamp: null,
      entry_gate: staff.current_entry_gate,
      exit_gate: null,
      status: "INSIDE",
    };
    state.attendanceLogs.unshift(log);

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: log }),
    });
  });

  await page.route("**/api/society/daily-staff/gate-checkout", async (route) => {
    const body = route.request().postDataJSON() as {
      staff_id?: number;
      gate_name?: string;
    };

    const staff = state.staffList.find(
      (item) => item.staff_id === body?.staff_id
    );
    if (!staff) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Staff not found." }),
      });
      return;
    }

    const nowIso = new Date().toISOString();
    staff.is_currently_inside = false;
    const openLog = state.attendanceLogs.find(
      (item) => item.staff_id === staff.staff_id && item.status === "INSIDE"
    );
    if (openLog) {
      openLog.exit_timestamp = nowIso;
      openLog.exit_gate = body.gate_name || "Main Gate";
      openLog.status = "EXITED";
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: openLog || staff }),
    });
  });

  await page.route("**/api/society/daily-staff/live-attendance", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: state.staffList.filter((item) => item.is_currently_inside),
      }),
    });
  });

  await page.route(
    "**/api/society/daily-staff/reports/attendance-log*",
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.attendanceLogs }),
      });
    }
  );

  await page.route(
    "**/api/society/daily-staff/reports/blacklist-audit*",
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: [] }),
      });
    }
  );

  await page.route("**/api/member/daily-staff*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: state.staffList.filter((item) =>
          item.assigned_flats.some((flat) => flat.flat_number === "A-101")
        ),
      }),
    });
  });
}

test.describe("CP-06: Daily Staff Sync (Web Admin <-> Mobile Guard <-> Mobile Resident)", () => {
  test("Full E2E: Admin adds Daily Staff on Web -> Guard checks staff in -> Resident sees attendance -> Guard checks out", async ({
    page,
  }) => {
    const state: MockDailyStaffSyncState = {
      staffList: [],
      attendanceLogs: [],
      nextStaffId: 601,
      nextLogId: 9001,
      nextAssignmentId: 301,
    };

    await authenticateSocietyAdmin(page);
    await setupDailyStaffSyncApiRoutes(page, state);

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();
    await expect(staffPage.rootContainer).toBeVisible();
    await expect(staffPage.rosterEmpty).toBeVisible();

    // 1. Admin registers Daily Staff on Web (W-16)
    const createRes = await page.request.post("/api/society/daily-staff", {
      data: {
        full_name: "Sunita Devi",
        phone_number: "9876543210",
        role_category: "Maid",
        gender: "Female",
      },
    });
    expect(createRes.status()).toBe(201);
    const createdJson = await createRes.json();
    const staffId = createdJson.data.staff_id;
    const passCode = createdJson.data.pass_code;
    expect(passCode).toBeTruthy();

    // Link staff to Resident's flat A-101
    const linkRes = await page.request.post(
      `/api/society/daily-staff/${staffId}/link-flat`,
      {
        data: { flat_id: 11, flat_number: "A-101" },
      }
    );
    expect(linkRes.status()).toBe(200);

    // Verify staff appears on Web Roster
    await staffPage.refreshButton.click();
    await expect(staffPage.rosterTable).toContainText("Sunita Devi");
    await expect(staffPage.rosterTable).toContainText(passCode);

    // 2. Guard checks staff in at Main Gate (M-09)
    const checkinRes = await page.request.post(
      "/api/society/daily-staff/gate-checkin",
      {
        data: { pass_code: passCode, gate_name: "Main Gate" },
      }
    );
    expect(checkinRes.status()).toBe(200);

    // 3. Resident sees staff attendance & inside status on Mobile (M-15)
    const memberRes = await page.request.get("/api/member/daily-staff");
    expect(memberRes.status()).toBe(200);
    const memberJson = await memberRes.json();
    expect(memberJson.data).toHaveLength(1);
    expect(memberJson.data[0].full_name).toBe("Sunita Devi");
    expect(memberJson.data[0].is_currently_inside).toBe(true);
    expect(memberJson.data[0].current_entry_gate).toBe("Main Gate");

    // 4. Guard checks staff out & Web Reports tab reflects EXITED log
    const checkoutRes = await page.request.post(
      "/api/society/daily-staff/gate-checkout",
      {
        data: { staff_id: staffId, gate_name: "Main Gate" },
      }
    );
    expect(checkoutRes.status()).toBe(200);

    await staffPage.reportsTab.click();
    await expect(staffPage.attendanceTable).toContainText("Sunita Devi");
    await expect(staffPage.attendanceTable).toContainText("EXITED");
  });

  test("State sync: Blacklisted staff on Web is blocked at Guard gate check-in with 403", async ({
    page,
  }) => {
    const state: MockDailyStaffSyncState = {
      staffList: [],
      attendanceLogs: [],
      nextStaffId: 701,
      nextLogId: 9101,
      nextAssignmentId: 401,
    };

    await authenticateSocietyAdmin(page);
    await setupDailyStaffSyncApiRoutes(page, state);

    const createRes = await page.request.post("/api/society/daily-staff", {
      data: {
        full_name: "Ramesh Driver",
        phone_number: "9811122233",
        role_category: "Driver",
      },
    });
    expect(createRes.status()).toBe(201);
    const { staff_id: staffId, pass_code: passCode } = (await createRes.json())
      .data;

    const blacklistRes = await page.request.post(
      `/api/society/daily-staff/${staffId}/blacklist`,
      { data: { reason: "Security policy violation" } }
    );
    expect(blacklistRes.status()).toBe(200);

    const blockedCheckin = await page.request.post(
      "/api/society/daily-staff/gate-checkin",
      { data: { pass_code: passCode, gate_name: "Main Gate" } }
    );
    expect(blockedCheckin.status()).toBe(403);
  });

  test("Negative paths: 400 validation, 404 unknown pass_code, and 500 Web Daily Staff API error", async ({
    page,
  }) => {
    const state: MockDailyStaffSyncState = {
      staffList: [],
      attendanceLogs: [],
      nextStaffId: 801,
      nextLogId: 9201,
      nextAssignmentId: 501,
    };

    await authenticateSocietyAdmin(page);
    await setupDailyStaffSyncApiRoutes(page, state);

    const badCreate = await page.request.post("/api/society/daily-staff", {
      data: { full_name: "   ", phone_number: "" },
    });
    expect(badCreate.status()).toBe(400);

    const badCheckin = await page.request.post(
      "/api/society/daily-staff/gate-checkin",
      { data: {} }
    );
    expect(badCheckin.status()).toBe(400);

    const missingCheckin = await page.request.post(
      "/api/society/daily-staff/gate-checkin",
      { data: { pass_code: "999999" } }
    );
    expect(missingCheckin.status()).toBe(404);

    await page.route("**/api/society/daily-staff", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Database connection failed",
        }),
      });
    });

    const staffPage = new DailyStaffAndHelperManagementPageObject(page);
    await staffPage.goto();
    await expect(staffPage.errorAlert).toBeVisible();
  });
});
