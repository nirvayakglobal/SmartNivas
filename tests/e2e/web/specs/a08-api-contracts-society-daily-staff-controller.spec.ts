import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  authenticateSuperAdminViaApi,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface EndpointRouteSpec {
  routeName: string;
  method: HttpMethod;
  path: string;
  accessTier: "ADMIN_ONLY" | "ADMIN_OR_GUARD" | "ANY_MEMBER";
}

const ALL_DAILY_STAFF_ROUTES: EndpointRouteSpec[] = [
  { routeName: "GET /api/admin/staff/config", method: "GET", path: "/api/admin/staff/config", accessTier: "ADMIN_ONLY" },
  { routeName: "PUT /api/admin/staff/config", method: "PUT", path: "/api/admin/staff/config", accessTier: "ADMIN_ONLY" },
  { routeName: "GET /api/admin/staff", method: "GET", path: "/api/admin/staff", accessTier: "ANY_MEMBER" },
  { routeName: "GET /api/admin/staff/:id", method: "GET", path: "/api/admin/staff/non-existent-staff-id", accessTier: "ADMIN_OR_GUARD" },
  { routeName: "POST /api/admin/staff", method: "POST", path: "/api/admin/staff", accessTier: "ANY_MEMBER" },
  { routeName: "POST /api/admin/staff/:id/approve", method: "POST", path: "/api/admin/staff/non-existent-staff-id/approve", accessTier: "ADMIN_ONLY" },
  { routeName: "POST /api/admin/staff/:id/link-flat", method: "POST", path: "/api/admin/staff/non-existent-staff-id/link-flat", accessTier: "ANY_MEMBER" },
  { routeName: "DELETE /api/admin/staff/:id/link-flat", method: "DELETE", path: "/api/admin/staff/non-existent-staff-id/link-flat", accessTier: "ANY_MEMBER" },
  { routeName: "POST /api/admin/staff/verify-code", method: "POST", path: "/api/admin/staff/verify-code", accessTier: "ADMIN_OR_GUARD" },
  { routeName: "PUT /api/admin/staff/:id", method: "PUT", path: "/api/admin/staff/non-existent-staff-id", accessTier: "ADMIN_ONLY" },
  { routeName: "POST /api/admin/staff/:id/blacklist", method: "POST", path: "/api/admin/staff/non-existent-staff-id/blacklist", accessTier: "ADMIN_ONLY" },
  { routeName: "POST /api/admin/staff/:id/unblacklist", method: "POST", path: "/api/admin/staff/non-existent-staff-id/unblacklist", accessTier: "ADMIN_ONLY" },
  { routeName: "GET /api/admin/staff/live-attendance", method: "GET", path: "/api/admin/staff/live-attendance", accessTier: "ANY_MEMBER" },
  { routeName: "POST /api/admin/staff/gate-checkin", method: "POST", path: "/api/admin/staff/gate-checkin", accessTier: "ADMIN_OR_GUARD" },
  { routeName: "POST /api/admin/staff/gate-checkout", method: "POST", path: "/api/admin/staff/gate-checkout", accessTier: "ADMIN_OR_GUARD" },
  { routeName: "GET /api/admin/staff/reports/attendance-log", method: "GET", path: "/api/admin/staff/reports/attendance-log", accessTier: "ANY_MEMBER" },
  { routeName: "GET /api/admin/staff/reports/blacklist-audit", method: "GET", path: "/api/admin/staff/reports/blacklist-audit", accessTier: "ADMIN_ONLY" },
];

const ADMIN_ONLY_ROUTES = ALL_DAILY_STAFF_ROUTES.filter((route) => route.accessTier === "ADMIN_ONLY");
const ADMIN_OR_GUARD_ROUTES = ALL_DAILY_STAFF_ROUTES.filter((route) => route.accessTier === "ADMIN_OR_GUARD");

interface DailyStaffValidationCase {
  caseName: string;
  method: HttpMethod;
  endpointPath: string;
  payload?: Record<string, unknown>;
  expectedStatus: number;
  expectedErrorSubstring: string;
}

const VALIDATION_CASES: DailyStaffValidationCase[] = [
  {
    caseName: "POST /api/admin/staff rejects missing full_name with 400",
    method: "POST",
    endpointPath: "/api/admin/staff",
    payload: { phone_number: "9876500001", role_category: "Maid" },
    expectedStatus: 400,
    expectedErrorSubstring: "Full name is required",
  },
  {
    caseName: "POST /api/admin/staff rejects whitespace-only full_name with 400",
    method: "POST",
    endpointPath: "/api/admin/staff",
    payload: { full_name: "   ", phone_number: "9876500002", role_category: "Maid" },
    expectedStatus: 400,
    expectedErrorSubstring: "Full name is required",
  },
  {
    caseName: "POST /api/admin/staff rejects missing phone_number with 400",
    method: "POST",
    endpointPath: "/api/admin/staff",
    payload: { full_name: "Lakshmi Bai", role_category: "Maid" },
    expectedStatus: 400,
    expectedErrorSubstring: "Phone number is required",
  },
  {
    caseName: "POST /api/admin/staff rejects whitespace-only phone_number with 400",
    method: "POST",
    endpointPath: "/api/admin/staff",
    payload: { full_name: "Lakshmi Bai", phone_number: "   ", role_category: "Maid" },
    expectedStatus: 400,
    expectedErrorSubstring: "Phone number is required",
  },
  {
    caseName: "GET /api/admin/staff/:id returns 404 for unknown staff_id",
    method: "GET",
    endpointPath: "/api/admin/staff/non-existent-staff-id-99999",
    expectedStatus: 404,
    expectedErrorSubstring: "Staff member not found",
  },
  {
    caseName: "POST /api/admin/staff/:id/approve returns 400 for unknown staff_id",
    method: "POST",
    endpointPath: "/api/admin/staff/non-existent-staff-id-99999/approve",
    payload: {},
    expectedStatus: 400,
    expectedErrorSubstring: "Staff member not found",
  },
  {
    caseName: "PUT /api/admin/staff/:id returns 400 for unknown staff_id",
    method: "PUT",
    endpointPath: "/api/admin/staff/non-existent-staff-id-99999",
    payload: { full_name: "Updated Name" },
    expectedStatus: 400,
    expectedErrorSubstring: "Staff member not found",
  },
  {
    caseName: "POST /api/admin/staff/:id/link-flat rejects missing flat_number with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/non-existent-staff-id-99999/link-flat",
    payload: { resident_name: "Test Resident" },
    expectedStatus: 400,
    expectedErrorSubstring: "flat_number is required",
  },
  {
    caseName: "POST /api/admin/staff/:id/link-flat rejects unknown staff_id with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/non-existent-staff-id-99999/link-flat",
    payload: { flat_number: "A-101" },
    expectedStatus: 400,
    expectedErrorSubstring: "Staff member not found",
  },
  {
    caseName: "DELETE /api/admin/staff/:id/link-flat rejects missing flat_number with 400",
    method: "DELETE",
    endpointPath: "/api/admin/staff/non-existent-staff-id-99999/link-flat",
    payload: {},
    expectedStatus: 400,
    expectedErrorSubstring: "flat_number is required",
  },
  {
    caseName: "POST /api/admin/staff/verify-code rejects empty pass_code with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/verify-code",
    payload: { pass_code: "   " },
    expectedStatus: 400,
    expectedErrorSubstring: "4-digit staff code is required",
  },
  {
    caseName: "POST /api/admin/staff/verify-code rejects unknown 4-digit pass_code with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/verify-code",
    payload: { pass_code: "0000" },
    expectedStatus: 400,
    expectedErrorSubstring: "Invalid 4-digit daily staff code",
  },
  {
    caseName: "POST /api/admin/staff/:id/blacklist rejects empty reason with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/non-existent-staff-id-99999/blacklist",
    payload: { reason: "" },
    expectedStatus: 400,
    expectedErrorSubstring: "at least 5 characters",
  },
  {
    caseName: "POST /api/admin/staff/:id/blacklist rejects short reason (<5 chars) with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/non-existent-staff-id-99999/blacklist",
    payload: { reason: "test" },
    expectedStatus: 400,
    expectedErrorSubstring: "at least 5 characters",
  },
  {
    caseName: "POST /api/admin/staff/:id/blacklist rejects unknown staff_id with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/non-existent-staff-id-99999/blacklist",
    payload: { reason: "Security policy violation during shift" },
    expectedStatus: 400,
    expectedErrorSubstring: "Staff not found",
  },
  {
    caseName: "POST /api/admin/staff/:id/unblacklist rejects empty reason with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/non-existent-staff-id-99999/unblacklist",
    payload: { reason: "   " },
    expectedStatus: 400,
    expectedErrorSubstring: "at least 5 characters",
  },
  {
    caseName: "POST /api/admin/staff/:id/unblacklist rejects short reason (<5 chars) with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/non-existent-staff-id-99999/unblacklist",
    payload: { reason: "ok" },
    expectedStatus: 400,
    expectedErrorSubstring: "at least 5 characters",
  },
  {
    caseName: "POST /api/admin/staff/:id/unblacklist rejects unknown staff_id with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/non-existent-staff-id-99999/unblacklist",
    payload: { reason: "Cleared after committee review" },
    expectedStatus: 400,
    expectedErrorSubstring: "Staff not found",
  },
  {
    caseName: "POST /api/admin/staff/gate-checkin rejects missing staff_id with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/gate-checkin",
    payload: { entry_gate: "Main Gate" },
    expectedStatus: 400,
    expectedErrorSubstring: "staff_id is required",
  },
  {
    caseName: "POST /api/admin/staff/gate-checkin rejects unknown staff_id with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/gate-checkin",
    payload: { staff_id: "non-existent-staff-id-99999", entry_gate: "Main Gate" },
    expectedStatus: 400,
    expectedErrorSubstring: "Staff member not found",
  },
  {
    caseName: "POST /api/admin/staff/gate-checkout rejects missing staff_id with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/gate-checkout",
    payload: { exit_gate: "Main Gate" },
    expectedStatus: 400,
    expectedErrorSubstring: "staff_id is required",
  },
  {
    caseName: "POST /api/admin/staff/gate-checkout rejects unknown staff_id with 400",
    method: "POST",
    endpointPath: "/api/admin/staff/gate-checkout",
    payload: { staff_id: "non-existent-staff-id-99999", exit_gate: "Main Gate" },
    expectedStatus: 400,
    expectedErrorSubstring: "does not have an active check-in entry",
  },
];

test.describe("A-08: Society Daily Staff Controller API Contracts", () => {
  test.describe("Authentication & Privacy-Wall RBAC Guards", () => {
    for (const routeSpec of ALL_DAILY_STAFF_ROUTES) {
      test(`${routeSpec.routeName} rejects unauthenticated request with 401 MISSING_AUTH_TOKEN`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
        });
        expect(response.status()).toBe(401);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("MISSING_AUTH_TOKEN");
      });
    }

    test("rejects malformed/invalid JWT token with 401 INVALID_OR_EXPIRED_TOKEN", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const response = await request.get(`${apiBaseUrl}/api/admin/staff`, {
        headers: { Authorization: "Bearer malformed.jwt.token" },
      });
      expect(response.status()).toBe(401);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error_code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    test("enforces strict privacy wall (403 PRIVACY_WALL_RESTRICTION) for SUPER_ADMIN across all daily staff endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdminSession = await authenticateSuperAdminViaApi(request);

      for (const routeSpec of ALL_DAILY_STAFF_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${superAdminSession.accessToken}` },
          data: routeSpec.method === "GET" ? undefined : {},
        });
        expect(response.status(), `${routeSpec.routeName} must block SUPER_ADMIN`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("PRIVACY_WALL_RESTRICTION");
      }
    });

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for GUARD on admin-only endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);

      for (const routeSpec of ADMIN_ONLY_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${guardSession.accessToken}` },
          data: routeSpec.method === "GET" ? undefined : {},
        });
        expect(response.status(), `${routeSpec.routeName} must block GUARD`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });

    test("enforces role restriction (403) for RESIDENT on admin-only and admin/guard endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);

      for (const routeSpec of [...ADMIN_ONLY_ROUTES, ...ADMIN_OR_GUARD_ROUTES]) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: routeSpec.method === "GET" ? undefined : {},
        });
        expect(response.status(), `${routeSpec.routeName} must block RESIDENT`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
      }
    });

    test("GET /api/admin/staff/reports/attendance-log?format=csv blocks RESIDENT with 403", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);

      const response = await request.get(
        `${apiBaseUrl}/api/admin/staff/reports/attendance-log?format=csv`,
        { headers: { Authorization: `Bearer ${residentSession.accessToken}` } }
      );
      expect(response.status()).toBe(403);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(String(body.message || "")).toContain("CSV export is restricted to Society Admins");
    });
  });

  test.describe("Parameterized Input & Payload Validations", () => {
    for (const validationCase of VALIDATION_CASES) {
      test(validationCase.caseName, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const adminSession = await authenticateSocietyAdminViaApi(request);

        const response = await request.fetch(`${apiBaseUrl}${validationCase.endpointPath}`, {
          method: validationCase.method,
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: validationCase.payload,
        });

        expect(response.status()).toBe(validationCase.expectedStatus);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(String(body.message || "")).toContain(validationCase.expectedErrorSubstring);
      });
    }
  });

  test.describe("Configuration, KYC Enforcement, Roster, Gate & Audit Lifecycles", () => {
    test("Staff Config: GET and PUT /api/admin/staff/config persist and restore configuration", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      const initialResponse = await request.get(`${apiBaseUrl}/api/admin/staff/config`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(initialResponse.status()).toBe(200);
      const initialBody = await initialResponse.json();
      expect(initialBody.success).toBe(true);
      const originalConfig = initialBody.data as Record<string, unknown>;
      expect(typeof originalConfig.enforce_mandatory_id_proof).toBe("boolean");
      expect(typeof originalConfig.enforce_mandatory_police_verification).toBe("boolean");
      expect(typeof originalConfig.daily_entry_start_time).toBe("string");
      expect(typeof originalConfig.daily_entry_cutoff_time).toBe("string");
      expect(typeof originalConfig.allow_emergency_night_entry).toBe("boolean");

      const updateResponse = await request.put(`${apiBaseUrl}/api/admin/staff/config`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          enforce_mandatory_id_proof: true,
          enforce_mandatory_police_verification: false,
          daily_entry_start_time: "06:30",
          daily_entry_cutoff_time: "21:30",
          allow_emergency_night_entry: true,
        },
      });
      expect(updateResponse.status()).toBe(200);
      const updateBody = await updateResponse.json();
      expect(updateBody.success).toBe(true);
      expect(updateBody.data.daily_entry_start_time).toBe("06:30");
      expect(updateBody.data.daily_entry_cutoff_time).toBe("21:30");
      expect(updateBody.data.allow_emergency_night_entry).toBe(true);

      // Restore original configuration
      const restoreResponse = await request.put(`${apiBaseUrl}/api/admin/staff/config`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          enforce_mandatory_id_proof: originalConfig.enforce_mandatory_id_proof,
          enforce_mandatory_police_verification: originalConfig.enforce_mandatory_police_verification,
          daily_entry_start_time: originalConfig.daily_entry_start_time,
          daily_entry_cutoff_time: originalConfig.daily_entry_cutoff_time,
          allow_emergency_night_entry: originalConfig.allow_emergency_night_entry,
        },
      });
      expect(restoreResponse.status()).toBe(200);
    });

    test("KYC Enforcement: POST /api/admin/staff rejects Active status without verified ID proof when enforced", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      const configResp = await request.get(`${apiBaseUrl}/api/admin/staff/config`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      const originalConfig = (await configResp.json()).data as Record<string, unknown>;

      await request.put(`${apiBaseUrl}/api/admin/staff/config`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          ...originalConfig,
          enforce_mandatory_id_proof: true,
        },
      });

      const uniquePhone = `98${String(Date.now()).slice(-8)}`;
      const failResponse = await request.post(`${apiBaseUrl}/api/admin/staff`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          full_name: "KYC Test Helper",
          phone_number: uniquePhone,
          role_category: "Maid",
          status: "Active",
          is_id_proof_verified: false,
        },
      });
      expect(failResponse.status()).toBe(400);
      const failBody = await failResponse.json();
      expect(failBody.success).toBe(false);
      expect(String(failBody.message || "")).toContain("Mandatory ID Proof");

      // Restore original config
      await request.put(`${apiBaseUrl}/api/admin/staff/config`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: originalConfig,
      });
    });

    test("Full Staff Lifecycle: Register, Duplicate Phone Guard, Approve, Link/Unlink Flat, Gate Check-In/Out, Verify-Code, Blacklist & Reports", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const guardSession = await authenticateGuardViaApi(request);
      const residentSession = await authenticateMemberViaOtpApi(request);

      const uniqueSuffix = String(Date.now()).slice(-6);
      const staffPhone = `9711${uniqueSuffix}`;
      const staffName = `E2E Daily Helper ${uniqueSuffix}`;

      // 1. Register as Pending_KYC
      const createResponse = await request.post(`${apiBaseUrl}/api/admin/staff`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          full_name: staffName,
          phone_number: staffPhone,
          role_category: "Maid",
          gender: "Female",
          status: "Pending_KYC",
          is_id_proof_verified: false,
        },
      });
      expect(createResponse.status()).toBe(201);
      const createBody = await createResponse.json();
      expect(createBody.success).toBe(true);
      const staffId = String(createBody.data.staff_id);
      expect(createBody.data.status).toBe("Pending_KYC");

      // 2. Duplicate phone number rejected
      const duplicateResponse = await request.post(`${apiBaseUrl}/api/admin/staff`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          full_name: `${staffName} Dup`,
          phone_number: staffPhone,
          role_category: "Cook",
        },
      });
      expect(duplicateResponse.status()).toBe(400);
      const duplicateBody = await duplicateResponse.json();
      expect(String(duplicateBody.message || "")).toContain("already registered");

      // 3. Approve staff member -> generates 4-digit pass_code & sets Active
      const approveResponse = await request.post(
        `${apiBaseUrl}/api/admin/staff/${staffId}/approve`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {},
        }
      );
      expect(approveResponse.status()).toBe(200);
      const approveBody = await approveResponse.json();
      expect(approveBody.success).toBe(true);
      expect(approveBody.data.status).toBe("Active");
      expect(approveBody.data.is_id_proof_verified).toBe(true);
      const passCode = String(approveBody.data.pass_code || "");
      expect(passCode).toMatch(/^\d{4}$/);

      // 4. Get staff detail & update profile
      const detailResponse = await request.get(`${apiBaseUrl}/api/admin/staff/${staffId}`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
      });
      expect(detailResponse.status()).toBe(200);
      const detailBody = await detailResponse.json();
      expect(detailBody.data.staff_id).toBe(staffId);

      const updateResponse = await request.put(`${apiBaseUrl}/api/admin/staff/${staffId}`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          role_category: "Cook",
          emergency_contact_name: "Emergency Contact",
          emergency_contact_phone: "9800000001",
        },
      });
      expect(updateResponse.status()).toBe(200);
      const updateBody = await updateResponse.json();
      expect(updateBody.data.role_category).toBe("Cook");

      // 5. Filtered roster list & role-based redaction
      const filteredListResponse = await request.get(
        `${apiBaseUrl}/api/admin/staff?category=Cook&status=Active&search=${encodeURIComponent(staffPhone)}`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(filteredListResponse.status()).toBe(200);
      const filteredListBody = await filteredListResponse.json();
      expect(filteredListBody.count).toBeGreaterThanOrEqual(1);

      const residentListResponse = await request.get(
        `${apiBaseUrl}/api/admin/staff?search=${encodeURIComponent(staffPhone)}`,
        { headers: { Authorization: `Bearer ${residentSession.accessToken}` } }
      );
      expect(residentListResponse.status()).toBe(200);
      const residentListBody = await residentListResponse.json();
      const residentItem = (residentListBody.data as Array<Record<string, unknown>>).find(
        (item) => item.staff_id === staffId
      );
      expect(residentItem).toBeDefined();
      expect(residentItem?.pass_code).toBeUndefined();
      expect(residentItem?.emergency_contact_phone).toBeUndefined();

      // 6. Link and unlink flat
      const linkResponse = await request.post(
        `${apiBaseUrl}/api/admin/staff/${staffId}/link-flat`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            flat_number: "E2E-101",
            resident_name: "E2E Flat Owner",
            resident_phone: "9811111111",
          },
        }
      );
      expect(linkResponse.status()).toBe(200);
      const linkBody = await linkResponse.json();
      expect(
        (linkBody.data.assigned_flats as Array<Record<string, unknown>>).some(
          (flat) => flat.flat_number === "E2E-101"
        )
      ).toBe(true);

      const unlinkResponse = await request.delete(
        `${apiBaseUrl}/api/admin/staff/${staffId}/link-flat`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: { flat_number: "E2E-101" },
        }
      );
      expect(unlinkResponse.status()).toBe(200);
      const unlinkBody = await unlinkResponse.json();
      expect(
        (unlinkBody.data.assigned_flats as Array<Record<string, unknown>>).some(
          (flat) => flat.flat_number === "E2E-101"
        )
      ).toBe(false);

      // 7. Gate check-in, duplicate check-in rejection, live attendance & check-out
      const checkinResponse = await request.post(`${apiBaseUrl}/api/admin/staff/gate-checkin`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        data: { staff_id: staffId, entry_gate: "Main Gate", remarks: "Morning shift" },
      });
      expect(checkinResponse.status()).toBe(201);
      const checkinBody = await checkinResponse.json();
      expect(checkinBody.success).toBe(true);

      const duplicateCheckinResponse = await request.post(
        `${apiBaseUrl}/api/admin/staff/gate-checkin`,
        {
          headers: { Authorization: `Bearer ${guardSession.accessToken}` },
          data: { staff_id: staffId, entry_gate: "Main Gate" },
        }
      );
      expect(duplicateCheckinResponse.status()).toBe(400);
      const duplicateCheckinBody = await duplicateCheckinResponse.json();
      expect(String(duplicateCheckinBody.message || "")).toContain("already checked in");

      const liveResponse = await request.get(`${apiBaseUrl}/api/admin/staff/live-attendance`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
      });
      expect(liveResponse.status()).toBe(200);
      const liveBody = await liveResponse.json();
      expect(
        (liveBody.data as Array<Record<string, unknown>>).some((entry) => entry.staff_id === staffId)
      ).toBe(true);

      const checkoutResponse = await request.post(`${apiBaseUrl}/api/admin/staff/gate-checkout`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        data: { staff_id: staffId, exit_gate: "Main Gate", remarks: "Shift completed" },
      });
      expect(checkoutResponse.status()).toBe(200);

      // 8. Verify 4-digit pass_code toggle (SN-STAFF: prefix check-in -> bare code check-out)
      const verifyInResponse = await request.post(`${apiBaseUrl}/api/admin/staff/verify-code`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        data: { pass_code: `SN-STAFF:${passCode}`, gate_name: "North Gate" },
      });
      expect(verifyInResponse.status()).toBe(200);
      const verifyInBody = await verifyInResponse.json();
      expect(verifyInBody.data.action).toBe("CHECKED_IN");

      const verifyOutResponse = await request.post(`${apiBaseUrl}/api/admin/staff/verify-code`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        data: { code: passCode, gate_name: "North Gate" },
      });
      expect(verifyOutResponse.status()).toBe(200);
      const verifyOutBody = await verifyOutResponse.json();
      expect(verifyOutBody.data.action).toBe("CHECKED_OUT");

      // 9. Blacklist while inside forces check-out & blocks re-entry; Unblacklist sets Inactive
      await request.post(`${apiBaseUrl}/api/admin/staff/gate-checkin`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        data: { staff_id: staffId, entry_gate: "Main Gate" },
      });

      const blacklistResponse = await request.post(
        `${apiBaseUrl}/api/admin/staff/${staffId}/blacklist`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: { reason: "Unauthorized entry attempt recorded in E2E" },
        }
      );
      expect(blacklistResponse.status()).toBe(200);
      const blacklistBody = await blacklistResponse.json();
      expect(blacklistBody.data.status).toBe("Blacklisted");
      expect(blacklistBody.data.is_currently_inside).toBe(false);

      const blockedVerifyResponse = await request.post(
        `${apiBaseUrl}/api/admin/staff/verify-code`,
        {
          headers: { Authorization: `Bearer ${guardSession.accessToken}` },
          data: { pass_code: passCode },
        }
      );
      expect(blockedVerifyResponse.status()).toBe(400);
      const blockedVerifyBody = await blockedVerifyResponse.json();
      expect(String(blockedVerifyBody.message || "").toLowerCase()).toContain("blacklisted");

      const unblacklistResponse = await request.post(
        `${apiBaseUrl}/api/admin/staff/${staffId}/unblacklist`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: { reason: "Reinstated after committee verification in E2E" },
        }
      );
      expect(unblacklistResponse.status()).toBe(200);
      const unblacklistBody = await unblacklistResponse.json();
      expect(unblacklistBody.data.status).toBe("Inactive");

      // 10. Reports (JSON & CSV)
      const attendanceJsonResponse = await request.get(
        `${apiBaseUrl}/api/admin/staff/reports/attendance-log?category=Cook`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(attendanceJsonResponse.status()).toBe(200);
      const attendanceJsonBody = await attendanceJsonResponse.json();
      expect(attendanceJsonBody.success).toBe(true);
      expect(Array.isArray(attendanceJsonBody.data)).toBe(true);

      const attendanceCsvResponse = await request.get(
        `${apiBaseUrl}/api/admin/staff/reports/attendance-log?format=csv`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(attendanceCsvResponse.status()).toBe(200);
      expect(attendanceCsvResponse.headers()["content-type"]).toContain("text/csv");
      const attendanceCsvText = await attendanceCsvResponse.text();
      expect(attendanceCsvText).toContain("Staff Name,Role,Phone,Entry Gate");

      const blacklistAuditJsonResponse = await request.get(
        `${apiBaseUrl}/api/admin/staff/reports/blacklist-audit`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(blacklistAuditJsonResponse.status()).toBe(200);
      const blacklistAuditJsonBody = await blacklistAuditJsonResponse.json();
      expect(blacklistAuditJsonBody.success).toBe(true);
      expect(
        (blacklistAuditJsonBody.data as Array<Record<string, unknown>>).some(
          (audit) => audit.staff_id === staffId
        )
      ).toBe(true);

      const blacklistAuditCsvResponse = await request.get(
        `${apiBaseUrl}/api/admin/staff/reports/blacklist-audit?format=csv`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(blacklistAuditCsvResponse.status()).toBe(200);
      expect(blacklistAuditCsvResponse.headers()["content-type"]).toContain("text/csv");
      const blacklistAuditCsvText = await blacklistAuditCsvResponse.text();
      expect(blacklistAuditCsvText).toContain("Action Timestamp,Staff Name,Role,Phone");
    });

    test("Resident Registration: POST /api/admin/staff forces Pending_KYC and auto-links resident flat", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);
      const uniqueSuffix = String(Date.now()).slice(-6);
      const residentStaffPhone = `9722${uniqueSuffix}`;

      const createResponse = await request.post(`${apiBaseUrl}/api/admin/staff`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
        data: {
          full_name: `Resident Helper ${uniqueSuffix}`,
          phone_number: residentStaffPhone,
          role_category: "Driver",
          status: "Active",
          is_id_proof_verified: true,
        },
      });
      expect(createResponse.status()).toBe(201);
      const createBody = await createResponse.json();
      expect(createBody.success).toBe(true);
      expect(createBody.data.status).toBe("Pending_KYC");
      expect(createBody.data.is_id_proof_verified).toBe(false);
      expect(Array.isArray(createBody.data.assigned_flats)).toBe(true);
      expect(createBody.data.assigned_flats.length).toBe(1);
    });
  });
});
