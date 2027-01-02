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
  adminOnly?: boolean;
  residentOnly?: boolean;
}

const ALL_COMMUNITY_ENGAGEMENT_ROUTES: EndpointRouteSpec[] = [
  { routeName: "GET /api/community/amenities", method: "GET", path: "/api/community/amenities" },
  { routeName: "POST /api/community/amenities", method: "POST", path: "/api/community/amenities", adminOnly: true },
  { routeName: "PATCH /api/community/amenities/bookings/:id/status", method: "PATCH", path: "/api/community/amenities/bookings/99999999/status", adminOnly: true },
  { routeName: "GET /api/community/polls", method: "GET", path: "/api/community/polls" },
  { routeName: "POST /api/community/polls", method: "POST", path: "/api/community/polls", adminOnly: true },
  { routeName: "PATCH /api/community/polls/:id/status", method: "PATCH", path: "/api/community/polls/99999999/status", adminOnly: true },
  { routeName: "POST /api/community/polls/:id/vote", method: "POST", path: "/api/community/polls/99999999/vote", residentOnly: true },
  { routeName: "GET /api/community/documents", method: "GET", path: "/api/community/documents" },
  { routeName: "POST /api/community/documents", method: "POST", path: "/api/community/documents", adminOnly: true },
  { routeName: "DELETE /api/community/documents/:id", method: "DELETE", path: "/api/community/documents/99999999", adminOnly: true },
  { routeName: "GET /api/community/emergency-contacts", method: "GET", path: "/api/community/emergency-contacts" },
  { routeName: "POST /api/community/emergency-contacts", method: "POST", path: "/api/community/emergency-contacts", adminOnly: true },
  { routeName: "DELETE /api/community/emergency-contacts/:id", method: "DELETE", path: "/api/community/emergency-contacts/99999999", adminOnly: true },
];

interface CommunityValidationCase {
  caseName: string;
  actor: "SOCIETY_ADMIN" | "RESIDENT";
  method: HttpMethod;
  endpointPath: string;
  payload?: Record<string, unknown>;
  expectedStatus: number;
  expectedMessageSubstring: string;
}

const VALIDATION_CASES: CommunityValidationCase[] = [
  // Amenities Catalog & Booking Status
  {
    caseName: "POST /amenities rejects missing amenity_name with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/amenities",
    payload: { capacity_label: "20 Guests", rental_fee_inr: 500 },
    expectedStatus: 400,
    expectedMessageSubstring: "Amenity name is required",
  },
  {
    caseName: "POST /amenities rejects whitespace-only amenity_name with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/amenities",
    payload: { amenity_name: "   " },
    expectedStatus: 400,
    expectedMessageSubstring: "Amenity name is required",
  },
  {
    caseName: "POST /amenities rejects non-alphanumeric amenity_name and amenity_id with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/amenities",
    payload: { amenity_name: "!!!", amenity_id: "---" },
    expectedStatus: 400,
    expectedMessageSubstring: "Valid amenity identifier is required",
  },
  {
    caseName: "PATCH /amenities/bookings/:id/status rejects missing booking_status with 400",
    actor: "SOCIETY_ADMIN",
    method: "PATCH",
    endpointPath: "/api/community/amenities/bookings/99999999/status",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "Booking status must be CONFIRMED, PENDING, or CANCELLED",
  },
  {
    caseName: "PATCH /amenities/bookings/:id/status rejects invalid booking_status with 400",
    actor: "SOCIETY_ADMIN",
    method: "PATCH",
    endpointPath: "/api/community/amenities/bookings/99999999/status",
    payload: { booking_status: "APPROVED" },
    expectedStatus: 400,
    expectedMessageSubstring: "Booking status must be CONFIRMED, PENDING, or CANCELLED",
  },
  {
    caseName: "PATCH /amenities/bookings/:id/status returns 400 for non-existent booking_id",
    actor: "SOCIETY_ADMIN",
    method: "PATCH",
    endpointPath: "/api/community/amenities/bookings/99999999/status",
    payload: { booking_status: "CONFIRMED" },
    expectedStatus: 400,
    expectedMessageSubstring: "Amenity booking not found",
  },

  // Polls & Voting
  {
    caseName: "POST /polls rejects missing title with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/polls",
    payload: { options: ["Yes", "No"] },
    expectedStatus: 400,
    expectedMessageSubstring: "Poll title is required",
  },
  {
    caseName: "POST /polls rejects whitespace-only title with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/polls",
    payload: { title: "   ", options: ["Yes", "No"] },
    expectedStatus: 400,
    expectedMessageSubstring: "Poll title is required",
  },
  {
    caseName: "POST /polls rejects missing options with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/polls",
    payload: { title: "Install EV Chargers?" },
    expectedStatus: 400,
    expectedMessageSubstring: "At least two poll options are required",
  },
  {
    caseName: "POST /polls rejects single option with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/polls",
    payload: { title: "Install EV Chargers?", options: ["Yes"] },
    expectedStatus: 400,
    expectedMessageSubstring: "At least two poll options are required",
  },
  {
    caseName: "POST /polls rejects blank second option with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/polls",
    payload: { title: "Install EV Chargers?", options: ["Yes", "   "] },
    expectedStatus: 400,
    expectedMessageSubstring: "At least two poll options are required",
  },
  {
    caseName: "PATCH /polls/:id/status rejects missing poll_status with 400",
    actor: "SOCIETY_ADMIN",
    method: "PATCH",
    endpointPath: "/api/community/polls/99999999/status",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "Poll status must be OPEN or CLOSED",
  },
  {
    caseName: "PATCH /polls/:id/status rejects invalid poll_status with 400",
    actor: "SOCIETY_ADMIN",
    method: "PATCH",
    endpointPath: "/api/community/polls/99999999/status",
    payload: { poll_status: "PAUSED" },
    expectedStatus: 400,
    expectedMessageSubstring: "Poll status must be OPEN or CLOSED",
  },
  {
    caseName: "PATCH /polls/:id/status returns 400 for non-existent poll_id",
    actor: "SOCIETY_ADMIN",
    method: "PATCH",
    endpointPath: "/api/community/polls/99999999/status",
    payload: { poll_status: "CLOSED" },
    expectedStatus: 400,
    expectedMessageSubstring: "Poll not found",
  },
  {
    caseName: "POST /polls/:id/vote rejects empty option_ids with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/community/polls/99999999/vote",
    payload: { option_ids: [] },
    expectedStatus: 400,
    expectedMessageSubstring: "Please select at least one option",
  },
  {
    caseName: "POST /polls/:id/vote rejects missing option_ids with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/community/polls/99999999/vote",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "Please select at least one option",
  },
  {
    caseName: "POST /polls/:id/vote returns 400 for non-existent poll_id",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/community/polls/99999999/vote",
    payload: { option_ids: [1] },
    expectedStatus: 400,
    expectedMessageSubstring: "Poll not found",
  },

  // Document Vault
  {
    caseName: "POST /documents rejects missing document_title with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/documents",
    payload: { file_url: "https://example.com/bylaws.pdf" },
    expectedStatus: 400,
    expectedMessageSubstring: "document_title and file_data_url are required",
  },
  {
    caseName: "POST /documents rejects whitespace-only document_title with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/documents",
    payload: { document_title: "   ", file_url: "https://example.com/bylaws.pdf" },
    expectedStatus: 400,
    expectedMessageSubstring: "document_title and file_data_url are required",
  },
  {
    caseName: "POST /documents rejects missing file_data_url and file_url with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/documents",
    payload: { document_title: "Society Bylaws 2026" },
    expectedStatus: 400,
    expectedMessageSubstring: "document_title and file_data_url are required",
  },
  {
    caseName: "POST /documents rejects cross-society /uploads path with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/documents",
    payload: {
      document_title: "Cross Tenant Probe",
      file_url: "/uploads/Society_999999/documents/secret.pdf",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Cross-society or invalid upload URL reference is not permitted",
  },
  {
    caseName: "POST /documents rejects path traversal in /uploads path with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/documents",
    payload: {
      document_title: "Traversal Probe",
      file_url: "/uploads/Society_1/../secret.pdf",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Cross-society or invalid upload URL reference is not permitted",
  },
  {
    caseName: "DELETE /documents/:id returns 404 for non-existent document_id",
    actor: "SOCIETY_ADMIN",
    method: "DELETE",
    endpointPath: "/api/community/documents/99999999",
    expectedStatus: 404,
    expectedMessageSubstring: "Document not found",
  },

  // Emergency Contacts
  {
    caseName: "POST /emergency-contacts rejects missing title with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/emergency-contacts",
    payload: { phone_number: "9876543210" },
    expectedStatus: 400,
    expectedMessageSubstring: "Contact title and phone_number are required",
  },
  {
    caseName: "POST /emergency-contacts rejects missing phone_number with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/emergency-contacts",
    payload: { title: "Main Gate Security" },
    expectedStatus: 400,
    expectedMessageSubstring: "Contact title and phone_number are required",
  },
  {
    caseName: "POST /emergency-contacts rejects whitespace-only title and phone_number with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/community/emergency-contacts",
    payload: { title: "  ", phone_number: "  " },
    expectedStatus: 400,
    expectedMessageSubstring: "Contact title and phone_number are required",
  },
  {
    caseName: "DELETE /emergency-contacts/:id returns 404 for non-existent contact_id",
    actor: "SOCIETY_ADMIN",
    method: "DELETE",
    endpointPath: "/api/community/emergency-contacts/99999999",
    expectedStatus: 404,
    expectedMessageSubstring: "Emergency contact not found",
  },
];

test.describe("A-10: Community Engagement Controller API Contracts", () => {
  test.describe("Authentication & Privacy-Wall RBAC Guards", () => {
    for (const routeSpec of ALL_COMMUNITY_ENGAGEMENT_ROUTES) {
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
      const response = await request.get(`${apiBaseUrl}/api/community/polls`, {
        headers: { Authorization: "Bearer malformed.jwt.token" },
      });
      expect(response.status()).toBe(401);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error_code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    test("enforces strict privacy wall (403 PRIVACY_WALL_RESTRICTION) for SUPER_ADMIN across community endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdminSession = await authenticateSuperAdminViaApi(request);

      for (const routeSpec of ALL_COMMUNITY_ENGAGEMENT_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${superAdminSession.accessToken}` },
          data: routeSpec.method === "GET" || routeSpec.method === "DELETE" ? undefined : {},
        });
        expect(response.status(), `${routeSpec.routeName} must block SUPER_ADMIN`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("PRIVACY_WALL_RESTRICTION");
      }
    });

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for SECURITY_GUARD across community endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);

      for (const routeSpec of ALL_COMMUNITY_ENGAGEMENT_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${guardSession.accessToken}` },
          data: routeSpec.method === "GET" || routeSpec.method === "DELETE" ? undefined : {},
        });
        expect(response.status(), `${routeSpec.routeName} must block SECURITY_GUARD`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for RESIDENT on admin-only community endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);

      for (const routeSpec of ALL_COMMUNITY_ENGAGEMENT_ROUTES.filter((route) => route.adminOnly)) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: routeSpec.method === "DELETE" ? undefined : {},
        });
        expect(response.status(), `${routeSpec.routeName} must block RESIDENT`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for SOCIETY_ADMIN on resident-only voting endpoint", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      const response = await request.post(`${apiBaseUrl}/api/community/polls/99999999/vote`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: { option_ids: [1] },
      });
      expect(response.status()).toBe(403);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
    });
  });

  test.describe("Parameterized Input & Payload Validations", () => {
    for (const validationCase of VALIDATION_CASES) {
      test(validationCase.caseName, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const session =
          validationCase.actor === "RESIDENT"
            ? await authenticateMemberViaOtpApi(request)
            : await authenticateSocietyAdminViaApi(request);

        const response = await request.fetch(`${apiBaseUrl}${validationCase.endpointPath}`, {
          method: validationCase.method,
          headers: { Authorization: `Bearer ${session.accessToken}` },
          data: validationCase.payload,
        });

        expect(response.status()).toBe(validationCase.expectedStatus);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(String(body.message || "")).toContain(validationCase.expectedMessageSubstring);
      });
    }
  });

  test.describe("CRUD Lifecycles, Voting Rules & Tenant Scoping", () => {
    test("Amenities: POST upsert, GET list, and numeric clamping persist correctly", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const residentSession = await authenticateMemberViaOtpApi(request);
      const uniqueSuffix = Date.now();
      const amenityId = `e2e_club_${uniqueSuffix}`;
      const amenityName = `E2E Sky Lounge ${uniqueSuffix}`;

      const createResponse = await request.post(`${apiBaseUrl}/api/community/amenities`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          amenity_id: amenityId,
          amenity_name: amenityName,
          capacity_label: "40 Guests",
          rental_fee_inr: -150,
          deposit_inr: 2500,
          weekly_quota: 0,
          description: "Rooftop lounge for society events",
          is_active: true,
        },
      });
      expect(createResponse.status()).toBe(201);
      const createBody = await createResponse.json();
      expect(createBody.success).toBe(true);
      expect(createBody.data.amenity_id).toBe(amenityId);
      expect(createBody.data.amenity_name).toBe(amenityName);
      expect(Number(createBody.data.rental_fee_inr)).toBe(0);
      expect(Number(createBody.data.deposit_inr)).toBe(2500);
      expect(Number(createBody.data.weekly_quota)).toBe(1);

      const residentListResponse = await request.get(`${apiBaseUrl}/api/community/amenities`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
      });
      expect(residentListResponse.status()).toBe(200);
      const residentListBody = await residentListResponse.json();
      expect(residentListBody.success).toBe(true);
      const listedAmenity = (residentListBody.data as Array<Record<string, unknown>>).find(
        (row) => row.amenity_id === amenityId
      );
      expect(listedAmenity).toBeDefined();
      expect(listedAmenity?.amenity_name).toBe(amenityName);

      // Upsert existing amenity_id
      const upsertResponse = await request.post(`${apiBaseUrl}/api/community/amenities`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          amenity_id: amenityId,
          amenity_name: `${amenityName} Renovated`,
          capacity_label: "60 Guests",
          rental_fee_inr: 1500,
          deposit_inr: 3000,
          weekly_quota: 3,
          is_active: true,
        },
      });
      expect(upsertResponse.status()).toBe(201);
      const upsertBody = await upsertResponse.json();
      expect(upsertBody.data.amenity_name).toBe(`${amenityName} Renovated`);
      expect(Number(upsertBody.data.rental_fee_inr)).toBe(1500);
    });

    test("Polls & Voting: SINGLE choice rules, invalid option, duplicate flat vote, CLOSED rejection, and MULTIPLE choice voting", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const residentSession = await authenticateMemberViaOtpApi(request);
      const uniqueSuffix = Date.now();

      // 1. Create SINGLE choice poll
      const createSingleRes = await request.post(`${apiBaseUrl}/api/community/polls`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          title: `E2E Solar Panel Poll ${uniqueSuffix}`,
          description: "Approve rooftop solar installation?",
          poll_type: "SINGLE",
          is_public_results: true,
          options: ["Approve", "Reject", "Abstain"],
        },
      });
      expect(createSingleRes.status()).toBe(201);
      const createSingleBody = await createSingleRes.json();
      expect(createSingleBody.success).toBe(true);
      const singlePollId = createSingleBody.data.poll_id as number;
      expect(typeof singlePollId).toBe("number");

      // 2. Fetch polls as RESIDENT and locate options
      const pollsListRes = await request.get(`${apiBaseUrl}/api/community/polls`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
      });
      expect(pollsListRes.status()).toBe(200);
      const pollsListBody = await pollsListRes.json();
      const createdPoll = (pollsListBody.data as Array<Record<string, unknown>>).find(
        (poll) => poll.poll_id === singlePollId
      );
      expect(createdPoll).toBeDefined();
      expect(createdPoll?.poll_status).toBe("OPEN");
      const options = createdPoll?.options as Array<Record<string, unknown>>;
      expect(options.length).toBe(3);
      const firstOptionId = options[0].option_id as number;
      const secondOptionId = options[1].option_id as number;

      // 3. Reject multiple options on SINGLE choice poll
      const multiOnSingleRes = await request.post(
        `${apiBaseUrl}/api/community/polls/${singlePollId}/vote`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: { option_ids: [firstOptionId, secondOptionId] },
        }
      );
      expect(multiOnSingleRes.status()).toBe(400);
      const multiOnSingleBody = await multiOnSingleRes.json();
      expect(multiOnSingleBody.message).toContain("This poll allows selecting only one option");

      // 4. Reject invalid option_id
      const invalidOptRes = await request.post(
        `${apiBaseUrl}/api/community/polls/${singlePollId}/vote`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: { option_ids: [99999999] },
        }
      );
      expect(invalidOptRes.status()).toBe(400);
      const invalidOptBody = await invalidOptRes.json();
      expect(invalidOptBody.message).toContain("One or more selected options are invalid");

      // 5. Cast valid vote
      const validVoteRes = await request.post(
        `${apiBaseUrl}/api/community/polls/${singlePollId}/vote`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: { option_ids: [firstOptionId] },
        }
      );
      expect(validVoteRes.status()).toBe(200);
      const validVoteBody = await validVoteRes.json();
      expect(validVoteBody.success).toBe(true);

      // 6. Reject duplicate flat vote
      const duplicateVoteRes = await request.post(
        `${apiBaseUrl}/api/community/polls/${singlePollId}/vote`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: { option_ids: [secondOptionId] },
        }
      );
      expect(duplicateVoteRes.status()).toBe(400);
      const duplicateVoteBody = await duplicateVoteRes.json();
      expect(duplicateVoteBody.message).toContain("Your flat has already cast its vote on this poll");

      // 7. Close poll and verify CLOSED poll rejects new votes
      const createClosedPollRes = await request.post(`${apiBaseUrl}/api/community/polls`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          title: `E2E Closed Poll ${uniqueSuffix}`,
          poll_type: "SINGLE",
          options: ["Option A", "Option B"],
        },
      });
      expect(createClosedPollRes.status()).toBe(201);
      const closedPollId = (await createClosedPollRes.json()).data.poll_id as number;

      const closeRes = await request.patch(
        `${apiBaseUrl}/api/community/polls/${closedPollId}/status`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: { poll_status: "closed" },
        }
      );
      expect(closeRes.status()).toBe(200);
      const closeBody = await closeRes.json();
      expect(closeBody.message).toContain("CLOSED");

      const voteClosedRes = await request.post(
        `${apiBaseUrl}/api/community/polls/${closedPollId}/vote`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: { option_ids: [1] },
        }
      );
      expect(voteClosedRes.status()).toBe(400);
      const voteClosedBody = await voteClosedRes.json();
      expect(voteClosedBody.message).toContain("This poll is closed for voting");

      // 8. Create MULTIPLE choice poll and cast multi-option vote
      const createMultiRes = await request.post(`${apiBaseUrl}/api/community/polls`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          title: `E2E Festival Activities ${uniqueSuffix}`,
          poll_type: "MULTIPLE",
          options: ["Live Music", "Food Stalls", "Kids Games"],
        },
      });
      expect(createMultiRes.status()).toBe(201);
      const multiPollId = (await createMultiRes.json()).data.poll_id as number;

      const multiPollsList = await request.get(`${apiBaseUrl}/api/community/polls`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
      });
      const multiPoll = ((await multiPollsList.json()).data as Array<Record<string, unknown>>).find(
        (poll) => poll.poll_id === multiPollId
      );
      const multiOptions = multiPoll?.options as Array<Record<string, unknown>>;
      const multiVoteRes = await request.post(
        `${apiBaseUrl}/api/community/polls/${multiPollId}/vote`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: { option_ids: [multiOptions[0].option_id, multiOptions[2].option_id] },
        }
      );
      expect(multiVoteRes.status()).toBe(200);
    });

    test("Document Vault: POST upload (Base64 & access_scope), GET list, and DELETE lifecycle", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const residentSession = await authenticateMemberViaOtpApi(request);
      const uniqueSuffix = Date.now();
      const sampleBase64 = Buffer.from(`SmartNivas E2E Document ${uniqueSuffix}`).toString("base64");

      const uploadRes = await request.post(`${apiBaseUrl}/api/community/documents`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          document_title: `E2E Society Rules ${uniqueSuffix}`,
          folder_name: "Governance",
          file_name: `rules_${uniqueSuffix}.txt`,
          file_data_url: `data:text/plain;base64,${sampleBase64}`,
          access_scope: "RESIDENT_TENANT",
          file_size_label: "1 KB",
        },
      });
      expect(uploadRes.status()).toBe(201);
      const uploadBody = await uploadRes.json();
      expect(uploadBody.success).toBe(true);
      const docId = uploadBody.data.document_id as number;
      expect(typeof docId).toBe("number");

      // Both admin and resident see RESIDENT_TENANT document
      const residentDocsRes = await request.get(`${apiBaseUrl}/api/community/documents`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
      });
      expect(residentDocsRes.status()).toBe(200);
      const residentDocs = (await residentDocsRes.json()).data as Array<Record<string, unknown>>;
      const uploadedDoc = residentDocs.find((doc) => doc.document_id === docId);
      expect(uploadedDoc).toBeDefined();
      expect(uploadedDoc?.folder_name).toBe("Governance");
      expect(uploadedDoc?.access_scope).toBe("RESIDENT_TENANT");

      // Delete document and verify 404 on repeat delete
      const deleteRes = await request.delete(`${apiBaseUrl}/api/community/documents/${docId}`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(deleteRes.status()).toBe(200);
      const deleteBody = await deleteRes.json();
      expect(deleteBody.success).toBe(true);

      const repeatDeleteRes = await request.delete(`${apiBaseUrl}/api/community/documents/${docId}`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(repeatDeleteRes.status()).toBe(404);
    });

    test("Emergency Contacts: POST create, GET list, and DELETE lifecycle", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const residentSession = await authenticateMemberViaOtpApi(request);
      const uniqueSuffix = Date.now();
      const contactTitle = `E2E Fire Desk ${uniqueSuffix}`;

      const createRes = await request.post(`${apiBaseUrl}/api/community/emergency-contacts`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          title: contactTitle,
          subtitle: "24x7 Emergency Response",
          phone_number: "9811122233",
          icon_name: "flame-outline",
          sort_order: 5,
        },
      });
      expect(createRes.status()).toBe(201);
      const createBody = await createRes.json();
      expect(createBody.success).toBe(true);
      const contactId = createBody.data.contact_id as number;
      expect(typeof contactId).toBe("number");

      const listRes = await request.get(`${apiBaseUrl}/api/community/emergency-contacts`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
      });
      expect(listRes.status()).toBe(200);
      const listBody = await listRes.json();
      const createdContact = (listBody.data as Array<Record<string, unknown>>).find(
        (contact) => contact.contact_id === contactId
      );
      expect(createdContact).toBeDefined();
      expect(createdContact?.title).toBe(contactTitle);
      expect(createdContact?.phone_number).toBe("9811122233");

      const deleteRes = await request.delete(
        `${apiBaseUrl}/api/community/emergency-contacts/${contactId}`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(deleteRes.status()).toBe(200);

      const repeatDeleteRes = await request.delete(
        `${apiBaseUrl}/api/community/emergency-contacts/${contactId}`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(repeatDeleteRes.status()).toBe(404);
    });
  });
});
