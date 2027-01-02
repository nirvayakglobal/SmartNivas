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
}

const ALL_GUARD_GATE_ROUTES: EndpointRouteSpec[] = [
  { routeName: "POST /api/guard/walkin-entry", method: "POST", path: "/api/guard/walkin-entry" },
  {
    routeName: "GET /api/guard/visit-status/:id",
    method: "GET",
    path: "/api/guard/visit-status/999999",
  },
  {
    routeName: "POST /api/guard/verify-passcode",
    method: "POST",
    path: "/api/guard/verify-passcode",
  },
  {
    routeName: "GET /api/guard/active-visitors",
    method: "GET",
    path: "/api/guard/active-visitors",
  },
  {
    routeName: "POST /api/guard/checkout/:id",
    method: "POST",
    path: "/api/guard/checkout/999999",
  },
  {
    routeName: "GET /api/guard/flats-lookup",
    method: "GET",
    path: "/api/guard/flats-lookup",
  },
  {
    routeName: "GET /api/guard/flat-past-visitors/:id",
    method: "GET",
    path: "/api/guard/flat-past-visitors/999999",
  },
  {
    routeName: "GET /api/guard/geofence-config",
    method: "GET",
    path: "/api/guard/geofence-config",
  },
  {
    routeName: "POST /api/guard/location-ping",
    method: "POST",
    path: "/api/guard/location-ping",
  },
];

interface GuardValidationCase {
  caseName: string;
  method: HttpMethod;
  endpointPath: string;
  payload?: Record<string, unknown> | null;
  sendRawInvalidJson?: boolean;
  expectedStatus: number;
  expectedErrorCode?: string;
  expectedMessageSubstring?: string;
}

const VALIDATION_CASES: GuardValidationCase[] = [
  // Walk-in Entry Validations
  {
    caseName: "POST /walkin-entry rejects empty payload with 400",
    method: "POST",
    endpointPath: "/api/guard/walkin-entry",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "Flat ID, visitor full name, and category are required",
  },
  {
    caseName: "POST /walkin-entry rejects invalid JSON body with 400",
    method: "POST",
    endpointPath: "/api/guard/walkin-entry",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedMessageSubstring: "Flat ID, visitor full name, and category are required",
  },
  {
    caseName: "POST /walkin-entry rejects missing flat_id with 400",
    method: "POST",
    endpointPath: "/api/guard/walkin-entry",
    payload: {
      visitor_full_name: "Test Visitor",
      visitor_category: "GUEST",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Flat ID, visitor full name, and category are required",
  },
  {
    caseName: "POST /walkin-entry rejects missing visitor_full_name with 400",
    method: "POST",
    endpointPath: "/api/guard/walkin-entry",
    payload: {
      flat_id: 1,
      visitor_category: "GUEST",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Flat ID, visitor full name, and category are required",
  },
  {
    caseName: "POST /walkin-entry rejects blank visitor_category with 400",
    method: "POST",
    endpointPath: "/api/guard/walkin-entry",
    payload: {
      flat_id: 1,
      visitor_full_name: "Test Visitor",
      visitor_category: "",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Flat ID, visitor full name, and category are required",
  },
  {
    caseName: "POST /walkin-entry rejects unsupported visitor_category with 400",
    method: "POST",
    endpointPath: "/api/guard/walkin-entry",
    payload: {
      flat_id: 1,
      visitor_full_name: "Test Visitor",
      visitor_category: "VENDOR_UNKNOWN",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Category must be one of",
  },
  {
    caseName: "POST /walkin-entry rejects non-existent flat_id outside society with 400",
    method: "POST",
    endpointPath: "/api/guard/walkin-entry",
    payload: {
      flat_id: 99999999,
      visitor_full_name: "Test Visitor",
      visitor_category: "GUEST",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Selected flat does not belong to this society",
  },

  // Visit Status Validations
  {
    caseName: "GET /visit-status/:id returns 404 for non-existent visit_log_id",
    method: "GET",
    endpointPath: "/api/guard/visit-status/99999999",
    expectedStatus: 404,
    expectedMessageSubstring: "Visit record not found",
  },

  // Passcode Verification Validations
  {
    caseName: "POST /verify-passcode rejects empty body with 400",
    method: "POST",
    endpointPath: "/api/guard/verify-passcode",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "Passcode must be a 6-digit number",
  },
  {
    caseName: "POST /verify-passcode rejects short passcode (< 6 digits) with 400",
    method: "POST",
    endpointPath: "/api/guard/verify-passcode",
    payload: { passcode: "12345" },
    expectedStatus: 400,
    expectedMessageSubstring: "Passcode must be a 6-digit number",
  },
  {
    caseName: "POST /verify-passcode rejects long passcode (> 6 digits) with 400",
    method: "POST",
    endpointPath: "/api/guard/verify-passcode",
    payload: { passcode: "1234567" },
    expectedStatus: 400,
    expectedMessageSubstring: "Passcode must be a 6-digit number",
  },
  {
    caseName: "POST /verify-passcode rejects non-numeric passcode with 400",
    method: "POST",
    endpointPath: "/api/guard/verify-passcode",
    payload: { passcode: "12AB56" },
    expectedStatus: 400,
    expectedMessageSubstring: "Passcode must be a 6-digit number",
  },
  {
    caseName: "POST /verify-passcode rejects special-character passcode with 400",
    method: "POST",
    endpointPath: "/api/guard/verify-passcode",
    payload: { passcode: "12@45!" },
    expectedStatus: 400,
    expectedMessageSubstring: "Passcode must be a 6-digit number",
  },
  {
    caseName: "POST /verify-passcode rejects unknown 6-digit passcode with 400",
    method: "POST",
    endpointPath: "/api/guard/verify-passcode",
    payload: { passcode: "000000" },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid or expired passcode",
  },

  // Checkout Validations
  {
    caseName: "POST /checkout/:id rejects non-existent visit_log_id with 400",
    method: "POST",
    endpointPath: "/api/guard/checkout/99999999",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "Unable to check out visitor or already checked out",
  },

  // Location Ping Validations
  {
    caseName: "POST /location-ping rejects empty body with 400",
    method: "POST",
    endpointPath: "/api/guard/location-ping",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "'latitude' and 'longitude' are required",
  },
  {
    caseName: "POST /location-ping rejects missing longitude with 400",
    method: "POST",
    endpointPath: "/api/guard/location-ping",
    payload: { latitude: 19.076 },
    expectedStatus: 400,
    expectedMessageSubstring: "'latitude' and 'longitude' are required",
  },
  {
    caseName: "POST /location-ping rejects missing latitude with 400",
    method: "POST",
    endpointPath: "/api/guard/location-ping",
    payload: { longitude: 72.8777 },
    expectedStatus: 400,
    expectedMessageSubstring: "'latitude' and 'longitude' are required",
  },
  {
    caseName: "POST /location-ping rejects non-numeric latitude with 400",
    method: "POST",
    endpointPath: "/api/guard/location-ping",
    payload: { latitude: "not-a-float", longitude: 72.8777 },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid numeric GPS coordinates",
  },
  {
    caseName: "POST /location-ping rejects non-numeric longitude with 400",
    method: "POST",
    endpointPath: "/api/guard/location-ping",
    payload: { latitude: 19.076, longitude: "not-a-float" },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid numeric GPS coordinates",
  },
  {
    caseName: "POST /location-ping rejects non-numeric accuracy_meters with 400",
    method: "POST",
    endpointPath: "/api/guard/location-ping",
    payload: { latitude: 19.076, longitude: 72.8777, accuracy_meters: "bad" },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid numeric GPS coordinates",
  },
  {
    caseName: "POST /location-ping rejects latitude < -90 with 400",
    method: "POST",
    endpointPath: "/api/guard/location-ping",
    payload: { latitude: -90.0001, longitude: 72.8777 },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid GPS coordinates",
  },
  {
    caseName: "POST /location-ping rejects latitude > 90 with 400",
    method: "POST",
    endpointPath: "/api/guard/location-ping",
    payload: { latitude: 90.0001, longitude: 72.8777 },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid GPS coordinates",
  },
  {
    caseName: "POST /location-ping rejects longitude < -180 with 400",
    method: "POST",
    endpointPath: "/api/guard/location-ping",
    payload: { latitude: 19.076, longitude: -180.0001 },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid GPS coordinates",
  },
  {
    caseName: "POST /location-ping rejects longitude > 180 with 400",
    method: "POST",
    endpointPath: "/api/guard/location-ping",
    payload: { latitude: 19.076, longitude: 180.0001 },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid GPS coordinates",
  },
];

async function sendApiRequest(
  request: Parameters<typeof authenticateGuardViaApi>[0],
  method: HttpMethod,
  url: string,
  options: {
    headers?: Record<string, string>;
    data?: unknown;
  } = {}
) {
  switch (method) {
    case "GET":
      return request.get(url, { headers: options.headers });
    case "POST":
      return request.post(url, { headers: options.headers, data: options.data });
    case "PUT":
      return request.put(url, { headers: options.headers, data: options.data });
    case "PATCH":
      return request.patch(url, { headers: options.headers, data: options.data });
    case "DELETE":
      return request.delete(url, { headers: options.headers, data: options.data });
  }
}

test.describe("A-05 API Contracts — security_guard_gate_controller (/api/guard/*)", () => {
  test.describe("Unauthenticated & Malformed Token Rejection (401)", () => {
    for (const route of ALL_GUARD_GATE_ROUTES) {
      test(`${route.routeName} rejects missing Authorization header with 401`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const response = await sendApiRequest(
          request,
          route.method,
          `${apiBaseUrl}${route.path}`,
          { data: route.method === "GET" ? undefined : {} }
        );
        expect(response.status()).toBe(401);
        const body = await response.json();
        expect(body.success).toBe(false);
      });
    }

    test("GET /api/guard/active-visitors rejects malformed Bearer token with 401", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const response = await request.get(`${apiBaseUrl}/api/guard/active-visitors`, {
        headers: { Authorization: "Bearer invalid.jwt.token.value" },
      });
      expect(response.status()).toBe(401);
      const body = await response.json();
      expect(body.success).toBe(false);
    });
  });

  test.describe("RBAC & Privacy Wall Matrix (403)", () => {
    for (const route of ALL_GUARD_GATE_ROUTES) {
      test(`${route.routeName} blocks SUPER_ADMIN via Privacy Wall with 403`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const superAdminSession = await authenticateSuperAdminViaApi(request);
        const response = await sendApiRequest(
          request,
          route.method,
          `${apiBaseUrl}${route.path}`,
          {
            headers: { Authorization: `Bearer ${superAdminSession.accessToken}` },
            data: route.method === "GET" ? undefined : {},
          }
        );
        expect(response.status()).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("PRIVACY_WALL_RESTRICTION");
      });

      test(`${route.routeName} blocks RESIDENT role with 403`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const memberSession = await authenticateMemberViaOtpApi(request);
        const response = await sendApiRequest(
          request,
          route.method,
          `${apiBaseUrl}${route.path}`,
          {
            headers: { Authorization: `Bearer ${memberSession.accessToken}` },
            data: route.method === "GET" ? undefined : {},
          }
        );
        expect(response.status()).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(["UNAUTHORIZED_ROLE_ACCESS", "INSUFFICIENT_COMMITTEE_PERMISSIONS"]).toContain(
          body.error_code
        );
      });
    }
  });

  test.describe("Parameterized Input Validation Contracts (400 / 404)", () => {
    for (const validationCase of VALIDATION_CASES) {
      test(validationCase.caseName, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const guardSession = await authenticateGuardViaApi(request);
        const headers: Record<string, string> = {
          Authorization: `Bearer ${guardSession.accessToken}`,
        };

        let response;
        if (validationCase.sendRawInvalidJson) {
          headers["Content-Type"] = "application/json";
          response = await request.fetch(`${apiBaseUrl}${validationCase.endpointPath}`, {
            method: validationCase.method,
            headers,
            data: "{invalid-json-payload",
          });
        } else {
          response = await sendApiRequest(
            request,
            validationCase.method,
            `${apiBaseUrl}${validationCase.endpointPath}`,
            {
              headers,
              data: validationCase.method === "GET" ? undefined : validationCase.payload,
            }
          );
        }

        expect(response.status()).toBe(validationCase.expectedStatus);
        const body = await response.json();
        expect(body.success).toBe(false);

        if (validationCase.expectedErrorCode) {
          expect(body.error_code).toBe(validationCase.expectedErrorCode);
        }
        if (validationCase.expectedMessageSubstring) {
          expect(String(body.message || "")).toContain(
            validationCase.expectedMessageSubstring
          );
        }
      });
    }
  });

  test.describe("Read Endpoints & Dual-Role Society Admin Contracts", () => {
    test("GET /api/guard/flats-lookup returns society flats array for GUARD", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);
      const response = await request.get(`${apiBaseUrl}/api/guard/flats-lookup`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
      });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
    });

    test("GET /api/guard/active-visitors returns array for GUARD", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);
      const response = await request.get(`${apiBaseUrl}/api/guard/active-visitors`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
      });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
    });

    test("GET /api/guard/flat-past-visitors/:id returns array for non-existent flat_id", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);
      const response = await request.get(
        `${apiBaseUrl}/api/guard/flat-past-visitors/99999999`,
        {
          headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        }
      );
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.data.length).toBe(0);
    });

    test("GET /api/guard/geofence-config returns society geofence config for GUARD", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);
      const response = await request.get(`${apiBaseUrl}/api/guard/geofence-config`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
      });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(body.data).toBeTruthy();
      expect(typeof body.data).toBe("object");
    });

    test("SOCIETY_ADMIN is authorized to read guard endpoints (flats-lookup & active-visitors)", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const headers = { Authorization: `Bearer ${adminSession.accessToken}` };

      const flatsResp = await request.get(`${apiBaseUrl}/api/guard/flats-lookup`, {
        headers,
      });
      expect(flatsResp.status()).toBe(200);

      const activeResp = await request.get(`${apiBaseUrl}/api/guard/active-visitors`, {
        headers,
      });
      expect(activeResp.status()).toBe(200);
    });
  });

  test.describe("End-to-End Gate Operations Lifecycles", () => {
    test("Walk-in entry -> visit-status (PENDING) -> resident approve -> active-visitors -> flat-past-visitors -> checkout -> double-checkout 400", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);
      const memberSession = await authenticateMemberViaOtpApi(request);
      const guardHeaders = { Authorization: `Bearer ${guardSession.accessToken}` };
      const memberHeaders = { Authorization: `Bearer ${memberSession.accessToken}` };

      const residentFlatId = Number(memberSession.userRecord?.flat_id);
      expect(residentFlatId).toBeGreaterThan(0);

      const uniqueVisitorName = `E2E Walkin Visitor ${Date.now()}`;
      const walkinResp = await request.post(`${apiBaseUrl}/api/guard/walkin-entry`, {
        headers: guardHeaders,
        data: {
          flat_id: residentFlatId,
          visitor_full_name: uniqueVisitorName,
          visitor_phone_number: "9876543210",
          visitor_category: "  delivery  ",
          company_brand_name: "BlueDart",
          vehicle_registration_number: "MH01AB1234",
        },
      });
      expect(walkinResp.status()).toBe(201);
      const walkinBody = await walkinResp.json();
      expect(walkinBody.success).toBe(true);
      const visitLogId = Number(walkinBody.data.visit_log_id);
      expect(visitLogId).toBeGreaterThan(0);
      expect(walkinBody.data.visitor_category).toBe("DELIVERY");
      expect(walkinBody.data.approval_status).toBe("PENDING");

      // Poll visit-status while PENDING
      const pendingStatusResp = await request.get(
        `${apiBaseUrl}/api/guard/visit-status/${visitLogId}`,
        { headers: guardHeaders }
      );
      expect(pendingStatusResp.status()).toBe(200);
      const pendingStatusBody = await pendingStatusResp.json();
      expect(pendingStatusBody.data.approval_status).toBe("PENDING");

      // Resident approves walk-in
      const approveResp = await request.post(`${apiBaseUrl}/api/member/decide-visitor`, {
        headers: memberHeaders,
        data: { visit_log_id: visitLogId, decision: "APPROVED" },
      });
      expect(approveResp.status()).toBe(200);

      // Verify visit-status updated to APPROVED
      const approvedStatusResp = await request.get(
        `${apiBaseUrl}/api/guard/visit-status/${visitLogId}`,
        { headers: guardHeaders }
      );
      expect(approvedStatusResp.status()).toBe(200);
      expect((await approvedStatusResp.json()).data.approval_status).toBe("APPROVED");

      // Verify visitor appears in active-visitors
      const activeResp = await request.get(`${apiBaseUrl}/api/guard/active-visitors`, {
        headers: guardHeaders,
      });
      expect(activeResp.status()).toBe(200);
      const activeVisitors = (await activeResp.json()).data as Array<{
        visit_log_id: number;
        visitor_full_name: string;
      }>;
      expect(activeVisitors.some((visitor) => visitor.visit_log_id === visitLogId)).toBe(
        true
      );

      // Verify visitor appears in flat-past-visitors
      const pastResp = await request.get(
        `${apiBaseUrl}/api/guard/flat-past-visitors/${residentFlatId}`,
        { headers: guardHeaders }
      );
      expect(pastResp.status()).toBe(200);
      const pastVisitors = (await pastResp.json()).data as Array<{
        visitor_full_name: string;
      }>;
      expect(
        pastVisitors.some((visitor) => visitor.visitor_full_name === uniqueVisitorName)
      ).toBe(true);

      // Guard checks out visitor
      const checkoutResp = await request.post(
        `${apiBaseUrl}/api/guard/checkout/${visitLogId}`,
        { headers: guardHeaders, data: {} }
      );
      expect(checkoutResp.status()).toBe(200);
      expect((await checkoutResp.json()).success).toBe(true);

      // Double checkout must fail with 400
      const doubleCheckoutResp = await request.post(
        `${apiBaseUrl}/api/guard/checkout/${visitLogId}`,
        { headers: guardHeaders, data: {} }
      );
      expect(doubleCheckoutResp.status()).toBe(400);
      expect((await doubleCheckoutResp.json()).success).toBe(false);
    });

    test("POST /api/guard/walkin-entry rejects invalid entry_gate_id outside society with 400", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);
      const memberSession = await authenticateMemberViaOtpApi(request);
      const residentFlatId = Number(memberSession.userRecord?.flat_id);

      const response = await request.post(`${apiBaseUrl}/api/guard/walkin-entry`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        data: {
          flat_id: residentFlatId,
          visitor_full_name: "Invalid Gate Visitor",
          visitor_category: "CAB",
          entry_gate_id: 99999999,
        },
      });
      expect(response.status()).toBe(400);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(String(body.message || "")).toContain(
        "Selected entry gate does not belong to this society"
      );
    });

    test("Pre-approval passcode lifecycle: resident creates -> guard verifies (200) -> replay fails (400) -> checkout (200)", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);
      const memberSession = await authenticateMemberViaOtpApi(request);
      const guardHeaders = { Authorization: `Bearer ${guardSession.accessToken}` };
      const memberHeaders = { Authorization: `Bearer ${memberSession.accessToken}` };

      const guestName = `E2E Preapproved Guest ${Date.now()}`;
      const createPreapprovalResp = await request.post(
        `${apiBaseUrl}/api/member/pre-approve-guest`,
        {
          headers: memberHeaders,
          data: {
            expected_visitor_name: guestName,
            visitor_category: "GUEST",
            valid_hours: 4,
          },
        }
      );
      expect(createPreapprovalResp.status()).toBe(201);
      const passcode = String((await createPreapprovalResp.json()).data.passcode);
      expect(passcode).toMatch(/^\d{6}$/);

      // Verify passcode at gate
      const verifyResp = await request.post(`${apiBaseUrl}/api/guard/verify-passcode`, {
        headers: guardHeaders,
        data: { passcode },
      });
      expect(verifyResp.status()).toBe(200);
      const verifyBody = await verifyResp.json();
      expect(verifyBody.success).toBe(true);
      const visitLogId = Number(verifyBody.data.visit_log_id);
      expect(visitLogId).toBeGreaterThan(0);

      try {
        // Consumed passcode cannot be reused
        const replayResp = await request.post(`${apiBaseUrl}/api/guard/verify-passcode`, {
          headers: guardHeaders,
          data: { passcode },
        });
        expect(replayResp.status()).toBe(400);
        expect((await replayResp.json()).success).toBe(false);
      } finally {
        await request.post(`${apiBaseUrl}/api/guard/checkout/${visitLogId}`, {
          headers: guardHeaders,
          data: {},
        });
      }
    });

    test("POST /api/guard/location-ping records valid GPS ping and boundary coordinates", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);
      const guardHeaders = { Authorization: `Bearer ${guardSession.accessToken}` };

      const standardPingResp = await request.post(
        `${apiBaseUrl}/api/guard/location-ping`,
        {
          headers: guardHeaders,
          data: {
            latitude: 19.076,
            longitude: 72.8777,
            accuracy_meters: 12.5,
          },
        }
      );
      expect(standardPingResp.status()).toBe(200);
      const standardBody = await standardPingResp.json();
      expect(standardBody.success).toBe(true);
      expect(typeof standardBody.data.tracking_enabled).toBe("boolean");
      expect(typeof standardBody.data.is_inside_geofence).toBe("boolean");

      // Boundary coordinates (-90, -180) without optional accuracy_meters
      const minBoundaryResp = await request.post(
        `${apiBaseUrl}/api/guard/location-ping`,
        {
          headers: guardHeaders,
          data: { latitude: -90, longitude: -180 },
        }
      );
      expect(minBoundaryResp.status()).toBe(200);

      // Boundary coordinates (90, 180)
      const maxBoundaryResp = await request.post(
        `${apiBaseUrl}/api/guard/location-ping`,
        {
          headers: guardHeaders,
          data: { latitude: 90, longitude: 180 },
        }
      );
      expect(maxBoundaryResp.status()).toBe(200);
    });
  });
});
