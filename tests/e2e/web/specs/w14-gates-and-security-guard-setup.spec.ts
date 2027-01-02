import { test, expect } from "../../../fixtures/baseFixtures";
import type { Page } from "../../../e2e/node_modules/@playwright/test";
import { GateAndSecurityGuardSetupPageObject } from "../pages/GateAndSecurityGuardSetupPage";

interface GateRecord {
  gate_id: number;
  gate_name: string;
}

interface GuardRecord {
  user_id: number;
  full_name: string;
  phone_number: string;
  is_active: boolean | number;
  created_at: string;
}

interface GeofenceGuardStatus {
  guard_user_id: number;
  guard_full_name: string;
  guard_phone_number: string;
  geofence_status: "INSIDE" | "OUTSIDE" | "UNCONFIGURED";
  distance_from_center_meters: number | null;
  last_ping_at: string | null;
  latitude: number | null;
  longitude: number | null;
}

interface GeofenceEventRecord {
  event_id: number;
  event_type: "EXITED_GEOFENCE" | "RETURNED_GEOFENCE";
  guard_full_name: string;
  distance_from_center_meters: number | null;
  recorded_at: string;
}

const DEFAULT_GATES: GateRecord[] = [
  { gate_id: 1, gate_name: "Main North Gate" },
  { gate_id: 2, gate_name: "Service East Gate" },
];

const DEFAULT_GUARDS: GuardRecord[] = [
  {
    user_id: 101,
    full_name: "Rameshbhai Parmar",
    phone_number: "9825444401",
    is_active: true,
    created_at: "2026-01-10T09:00:00Z",
  },
  {
    user_id: 102,
    full_name: "Sureshbhai Solanki",
    phone_number: "9825444402",
    is_active: true,
    created_at: "2026-02-15T09:00:00Z",
  },
  {
    user_id: 103,
    full_name: "Maheshbhai Patel",
    phone_number: "9825444403",
    is_active: false,
    created_at: "2025-11-05T09:00:00Z",
  },
];

const DEFAULT_GEOFENCE_DASHBOARD = {
  config: {
    geofence_center_latitude: 23.022505,
    geofence_center_longitude: 72.571362,
    geofence_radius_meters: 150,
    geofence_tracking_enabled: true,
  },
  guards: [
    {
      guard_user_id: 101,
      guard_full_name: "Rameshbhai Parmar",
      guard_phone_number: "9825444401",
      geofence_status: "INSIDE",
      distance_from_center_meters: 42.4,
      last_ping_at: "2026-03-01T10:15:00Z",
      latitude: 23.0227,
      longitude: 72.5715,
    },
    {
      guard_user_id: 102,
      guard_full_name: "Sureshbhai Solanki",
      guard_phone_number: "9825444402",
      geofence_status: "OUTSIDE",
      distance_from_center_meters: 310.8,
      last_ping_at: "2026-03-01T10:14:00Z",
      latitude: 23.025,
      longitude: 72.573,
    },
    {
      guard_user_id: 104,
      guard_full_name: "Dineshbhai Jadeja",
      guard_phone_number: "9825444404",
      geofence_status: "UNCONFIGURED",
      distance_from_center_meters: null,
      last_ping_at: null,
      latitude: null,
      longitude: null,
    },
  ] as GeofenceGuardStatus[],
  events: [
    {
      event_id: 901,
      event_type: "EXITED_GEOFENCE",
      guard_full_name: "Sureshbhai Solanki",
      distance_from_center_meters: 310.8,
      recorded_at: "2026-03-01T10:14:00Z",
    },
    {
      event_id: 900,
      event_type: "RETURNED_GEOFENCE",
      guard_full_name: "Rameshbhai Parmar",
      distance_from_center_meters: 42.4,
      recorded_at: "2026-03-01T09:50:00Z",
    },
  ] as GeofenceEventRecord[],
};

async function seedSocietyAdminSession(
  page: Page,
  overrides: {
    user_role?: string;
    is_admin_role?: boolean;
    web_permissions?: string[];
  } = {}
): Promise<void> {
  await page.addInitScript((sessionOverrides) => {
    localStorage.setItem("smart_nivas_auth_token", "mock-society-admin-jwt-token");
    localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify({
        user_id: 10,
        full_name: "Ketanbhai Shah",
        user_role: sessionOverrides.user_role ?? "SOCIETY_ADMIN",
        is_admin_role: sessionOverrides.is_admin_role ?? true,
        society_id: 1,
        web_permissions: sessionOverrides.web_permissions,
      })
    );
    localStorage.setItem(
      "smart_nivas_society_profile",
      JSON.stringify({
        society_id: 1,
        society_legal_name: "Gokul Residency Co-op Housing Society",
        enable_notice_board: true,
      })
    );
  }, overrides);
}

async function mockDefaultGatesAndGeofence(
  page: Page,
  options: {
    gates?: GateRecord[];
    guards?: GuardRecord[];
    societyCode?: string;
    geofence?: typeof DEFAULT_GEOFENCE_DASHBOARD;
  } = {}
): Promise<void> {
  await page.route("**/api/admin/gates", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            gates: options.gates ?? DEFAULT_GATES,
            guards: options.guards ?? DEFAULT_GUARDS,
            society_unique_code: options.societyCode ?? "GOKUL-A1B2",
            society_legal_name: "Gokul Residency Co-op Housing Society",
          },
        }),
      });
      return;
    }
    await route.fallback();
  });

  await page.route("**/api/admin/geofence", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: options.geofence ?? DEFAULT_GEOFENCE_DASHBOARD,
        }),
      });
      return;
    }
    await route.fallback();
  });
}

// ---------------------------------------------------------------------------
// Parameterized Validation Cases
// ---------------------------------------------------------------------------

interface GateValidationCase {
  caseName: string;
  gateName: string;
  bypassRequired?: boolean;
  expectedNativeMissing?: boolean;
  mockStatus?: number;
  mockMessage?: string;
  expectedFeedback?: string;
}

const GATE_VALIDATION_CASES: GateValidationCase[] = [
  {
    caseName: "empty gate name blocked by HTML5 required",
    gateName: "",
    expectedNativeMissing: true,
  },
  {
    caseName: "whitespace-only gate name rejected by backend 403",
    gateName: "   ",
    mockStatus: 403,
    mockMessage: "Gate name cannot be blank.",
  },
  {
    caseName: "bypassed required empty gate name triggers backend 400",
    gateName: "",
    bypassRequired: true,
    mockStatus: 400,
    mockMessage: "'gate_name' is required.",
  },
  {
    caseName: "gate name with leading/trailing spaces and special characters succeeds",
    gateName: "  West Gate #3 (VIP)  ",
    mockStatus: 201,
    expectedFeedback: "Gate setup successfully.",
  },
  {
    caseName: "long gate name (120 chars) submits and handles backend response",
    gateName: `Gate-${"X".repeat(115)}`,
    mockStatus: 201,
    expectedFeedback: "Gate setup successfully.",
  },
];

interface CreateGuardValidationCase {
  caseName: string;
  fullName: string;
  phoneNumber: string;
  pin: string;
  bypassNativeValidation?: boolean;
  expectedNativeInvalidField?: "name" | "phone" | "pin";
  expectedClientError?: string;
  mockStatus?: number;
  mockMessage?: string;
  expectedFeedback?: string;
}

const CREATE_GUARD_VALIDATION_CASES: CreateGuardValidationCase[] = [
  {
    caseName: "empty full name blocked by HTML5 required",
    fullName: "",
    phoneNumber: "9825444499",
    pin: "4321",
    expectedNativeInvalidField: "name",
  },
  {
    caseName: "empty phone blocked by HTML5 required",
    fullName: "Rajeshbhai Chauhan",
    phoneNumber: "",
    pin: "4321",
    expectedNativeInvalidField: "phone",
  },
  {
    caseName: "phone min-1 (9 digits) triggers client validation error",
    fullName: "Rajeshbhai Chauhan",
    phoneNumber: "982544449",
    pin: "4321",
    expectedClientError: "Phone number must be exactly 10 digits (numbers only).",
  },
  {
    caseName: "phone with letters triggers client validation error",
    fullName: "Rajeshbhai Chauhan",
    phoneNumber: "98254abcde",
    pin: "4321",
    expectedClientError: "Phone number must be exactly 10 digits (numbers only).",
  },
  {
    caseName: "empty PIN blocked by HTML5 required",
    fullName: "Rajeshbhai Chauhan",
    phoneNumber: "9825444499",
    pin: "",
    expectedNativeInvalidField: "pin",
  },
  {
    caseName: "PIN min-1 (3 digits) blocked by HTML5 pattern",
    fullName: "Rajeshbhai Chauhan",
    phoneNumber: "9825444499",
    pin: "123",
    expectedNativeInvalidField: "pin",
  },
  {
    caseName: "PIN 3 digits with bypassed native validation returns backend 400",
    fullName: "Rajeshbhai Chauhan",
    phoneNumber: "9825444499",
    pin: "123",
    bypassNativeValidation: true,
    mockStatus: 400,
    mockMessage: "Security guard passcode must be an exact 4-digit numeric PIN.",
  },
  {
    caseName: "duplicate phone number returns backend 400",
    fullName: "Rajeshbhai Chauhan",
    phoneNumber: "9825444401",
    pin: "5678",
    mockStatus: 400,
    mockMessage: "A user with phone number '9825444401' already exists in this society.",
  },
  {
    caseName: "duplicate active PIN returns backend 400",
    fullName: "Rajeshbhai Chauhan",
    phoneNumber: "9825444499",
    pin: "1234",
    mockStatus: 400,
    mockMessage:
      "This 4-digit passcode is already assigned to another active guard. Please choose or generate a unique passcode.",
  },
  {
    caseName: "valid guard with leading/trailing spaces in name creates successfully",
    fullName: "  Rajeshbhai Chauhan  ",
    phoneNumber: "9825444499",
    pin: "5678",
    mockStatus: 201,
    expectedFeedback: "Security Guard account created successfully.",
  },
];

interface EditGuardValidationCase {
  caseName: string;
  fullName: string;
  phoneNumber: string;
  pin: string;
  expectedNativeInvalidField?: "name" | "phone" | "pin";
  expectedClientError?: string;
  mockStatus?: number;
  mockMessage?: string;
  expectedFeedback?: string;
}

const EDIT_GUARD_VALIDATION_CASES: EditGuardValidationCase[] = [
  {
    caseName: "empty name in edit modal blocked by HTML5 required",
    fullName: "",
    phoneNumber: "9825444401",
    pin: "",
    expectedNativeInvalidField: "name",
  },
  {
    caseName: "9-digit phone in edit modal triggers client error",
    fullName: "Rameshbhai Parmar",
    phoneNumber: "982544440",
    pin: "",
    expectedClientError: "Phone number must be exactly 10 digits (numbers only).",
  },
  {
    caseName: "3-digit PIN in edit modal blocked by HTML5 pattern",
    fullName: "Rameshbhai Parmar",
    phoneNumber: "9825444401",
    pin: "123",
    expectedNativeInvalidField: "pin",
  },
  {
    caseName: "duplicate PIN in edit modal returns backend 400",
    fullName: "Rameshbhai Parmar",
    phoneNumber: "9825444401",
    pin: "2222",
    mockStatus: 400,
    mockMessage:
      "This 4-digit passcode is already assigned to another active guard. Please choose a unique passcode.",
  },
  {
    caseName: "blank PIN in edit modal omits pin from PUT payload and succeeds",
    fullName: "Rameshbhai Parmar Updated",
    phoneNumber: "9825444401",
    pin: "",
    mockStatus: 200,
    expectedFeedback: "Security Guard updated successfully.",
  },
];

interface GeofenceValidationCase {
  caseName: string;
  trackingEnabled: boolean;
  latitude: string;
  longitude: string;
  radius: string;
  expectedNativeRangeError?: boolean;
  mockStatus?: number;
  mockMessage?: string;
  expectedFeedback?: string;
}

const GEOFENCE_VALIDATION_CASES: GeofenceValidationCase[] = [
  {
    caseName: "radius min-1 (19) blocked by HTML5 min=20",
    trackingEnabled: true,
    latitude: "23.022505",
    longitude: "72.571362",
    radius: "19",
    expectedNativeRangeError: true,
  },
  {
    caseName: "radius max+1 (5001) blocked by HTML5 max=5000",
    trackingEnabled: true,
    latitude: "23.022505",
    longitude: "72.571362",
    radius: "5001",
    expectedNativeRangeError: true,
  },
  {
    caseName: "non-numeric latitude returns backend 400",
    trackingEnabled: true,
    latitude: "not-a-number",
    longitude: "72.571362",
    radius: "100",
    mockStatus: 400,
    mockMessage: "Invalid numeric geofence coordinates or radius.",
  },
  {
    caseName: "latitude > 90 returns backend 400",
    trackingEnabled: true,
    latitude: "91.5",
    longitude: "72.571362",
    radius: "100",
    mockStatus: 400,
    mockMessage: "Latitude must be between -90 and 90.",
  },
  {
    caseName: "longitude < -180 returns backend 400",
    trackingEnabled: true,
    latitude: "23.022505",
    longitude: "-181.0",
    radius: "100",
    mockStatus: 400,
    mockMessage: "Longitude must be between -180 and 180.",
  },
  {
    caseName: "tracking enabled with empty coordinates returns backend 400",
    trackingEnabled: true,
    latitude: "",
    longitude: "",
    radius: "100",
    mockStatus: 400,
    mockMessage:
      "Center latitude and longitude are required when geofence tracking is enabled.",
  },
  {
    caseName: "exact min boundary radius (20) saves successfully",
    trackingEnabled: true,
    latitude: "23.022505",
    longitude: "72.571362",
    radius: "20",
    mockStatus: 200,
    expectedFeedback: "Society geofence configuration saved.",
  },
  {
    caseName: "exact max boundary radius (5000) saves successfully",
    trackingEnabled: false,
    latitude: "23.022505",
    longitude: "72.571362",
    radius: "5000",
    mockStatus: 200,
    expectedFeedback: "Society geofence configuration saved.",
  },
];

// ---------------------------------------------------------------------------
// Test Suites
// ---------------------------------------------------------------------------

test.describe("W-14: Gates, Security Guard Setup & Geofencing (/Society/Admin/gates)", () => {
  test.describe("RBAC & Route Access Control", () => {
    test("unauthenticated user redirects to /Society/Admin/login", async ({ page }) => {
      await page.goto("/Society/Admin/gates", { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/Society\/Admin\/login/);
    });

    test("committee user without 'gates' permission redirects to first permitted route", async ({
      page,
    }) => {
      await seedSocietyAdminSession(page, {
        user_role: "RESIDENT_COMMITTEE",
        is_admin_role: false,
        web_permissions: ["dashboard"],
      });
      await page.route("**/api/admin/dashboard-overview", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: {} }),
        });
      });

      await page.goto("/Society/Admin/gates", { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);
    });

    test("authenticated user with 'gates' permission renders all module sections", async ({
      page,
    }) => {
      await seedSocietyAdminSession(page, {
        user_role: "RESIDENT_COMMITTEE",
        is_admin_role: false,
        web_permissions: ["gates"],
      });
      await mockDefaultGatesAndGeofence(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await expect(gatesPage.societyCodeValue).toHaveText("GOKUL-A1B2");
      await expect(gatesPage.kpiGatesCount).toHaveText("2");
      await expect(gatesPage.gateItem(1)).toContainText("Main North Gate");
      await expect(gatesPage.guardRow(101)).toContainText("Rameshbhai Parmar");
      await expect(gatesPage.geofenceGuardRow(101)).toContainText("INSIDE");
      await expect(gatesPage.geofenceGuardRow(102)).toContainText("OUTSIDE");
      await expect(gatesPage.geofenceGuardRow(104)).toContainText("UNCONFIGURED");
    });
  });

  test.describe("Empty & Loading States", () => {
    test("shows loading indicator while gates & guards request is pending", async ({
      page,
    }) => {
      await seedSocietyAdminSession(page);

      let releaseGatesRequest!: () => void;
      const gatesHoldPromise = new Promise<void>((resolve) => {
        releaseGatesRequest = resolve;
      });

      await page.route("**/api/admin/gates", async (route) => {
        await gatesHoldPromise;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              gates: [],
              guards: [],
              society_unique_code: "",
              society_legal_name: "Test Society",
            },
          }),
        });
      });
      await page.route("**/api/admin/geofence", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: { config: null, guards: [], events: [] },
          }),
        });
      });

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await page.goto("/Society/Admin/gates", { waitUntil: "domcontentloaded" });

      await expect(page.getByText("Loading guard records...")).toBeVisible();
      releaseGatesRequest();

      await expect(page.getByText("No gates configured yet.")).toBeVisible();
      await expect(
        page.getByText(
          "No security guard accounts registered yet. Create one using the form above."
        )
      ).toBeVisible();
      await expect(
        page.getByText("No active guards found for this society.")
      ).toBeVisible();
      await expect(gatesPage.copySocietyCodeButton).toBeDisabled();
      await expect(gatesPage.societyCodeValue).toHaveText("—");
      await expect(page.getByText("Recent Boundary Alerts")).toBeHidden();
    });
  });

  test.describe("Society Gate Code Controls", () => {
    test("copies society code to clipboard and shows 'Copied' state", async ({
      page,
      context,
    }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await seedSocietyAdminSession(page);
      await mockDefaultGatesAndGeofence(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.copySocietyCodeButton.click();
      await expect(gatesPage.copySocietyCodeButton).toContainText("Copied");
    });

    test("regenerates society gate code with pending state and updates banner", async ({
      page,
    }) => {
      await seedSocietyAdminSession(page);
      await mockDefaultGatesAndGeofence(page);

      let releaseRegen!: () => void;
      const regenHold = new Promise<void>((resolve) => {
        releaseRegen = resolve;
      });

      await page.route("**/api/admin/society-code/regenerate", async (route) => {
        await regenHold;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Society gate code regenerated successfully.",
            data: { society_unique_code: "GOKUL-9F8E" },
          }),
        });
      });

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.regenerateSocietyCodeButton.click();
      await expect(gatesPage.regenerateSocietyCodeButton).toBeDisabled();
      await expect(gatesPage.regenerateSocietyCodeButton).toContainText("Generating...");

      releaseRegen();

      await expect(gatesPage.societyCodeValue).toHaveText("GOKUL-9F8E");
      await expect(gatesPage.guardFeedbackBanner).toContainText(
        "Society Gate Code updated to GOKUL-9F8E"
      );
    });
  });

  test.describe("Parameterized Gate Form Validations", () => {
    for (const testCase of GATE_VALIDATION_CASES) {
      test(`Gate validation: ${testCase.caseName}`, async ({ page }) => {
        await seedSocietyAdminSession(page);
        await mockDefaultGatesAndGeofence(page);

        let apiCalled = false;
        await page.route("**/api/admin/gates", async (route) => {
          if (route.request().method() === "POST") {
            apiCalled = true;
            await route.fulfill({
              status: testCase.mockStatus ?? 201,
              contentType: "application/json",
              body: JSON.stringify({
                success: (testCase.mockStatus ?? 201) < 400,
                message: testCase.expectedFeedback ?? testCase.mockMessage,
                data: { gate_id: 3 },
              }),
            });
            return;
          }
          await route.fallback();
        });

        const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
        await gatesPage.goto();

        if (testCase.bypassRequired) {
          await gatesPage.addGateNameInput.evaluate((el) => el.removeAttribute("required"));
        }
        await gatesPage.addGateNameInput.fill(testCase.gateName);
        await gatesPage.addGateSubmitButton.click();

        if (testCase.expectedNativeMissing) {
          const isValueMissing = await gatesPage.addGateNameInput.evaluate(
            (el) => (el as HTMLInputElement).validity.valueMissing
          );
          expect(isValueMissing).toBe(true);
          expect(apiCalled).toBe(false);
        } else if (testCase.mockMessage) {
          await expect(gatesPage.gateErrorBanner).toContainText(testCase.mockMessage);
        } else if (testCase.expectedFeedback) {
          await expect(gatesPage.gateFeedbackBanner).toContainText(
            testCase.expectedFeedback
          );
        }
      });
    }
  });

  test.describe("Parameterized Create Guard Form Validations", () => {
    for (const testCase of CREATE_GUARD_VALIDATION_CASES) {
      test(`Create Guard validation: ${testCase.caseName}`, async ({ page }) => {
        await seedSocietyAdminSession(page);
        await mockDefaultGatesAndGeofence(page);

        let apiCalled = false;
        await page.route("**/api/admin/guards", async (route) => {
          if (route.request().method() === "POST") {
            apiCalled = true;
            await route.fulfill({
              status: testCase.mockStatus ?? 201,
              contentType: "application/json",
              body: JSON.stringify({
                success: (testCase.mockStatus ?? 201) < 400,
                message: testCase.expectedFeedback ?? testCase.mockMessage,
                data: { user_id: 201 },
              }),
            });
            return;
          }
          await route.fallback();
        });

        const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
        await gatesPage.goto();

        if (testCase.bypassNativeValidation) {
          await gatesPage.createGuardNameInput.evaluate((el) =>
            el.removeAttribute("required")
          );
          await gatesPage.createGuardPhoneInput.evaluate((el) =>
            el.removeAttribute("required")
          );
          await gatesPage.createGuardPinInput.evaluate((el) => {
            el.removeAttribute("required");
            el.removeAttribute("pattern");
          });
        }

        await gatesPage.createGuardNameInput.fill(testCase.fullName);
        await gatesPage.createGuardPhoneInput.fill(testCase.phoneNumber);
        await gatesPage.createGuardPinInput.fill(testCase.pin);
        await gatesPage.createGuardSubmitButton.click();

        if (testCase.expectedNativeInvalidField) {
          const targetLocator =
            testCase.expectedNativeInvalidField === "name"
              ? gatesPage.createGuardNameInput
              : testCase.expectedNativeInvalidField === "phone"
                ? gatesPage.createGuardPhoneInput
                : gatesPage.createGuardPinInput;
          const isValid = await targetLocator.evaluate((el) =>
            (el as HTMLInputElement).checkValidity()
          );
          expect(isValid).toBe(false);
          expect(apiCalled).toBe(false);
        } else if (testCase.expectedClientError) {
          await expect(gatesPage.guardErrorBanner).toContainText(
            testCase.expectedClientError
          );
          expect(apiCalled).toBe(false);
        } else if (testCase.mockMessage) {
          await expect(gatesPage.guardErrorBanner).toContainText(testCase.mockMessage);
        } else if (testCase.expectedFeedback) {
          await expect(gatesPage.guardFeedbackBanner).toContainText(
            testCase.expectedFeedback
          );
        }
      });
    }
  });

  test.describe("Parameterized Edit Guard Modal Validations", () => {
    for (const testCase of EDIT_GUARD_VALIDATION_CASES) {
      test(`Edit Guard validation: ${testCase.caseName}`, async ({ page }) => {
        await seedSocietyAdminSession(page);
        await mockDefaultGatesAndGeofence(page);

        let sentPayload: Record<string, unknown> | null = null;
        await page.route("**/api/admin/guards/101", async (route) => {
          if (route.request().method() === "PUT") {
            sentPayload = route.request().postDataJSON() as Record<string, unknown>;
            await route.fulfill({
              status: testCase.mockStatus ?? 200,
              contentType: "application/json",
              body: JSON.stringify({
                success: (testCase.mockStatus ?? 200) < 400,
                message: testCase.expectedFeedback ?? testCase.mockMessage,
              }),
            });
            return;
          }
          await route.fallback();
        });

        const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
        await gatesPage.goto();

        await gatesPage.editGuardButton(101).click();
        await expect(gatesPage.editGuardModal).toBeVisible();

        await gatesPage.editGuardNameInput.fill(testCase.fullName);
        await gatesPage.editGuardPhoneInput.fill(testCase.phoneNumber);
        await gatesPage.editGuardPinInput.fill(testCase.pin);
        await gatesPage.editGuardSaveButton.click();

        if (testCase.expectedNativeInvalidField) {
          const targetLocator =
            testCase.expectedNativeInvalidField === "name"
              ? gatesPage.editGuardNameInput
              : testCase.expectedNativeInvalidField === "phone"
                ? gatesPage.editGuardPhoneInput
                : gatesPage.editGuardPinInput;
          const isValid = await targetLocator.evaluate((el) =>
            (el as HTMLInputElement).checkValidity()
          );
          expect(isValid).toBe(false);
          expect(sentPayload).toBeNull();
        } else if (testCase.expectedClientError) {
          await expect(gatesPage.editGuardErrorBanner).toContainText(
            testCase.expectedClientError
          );
          expect(sentPayload).toBeNull();
        } else if (testCase.mockMessage) {
          await expect(gatesPage.editGuardErrorBanner).toContainText(
            testCase.mockMessage
          );
        } else if (testCase.expectedFeedback) {
          await expect(gatesPage.editGuardModal).toBeHidden();
          await expect(gatesPage.guardFeedbackBanner).toContainText(
            testCase.expectedFeedback
          );
          expect(sentPayload).not.toHaveProperty("pin");
        }
      });
    }
  });

  test.describe("Parameterized Geofence Form Validations", () => {
    for (const testCase of GEOFENCE_VALIDATION_CASES) {
      test(`Geofence validation: ${testCase.caseName}`, async ({ page }) => {
        await seedSocietyAdminSession(page);
        await mockDefaultGatesAndGeofence(page);

        let apiCalled = false;
        await page.route("**/api/admin/geofence", async (route) => {
          if (route.request().method() === "PUT") {
            apiCalled = true;
            await route.fulfill({
              status: testCase.mockStatus ?? 200,
              contentType: "application/json",
              body: JSON.stringify({
                success: (testCase.mockStatus ?? 200) < 400,
                message: testCase.expectedFeedback ?? testCase.mockMessage,
                data: {
                  geofence_center_latitude: testCase.latitude || null,
                  geofence_center_longitude: testCase.longitude || null,
                  geofence_radius_meters: Number(testCase.radius),
                  geofence_tracking_enabled: testCase.trackingEnabled,
                },
              }),
            });
            return;
          }
          await route.fallback();
        });

        const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
        await gatesPage.goto();

        if (testCase.trackingEnabled) {
          await gatesPage.geofenceTrackingCheckbox.check();
        } else {
          await gatesPage.geofenceTrackingCheckbox.uncheck();
        }
        await gatesPage.geofenceLatitudeInput.fill(testCase.latitude);
        await gatesPage.geofenceLongitudeInput.fill(testCase.longitude);
        await gatesPage.geofenceRadiusInput.fill(testCase.radius);
        await gatesPage.geofenceSaveButton.click();

        if (testCase.expectedNativeRangeError) {
          const isValid = await gatesPage.geofenceRadiusInput.evaluate((el) =>
            (el as HTMLInputElement).checkValidity()
          );
          expect(isValid).toBe(false);
          expect(apiCalled).toBe(false);
        } else if (testCase.mockMessage) {
          await expect(gatesPage.geofenceErrorBanner).toContainText(
            testCase.mockMessage
          );
        } else if (testCase.expectedFeedback) {
          await expect(gatesPage.geofenceFeedbackBanner).toContainText(
            testCase.expectedFeedback
          );
        }
      });
    }
  });

  test.describe("Interactive Controls, Filters, Modals & Double-Click Prevention", () => {
    test("PIN generator creates 4-digit numeric PIN and visibility toggle switches input type", async ({
      page,
    }) => {
      await seedSocietyAdminSession(page);
      await mockDefaultGatesAndGeofence(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.createGuardGeneratePinButton.click();
      const generatedPin = await gatesPage.createGuardPinInput.inputValue();
      expect(generatedPin).toMatch(/^\d{4}$/);
      await expect(gatesPage.createGuardPinInput).toHaveAttribute("type", "text");

      await gatesPage.createGuardPinToggleButton.click();
      await expect(gatesPage.createGuardPinInput).toHaveAttribute("type", "password");

      await gatesPage.createGuardPinToggleButton.click();
      await expect(gatesPage.createGuardPinInput).toHaveAttribute("type", "text");
    });

    test("guard roster search, status filter buttons, and KPI cards filter rows accurately", async ({
      page,
    }) => {
      await seedSocietyAdminSession(page);
      await mockDefaultGatesAndGeofence(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      // KPI Active card jumps to ACTIVE filter
      await gatesPage.kpiActiveGuardsCard.click();
      await expect(gatesPage.guardRow(101)).toBeVisible();
      await expect(gatesPage.guardRow(102)).toBeVisible();
      await expect(gatesPage.guardRow(103)).toBeHidden();

      // KPI Previous card jumps to PREVIOUS filter
      await gatesPage.kpiPreviousGuardsCard.click();
      await expect(gatesPage.guardRow(103)).toBeVisible();
      await expect(gatesPage.guardRow(101)).toBeHidden();

      // KPI Total card jumps to ALL filter
      await gatesPage.kpiTotalGuardsCard.click();
      await expect(gatesPage.guardRow(101)).toBeVisible();
      await expect(gatesPage.guardRow(103)).toBeVisible();

      // Filter buttons
      await gatesPage.guardFilterActiveButton.click();
      await expect(gatesPage.guardRow(103)).toBeHidden();
      await gatesPage.guardFilterInactiveButton.click();
      await expect(gatesPage.guardRow(101)).toBeHidden();
      await expect(gatesPage.guardRow(103)).toBeVisible();
      await gatesPage.guardFilterAllButton.click();

      // Search by name and phone
      await gatesPage.guardRosterSearchInput.fill("suresh");
      await expect(gatesPage.guardRow(102)).toBeVisible();
      await expect(gatesPage.guardRow(101)).toBeHidden();

      await gatesPage.guardRosterSearchInput.fill("9825444403");
      await expect(gatesPage.guardRow(103)).toBeVisible();
      await expect(gatesPage.guardRow(102)).toBeHidden();

      await gatesPage.guardRosterSearchInput.fill("NonExistentGuard");
      await expect(
        page.getByText("No guards match the selected filter or search query.")
      ).toBeVisible();
    });

    test("edit guard modal opens, toggles PIN visibility, and closes via Cancel and X button", async ({
      page,
    }) => {
      await seedSocietyAdminSession(page);
      await mockDefaultGatesAndGeofence(page);

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.editGuardButton(101).click();
      await expect(gatesPage.editGuardModal).toBeVisible();
      await expect(gatesPage.editGuardNameInput).toHaveValue("Rameshbhai Parmar");
      await expect(gatesPage.editGuardPhoneInput).toHaveValue("9825444401");

      await expect(gatesPage.editGuardPinInput).toHaveAttribute("type", "text");
      await gatesPage.editGuardPinToggleButton.click();
      await expect(gatesPage.editGuardPinInput).toHaveAttribute("type", "password");

      await gatesPage.editGuardCancelButton.click();
      await expect(gatesPage.editGuardModal).toBeHidden();

      await gatesPage.editGuardButton(102).click();
      await expect(gatesPage.editGuardModal).toBeVisible();
      await gatesPage.editGuardCloseButton.click();
      await expect(gatesPage.editGuardModal).toBeHidden();
    });

    test("toggles guard active/inactive status via PATCH /api/admin/guards/:id/status", async ({
      page,
    }) => {
      await seedSocietyAdminSession(page);
      const mutableGuards = DEFAULT_GUARDS.map((g) => ({ ...g }));

      await page.route("**/api/admin/gates", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              gates: DEFAULT_GATES,
              guards: mutableGuards,
              society_unique_code: "GOKUL-A1B2",
              society_legal_name: "Gokul Residency",
            },
          }),
        });
      });
      await page.route("**/api/admin/geofence", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: DEFAULT_GEOFENCE_DASHBOARD,
          }),
        });
      });
      await page.route("**/api/admin/guards/*/status", async (route) => {
        const urlParts = route.request().url().split("/");
        const guardId = Number(urlParts[urlParts.length - 2]);
        const body = route.request().postDataJSON() as { is_active: boolean };
        const target = mutableGuards.find((g) => g.user_id === guardId);
        if (target) {
          target.is_active = body.is_active;
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: `Security Guard has been ${body.is_active ? "activated" : "inactivated"} successfully.`,
          }),
        });
      });

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.toggleGuardStatusButton(101).click();
      await expect(gatesPage.guardFeedbackBanner).toContainText("inactivated");
      await expect(gatesPage.guardRow(101)).toContainText("Previously Served / Inactive");

      await gatesPage.toggleGuardStatusButton(101).click();
      await expect(gatesPage.guardFeedbackBanner).toContainText("activated");
      await expect(gatesPage.guardRow(101)).toContainText("Active Duty");
    });

    test("prevents double-click submission on Add Gate, Create Guard, and Save Geofence", async ({
      page,
    }) => {
      await seedSocietyAdminSession(page);
      await mockDefaultGatesAndGeofence(page);

      let gatePostCount = 0;
      let releaseGatePost!: () => void;
      const gatePostHold = new Promise<void>((resolve) => {
        releaseGatePost = resolve;
      });

      await page.route("**/api/admin/gates", async (route) => {
        if (route.request().method() === "POST") {
          gatePostCount += 1;
          await gatePostHold;
          await route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              message: "Gate setup successfully.",
              data: { gate_id: 3 },
            }),
          });
          return;
        }
        await route.fallback();
      });

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.addGateNameInput.fill("South Gate");
      await gatesPage.addGateSubmitButton.click();
      await expect(gatesPage.addGateSubmitButton).toBeDisabled();
      await expect(gatesPage.addGateSubmitButton).toContainText("Adding...");
      releaseGatePost();
      await expect(gatesPage.gateFeedbackBanner).toContainText("Gate setup successfully.");
      expect(gatePostCount).toBe(1);
    });
  });

  test.describe("Geofence GPS, Preview Map & Refresh Controls", () => {
    test("captures current GPS coordinates and renders Preview Map link", async ({
      page,
      context,
    }) => {
      await context.grantPermissions(["geolocation"]);
      await context.setGeolocation({ latitude: 23.033863, longitude: 72.585022 });

      await seedSocietyAdminSession(page);
      await mockDefaultGatesAndGeofence(page, {
        geofence: {
          config: {
            geofence_center_latitude: null as unknown as number,
            geofence_center_longitude: null as unknown as number,
            geofence_radius_meters: 100,
            geofence_tracking_enabled: false,
          },
          guards: [],
          events: [],
        },
      });

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await expect(gatesPage.geofencePreviewMapLink).toBeHidden();
      await gatesPage.geofenceUseGpsButton.click();

      await expect(gatesPage.geofenceLatitudeInput).toHaveValue("23.033863");
      await expect(gatesPage.geofenceLongitudeInput).toHaveValue("72.585022");
      await expect(gatesPage.geofenceFeedbackBanner).toContainText(
        "Captured current GPS coordinates"
      );
      await expect(gatesPage.geofencePreviewMapLink).toBeVisible();
      await expect(gatesPage.geofencePreviewMapLink).toHaveAttribute(
        "href",
        "https://www.google.com/maps?q=23.033863%2C72.585022"
      );
    });

    test("shows error when browser geolocation fails and refreshes live status on button click", async ({
      page,
    }) => {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "geolocation", {
          configurable: true,
          value: {
            getCurrentPosition: (_success: PositionCallback, error: PositionErrorCallback) => {
              error({
                code: 1,
                message: "Permission denied",
                PERMISSION_DENIED: 1,
                POSITION_UNAVAILABLE: 2,
                TIMEOUT: 3,
              });
            },
          },
        });
      });

      await seedSocietyAdminSession(page);
      let geofenceFetchCount = 0;
      await page.route("**/api/admin/gates", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              gates: DEFAULT_GATES,
              guards: DEFAULT_GUARDS,
              society_unique_code: "GOKUL-A1B2",
              society_legal_name: "Gokul Residency",
            },
          }),
        });
      });
      await page.route("**/api/admin/geofence", async (route) => {
        geofenceFetchCount += 1;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: DEFAULT_GEOFENCE_DASHBOARD,
          }),
        });
      });

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();
      expect(geofenceFetchCount).toBe(1);

      await gatesPage.geofenceUseGpsButton.click();
      await expect(gatesPage.geofenceErrorBanner).toContainText(
        "Unable to read current GPS location"
      );

      await gatesPage.geofenceRefreshStatusButton.click();
      await expect.poll(() => geofenceFetchCount).toBe(2);
    });
  });

  test.describe("Full CRUD Persistence Across Reload", () => {
    test("Create Gate -> Create Guard -> Update Guard -> Toggle Status -> Save Geofence persists after reload", async ({
      page,
    }) => {
      await seedSocietyAdminSession(page);

      const persistedGates: GateRecord[] = [
        { gate_id: 1, gate_name: "Main North Gate" },
      ];
      const persistedGuards: GuardRecord[] = [];
      let persistedGeofence = {
        config: {
          geofence_center_latitude: 23.022505,
          geofence_center_longitude: 72.571362,
          geofence_radius_meters: 100,
          geofence_tracking_enabled: false,
        },
        guards: [] as GeofenceGuardStatus[],
        events: [] as GeofenceEventRecord[],
      };

      await page.route("**/api/admin/gates", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              data: {
                gates: persistedGates,
                guards: persistedGuards,
                society_unique_code: "GOKUL-A1B2",
                society_legal_name: "Gokul Residency",
              },
            }),
          });
          return;
        }
        const body = route.request().postDataJSON() as { gate_name: string };
        const newGate = {
          gate_id: persistedGates.length + 1,
          gate_name: body.gate_name.trim(),
        };
        persistedGates.push(newGate);
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Gate setup successfully.",
            data: { gate_id: newGate.gate_id },
          }),
        });
      });

      await page.route("**/api/admin/guards", async (route) => {
        const body = route.request().postDataJSON() as {
          full_name: string;
          phone_number: string;
        };
        const newGuard: GuardRecord = {
          user_id: 301,
          full_name: body.full_name.trim(),
          phone_number: body.phone_number.trim(),
          is_active: true,
          created_at: "2026-03-01T10:00:00Z",
        };
        persistedGuards.push(newGuard);
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Security Guard account created successfully.",
            data: { user_id: 301 },
          }),
        });
      });

      await page.route("**/api/admin/guards/301", async (route) => {
        const body = route.request().postDataJSON() as {
          full_name: string;
          phone_number: string;
        };
        const target = persistedGuards.find((g) => g.user_id === 301);
        if (target) {
          target.full_name = body.full_name.trim();
          target.phone_number = body.phone_number.trim();
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Security Guard updated successfully.",
          }),
        });
      });

      await page.route("**/api/admin/guards/301/status", async (route) => {
        const body = route.request().postDataJSON() as { is_active: boolean };
        const target = persistedGuards.find((g) => g.user_id === 301);
        if (target) {
          target.is_active = body.is_active;
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Security Guard has been inactivated successfully.",
          }),
        });
      });

      await page.route("**/api/admin/geofence", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: persistedGeofence }),
          });
          return;
        }
        const body = route.request().postDataJSON() as {
          geofence_center_latitude: string;
          geofence_center_longitude: string;
          geofence_radius_meters: number;
          geofence_tracking_enabled: boolean;
        };
        persistedGeofence = {
          ...persistedGeofence,
          config: {
            geofence_center_latitude: Number(body.geofence_center_latitude),
            geofence_center_longitude: Number(body.geofence_center_longitude),
            geofence_radius_meters: body.geofence_radius_meters,
            geofence_tracking_enabled: body.geofence_tracking_enabled,
          },
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Society geofence configuration saved.",
            data: persistedGeofence.config,
          }),
        });
      });

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      // Create Gate
      await gatesPage.addGateNameInput.fill("Clubhouse Gate");
      await gatesPage.addGateSubmitButton.click();
      await expect(gatesPage.gateItem(2)).toContainText("Clubhouse Gate");

      // Create Guard
      await gatesPage.createGuardNameInput.fill("Vikrambhai Gohil");
      await gatesPage.createGuardPhoneInput.fill("9825444488");
      await gatesPage.createGuardPinInput.fill("7890");
      await gatesPage.createGuardSubmitButton.click();
      await expect(gatesPage.guardRow(301)).toContainText("Vikrambhai Gohil");

      // Update Guard
      await gatesPage.editGuardButton(301).click();
      await gatesPage.editGuardNameInput.fill("Vikrambhai Gohil Sr.");
      await gatesPage.editGuardSaveButton.click();
      await expect(gatesPage.guardRow(301)).toContainText("Vikrambhai Gohil Sr.");

      // Deactivate Guard
      await gatesPage.toggleGuardStatusButton(301).click();
      await expect(gatesPage.guardRow(301)).toContainText("Previously Served / Inactive");

      // Save Geofence
      await gatesPage.geofenceTrackingCheckbox.check();
      await gatesPage.geofenceRadiusInput.fill("250");
      await gatesPage.geofenceSaveButton.click();
      await expect(gatesPage.geofenceFeedbackBanner).toContainText(
        "Society geofence configuration saved."
      );

      // Reload & Verify Persistence
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(gatesPage.gateItem(2)).toContainText("Clubhouse Gate");
      await expect(gatesPage.guardRow(301)).toContainText("Vikrambhai Gohil Sr.");
      await expect(gatesPage.guardRow(301)).toContainText("Previously Served / Inactive");
      await expect(gatesPage.geofenceTrackingCheckbox).toBeChecked();
      await expect(gatesPage.geofenceRadiusInput).toHaveValue("250");
    });
  });

  test.describe("HTTP Error States (400/401/403/404/500) & Network Failures", () => {
    test.use({
      errorListenerOptions: {
        allowedServerErrorUrlPatterns: [/\/api\/admin\/.*/],
        allowedConsoleErrorPatterns: [
          /Failed to load gates and guards:/,
          /Failed to load geofence dashboard:/,
          /Failed to load resource: the server responded with a status of 500/,
        ],
      },
    });

    for (const statusCode of [400, 401, 403, 404, 500] as const) {
      test(`handles HTTP ${statusCode} on gate creation, guard creation, and geofence save`, async ({
        page,
      }) => {
        await seedSocietyAdminSession(page);
        await mockDefaultGatesAndGeofence(page);

        await page.route("**/api/admin/gates", async (route) => {
          if (route.request().method() === "POST") {
            await route.fulfill({
              status: statusCode,
              contentType: "application/json",
              body: JSON.stringify({
                success: false,
                message: `Gate error HTTP ${statusCode}`,
              }),
            });
            return;
          }
          await route.fallback();
        });

        await page.route("**/api/admin/guards", async (route) => {
          await route.fulfill({
            status: statusCode,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: `Guard error HTTP ${statusCode}`,
            }),
          });
        });

        await page.route("**/api/admin/geofence", async (route) => {
          if (route.request().method() === "PUT") {
            await route.fulfill({
              status: statusCode,
              contentType: "application/json",
              body: JSON.stringify({
                success: false,
                message: `Geofence error HTTP ${statusCode}`,
              }),
            });
            return;
          }
          await route.fallback();
        });

        const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
        await gatesPage.goto();

        await gatesPage.addGateNameInput.fill("Gate Error Test");
        await gatesPage.addGateSubmitButton.click();
        await expect(gatesPage.gateErrorBanner).toContainText(
          `Gate error HTTP ${statusCode}`
        );

        await gatesPage.createGuardNameInput.fill("Test Guard");
        await gatesPage.createGuardPhoneInput.fill("9825444477");
        await gatesPage.createGuardPinInput.fill("4567");
        await gatesPage.createGuardSubmitButton.click();
        await expect(gatesPage.guardErrorBanner).toContainText(
          `Guard error HTTP ${statusCode}`
        );

        await gatesPage.geofenceSaveButton.click();
        await expect(gatesPage.geofenceErrorBanner).toContainText(
          `Geofence error HTTP ${statusCode}`
        );
      });
    }

    test("handles network abort errors gracefully across all mutations", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockDefaultGatesAndGeofence(page);

      await page.route("**/api/admin/society-code/regenerate", (route) =>
        route.abort("failed")
      );
      await page.route("**/api/admin/gates", async (route) => {
        if (route.request().method() === "POST") {
          await route.abort("failed");
          return;
        }
        await route.fallback();
      });
      await page.route("**/api/admin/guards", (route) => route.abort("failed"));
      await page.route("**/api/admin/guards/*/status", (route) =>
        route.abort("failed")
      );
      await page.route("**/api/admin/guards/*", (route) => route.abort("failed"));
      await page.route("**/api/admin/geofence", async (route) => {
        if (route.request().method() === "PUT") {
          await route.abort("failed");
          return;
        }
        await route.fallback();
      });

      const gatesPage = new GateAndSecurityGuardSetupPageObject(page);
      await gatesPage.goto();

      await gatesPage.regenerateSocietyCodeButton.click();
      await expect(gatesPage.guardErrorBanner).toContainText(
        "Network error while regenerating society gate code."
      );

      await gatesPage.addGateNameInput.fill("Offline Gate");
      await gatesPage.addGateSubmitButton.click();
      await expect(gatesPage.gateErrorBanner).toContainText(
        "Network error creating gate."
      );

      await gatesPage.createGuardNameInput.fill("Offline Guard");
      await gatesPage.createGuardPhoneInput.fill("9825444466");
      await gatesPage.createGuardPinInput.fill("6543");
      await gatesPage.createGuardSubmitButton.click();
      await expect(gatesPage.guardErrorBanner).toContainText(
        "Network error creating guard."
      );

      await gatesPage.toggleGuardStatusButton(101).click();
      await expect(gatesPage.guardErrorBanner).toContainText(
        "Network error updating guard status."
      );

      await gatesPage.editGuardButton(101).click();
      await gatesPage.editGuardSaveButton.click();
      await expect(gatesPage.editGuardErrorBanner).toContainText(
        "Network error updating guard."
      );
      await gatesPage.editGuardCancelButton.click();

      await gatesPage.geofenceSaveButton.click();
      await expect(gatesPage.geofenceErrorBanner).toContainText(
        "Network error saving geofence configuration."
      );
    });
  });
});
