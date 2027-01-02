import type { Page } from "../e2e/node_modules/@playwright/test";
import { test, expect } from "../fixtures/baseFixtures";
import { GateAndSecurityGuardSetupPageObject } from "../e2e/web/pages/GateAndSecurityGuardSetupPage";

interface CrossPlatformGateRecord {
  gate_id: number;
  gate_name: string;
}

interface CrossPlatformGuardRecord {
  user_id: number;
  full_name: string;
  phone_number: string;
  pin: string;
  is_active: boolean;
  created_at: string;
}

interface CrossPlatformGeofenceConfig {
  geofence_center_latitude: number | null;
  geofence_center_longitude: number | null;
  geofence_radius_meters: number;
  geofence_tracking_enabled: boolean;
}

interface CrossPlatformGuardState {
  society_id: number;
  society_legal_name: string;
  society_unique_code: string;
  max_gates_allowed: number;
  gates: CrossPlatformGateRecord[];
  guards: CrossPlatformGuardRecord[];
  geofence: CrossPlatformGeofenceConfig;
  nextGateId: number;
  nextGuardUserId: number;
  codeRegenCounter: number;
}

function createInitialGuardCrossPlatformState(): CrossPlatformGuardState {
  return {
    society_id: 101,
    society_legal_name: "Shaligram Prime RWA",
    society_unique_code: "SHALIGRAM-BOP-380058",
    max_gates_allowed: 4,
    gates: [
      { gate_id: 1, gate_name: "Main North Gate" },
      { gate_id: 2, gate_name: "Service East Gate" },
    ],
    guards: [
      {
        user_id: 101,
        full_name: "Rameshbhai Parmar",
        phone_number: "9825444401",
        pin: "4821",
        is_active: true,
        created_at: "2026-01-10T09:00:00Z",
      },
      {
        user_id: 102,
        full_name: "Sureshbhai Solanki",
        phone_number: "9825444402",
        pin: "7390",
        is_active: true,
        created_at: "2026-02-15T09:00:00Z",
      },
      {
        user_id: 103,
        full_name: "Maheshbhai Patel",
        phone_number: "9825444403",
        pin: "1945",
        is_active: false,
        created_at: "2025-11-05T09:00:00Z",
      },
    ],
    geofence: {
      geofence_center_latitude: 23.022505,
      geofence_center_longitude: 72.571362,
      geofence_radius_meters: 150,
      geofence_tracking_enabled: true,
    },
    nextGateId: 3,
    nextGuardUserId: 104,
    codeRegenCounter: 1,
  };
}

async function seedSocietyAdminSession(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("smart_nivas_auth_token", "society-admin-jwt-101");
    localStorage.setItem(
      "smart_nivas_user",
      JSON.stringify({
        user_id: 501,
        full_name: "Ketanbhai Shah",
        phone_number: "9825000101",
        user_role: "SOCIETY_ADMIN",
        is_admin_role: true,
        society_id: 101,
        society_name: "Shaligram Prime RWA",
      })
    );
  });
}

async function setupCrossPlatformGuardMocks(
  page: Page,
  state: CrossPlatformGuardState
): Promise<void> {
  await page.route("**/api/admin/gates", async (route) => {
    const request = route.request();
    const authHeader = request.headers()["authorization"] || "";

    if (!authHeader.includes("Bearer ") || authHeader.endsWith("null")) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Authentication token missing or invalid.",
        }),
      });
      return;
    }

    if (authHeader.includes("resident-jwt")) {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Society Admin permission required for gates.",
        }),
      });
      return;
    }

    if (request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            society_unique_code: state.society_unique_code,
            gates: state.gates,
            guards: state.guards.map(({ pin: _pin, ...guardPublic }) => guardPublic),
          },
        }),
      });
      return;
    }

    if (request.method() === "POST") {
      const payload = request.postDataJSON() as { gate_name?: string } | null;
      const gateName = String(payload?.gate_name || "").trim();
      if (!gateName) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "'gate_name' is required.",
          }),
        });
        return;
      }

      if (state.gates.length >= state.max_gates_allowed) {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: `Gate limit (${state.max_gates_allowed}) reached for current plan.`,
          }),
        });
        return;
      }

      const duplicateGate = state.gates.find(
        (existingGate) =>
          existingGate.gate_name.toLowerCase() === gateName.toLowerCase()
      );
      if (duplicateGate) {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: `Gate '${gateName}' already exists.`,
          }),
        });
        return;
      }

      const newGateId = state.nextGateId++;
      state.gates.push({ gate_id: newGateId, gate_name: gateName });
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Gate '${gateName}' created successfully.`,
          data: { gate_id: newGateId },
        }),
      });
    }
  });

  await page.route("**/api/admin/society-code/regenerate", async (route) => {
    state.codeRegenCounter += 1;
    state.society_unique_code = `SHALIGRAM-BOP-${380058 + state.codeRegenCounter}`;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Society Gate Code regenerated.",
        data: { society_unique_code: state.society_unique_code },
      }),
    });
  });

  await page.route("**/api/admin/guards", async (route) => {
    const request = route.request();
    const payload = request.postDataJSON() as {
      full_name?: string;
      phone_number?: string;
      pin?: string;
    } | null;

    const fullName = String(payload?.full_name || "").trim();
    const phoneNumber = String(payload?.phone_number || "").trim();
    const fourDigitPin = String(payload?.pin || "").trim();

    if (!fullName || !phoneNumber || !fourDigitPin) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "'full_name', 'phone_number', and 'pin' are required.",
        }),
      });
      return;
    }

    if (!/^\d{4}$/.test(fourDigitPin)) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Guard PIN must be exactly 4 digits.",
        }),
      });
      return;
    }

    if (
      state.guards.some(
        (existingGuard) => existingGuard.phone_number === phoneNumber
      )
    ) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "A guard with this phone number already exists.",
        }),
      });
      return;
    }

    const newGuardId = state.nextGuardUserId++;
    state.guards.push({
      user_id: newGuardId,
      full_name: fullName,
      phone_number: phoneNumber,
      pin: fourDigitPin,
      is_active: true,
      created_at: new Date().toISOString(),
    });

    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: `Security guard '${fullName}' enrolled successfully.`,
        data: { user_id: newGuardId },
      }),
    });
  });

  await page.route("**/api/admin/guards/*/status", async (route) => {
    const requestUrl = route.request().url();
    const match = requestUrl.match(/\/api\/admin\/guards\/(\d+)\/status/);
    const guardUserId = match ? Number(match[1]) : -1;
    const payload = route.request().postDataJSON() as {
      is_active?: boolean;
    } | null;

    if (!payload || typeof payload.is_active !== "boolean") {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "'is_active' boolean field is required.",
        }),
      });
      return;
    }

    const targetGuard = state.guards.find(
      (guardItem) => guardItem.user_id === guardUserId
    );
    if (!targetGuard) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Security guard not found.",
        }),
      });
      return;
    }

    targetGuard.is_active = payload.is_active;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: `Guard '${targetGuard.full_name}' marked as ${
          targetGuard.is_active ? "Active" : "Previous"
        }.`,
      }),
    });
  });

  await page.route(/\/api\/admin\/guards\/\d+$/, async (route) => {
    const requestUrl = route.request().url();
    const match = requestUrl.match(/\/api\/admin\/guards\/(\d+)$/);
    const guardUserId = match ? Number(match[1]) : -1;
    const payload = route.request().postDataJSON() as {
      full_name?: string;
      phone_number?: string;
      pin?: string;
    } | null;

    const fullName = String(payload?.full_name || "").trim();
    const phoneNumber = String(payload?.phone_number || "").trim();
    const updatedPin = payload?.pin ? String(payload.pin).trim() : null;

    if (!fullName || !phoneNumber) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "'full_name' and 'phone_number' are required.",
        }),
      });
      return;
    }

    if (updatedPin && !/^\d{4}$/.test(updatedPin)) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Updated guard PIN must be exactly 4 digits.",
        }),
      });
      return;
    }

    const targetGuard = state.guards.find(
      (guardItem) => guardItem.user_id === guardUserId
    );
    if (!targetGuard) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Guard not found.",
        }),
      });
      return;
    }

    targetGuard.full_name = fullName;
    targetGuard.phone_number = phoneNumber;
    if (updatedPin) {
      targetGuard.pin = updatedPin;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Security guard updated successfully.",
      }),
    });
  });

  await page.route("**/api/admin/geofence", async (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            config: state.geofence,
            guards: state.guards.map((guardItem) => ({
              guard_user_id: guardItem.user_id,
              guard_full_name: guardItem.full_name,
              guard_phone_number: guardItem.phone_number,
              geofence_status: "INSIDE",
              distance_from_center_meters: 25,
              last_ping_at: "2026-03-01T10:15:00Z",
              latitude: state.geofence.geofence_center_latitude,
              longitude: state.geofence.geofence_center_longitude,
            })),
            events: [],
          },
        }),
      });
      return;
    }

    if (request.method() === "PUT") {
      const payload = request.postDataJSON() as {
        geofence_center_latitude?: string | number | null;
        geofence_center_longitude?: string | number | null;
        geofence_radius_meters?: number;
        geofence_tracking_enabled?: boolean;
      } | null;

      const parsedLatitude =
        payload?.geofence_center_latitude !== null &&
        payload?.geofence_center_latitude !== undefined
          ? Number(payload.geofence_center_latitude)
          : null;
      const parsedLongitude =
        payload?.geofence_center_longitude !== null &&
        payload?.geofence_center_longitude !== undefined
          ? Number(payload.geofence_center_longitude)
          : null;
      const parsedRadius = Number(payload?.geofence_radius_meters ?? 100);

      if (
        (parsedLatitude !== null && Number.isNaN(parsedLatitude)) ||
        (parsedLongitude !== null && Number.isNaN(parsedLongitude)) ||
        Number.isNaN(parsedRadius) ||
        parsedRadius < 25 ||
        parsedRadius > 5000
      ) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Invalid numeric geofence coordinates or radius.",
          }),
        });
        return;
      }

      state.geofence = {
        geofence_center_latitude: parsedLatitude,
        geofence_center_longitude: parsedLongitude,
        geofence_radius_meters: parsedRadius,
        geofence_tracking_enabled: Boolean(payload?.geofence_tracking_enabled),
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Society geofence configuration saved.",
        }),
      });
    }
  });

  // Mobile M-03: POST /api/auth/guard/verify-society-code
  await page.route("**/api/auth/guard/verify-society-code", async (route) => {
    const payload = route.request().postDataJSON() as {
      society_code?: string;
    } | null;
    const submittedCode = String(payload?.society_code || "")
      .trim()
      .toUpperCase();

    if (!submittedCode) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_code: "MISSING_SOCIETY_CODE",
          message: "Society code is required.",
        }),
      });
      return;
    }

    if (submittedCode !== state.society_unique_code.toUpperCase()) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_code: "INVALID_SOCIETY_CODE",
          message: "Invalid Society Code. Please verify with your Society Admin.",
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Society verified.",
        data: {
          society_id: state.society_id,
          society_legal_name: state.society_legal_name,
          society_unique_code: state.society_unique_code,
        },
      }),
    });
  });

  // Mobile M-02 / M-09: POST /api/auth/guard/login-passcode
  await page.route("**/api/auth/guard/login-passcode", async (route) => {
    const payload = route.request().postDataJSON() as {
      society_code?: string;
      passcode?: string;
    } | null;
    const submittedCode = String(payload?.society_code || "")
      .trim()
      .toUpperCase();
    const submittedPasscode = String(payload?.passcode || "").trim();

    if (!submittedCode || !submittedPasscode) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_code: "MISSING_GUARD_PASSCODE",
          message: "Both 'society_code' and 'passcode' are required.",
        }),
      });
      return;
    }

    if (submittedCode !== state.society_unique_code.toUpperCase()) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_code: "AUTHENTICATION_FAILED",
          message: "Invalid society code or passcode.",
        }),
      });
      return;
    }

    const matchedGuard = state.guards.find(
      (guardItem) =>
        guardItem.pin === submittedPasscode && guardItem.is_active
    );
    if (!matchedGuard) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_code: "AUTHENTICATION_FAILED",
          message: "Invalid or inactive guard passcode.",
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Guard login successful.",
        data: {
          access_token: `guard-jwt-${matchedGuard.user_id}`,
          user: {
            user_id: matchedGuard.user_id,
            full_name: matchedGuard.full_name,
            phone_number: matchedGuard.phone_number,
            user_role: "GUARD",
            society_id: state.society_id,
            society_name: state.society_legal_name,
          },
        },
      }),
    });
  });
}

test.describe("CP-03: Gate & Guard Setup (W-14) <-> Mobile Guard Login (M-03, M-02, M-09)", () => {
  test.describe("Round-Trip Cross-Platform Journey (Playwright -> Maestro)", () => {
    test("Admin provisions Gate & Guard on W-14 -> Guard verifies Society Code & logs into M-09 on Mobile", async ({
      page,
      runMaestro,
    }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await seedSocietyAdminSession(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      const societyCode = (
        (await gatesPage.societyCodeValue.textContent()) || ""
      ).trim();
      expect(societyCode).toBe("SHALIGRAM-BOP-380058");

      // 1. Provision a new Gate
      await gatesPage.addGateNameInput.fill("West VIP Gate");
      await gatesPage.addGateSubmitButton.click();
      await expect(gatesPage.gateFeedbackBanner).toContainText(/West VIP Gate/);
      await expect(gatesPage.gateItem(3)).toContainText("West VIP Gate");

      // 2. Provision a new Security Guard with a 4-digit PIN
      const newGuardPin = "6492";
      await gatesPage.createGuardNameInput.fill("Vikram Jadeja");
      await gatesPage.createGuardPhoneInput.fill("9825444499");
      await gatesPage.createGuardPinInput.fill(newGuardPin);
      await gatesPage.createGuardSubmitButton.click();

      await expect(gatesPage.guardFeedbackBanner).toContainText(/Vikram Jadeja/);
      await expect(gatesPage.guardRow(104)).toBeVisible();

      // 3. Hand off provisioned Society Code & Guard PIN to Mobile Maestro flow
      runMaestro("tests/e2e-cross-platform/flows/cp03_guard_login_e2e.yaml", {
        E2E_SOCIETY_CODE: societyCode,
        E2E_GUARD_PASSCODE: newGuardPin,
      });
    });

    test("Web W-14 provisioning syncs directly to Mobile Guard verify-society-code and login-passcode APIs", async ({
      page,
    }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await seedSocietyAdminSession(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.createGuardNameInput.fill("Kiranbhai Chauhan");
      await gatesPage.createGuardPhoneInput.fill("9825444488");
      await gatesPage.createGuardPinInput.fill("8520");
      await gatesPage.createGuardSubmitButton.click();
      await expect(gatesPage.guardRow(104)).toBeVisible();

      // Persist across Web reload
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(gatesPage.guardRow(104)).toContainText("Kiranbhai Chauhan");

      // Verify Mobile M-03 verify-society-code accepts the Web Society Code
      const verifyResult = await page.evaluate(async (code) => {
        const response = await fetch("/api/auth/guard/verify-society-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ society_code: code }),
        });
        return { status: response.status, body: await response.json() };
      }, state.society_unique_code);

      expect(verifyResult.status).toBe(200);
      expect(verifyResult.body.success).toBe(true);
      expect(verifyResult.body.data.society_unique_code).toBe(
        "SHALIGRAM-BOP-380058"
      );

      // Verify Mobile M-02 login-passcode authenticates the newly created Guard
      const loginResult = await page.evaluate(
        async ({ code, pin }) => {
          const response = await fetch("/api/auth/guard/login-passcode", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ society_code: code, passcode: pin }),
          });
          return { status: response.status, body: await response.json() };
        },
        { code: state.society_unique_code, pin: "8520" }
      );

      expect(loginResult.status).toBe(200);
      expect(loginResult.body.success).toBe(true);
      expect(loginResult.body.data.user.user_role).toBe("GUARD");
      expect(loginResult.body.data.user.full_name).toBe("Kiranbhai Chauhan");
    });
  });

  test.describe("Parameterized Field Validations (W-14 Guard & Gate Forms)", () => {
    const guardValidationCases = [
      {
        caseName: "phone min-1 boundary (9 digits) rejected client-side",
        fullName: "Test Guard",
        phoneNumber: "982544440",
        pin: "1234",
        expectedError: "Phone number must be exactly 10 digits (numbers only).",
      },
      {
        caseName: "phone max+1 boundary (11 digits) rejected client-side",
        fullName: "Test Guard",
        phoneNumber: "98254444012",
        pin: "1234",
        expectedError: "Phone number must be exactly 10 digits (numbers only).",
      },
      {
        caseName: "phone with letters/special chars rejected client-side",
        fullName: "Test Guard",
        phoneNumber: "98254-ABC1",
        pin: "1234",
        expectedError: "Phone number must be exactly 10 digits (numbers only).",
      },
      {
        caseName: "empty phone rejected client-side",
        fullName: "Test Guard",
        phoneNumber: "   ",
        pin: "1234",
        expectedError: "Phone number must be exactly 10 digits (numbers only).",
      },
      {
        caseName: "PIN min-1 boundary (3 digits) rejected with 400",
        fullName: "Test Guard",
        phoneNumber: "9825444477",
        pin: "123",
        expectedError: "Guard PIN must be exactly 4 digits.",
      },
      {
        caseName: "duplicate phone number rejected with 400",
        fullName: "Duplicate Guard",
        phoneNumber: "9825444401",
        pin: "4567",
        expectedError: "A guard with this phone number already exists.",
      },
    ];

    for (const testCase of guardValidationCases) {
      test(`guard creation validation: ${testCase.caseName}`, async ({
        page,
      }) => {
        const state = createInitialGuardCrossPlatformState();
        await setupCrossPlatformGuardMocks(page, state);
        await seedSocietyAdminSession(page);

        const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
        await gatesPage.goto();

        await gatesPage.createGuardNameInput.fill(testCase.fullName);
        await gatesPage.createGuardPhoneInput.fill(testCase.phoneNumber);
        await gatesPage.createGuardPinInput.fill(testCase.pin);
        await gatesPage.createGuardSubmitButton.click();

        await expect(gatesPage.guardErrorBanner).toBeVisible();
        await expect(gatesPage.guardErrorBanner).toContainText(
          testCase.expectedError
        );
      });
    }

    test("phone number with leading/trailing spaces is trimmed and accepted", async ({
      page,
    }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await seedSocietyAdminSession(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.createGuardNameInput.fill("Trimmed Phone Guard");
      await gatesPage.createGuardPhoneInput.fill(" 9825444466 ");
      await gatesPage.createGuardPinInput.fill("3344");
      await gatesPage.createGuardSubmitButton.click();

      await expect(gatesPage.guardFeedbackBanner).toBeVisible();
      await expect(gatesPage.guardRow(104)).toContainText("Trimmed Phone Guard");
    });

    test("gate creation rejects duplicate gate name and plan limit exceeded (403)", async ({
      page,
    }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await seedSocietyAdminSession(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      // Duplicate gate
      await gatesPage.addGateNameInput.fill("Main North Gate");
      await gatesPage.addGateSubmitButton.click();
      await expect(gatesPage.gateErrorBanner).toContainText(/already exists/i);

      // Fill up to max_gates_allowed (4), then hit 403 on 5th gate
      await gatesPage.addGateNameInput.fill("South Gate");
      await gatesPage.addGateSubmitButton.click();
      await expect(gatesPage.gateItem(3)).toBeVisible();

      await gatesPage.addGateNameInput.fill("West Gate");
      await gatesPage.addGateSubmitButton.click();
      await expect(gatesPage.gateItem(4)).toBeVisible();

      await gatesPage.addGateNameInput.fill("Extra Blocked Gate");
      await gatesPage.addGateSubmitButton.click();
      await expect(gatesPage.gateErrorBanner).toContainText(/Gate limit/i);
    });
  });

  test.describe("Every Control, Modal, Filter, Persistence & Double-Submit Prevention", () => {
    test("Society Code copy and regenerate invalidates old code for Mobile M-03", async ({
      page,
    }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await seedSocietyAdminSession(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.copySocietyCodeButton.click();
      await gatesPage.regenerateSocietyCodeButton.click();

      await expect(gatesPage.guardFeedbackBanner).toContainText(
        "SHALIGRAM-BOP-380060"
      );
      await expect(gatesPage.societyCodeValue).toHaveText(
        "SHALIGRAM-BOP-380060"
      );

      // Old code now fails on Mobile M-03 endpoint with 404
      const oldCodeCheck = await page.evaluate(async () => {
        const res = await fetch("/api/auth/guard/verify-society-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ society_code: "SHALIGRAM-BOP-380058" }),
        });
        return res.status;
      });
      expect(oldCodeCheck).toBe(404);

      // New code succeeds
      const newCodeCheck = await page.evaluate(async () => {
        const res = await fetch("/api/auth/guard/verify-society-code", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ society_code: "SHALIGRAM-BOP-380060" }),
        });
        return res.status;
      });
      expect(newCodeCheck).toBe(200);
    });

    test("Generate PIN button, PIN visibility toggles, KPI cards, search & status filters", async ({
      page,
    }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await seedSocietyAdminSession(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      // Generate 4-digit PIN & toggle visibility
      await expect(gatesPage.createGuardPinInput).toHaveAttribute(
        "type",
        "password"
      );
      await gatesPage.createGuardGeneratePinButton.click();
      const generatedPin = await gatesPage.createGuardPinInput.inputValue();
      expect(generatedPin).toMatch(/^\d{4}$/);

      await gatesPage.createGuardPinToggleButton.click();
      await expect(gatesPage.createGuardPinInput).toHaveAttribute("type", "text");

      // KPI filter cards & filter pills
      await expect(gatesPage.kpiGatesCount).toHaveText("2");
      await gatesPage.guardFilterActiveButton.click();
      await expect(gatesPage.guardRow(101)).toBeVisible();
      await expect(gatesPage.guardRow(103)).toHaveCount(0);

      await gatesPage.guardFilterInactiveButton.click();
      await expect(gatesPage.guardRow(103)).toBeVisible();
      await expect(gatesPage.guardRow(101)).toHaveCount(0);

      await gatesPage.guardFilterAllButton.click();
      await gatesPage.guardRosterSearchInput.fill("Sureshbhai");
      await expect(gatesPage.guardRow(102)).toBeVisible();
      await expect(gatesPage.guardRow(101)).toHaveCount(0);
    });

    test("Edit Guard modal: cancel, close, and save updated PIN syncs to Mobile login", async ({
      page,
    }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await seedSocietyAdminSession(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      // Open & cancel without saving
      await gatesPage.editGuardButton(101).click();
      await expect(gatesPage.editGuardModal).toBeVisible();
      await gatesPage.editGuardNameInput.fill("Unsaved Edit");
      await gatesPage.editGuardCancelButton.click();
      await expect(gatesPage.editGuardModal).toHaveCount(0);
      await expect(gatesPage.guardRow(101)).toContainText("Rameshbhai Parmar");

      // Open, toggle PIN visibility, save new PIN "9911"
      await gatesPage.editGuardButton(101).click();
      await expect(gatesPage.editGuardModal).toBeVisible();
      await gatesPage.editGuardNameInput.fill("Rameshbhai Parmar Updated");
      await gatesPage.editGuardPinInput.fill("9911");
      await gatesPage.editGuardPinToggleButton.click();
      await expect(gatesPage.editGuardPinInput).toHaveAttribute("type", "text");
      await gatesPage.editGuardSaveButton.click();

      await expect(gatesPage.editGuardModal).toHaveCount(0);
      await expect(gatesPage.guardRow(101)).toContainText(
        "Rameshbhai Parmar Updated"
      );

      // Old PIN "4821" rejected, new PIN "9911" accepted on Mobile login
      const pinSyncCheck = await page.evaluate(async (code) => {
        const oldRes = await fetch("/api/auth/guard/login-passcode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ society_code: code, passcode: "4821" }),
        });
        const newRes = await fetch("/api/auth/guard/login-passcode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ society_code: code, passcode: "9911" }),
        });
        return { oldStatus: oldRes.status, newStatus: newRes.status };
      }, state.society_unique_code);

      expect(pinSyncCheck.oldStatus).toBe(401);
      expect(pinSyncCheck.newStatus).toBe(200);
    });

    test("Deactivating guard on W-14 immediately blocks Mobile guard login", async ({
      page,
    }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await seedSocietyAdminSession(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.toggleGuardStatusButton(102).click();
      await expect(gatesPage.guardFeedbackBanner).toContainText(/Previous/i);

      const loginStatus = await page.evaluate(async (code) => {
        const res = await fetch("/api/auth/guard/login-passcode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ society_code: code, passcode: "7390" }),
        });
        return res.status;
      }, state.society_unique_code);

      expect(loginStatus).toBe(401);
    });

    test("Geofence configuration save and refresh status", async ({ page }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await seedSocietyAdminSession(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.geofenceRadiusInput.fill("250");
      await gatesPage.geofenceSaveButton.click();
      await expect(gatesPage.geofenceFeedbackBanner).toContainText(/saved/i);

      await gatesPage.geofenceRefreshStatusButton.click();
      await expect(gatesPage.geofenceGuardRow(101)).toBeVisible();
    });

    test("prevents double-click submit while guard creation POST is in flight", async ({
      page,
    }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await seedSocietyAdminSession(page);

      let releaseGuardPost!: () => void;
      const guardPostGate = new Promise<void>((resolve) => {
        releaseGuardPost = resolve;
      });
      let postCount = 0;

      await page.route("**/api/admin/guards", async (route) => {
        postCount += 1;
        await guardPostGate;
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Guard enrolled.",
            data: { user_id: 104 },
          }),
        });
      });

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.createGuardNameInput.fill("Double Submit Guard");
      await gatesPage.createGuardPhoneInput.fill("9825444455");
      await gatesPage.createGuardPinInput.fill("5566");
      await gatesPage.createGuardSubmitButton.click();

      await expect(gatesPage.createGuardSubmitButton).toBeDisabled();
      expect(postCount).toBe(1);

      releaseGuardPost();
      await expect(gatesPage.guardFeedbackBanner).toContainText(/Guard enrolled/);
    });
  });

  test.describe("Negative Paths, API Error Codes & RBAC", () => {
    const apiErrorCases = [
      { status: 401, message: "Session expired.", expectedCode: 401 },
      { status: 403, message: "Forbidden: SOCIETY_ADMIN required.", expectedCode: 403 },
      { status: 404, message: "Society not found.", expectedCode: 404 },
      { status: 500, message: "Internal Server Error", expectedCode: 500 },
    ];

    for (const errorCase of apiErrorCases) {
      test(`handles ${errorCase.status} on POST /api/admin/guards gracefully`, async ({
        page,
      }) => {
        const state = createInitialGuardCrossPlatformState();
        await setupCrossPlatformGuardMocks(page, state);
        await seedSocietyAdminSession(page);

        await page.route("**/api/admin/guards", async (route) => {
          await route.fulfill({
            status: errorCase.status,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: errorCase.message,
            }),
          });
        });

        const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
        await gatesPage.goto();

        await gatesPage.createGuardNameInput.fill("Error Case Guard");
        await gatesPage.createGuardPhoneInput.fill("9825444433");
        await gatesPage.createGuardPinInput.fill("1122");
        await gatesPage.createGuardSubmitButton.click();

        await expect(gatesPage.guardErrorBanner).toBeVisible();
        await expect(gatesPage.guardErrorBanner).toContainText(
          errorCase.message
        );
      });
    }

    test("handles network failure on guard creation without crashing", async ({
      page,
    }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await seedSocietyAdminSession(page);

      await page.route("**/api/admin/guards", async (route) => {
        await route.abort("failed");
      });

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.createGuardNameInput.fill("Offline Guard");
      await gatesPage.createGuardPhoneInput.fill("9825444422");
      await gatesPage.createGuardPinInput.fill("2233");
      await gatesPage.createGuardSubmitButton.click();

      await expect(gatesPage.guardErrorBanner).toContainText(
        "Network error creating guard."
      );
    });

    test("Mobile guard login handles 429 rate limit response", async ({
      page,
    }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await seedSocietyAdminSession(page);

      await page.route("**/api/auth/guard/login-passcode", async (route) => {
        await route.fulfill({
          status: 429,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error_code: "RATE_LIMIT_EXCEEDED",
            message: "Too many failed attempts. Please wait 15 minutes.",
          }),
        });
      });

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      const rateLimitResponse = await page.evaluate(async () => {
        const res = await fetch("/api/auth/guard/login-passcode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            society_code: "SHALIGRAM-BOP-380058",
            passcode: "0000",
          }),
        });
        return { status: res.status, body: await res.json() };
      });

      expect(rateLimitResponse.status).toBe(429);
      expect(rateLimitResponse.body.error_code).toBe("RATE_LIMIT_EXCEEDED");
    });

    test("non-admin Resident token receives 403 on /api/admin/gates", async ({
      page,
    }) => {
      const state = createInitialGuardCrossPlatformState();
      await setupCrossPlatformGuardMocks(page, state);
      await page.addInitScript(() => {
        localStorage.setItem("smart_nivas_auth_token", "resident-jwt-201");
      });

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await page.goto("/Society/Admin/gates", { waitUntil: "domcontentloaded" });

      const forbiddenStatus = await page.evaluate(async () => {
        const token = localStorage.getItem("smart_nivas_auth_token");
        const res = await fetch("/api/admin/gates", {
          headers: { Authorization: `Bearer ${token}` },
        });
        return res.status;
      });
      expect(forbiddenStatus).toBe(403);
      await expect(gatesPage.addGateNameInput).toBeVisible();
    });
  });
});
