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

const ALL_RESIDENT_MEMBER_ROUTES: EndpointRouteSpec[] = [
  { routeName: "GET /api/member/pending-visitors", method: "GET", path: "/api/member/pending-visitors" },
  { routeName: "POST /api/member/decide-visitor", method: "POST", path: "/api/member/decide-visitor" },
  { routeName: "POST /api/member/pre-approve-guest", method: "POST", path: "/api/member/pre-approve-guest" },
  { routeName: "GET /api/member/activity-history", method: "GET", path: "/api/member/activity-history" },
  { routeName: "GET /api/member/dashboard-summary", method: "GET", path: "/api/member/dashboard-summary" },
  { routeName: "GET /api/member/access-profile", method: "GET", path: "/api/member/access-profile" },
  { routeName: "GET /api/member/committee/overview", method: "GET", path: "/api/member/committee/overview" },
  { routeName: "GET /api/member/committee/visitors", method: "GET", path: "/api/member/committee/visitors" },
  { routeName: "GET /api/member/committee/notices", method: "GET", path: "/api/member/committee/notices" },
  { routeName: "POST /api/member/committee/notices", method: "POST", path: "/api/member/committee/notices" },
  {
    routeName: "GET /api/member/committee/payment-submissions",
    method: "GET",
    path: "/api/member/committee/payment-submissions",
  },
  {
    routeName: "POST /api/member/committee/payment-submissions/:id/approve",
    method: "POST",
    path: "/api/member/committee/payment-submissions/999999/approve",
  },
  {
    routeName: "POST /api/member/committee/payment-submissions/bulk-approve",
    method: "POST",
    path: "/api/member/committee/payment-submissions/bulk-approve",
  },
  {
    routeName: "POST /api/member/committee/payment-submissions/:id/reject",
    method: "POST",
    path: "/api/member/committee/payment-submissions/999999/reject",
  },
  { routeName: "GET /api/member/family-members", method: "GET", path: "/api/member/family-members" },
  { routeName: "POST /api/member/family-members", method: "POST", path: "/api/member/family-members" },
  { routeName: "PUT /api/member/family-members/:id", method: "PUT", path: "/api/member/family-members/999999" },
  { routeName: "DELETE /api/member/family-members/:id", method: "DELETE", path: "/api/member/family-members/999999" },
  { routeName: "GET /api/member/amenities/bookings", method: "GET", path: "/api/member/amenities/bookings" },
  { routeName: "POST /api/member/amenities/bookings", method: "POST", path: "/api/member/amenities/bookings" },
  { routeName: "GET /api/member/vehicles", method: "GET", path: "/api/member/vehicles" },
  { routeName: "POST /api/member/vehicles", method: "POST", path: "/api/member/vehicles" },
  { routeName: "GET /api/member/visitor-parking", method: "GET", path: "/api/member/visitor-parking" },
  { routeName: "POST /api/member/visitor-parking", method: "POST", path: "/api/member/visitor-parking" },
  { routeName: "GET /api/member/ads", method: "GET", path: "/api/member/ads" },
  { routeName: "POST /api/member/ads/:id/track", method: "POST", path: "/api/member/ads/999999/track" },
  { routeName: "POST /api/member/ads/:id/feedback", method: "POST", path: "/api/member/ads/999999/feedback" },
];

interface MemberValidationCase {
  caseName: string;
  actor: "RESIDENT" | "SOCIETY_ADMIN";
  method: HttpMethod;
  endpointPath: string;
  payload?: Record<string, unknown>;
  expectedStatus: number;
  expectedMessageSubstring?: string;
}

const VALIDATION_CASES: MemberValidationCase[] = [
  // Visitor Decisions
  {
    caseName: "POST /decide-visitor rejects missing visit_log_id and decision with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/decide-visitor",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "visit_log_id and decision are required",
  },
  {
    caseName: "POST /decide-visitor rejects missing decision with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/decide-visitor",
    payload: { visit_log_id: 999999 },
    expectedStatus: 400,
    expectedMessageSubstring: "visit_log_id and decision are required",
  },
  {
    caseName: "POST /decide-visitor rejects non-integer visit_log_id with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/decide-visitor",
    payload: { visit_log_id: "not-an-int", decision: "APPROVED" },
    expectedStatus: 400,
    expectedMessageSubstring: "visit_log_id must be a valid integer",
  },
  {
    caseName: "POST /decide-visitor rejects invalid decision enum with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/decide-visitor",
    payload: { visit_log_id: 999999, decision: "MAYBE" },
    expectedStatus: 400,
    expectedMessageSubstring: "APPROVED, DENIED, or LEAVE_AT_GATE",
  },
  {
    caseName: "POST /decide-visitor rejects unknown visit_log_id with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/decide-visitor",
    payload: { visit_log_id: 99999999, decision: "APPROVED" },
    expectedStatus: 400,
    expectedMessageSubstring: "not pending or already resolved",
  },

  // Guest Pre-Approval
  {
    caseName: "POST /pre-approve-guest rejects missing expected_visitor_name with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/pre-approve-guest",
    payload: { visitor_category: "GUEST", valid_hours: 12 },
    expectedStatus: 400,
    expectedMessageSubstring: "Visitor name is required",
  },
  {
    caseName: "POST /pre-approve-guest rejects empty expected_visitor_name with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/pre-approve-guest",
    payload: { expected_visitor_name: "", visitor_category: "GUEST", valid_hours: 12 },
    expectedStatus: 400,
    expectedMessageSubstring: "Visitor name is required",
  },
  {
    caseName: "POST /pre-approve-guest rejects non-integer valid_hours with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/pre-approve-guest",
    payload: { expected_visitor_name: "Guest A", valid_hours: "twelve" },
    expectedStatus: 400,
    expectedMessageSubstring: "valid_hours must be a valid integer",
  },

  // Committee Notices & Payment Submissions (tested via SOCIETY_ADMIN who holds committee permissions)
  {
    caseName: "POST /committee/notices rejects missing notice_title with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/member/committee/notices",
    payload: { notice_body_content: "Body content" },
    expectedStatus: 400,
    expectedMessageSubstring: "Notice title and body content are required",
  },
  {
    caseName: "POST /committee/notices rejects whitespace-only notice_title with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/member/committee/notices",
    payload: { notice_title: "   ", notice_body_content: "Body content" },
    expectedStatus: 400,
    expectedMessageSubstring: "Notice title and body content are required",
  },
  {
    caseName: "POST /committee/notices rejects whitespace-only notice_body_content with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/member/committee/notices",
    payload: { notice_title: "Valid Title", notice_body_content: "   " },
    expectedStatus: 400,
    expectedMessageSubstring: "Notice title and body content are required",
  },
  {
    caseName: "POST /committee/payment-submissions/:id/approve rejects unknown submission_id with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/member/committee/payment-submissions/99999999/approve",
    payload: {},
    expectedStatus: 400,
  },
  {
    caseName: "POST /committee/payment-submissions/bulk-approve rejects empty submission_ids with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/member/committee/payment-submissions/bulk-approve",
    payload: { submission_ids: [], approve_all_pending: false },
    expectedStatus: 400,
  },
  {
    caseName: "POST /committee/payment-submissions/:id/reject rejects unknown submission_id with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/member/committee/payment-submissions/99999999/reject",
    payload: { rejection_reason: "Invalid UTR" },
    expectedStatus: 400,
  },

  // Family Members (Create & Update & Delete)
  {
    caseName: "POST /family-members rejects missing full_name with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/family-members",
    payload: { relationship_type: "SPOUSE" },
    expectedStatus: 400,
    expectedMessageSubstring: "Member full name is required",
  },
  {
    caseName: "POST /family-members rejects whitespace-only full_name with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/family-members",
    payload: { full_name: "   ", relationship_type: "SPOUSE" },
    expectedStatus: 400,
    expectedMessageSubstring: "Member full name is required",
  },
  {
    caseName: "POST /family-members rejects 1-char full_name (min - 1) with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/family-members",
    payload: { full_name: "A", relationship_type: "SPOUSE" },
    expectedStatus: 400,
    expectedMessageSubstring: "at least 2 characters",
  },
  {
    caseName: "POST /family-members rejects 9-digit phone_number (min - 1) with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/family-members",
    payload: { full_name: "Valid Name", phone_number: "987654321" },
    expectedStatus: 400,
    expectedMessageSubstring: "valid 10-digit mobile number",
  },
  {
    caseName: "POST /family-members rejects 16-digit phone_number (max + 1) with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/family-members",
    payload: { full_name: "Valid Name", phone_number: "1234567890123456" },
    expectedStatus: 400,
    expectedMessageSubstring: "valid 10-digit mobile number",
  },
  {
    caseName: "POST /family-members rejects malformed email with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/family-members",
    payload: { full_name: "Valid Name", email: "not-an-email" },
    expectedStatus: 400,
    expectedMessageSubstring: "valid email address",
  },
  {
    caseName: "POST /family-members rejects >160-char email (max + 1) with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/family-members",
    payload: {
      full_name: "Valid Name",
      email: `${"a".repeat(155)}@example.com`,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "valid email address",
  },
  {
    caseName: "PUT /family-members/:id rejects missing full_name with 400",
    actor: "RESIDENT",
    method: "PUT",
    endpointPath: "/api/member/family-members/99999999",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "Member full name is required",
  },
  {
    caseName: "PUT /family-members/:id rejects 1-char full_name with 400",
    actor: "RESIDENT",
    method: "PUT",
    endpointPath: "/api/member/family-members/99999999",
    payload: { full_name: "X" },
    expectedStatus: 400,
    expectedMessageSubstring: "at least 2 characters",
  },
  {
    caseName: "PUT /family-members/:id rejects invalid phone_number with 400",
    actor: "RESIDENT",
    method: "PUT",
    endpointPath: "/api/member/family-members/99999999",
    payload: { full_name: "Valid Name", phone_number: "12345" },
    expectedStatus: 400,
    expectedMessageSubstring: "valid 10-digit mobile number",
  },
  {
    caseName: "PUT /family-members/:id rejects invalid email with 400",
    actor: "RESIDENT",
    method: "PUT",
    endpointPath: "/api/member/family-members/99999999",
    payload: { full_name: "Valid Name", email: "invalid@" },
    expectedStatus: 400,
    expectedMessageSubstring: "valid email address",
  },
  {
    caseName: "PUT /family-members/:id rejects unknown member_user_id with 400",
    actor: "RESIDENT",
    method: "PUT",
    endpointPath: "/api/member/family-members/99999999",
    payload: { full_name: "Unknown Member", relationship_type: "OTHER" },
    expectedStatus: 400,
    expectedMessageSubstring: "Family member not found",
  },
  {
    caseName: "DELETE /family-members/:id rejects unknown member_user_id with 400",
    actor: "RESIDENT",
    method: "DELETE",
    endpointPath: "/api/member/family-members/99999999",
    expectedStatus: 400,
    expectedMessageSubstring: "Family member not found",
  },

  // Amenity Bookings
  {
    caseName: "POST /amenities/bookings rejects missing required fields with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/amenities/bookings",
    payload: { amenity_id: "clubhouse" },
    expectedStatus: 400,
    expectedMessageSubstring: "amenity_id, amenity_name, date_iso, and slot are required",
  },
  {
    caseName: "POST /amenities/bookings rejects invalid date_iso format with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/amenities/bookings",
    payload: {
      amenity_id: "clubhouse",
      amenity_name: "Clubhouse",
      date_iso: "31-12-2099",
      slot: "10:00 AM - 11:00 AM",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid booking date format",
  },
  {
    caseName: "POST /amenities/bookings rejects past date_iso with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/amenities/bookings",
    payload: {
      amenity_id: "clubhouse",
      amenity_name: "Clubhouse",
      date_iso: "2020-01-01",
      slot: "10:00 AM - 11:00 AM",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "past date",
  },

  // Vehicles
  {
    caseName: "POST /vehicles rejects missing make_model and plate_number with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/vehicles",
    payload: { vehicle_type: "4-Wheeler" },
    expectedStatus: 400,
    expectedMessageSubstring: "make_model and plate_number are required",
  },
  {
    caseName: "POST /vehicles rejects whitespace-only plate_number with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/vehicles",
    payload: { make_model: "Honda City", plate_number: "   " },
    expectedStatus: 400,
    expectedMessageSubstring: "make_model and plate_number are required",
  },

  // Visitor Parking
  {
    caseName: "POST /visitor-parking rejects missing guest_name with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/visitor-parking",
    payload: { slot_window: "Today" },
    expectedStatus: 400,
    expectedMessageSubstring: "guest_name is required",
  },
  {
    caseName: "POST /visitor-parking rejects whitespace-only guest_name with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/visitor-parking",
    payload: { guest_name: "   ", slot_window: "Today" },
    expectedStatus: 400,
    expectedMessageSubstring: "guest_name is required",
  },

  // Advertisements Tracking & Feedback
  {
    caseName: "POST /ads/:id/track rejects invalid event_type with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/ads/99999999/track",
    payload: { event_type: "HOVER" },
    expectedStatus: 400,
    expectedMessageSubstring: "IMPRESSION or CLICK",
  },
  {
    caseName: "POST /ads/:id/track returns 404 for unknown ad_id",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/ads/99999999/track",
    payload: { event_type: "CLICK" },
    expectedStatus: 404,
    expectedMessageSubstring: "Advertisement not found",
  },
  {
    caseName: "POST /ads/:id/feedback rejects empty feedback_type with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/ads/99999999/feedback",
    payload: { feedback_type: "" },
    expectedStatus: 400,
    expectedMessageSubstring: "USEFUL or NOT_USEFUL",
  },
  {
    caseName: "POST /ads/:id/feedback rejects invalid feedback_type with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/ads/99999999/feedback",
    payload: { feedback_type: "SPAM" },
    expectedStatus: 400,
    expectedMessageSubstring: "USEFUL or NOT_USEFUL",
  },
  {
    caseName: "POST /ads/:id/feedback returns 404 for unknown ad_id",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/member/ads/99999999/feedback",
    payload: { feedback_type: "USEFUL" },
    expectedStatus: 404,
    expectedMessageSubstring: "Advertisement not found",
  },
];

test.describe("A-04: Resident Member App Controller API Contracts", () => {
  test.describe("Authentication & Privacy-Wall RBAC Guards", () => {
    for (const routeSpec of ALL_RESIDENT_MEMBER_ROUTES) {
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
      const response = await request.get(`${apiBaseUrl}/api/member/dashboard-summary`, {
        headers: { Authorization: "Bearer malformed.jwt.token" },
      });
      expect(response.status()).toBe(401);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error_code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    test("enforces strict privacy wall (403 PRIVACY_WALL_RESTRICTION) for SUPER_ADMIN across member endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdminSession = await authenticateSuperAdminViaApi(request);
      const sampleRoutes: EndpointRouteSpec[] = [
        { routeName: "GET /pending-visitors", method: "GET", path: "/api/member/pending-visitors" },
        { routeName: "GET /activity-history", method: "GET", path: "/api/member/activity-history" },
        { routeName: "GET /family-members", method: "GET", path: "/api/member/family-members" },
        { routeName: "GET /vehicles", method: "GET", path: "/api/member/vehicles" },
        { routeName: "GET /amenities/bookings", method: "GET", path: "/api/member/amenities/bookings" },
        { routeName: "GET /ads", method: "GET", path: "/api/member/ads" },
        { routeName: "GET /committee/overview", method: "GET", path: "/api/member/committee/overview" },
      ];

      for (const routeSpec of sampleRoutes) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${superAdminSession.accessToken}` },
        });
        expect(response.status(), `${routeSpec.routeName} must block SUPER_ADMIN`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("PRIVACY_WALL_RESTRICTION");
      }
    });

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for SECURITY_GUARD", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);
      const guardForbiddenPaths = [
        "/api/member/pending-visitors",
        "/api/member/activity-history",
        "/api/member/family-members",
        "/api/member/amenities/bookings",
        "/api/member/vehicles",
        "/api/member/visitor-parking",
        "/api/member/ads",
        "/api/member/committee/overview",
      ];

      for (const endpointPath of guardForbiddenPaths) {
        const response = await request.get(`${apiBaseUrl}${endpointPath}`, {
          headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        });
        expect(response.status(), `${endpointPath} must block SECURITY_GUARD`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });

    test("blocks SOCIETY_ADMIN from resident-only endpoints with 403 UNAUTHORIZED_ROLE_ACCESS", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const residentOnlyPaths = [
        "/api/member/pending-visitors",
        "/api/member/activity-history",
        "/api/member/family-members",
        "/api/member/amenities/bookings",
        "/api/member/vehicles",
        "/api/member/visitor-parking",
        "/api/member/ads",
      ];

      for (const endpointPath of residentOnlyPaths) {
        const response = await request.get(`${apiBaseUrl}${endpointPath}`, {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        });
        expect(response.status(), `${endpointPath} must block SOCIETY_ADMIN`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });

    test("enforces committee RBAC check for RESIDENT on /committee/* endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const memberSession = await authenticateMemberViaOtpApi(request);
      const response = await request.get(`${apiBaseUrl}/api/member/committee/overview`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
      });
      expect([200, 403]).toContain(response.status());
      const body = await response.json();
      if (response.status() === 403) {
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      } else {
        expect(body.success).toBe(true);
      }
    });

    test("rejects unauthorized X-Flat-Id override with 400", async ({ request }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const memberSession = await authenticateMemberViaOtpApi(request);
      const response = await request.get(`${apiBaseUrl}/api/member/pending-visitors`, {
        headers: {
          Authorization: `Bearer ${memberSession.accessToken}`,
          "X-Flat-Id": "99999999",
        },
      });
      expect(response.status()).toBe(400);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.message).toContain("No flat associated with user");
    });

    test("rejects self-deletion on DELETE /family-members/:id with 400", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const memberSession = await authenticateMemberViaOtpApi(request);
      const userId = Number(memberSession.userRecord.user_id);
      const response = await request.delete(
        `${apiBaseUrl}/api/member/family-members/${userId}`,
        {
          headers: { Authorization: `Bearer ${memberSession.accessToken}` },
        }
      );
      expect(response.status()).toBe(400);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.message).toContain("cannot remove your own primary account");
    });
  });

  test.describe("Parameterized Field & Payload Validation Matrix", () => {
    for (const testCase of VALIDATION_CASES) {
      test(testCase.caseName, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const session =
          testCase.actor === "SOCIETY_ADMIN"
            ? await authenticateSocietyAdminViaApi(request)
            : await authenticateMemberViaOtpApi(request);

        const response = await request.fetch(
          `${apiBaseUrl}${testCase.endpointPath}`,
          {
            method: testCase.method,
            headers: {
              Authorization: `Bearer ${session.accessToken}`,
              "Content-Type": "application/json",
            },
            data: testCase.payload,
          }
        );

        expect(response.status()).toBe(testCase.expectedStatus);
        const body = await response.json();
        expect(body.success).toBe(false);
        if (testCase.expectedMessageSubstring) {
          expect(String(body.message || "")).toContain(
            testCase.expectedMessageSubstring
          );
        }
      });
    }
  });

  test.describe("Read Endpoints & Stateful Persistence Contracts", () => {
    test("GET /dashboard-summary and GET /access-profile return resident context and RBAC profile", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const memberSession = await authenticateMemberViaOtpApi(request);

      const summaryRes = await request.get(`${apiBaseUrl}/api/member/dashboard-summary`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
      });
      expect(summaryRes.status()).toBe(200);
      const summaryBody = await summaryRes.json();
      expect(summaryBody.success).toBe(true);
      expect(summaryBody.data).toHaveProperty("user");
      expect(summaryBody.data).toHaveProperty("flats");
      expect(typeof summaryBody.data.pending_visitors_count).toBe("number");
      expect(Array.isArray(summaryBody.data.pending_visitors)).toBe(true);

      const accessRes = await request.get(`${apiBaseUrl}/api/member/access-profile`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
      });
      expect(accessRes.status()).toBe(200);
      const accessBody = await accessRes.json();
      expect(accessBody.success).toBe(true);
      expect(accessBody.data).toBeTruthy();
    });

    test("POST /pre-approve-guest creates 6-digit passcode and persists in GET /activity-history", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const memberSession = await authenticateMemberViaOtpApi(request);
      const uniqueVisitorName = `A04 PreApproval ${Date.now()}`;

      const createRes = await request.post(`${apiBaseUrl}/api/member/pre-approve-guest`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
        data: {
          expected_visitor_name: uniqueVisitorName,
          visitor_category: "GUEST",
          valid_hours: 6,
        },
      });
      expect(createRes.status()).toBe(201);
      const createBody = await createRes.json();
      expect(createBody.success).toBe(true);
      expect(createBody.data.passcode).toMatch(/^\d{6}$/);

      const historyRes = await request.get(`${apiBaseUrl}/api/member/activity-history`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
      });
      expect(historyRes.status()).toBe(200);
      const historyBody = await historyRes.json();
      expect(historyBody.success).toBe(true);
      expect(Array.isArray(historyBody.data.visits)).toBe(true);
      expect(Array.isArray(historyBody.data.pre_approvals)).toBe(true);
      const found = historyBody.data.pre_approvals.some(
        (item: Record<string, unknown>) =>
          item.expected_visitor_name === uniqueVisitorName
      );
      expect(found).toBe(true);
    });

    test("Family Members CRUD persistence: POST -> GET -> PUT -> DELETE", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const memberSession = await authenticateMemberViaOtpApi(request);
      const uniqueSuffix = String(Date.now()).slice(-6);
      const initialName = `A04 Family ${uniqueSuffix}`;
      const updatedName = `A04 Family Updated ${uniqueSuffix}`;

      const createRes = await request.post(`${apiBaseUrl}/api/member/family-members`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
        data: {
          full_name: initialName,
          relationship_type: "BROTHER",
          stays_regularly: true,
          receive_security_alerts: false,
        },
      });
      expect(createRes.status()).toBe(201);
      const createBody = await createRes.json();
      expect(createBody.success).toBe(true);
      const memberUserId = createBody.data.member.user_id;
      expect(memberUserId).toBeTruthy();

      const listRes = await request.get(`${apiBaseUrl}/api/member/family-members`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
      });
      expect(listRes.status()).toBe(200);
      const listBody = await listRes.json();
      expect(listBody.success).toBe(true);
      expect(
        listBody.data.members.some(
          (member: Record<string, unknown>) => member.user_id === memberUserId
        )
      ).toBe(true);

      const updateRes = await request.put(
        `${apiBaseUrl}/api/member/family-members/${memberUserId}`,
        {
          headers: { Authorization: `Bearer ${memberSession.accessToken}` },
          data: {
            full_name: updatedName,
            relationship_type: "SON",
            stays_regularly: false,
            receive_security_alerts: false,
          },
        }
      );
      expect(updateRes.status()).toBe(200);
      const updateBody = await updateRes.json();
      expect(updateBody.success).toBe(true);
      expect(updateBody.data.member.full_name).toBe(updatedName);

      const deleteRes = await request.delete(
        `${apiBaseUrl}/api/member/family-members/${memberUserId}`,
        {
          headers: { Authorization: `Bearer ${memberSession.accessToken}` },
        }
      );
      expect(deleteRes.status()).toBe(200);
      const deleteBody = await deleteRes.json();
      expect(deleteBody.success).toBe(true);
    });

    test("POST /amenities/bookings persists booking and rejects conflicting slot with 400", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const memberSession = await authenticateMemberViaOtpApi(request);
      const futureDate = "2028-11-15";
      const uniqueAmenityId = `a04_hall_${Date.now()}`;
      const timeSlot = "06:00 PM - 07:00 PM";

      const bookRes = await request.post(`${apiBaseUrl}/api/member/amenities/bookings`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
        data: {
          amenity_id: uniqueAmenityId,
          amenity_name: "A04 Test Hall",
          date_iso: futureDate,
          slot: timeSlot,
        },
      });
      expect(bookRes.status()).toBe(201);
      const bookBody = await bookRes.json();
      expect(bookBody.success).toBe(true);

      const conflictRes = await request.post(
        `${apiBaseUrl}/api/member/amenities/bookings`,
        {
          headers: { Authorization: `Bearer ${memberSession.accessToken}` },
          data: {
            amenity_id: uniqueAmenityId,
            amenity_name: "A04 Test Hall",
            date_iso: futureDate,
            slot: timeSlot,
          },
        }
      );
      expect(conflictRes.status()).toBe(400);
      const conflictBody = await conflictRes.json();
      expect(conflictBody.success).toBe(false);
      expect(conflictBody.message).toContain("already booked");

      const listRes = await request.get(`${apiBaseUrl}/api/member/amenities/bookings`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
      });
      expect(listRes.status()).toBe(200);
      const listBody = await listRes.json();
      expect(listBody.success).toBe(true);
      expect(Array.isArray(listBody.data)).toBe(true);
    });

    test("POST /vehicles persists vehicle, rejects duplicate plate with 400, and appears in GET /vehicles", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const memberSession = await authenticateMemberViaOtpApi(request);
      const uniquePlate = `MH12A${String(Date.now()).slice(-5)}`;

      const createRes = await request.post(`${apiBaseUrl}/api/member/vehicles`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
        data: {
          vehicle_type: "4-Wheeler",
          make_model: "Hyundai Creta",
          plate_number: uniquePlate,
        },
      });
      expect(createRes.status()).toBe(201);
      const createBody = await createRes.json();
      expect(createBody.success).toBe(true);

      const dupRes = await request.post(`${apiBaseUrl}/api/member/vehicles`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
        data: {
          vehicle_type: "4-Wheeler",
          make_model: "Hyundai Creta",
          plate_number: uniquePlate,
        },
      });
      expect(dupRes.status()).toBe(400);
      const dupBody = await dupRes.json();
      expect(dupBody.success).toBe(false);
      expect(dupBody.message).toContain("already registered");

      const listRes = await request.get(`${apiBaseUrl}/api/member/vehicles`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
      });
      expect(listRes.status()).toBe(200);
      const listBody = await listRes.json();
      expect(listBody.success).toBe(true);
      expect(
        listBody.data.some(
          (vehicle: Record<string, unknown>) => vehicle.plate_number === uniquePlate
        )
      ).toBe(true);
    });

    test("POST /visitor-parking persists pass and appears in GET /visitor-parking", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const memberSession = await authenticateMemberViaOtpApi(request);
      const guestName = `A04 Parking Guest ${Date.now()}`;

      const createRes = await request.post(`${apiBaseUrl}/api/member/visitor-parking`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
        data: { guest_name: guestName, slot_window: "Evening 6PM-9PM" },
      });
      expect(createRes.status()).toBe(201);
      const createBody = await createRes.json();
      expect(createBody.success).toBe(true);

      const listRes = await request.get(`${apiBaseUrl}/api/member/visitor-parking`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
      });
      expect(listRes.status()).toBe(200);
      const listBody = await listRes.json();
      expect(listBody.success).toBe(true);
      expect(
        listBody.data.some(
          (pass: Record<string, unknown>) => pass.guest_name === guestName
        )
      ).toBe(true);
    });

    test("GET /ads returns active society advertisements array", async ({ request }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const memberSession = await authenticateMemberViaOtpApi(request);
      const adsRes = await request.get(`${apiBaseUrl}/api/member/ads`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
      });
      expect(adsRes.status()).toBe(200);
      const adsBody = await adsRes.json();
      expect(adsBody.success).toBe(true);
      expect(Array.isArray(adsBody.advertisements)).toBe(true);
    });
  });
});
