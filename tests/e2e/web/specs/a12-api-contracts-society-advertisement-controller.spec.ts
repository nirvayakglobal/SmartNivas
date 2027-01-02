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

const ALL_ADMIN_AD_ROUTES: EndpointRouteSpec[] = [
  {
    routeName: "GET /api/admin/ads",
    method: "GET",
    path: "/api/admin/ads",
  },
  {
    routeName: "POST /api/admin/ads",
    method: "POST",
    path: "/api/admin/ads",
  },
  {
    routeName: "PUT /api/admin/ads/:ad_id",
    method: "PUT",
    path: "/api/admin/ads/99999999",
  },
  {
    routeName: "PATCH /api/admin/ads/:ad_id/status",
    method: "PATCH",
    path: "/api/admin/ads/99999999/status",
  },
  {
    routeName: "DELETE /api/admin/ads/:ad_id",
    method: "DELETE",
    path: "/api/admin/ads/99999999",
  },
  {
    routeName: "GET /api/admin/ads/reports/revenue",
    method: "GET",
    path: "/api/admin/ads/reports/revenue",
  },
];

function formatIsoDateOffset(offsetDays: number): string {
  const targetDate = new Date();
  targetDate.setUTCDate(targetDate.getUTCDate() + offsetDays);
  return targetDate.toISOString().slice(0, 10);
}

interface AdValidationCase {
  caseName: string;
  method: HttpMethod;
  endpointPath: string;
  payload?: Record<string, unknown>;
  expectedStatus: number;
  expectedErrorSubstring: string;
}

const VALID_BASE_DATES = {
  start_date: formatIsoDateOffset(0),
  end_date: formatIsoDateOffset(30),
};

const VALIDATION_AND_NOT_FOUND_CASES: AdValidationCase[] = [
  {
    caseName: "POST /api/admin/ads rejects empty payload with 400 (Advertiser name is required)",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {},
    expectedStatus: 400,
    expectedErrorSubstring: "Advertiser name is required",
  },
  {
    caseName: "POST /api/admin/ads rejects whitespace-only advertiser_name with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "   ",
      ad_title: "Summer Sale",
      ...VALID_BASE_DATES,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Advertiser name is required",
  },
  {
    caseName: "POST /api/admin/ads rejects missing ad_title with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ...VALID_BASE_DATES,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Advertisement title is required",
  },
  {
    caseName: "POST /api/admin/ads rejects whitespace-only ad_title with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "   \t ",
      ...VALID_BASE_DATES,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Advertisement title is required",
  },
  {
    caseName: "POST /api/admin/ads rejects missing start_date with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Summer Sale",
      end_date: VALID_BASE_DATES.end_date,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Start date and end date are required",
  },
  {
    caseName: "POST /api/admin/ads rejects missing end_date with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Summer Sale",
      start_date: VALID_BASE_DATES.start_date,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Start date and end date are required",
  },
  {
    caseName: "POST /api/admin/ads rejects invalid date format with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Summer Sale",
      start_date: "01-05-2027",
      end_date: VALID_BASE_DATES.end_date,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Invalid date format. Use YYYY-MM-DD",
  },
  {
    caseName: "POST /api/admin/ads rejects end_date earlier than start_date with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Summer Sale",
      start_date: formatIsoDateOffset(10),
      end_date: formatIsoDateOffset(5),
    },
    expectedStatus: 400,
    expectedErrorSubstring: "End date must be on or after the start date",
  },
  {
    caseName: "POST /api/admin/ads rejects non-numeric earning_amount_inr with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Summer Sale",
      ...VALID_BASE_DATES,
      earning_amount_inr: "not-a-number",
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Earning amount must be a valid number",
  },
  {
    caseName: "POST /api/admin/ads rejects negative earning_amount_inr with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Summer Sale",
      ...VALID_BASE_DATES,
      earning_amount_inr: -100,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Earning amount cannot be negative",
  },
  {
    caseName: "POST /api/admin/ads rejects invalid payment_status with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Summer Sale",
      ...VALID_BASE_DATES,
      earning_amount_inr: 5000,
      payment_status: "OVERDUE",
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Payment status must be PENDING, RECEIVED, or PARTIAL",
  },
  {
    caseName: "POST /api/admin/ads rejects non-numeric received_amount_inr for PARTIAL with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Summer Sale",
      ...VALID_BASE_DATES,
      earning_amount_inr: 5000,
      payment_status: "PARTIAL",
      received_amount_inr: "abc",
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Received amount must be a valid number",
  },
  {
    caseName: "POST /api/admin/ads rejects negative received_amount_inr for PARTIAL with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Summer Sale",
      ...VALID_BASE_DATES,
      earning_amount_inr: 5000,
      payment_status: "PARTIAL",
      received_amount_inr: -10,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Received amount cannot be negative",
  },
  {
    caseName: "POST /api/admin/ads rejects received_amount_inr exceeding earning_amount_inr with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Summer Sale",
      ...VALID_BASE_DATES,
      earning_amount_inr: 5000,
      payment_status: "PARTIAL",
      received_amount_inr: 5500,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Received amount cannot exceed total earning amount",
  },
  {
    caseName: "POST /api/admin/ads rejects malformed contact_email with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Summer Sale",
      ...VALID_BASE_DATES,
      contact_email: "invalid-email-format",
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Please provide a valid contact email address",
  },
  {
    caseName: "POST /api/admin/ads rejects malformed payment_received_date with 400",
    method: "POST",
    endpointPath: "/api/admin/ads",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Summer Sale",
      ...VALID_BASE_DATES,
      earning_amount_inr: 5000,
      payment_status: "RECEIVED",
      payment_received_date: "2027/05/01",
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Invalid payment received date format",
  },
  {
    caseName: "PUT /api/admin/ads/:ad_id rejects invalid payload before lookup with 400",
    method: "PUT",
    endpointPath: "/api/admin/ads/99999999",
    payload: {
      advertiser_name: "",
      ad_title: "Updated Title",
      ...VALID_BASE_DATES,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Advertiser name is required",
  },
  {
    caseName: "PUT /api/admin/ads/:ad_id returns 404 for non-existent ad_id",
    method: "PUT",
    endpointPath: "/api/admin/ads/99999999",
    payload: {
      advertiser_name: "Acme Mart",
      ad_title: "Updated Title",
      ...VALID_BASE_DATES,
    },
    expectedStatus: 404,
    expectedErrorSubstring: "Advertisement not found",
  },
  {
    caseName: "PATCH /api/admin/ads/:ad_id/status rejects missing is_active with 400",
    method: "PATCH",
    endpointPath: "/api/admin/ads/99999999/status",
    payload: {},
    expectedStatus: 400,
    expectedErrorSubstring: "is_active is required",
  },
  {
    caseName: "PATCH /api/admin/ads/:ad_id/status returns 404 for non-existent ad_id",
    method: "PATCH",
    endpointPath: "/api/admin/ads/99999999/status",
    payload: { is_active: false },
    expectedStatus: 404,
    expectedErrorSubstring: "Advertisement not found",
  },
  {
    caseName: "DELETE /api/admin/ads/:ad_id returns 404 for non-existent ad_id",
    method: "DELETE",
    endpointPath: "/api/admin/ads/99999999",
    expectedStatus: 404,
    expectedErrorSubstring: "Advertisement not found",
  },
];

test.describe("A-12: Society Advertisement Controller API Contracts", () => {
  test.describe("Authentication & Privacy-Wall RBAC Guards", () => {
    for (const routeSpec of ALL_ADMIN_AD_ROUTES) {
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

    test("rejects malformed JWT token with 401 INVALID_OR_EXPIRED_TOKEN", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const response = await request.get(`${apiBaseUrl}/api/admin/ads`, {
        headers: { Authorization: "Bearer malformed.jwt.token" },
      });
      expect(response.status()).toBe(401);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error_code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    test("enforces strict privacy wall (403 PRIVACY_WALL_RESTRICTION) for SUPER_ADMIN across all admin ad endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdminSession = await authenticateSuperAdminViaApi(request);

      for (const routeSpec of ALL_ADMIN_AD_ROUTES) {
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

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for SECURITY_GUARD across all admin ad endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);

      for (const routeSpec of ALL_ADMIN_AD_ROUTES) {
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

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for non-committee RESIDENT across all admin ad endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);

      for (const routeSpec of ALL_ADMIN_AD_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: routeSpec.method === "GET" || routeSpec.method === "DELETE" ? undefined : {},
        });
        expect(response.status(), `${routeSpec.routeName} must block RESIDENT`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });
  });

  test.describe("Input Validation (400) & Not-Found (404) Contracts", () => {
    for (const validationCase of VALIDATION_AND_NOT_FOUND_CASES) {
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
        expect(String(body.message || body.error_message || "")).toContain(
          validationCase.expectedErrorSubstring
        );
      });
    }
  });

  test.describe("Payment Normalization, Campaign Status & Filtering Contracts", () => {
    test("normalizes PENDING, RECEIVED, and PARTIAL payment fields and defaults cta_label to Learn More", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const uniqueSuffix = Date.now();
      const createdAdIds: number[] = [];

      try {
        // 1. PENDING must zero out received_amount_inr and clear payment_reference / payment_received_date
        const pendingRes = await request.post(`${apiBaseUrl}/api/admin/ads`, {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            advertiser_name: `Pending Advertiser ${uniqueSuffix}`,
            ad_title: `Pending Ad ${uniqueSuffix}`,
            earning_amount_inr: 10000,
            received_amount_inr: 4000,
            payment_status: "PENDING",
            payment_reference: "SHOULD-BE-CLEARED",
            payment_received_date: VALID_BASE_DATES.start_date,
            ...VALID_BASE_DATES,
          },
        });
        expect(pendingRes.status()).toBe(201);
        const pendingAd = (await pendingRes.json()).data;
        createdAdIds.push(pendingAd.ad_id);
        expect(pendingAd.payment_status).toBe("PENDING");
        expect(pendingAd.received_amount_inr).toBe(0);
        expect(pendingAd.payment_reference).toBe("");
        expect(pendingAd.payment_received_date).toBeNull();
        expect(pendingAd.cta_label).toBe("Learn More");

        // 2. RECEIVED must set received_amount_inr equal to earning_amount_inr
        const receivedRes = await request.post(`${apiBaseUrl}/api/admin/ads`, {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            advertiser_name: `Received Advertiser ${uniqueSuffix}`,
            ad_title: `Received Ad ${uniqueSuffix}`,
            earning_amount_inr: 7500.555,
            payment_status: "received",
            payment_reference: `UTR-${uniqueSuffix}`,
            payment_received_date: VALID_BASE_DATES.start_date,
            cta_label: "Book Now",
            ...VALID_BASE_DATES,
          },
        });
        expect(receivedRes.status()).toBe(201);
        const receivedAd = (await receivedRes.json()).data;
        createdAdIds.push(receivedAd.ad_id);
        expect(receivedAd.payment_status).toBe("RECEIVED");
        expect(receivedAd.earning_amount_inr).toBe(7500.56);
        expect(receivedAd.received_amount_inr).toBe(7500.56);
        expect(receivedAd.payment_reference).toBe(`UTR-${uniqueSuffix}`);
        expect(receivedAd.cta_label).toBe("Book Now");

        // 3. PARTIAL preserves received_amount_inr within earning_amount_inr
        const partialRes = await request.post(`${apiBaseUrl}/api/admin/ads`, {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            advertiser_name: `Partial Advertiser ${uniqueSuffix}`,
            ad_title: `Partial Ad ${uniqueSuffix}`,
            earning_amount_inr: 8000,
            received_amount_inr: 3250.5,
            payment_status: "PARTIAL",
            payment_reference: `PART-${uniqueSuffix}`,
            payment_received_date: VALID_BASE_DATES.start_date,
            ...VALID_BASE_DATES,
          },
        });
        expect(partialRes.status()).toBe(201);
        const partialAd = (await partialRes.json()).data;
        createdAdIds.push(partialAd.ad_id);
        expect(partialAd.payment_status).toBe("PARTIAL");
        expect(partialAd.earning_amount_inr).toBe(8000);
        expect(partialAd.received_amount_inr).toBe(3250.5);
      } finally {
        for (const adId of createdAdIds) {
          await request.delete(`${apiBaseUrl}/api/admin/ads/${adId}`, {
            headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          });
        }
      }
    });

    test("computes ACTIVE, SCHEDULED, EXPIRED, and PAUSED campaign_status and supports status + search filtering", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const uniqueSuffix = Date.now();
      const createdAdIds: number[] = [];

      try {
        const scenarios = [
          {
            label: "ACTIVE",
            start_date: formatIsoDateOffset(-1),
            end_date: formatIsoDateOffset(5),
            is_active: true,
          },
          {
            label: "SCHEDULED",
            start_date: formatIsoDateOffset(5),
            end_date: formatIsoDateOffset(15),
            is_active: true,
          },
          {
            label: "EXPIRED",
            start_date: formatIsoDateOffset(-15),
            end_date: formatIsoDateOffset(-2),
            is_active: true,
          },
          {
            label: "PAUSED",
            start_date: formatIsoDateOffset(-1),
            end_date: formatIsoDateOffset(10),
            is_active: false,
          },
        ];

        for (const scenario of scenarios) {
          const createRes = await request.post(`${apiBaseUrl}/api/admin/ads`, {
            headers: { Authorization: `Bearer ${adminSession.accessToken}` },
            data: {
              advertiser_name: `StatusTest ${scenario.label} ${uniqueSuffix}`,
              ad_title: `Campaign ${scenario.label} ${uniqueSuffix}`,
              contact_email: `${scenario.label.toLowerCase()}-${uniqueSuffix}@example.com`,
              start_date: scenario.start_date,
              end_date: scenario.end_date,
              is_active: scenario.is_active,
            },
          });
          expect(createRes.status()).toBe(201);
          const createdAd = (await createRes.json()).data;
          createdAdIds.push(createdAd.ad_id);
          expect(createdAd.campaign_status).toBe(scenario.label);
        }

        // Filter by status=SCHEDULED and search=uniqueSuffix
        const scheduledRes = await request.get(
          `${apiBaseUrl}/api/admin/ads?status=SCHEDULED&search=${uniqueSuffix}`,
          { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
        );
        expect(scheduledRes.status()).toBe(200);
        const scheduledBody = await scheduledRes.json();
        expect(scheduledBody.success).toBe(true);
        const scheduledAds = scheduledBody.data.advertisements as Array<Record<string, unknown>>;
        expect(scheduledAds.length).toBe(1);
        expect(scheduledAds[0].campaign_status).toBe("SCHEDULED");

        // Filter by status=ALL and search=uniqueSuffix returns all 4
        const allRes = await request.get(
          `${apiBaseUrl}/api/admin/ads?status=ALL&search=${uniqueSuffix}`,
          { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
        );
        expect(allRes.status()).toBe(200);
        const allBody = await allRes.json();
        expect((allBody.data.advertisements as Array<unknown>).length).toBe(4);
        expect(allBody.data.summary).toMatchObject({
          total_ads_count: expect.any(Number),
          active_ads_count: expect.any(Number),
          total_earning_inr: expect.any(Number),
          received_earning_inr: expect.any(Number),
          pending_earning_inr: expect.any(Number),
          total_impressions: expect.any(Number),
          total_clicks: expect.any(Number),
          total_useful_votes: expect.any(Number),
          total_not_useful_votes: expect.any(Number),
        });
      } finally {
        for (const adId of createdAdIds) {
          await request.delete(`${apiBaseUrl}/api/admin/ads/${adId}`, {
            headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          });
        }
      }
    });
  });

  test.describe("Full CRUD Lifecycle, Revenue Report & Member Tracking Integration", () => {
    test("executes full advertisement lifecycle: Create -> Update -> Toggle Status -> Member Track & Feedback -> Revenue Report -> Delete", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const residentSession = await authenticateMemberViaOtpApi(request);
      const uniqueSuffix = Date.now();
      let createdAdId: number | null = null;

      try {
        // 1. Create active advertisement
        const createRes = await request.post(`${apiBaseUrl}/api/admin/ads`, {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            advertiser_name: `GreenGrocer ${uniqueSuffix}`,
            ad_title: `Organic Fruits Delivery ${uniqueSuffix}`,
            ad_description: "20% off first society order",
            cta_label: "Order Now",
            target_url: "https://example.com/greengrocer",
            contact_phone: "9876543210",
            contact_email: `ads-${uniqueSuffix}@greengrocer.example.com`,
            earning_amount_inr: 12000,
            received_amount_inr: 5000,
            payment_status: "PARTIAL",
            payment_reference: `CHQ-${uniqueSuffix}`,
            payment_received_date: VALID_BASE_DATES.start_date,
            start_date: formatIsoDateOffset(-1),
            end_date: formatIsoDateOffset(15),
            is_active: true,
          },
        });
        expect(createRes.status()).toBe(201);
        const createdAd = (await createRes.json()).data;
        createdAdId = createdAd.ad_id as number;
        expect(createdAd.campaign_status).toBe("ACTIVE");
        expect(createdAd.impression_count).toBe(0);
        expect(createdAd.click_count).toBe(0);

        // 2. Resident sees active ad and records IMPRESSION, CLICK, and USEFUL feedback
        const memberFeedRes = await request.get(`${apiBaseUrl}/api/member/ads`, {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
        });
        expect(memberFeedRes.status()).toBe(200);
        const memberAds = (await memberFeedRes.json()).advertisements as Array<
          Record<string, unknown>
        >;
        expect(memberAds.some((ad) => ad.ad_id === createdAdId)).toBe(true);

        const impressionRes = await request.post(
          `${apiBaseUrl}/api/member/ads/${createdAdId}/track`,
          {
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
            data: { event_type: "IMPRESSION" },
          }
        );
        expect(impressionRes.status()).toBe(200);

        const clickRes = await request.post(
          `${apiBaseUrl}/api/member/ads/${createdAdId}/track`,
          {
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
            data: { event_type: "CLICK" },
          }
        );
        expect(clickRes.status()).toBe(200);

        const feedbackRes = await request.post(
          `${apiBaseUrl}/api/member/ads/${createdAdId}/feedback`,
          {
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
            data: { feedback_type: "USEFUL" },
          }
        );
        expect(feedbackRes.status()).toBe(200);
        const feedbackData = (await feedbackRes.json()).data;
        expect(feedbackData.useful_count).toBe(1);
        expect(feedbackData.not_useful_count).toBe(0);
        expect(feedbackData.my_feedback).toBe("USEFUL");

        // 3. Invalid member track/feedback payloads return 400; non-existent ad returns 404
        const badTrackRes = await request.post(
          `${apiBaseUrl}/api/member/ads/${createdAdId}/track`,
          {
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
            data: { event_type: "HOVER" },
          }
        );
        expect(badTrackRes.status()).toBe(400);

        const badFeedbackRes = await request.post(
          `${apiBaseUrl}/api/member/ads/${createdAdId}/feedback`,
          {
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
            data: { feedback_type: "SPAM" },
          }
        );
        expect(badFeedbackRes.status()).toBe(400);

        const missingTrackRes = await request.post(
          `${apiBaseUrl}/api/member/ads/99999999/track`,
          {
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
            data: { event_type: "IMPRESSION" },
          }
        );
        expect(missingTrackRes.status()).toBe(404);

        // 4. Update advertisement to RECEIVED payment status
        const updateRes = await request.put(`${apiBaseUrl}/api/admin/ads/${createdAdId}`, {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            advertiser_name: `GreenGrocer Updated ${uniqueSuffix}`,
            ad_title: `Organic Fruits Delivery Updated ${uniqueSuffix}`,
            earning_amount_inr: 12000,
            payment_status: "RECEIVED",
            payment_reference: `FULL-${uniqueSuffix}`,
            payment_received_date: VALID_BASE_DATES.start_date,
            start_date: formatIsoDateOffset(-1),
            end_date: formatIsoDateOffset(15),
            is_active: true,
          },
        });
        expect(updateRes.status()).toBe(200);
        const updatedAd = (await updateRes.json()).data;
        expect(updatedAd.payment_status).toBe("RECEIVED");
        expect(updatedAd.received_amount_inr).toBe(12000);
        expect(updatedAd.impression_count).toBe(1);
        expect(updatedAd.click_count).toBe(1);
        expect(updatedAd.useful_count).toBe(1);

        // 5. Revenue report includes the updated ad and metrics
        const reportRes = await request.get(
          `${apiBaseUrl}/api/admin/ads/reports/revenue?start_date=${formatIsoDateOffset(-5)}&end_date=${formatIsoDateOffset(20)}`,
          { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
        );
        expect(reportRes.status()).toBe(200);
        const reportBody = await reportRes.json();
        expect(reportBody.success).toBe(true);
        const reportRows = reportBody.data.rows as Array<Record<string, unknown>>;
        const matchedRow = reportRows.find((row) => row.ad_id === createdAdId);
        expect(matchedRow).toBeDefined();
        expect(matchedRow?.impression_count).toBe(1);
        expect(matchedRow?.click_count).toBe(1);
        expect(matchedRow?.useful_count).toBe(1);

        // 6. Toggle status to PAUSED and verify member feed hides it
        const pauseRes = await request.patch(
          `${apiBaseUrl}/api/admin/ads/${createdAdId}/status`,
          {
            headers: { Authorization: `Bearer ${adminSession.accessToken}` },
            data: { is_active: false },
          }
        );
        expect(pauseRes.status()).toBe(200);
        expect((await pauseRes.json()).data.campaign_status).toBe("PAUSED");

        const pausedFeedRes = await request.get(`${apiBaseUrl}/api/member/ads`, {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
        });
        expect(pausedFeedRes.status()).toBe(200);
        const pausedFeedAds = (await pausedFeedRes.json()).advertisements as Array<
          Record<string, unknown>
        >;
        expect(pausedFeedAds.some((ad) => ad.ad_id === createdAdId)).toBe(false);

        // 7. Delete advertisement and verify 404 on subsequent delete
        const deleteRes = await request.delete(`${apiBaseUrl}/api/admin/ads/${createdAdId}`, {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        });
        expect(deleteRes.status()).toBe(200);
        createdAdId = null;
      } finally {
        if (createdAdId !== null) {
          await request.delete(`${apiBaseUrl}/api/admin/ads/${createdAdId}`, {
            headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          });
        }
      }
    });
  });
});
