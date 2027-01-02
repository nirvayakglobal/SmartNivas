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

const ADMIN_ONLY_BILLING_ROUTES: EndpointRouteSpec[] = [
  { routeName: "GET /api/admin/billing/configuration", method: "GET", path: "/api/admin/billing/configuration" },
  { routeName: "PUT /api/admin/billing/configuration", method: "PUT", path: "/api/admin/billing/configuration" },
  { routeName: "POST /api/admin/billing/heads", method: "POST", path: "/api/admin/billing/heads" },
  { routeName: "GET /api/admin/billing/dashboard-summary", method: "GET", path: "/api/admin/billing/dashboard-summary" },
  { routeName: "POST /api/admin/billing/invoices/preview", method: "POST", path: "/api/admin/billing/invoices/preview" },
  { routeName: "POST /api/admin/billing/invoices/generate", method: "POST", path: "/api/admin/billing/invoices/generate" },
  {
    routeName: "PUT /api/admin/billing/flats/:flat_id/classification",
    method: "PUT",
    path: "/api/admin/billing/flats/999999/classification",
  },
  { routeName: "GET /api/admin/billing/ledger", method: "GET", path: "/api/admin/billing/ledger" },
  { routeName: "POST /api/admin/billing/payments/record", method: "POST", path: "/api/admin/billing/payments/record" },
  {
    routeName: "GET /api/admin/billing/payment-submissions",
    method: "GET",
    path: "/api/admin/billing/payment-submissions",
  },
  {
    routeName: "POST /api/admin/billing/payment-submissions/:id/approve",
    method: "POST",
    path: "/api/admin/billing/payment-submissions/999999/approve",
  },
  {
    routeName: "POST /api/admin/billing/payment-submissions/bulk-approve",
    method: "POST",
    path: "/api/admin/billing/payment-submissions/bulk-approve",
  },
  {
    routeName: "POST /api/admin/billing/payment-submissions/:id/reject",
    method: "POST",
    path: "/api/admin/billing/payment-submissions/999999/reject",
  },
  {
    routeName: "GET /api/admin/billing/reports/defaulters-aging",
    method: "GET",
    path: "/api/admin/billing/reports/defaulters-aging",
  },
  {
    routeName: "GET /api/admin/billing/reports/collections",
    method: "GET",
    path: "/api/admin/billing/reports/collections?start_date=2026-01-01&end_date=2026-12-31",
  },
  {
    routeName: "GET /api/admin/billing/reports/tax-gst-output",
    method: "GET",
    path: "/api/admin/billing/reports/tax-gst-output?start_date=2026-01-01&end_date=2026-12-31",
  },
];

const RESIDENT_OR_ADMIN_BILLING_ROUTES: EndpointRouteSpec[] = [
  { routeName: "GET /api/admin/billing/notice-circular", method: "GET", path: "/api/admin/billing/notice-circular" },
  { routeName: "GET /api/admin/billing/ledger/:flat_id", method: "GET", path: "/api/admin/billing/ledger/0" },
  {
    routeName: "GET /api/admin/billing/invoices/:invoice_id/upi-qr",
    method: "GET",
    path: "/api/admin/billing/invoices/999999/upi-qr",
  },
  {
    routeName: "POST /api/admin/billing/invoices/:invoice_id/submit-proof",
    method: "POST",
    path: "/api/admin/billing/invoices/999999/submit-proof",
  },
];

const ALL_BILLING_ROUTES: EndpointRouteSpec[] = [
  ...ADMIN_ONLY_BILLING_ROUTES,
  ...RESIDENT_OR_ADMIN_BILLING_ROUTES,
];

interface BillingValidationCase {
  caseName: string;
  actor: "SOCIETY_ADMIN" | "RESIDENT";
  method: HttpMethod;
  endpointPath: string;
  payload?: Record<string, unknown>;
  extraHeaders?: Record<string, string>;
  expectedStatus: number;
  expectedMessageSubstring?: string;
}

const VALIDATION_CASES: BillingValidationCase[] = [
  // Configuration Updates
  {
    caseName: "PUT /configuration rejects invalid calculation_mode with 400",
    actor: "SOCIETY_ADMIN",
    method: "PUT",
    endpointPath: "/api/admin/billing/configuration",
    payload: { calculation_mode: "BY_OCCUPANTS", billing_cycle: "MONTHLY" },
    expectedStatus: 400,
    expectedMessageSubstring: "FIXED_PER_FLAT, PER_SQFT_AREA, or TIERED_FLAT_TYPE",
  },
  {
    caseName: "PUT /configuration rejects invalid billing_cycle with 400",
    actor: "SOCIETY_ADMIN",
    method: "PUT",
    endpointPath: "/api/admin/billing/configuration",
    payload: { calculation_mode: "FIXED_PER_FLAT", billing_cycle: "WEEKLY" },
    expectedStatus: 400,
    expectedMessageSubstring: "MONTHLY, QUARTERLY, or YEARLY",
  },

  // Custom Billing Heads
  {
    caseName: "POST /heads rejects missing head_name with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/admin/billing/heads",
    payload: { default_amount_inr: 250, is_mandatory: false },
    expectedStatus: 400,
    expectedMessageSubstring: "Billing head name cannot be empty",
  },
  {
    caseName: "POST /heads rejects whitespace-only head_name with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/admin/billing/heads",
    payload: { head_name: "   ", default_amount_inr: 250, is_mandatory: false },
    expectedStatus: 400,
    expectedMessageSubstring: "Billing head name cannot be empty",
  },

  // Invoice Preview & Bulk Generation
  {
    caseName: "POST /invoices/preview rejects missing billing_period_month with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/admin/billing/invoices/preview",
    payload: { billing_period_label: "January 2027", selected_heads: [] },
    expectedStatus: 400,
    expectedMessageSubstring: "billing_period_month is required",
  },
  {
    caseName: "POST /invoices/preview rejects empty billing_period_month with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/admin/billing/invoices/preview",
    payload: { billing_period_month: "", billing_period_label: "January 2027" },
    expectedStatus: 400,
    expectedMessageSubstring: "billing_period_month is required",
  },
  {
    caseName: "POST /invoices/generate rejects missing billing_period_month and due_date with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/admin/billing/invoices/generate",
    payload: { billing_period_label: "January 2027" },
    expectedStatus: 400,
    expectedMessageSubstring: "Month and due_date are required",
  },
  {
    caseName: "POST /invoices/generate rejects missing due_date with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/admin/billing/invoices/generate",
    payload: { billing_period_month: "2099-01", billing_period_label: "January 2099" },
    expectedStatus: 400,
    expectedMessageSubstring: "Month and due_date are required",
  },

  // Flat Classification
  {
    caseName: "PUT /flats/:id/classification rejects invalid flat_type with 400",
    actor: "SOCIETY_ADMIN",
    method: "PUT",
    endpointPath: "/api/admin/billing/flats/999999/classification",
    payload: { flat_type: "VILLA", occupancy_status: "OWNER_OCCUPIED" },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid flat_type",
  },
  {
    caseName: "PUT /flats/:id/classification rejects invalid occupancy_status with 400",
    actor: "SOCIETY_ADMIN",
    method: "PUT",
    endpointPath: "/api/admin/billing/flats/999999/classification",
    payload: { flat_type: "REGULAR", occupancy_status: "SUBLET" },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid occupancy_status",
  },
  {
    caseName: "PUT /flats/:id/classification returns 400 for non-existent flat_id",
    actor: "SOCIETY_ADMIN",
    method: "PUT",
    endpointPath: "/api/admin/billing/flats/99999999/classification",
    payload: { flat_type: "REGULAR", occupancy_status: "OWNER_OCCUPIED" },
    expectedStatus: 400,
    expectedMessageSubstring: "Flat not found or update failed",
  },

  // Manual Payment Recording
  {
    caseName: "POST /payments/record rejects empty payload with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/admin/billing/payments/record",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "flat_id and amount_paid_inr are required",
  },
  {
    caseName: "POST /payments/record rejects missing amount_paid_inr with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/admin/billing/payments/record",
    payload: { flat_id: 1 },
    expectedStatus: 400,
    expectedMessageSubstring: "flat_id and amount_paid_inr are required",
  },
  {
    caseName: "POST /payments/record rejects zero amount_paid_inr with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/admin/billing/payments/record",
    payload: { flat_id: 1, amount_paid_inr: 0 },
    expectedStatus: 400,
    expectedMessageSubstring: "flat_id and amount_paid_inr are required",
  },
  {
    caseName: "POST /payments/record rejects negative amount_paid_inr with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/admin/billing/payments/record",
    payload: { flat_id: 1, amount_paid_inr: -250 },
    expectedStatus: 400,
    expectedMessageSubstring: "Amount paid must be greater than zero",
  },

  // UPI QR
  {
    caseName: "GET /invoices/:id/upi-qr returns 404 for unknown invoice_id",
    actor: "SOCIETY_ADMIN",
    method: "GET",
    endpointPath: "/api/admin/billing/invoices/99999999/upi-qr",
    expectedStatus: 404,
    expectedMessageSubstring: "Invoice or configuration not found",
  },

  // Resident Payment Proof Submission
  {
    caseName: "POST /invoices/:id/submit-proof rejects non-integer X-Flat-Id header with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/admin/billing/invoices/99999999/submit-proof",
    extraHeaders: { "X-Flat-Id": "not-an-integer" },
    payload: { transaction_reference: "UTR123456789" },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid flat_id",
  },
  {
    caseName: "POST /invoices/:id/submit-proof rejects unauthorized flat_id override with 403",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/admin/billing/invoices/99999999/submit-proof",
    payload: { flat_id: 99999998, transaction_reference: "UTR123456789" },
    expectedStatus: 403,
    expectedMessageSubstring: "Not authorized for this flat",
  },
  {
    caseName: "POST /invoices/:id/submit-proof rejects missing transaction_reference and screenshot with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/admin/billing/invoices/99999999/submit-proof",
    payload: { payment_mode: "UPI" },
    expectedStatus: 400,
    expectedMessageSubstring: "UTR / Transaction Reference or upload a payment screenshot",
  },
  {
    caseName: "POST /invoices/:id/submit-proof rejects unknown invoice_id with 400",
    actor: "RESIDENT",
    method: "POST",
    endpointPath: "/api/admin/billing/invoices/99999999/submit-proof",
    payload: { payment_mode: "UPI", transaction_reference: "UTR-NONEXISTENT-001" },
    expectedStatus: 400,
    expectedMessageSubstring: "Invoice not found",
  },

  // Payment Submission Approvals / Rejections
  {
    caseName: "POST /payment-submissions/:id/approve rejects unknown submission_id with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/admin/billing/payment-submissions/99999999/approve",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "not found",
  },
  {
    caseName: "POST /payment-submissions/:id/reject rejects unknown submission_id with 400",
    actor: "SOCIETY_ADMIN",
    method: "POST",
    endpointPath: "/api/admin/billing/payment-submissions/99999999/reject",
    payload: { rejection_reason: "Invalid UTR" },
    expectedStatus: 400,
    expectedMessageSubstring: "Submission not found or no longer pending",
  },

  // Reports
  {
    caseName: "GET /reports/collections rejects missing start_date and end_date with 400",
    actor: "SOCIETY_ADMIN",
    method: "GET",
    endpointPath: "/api/admin/billing/reports/collections",
    expectedStatus: 400,
    expectedMessageSubstring: "start_date and end_date query parameters are required",
  },
  {
    caseName: "GET /reports/collections rejects missing end_date with 400",
    actor: "SOCIETY_ADMIN",
    method: "GET",
    endpointPath: "/api/admin/billing/reports/collections?start_date=2026-01-01",
    expectedStatus: 400,
    expectedMessageSubstring: "start_date and end_date query parameters are required",
  },
  {
    caseName: "GET /reports/tax-gst-output rejects missing start_date and end_date with 400",
    actor: "SOCIETY_ADMIN",
    method: "GET",
    endpointPath: "/api/admin/billing/reports/tax-gst-output",
    expectedStatus: 400,
    expectedMessageSubstring: "start_date and end_date query parameters are required",
  },
  {
    caseName: "GET /reports/tax-gst-output rejects missing start_date with 400",
    actor: "SOCIETY_ADMIN",
    method: "GET",
    endpointPath: "/api/admin/billing/reports/tax-gst-output?end_date=2026-12-31",
    expectedStatus: 400,
    expectedMessageSubstring: "start_date and end_date query parameters are required",
  },
];

test.describe("A-06: Society Billing Controller API Contracts", () => {
  test.describe("Authentication & Privacy-Wall RBAC Guards", () => {
    for (const routeSpec of ALL_BILLING_ROUTES) {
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
      const response = await request.get(`${apiBaseUrl}/api/admin/billing/configuration`, {
        headers: { Authorization: "Bearer malformed.jwt.token" },
      });
      expect(response.status()).toBe(401);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error_code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    test("enforces strict privacy wall (403 PRIVACY_WALL_RESTRICTION) for SUPER_ADMIN across billing endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdminSession = await authenticateSuperAdminViaApi(request);
      const sampleRoutes: EndpointRouteSpec[] = [
        { routeName: "GET /configuration", method: "GET", path: "/api/admin/billing/configuration" },
        { routeName: "GET /dashboard-summary", method: "GET", path: "/api/admin/billing/dashboard-summary" },
        { routeName: "GET /ledger", method: "GET", path: "/api/admin/billing/ledger" },
        { routeName: "GET /payment-submissions", method: "GET", path: "/api/admin/billing/payment-submissions" },
        { routeName: "GET /notice-circular", method: "GET", path: "/api/admin/billing/notice-circular" },
        {
          routeName: "GET /reports/defaulters-aging",
          method: "GET",
          path: "/api/admin/billing/reports/defaulters-aging",
        },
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

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for SECURITY_GUARD across billing endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);
      const guardForbiddenRoutes: EndpointRouteSpec[] = [
        { routeName: "GET /configuration", method: "GET", path: "/api/admin/billing/configuration" },
        { routeName: "GET /dashboard-summary", method: "GET", path: "/api/admin/billing/dashboard-summary" },
        { routeName: "GET /ledger", method: "GET", path: "/api/admin/billing/ledger" },
        { routeName: "GET /notice-circular", method: "GET", path: "/api/admin/billing/notice-circular" },
        { routeName: "GET /ledger/0", method: "GET", path: "/api/admin/billing/ledger/0" },
        { routeName: "GET /reports/defaulters-aging", method: "GET", path: "/api/admin/billing/reports/defaulters-aging" },
      ];

      for (const routeSpec of guardForbiddenRoutes) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        });
        expect(response.status(), `${routeSpec.routeName} must block SECURITY_GUARD`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });

    for (const adminRoute of ADMIN_ONLY_BILLING_ROUTES) {
      test(`${adminRoute.routeName} blocks RESIDENT with 403 UNAUTHORIZED_ROLE_ACCESS`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const residentSession = await authenticateMemberViaOtpApi(request);
        const response = await request.fetch(`${apiBaseUrl}${adminRoute.path}`, {
          method: adminRoute.method,
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: adminRoute.method === "GET" ? undefined : {},
        });
        expect(response.status()).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      });
    }

    test("GET /ledger/:flat_id blocks RESIDENT from viewing another flat's ledger with 403 FORBIDDEN_FLAT_LEDGER", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);
      const response = await request.get(`${apiBaseUrl}/api/admin/billing/ledger/99999998`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
      });
      expect(response.status()).toBe(403);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error_code).toBe("FORBIDDEN_FLAT_LEDGER");
    });
  });

  test.describe("Parameterized Input & Payload Validations", () => {
    for (const validationCase of VALIDATION_CASES) {
      test(validationCase.caseName, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const session =
          validationCase.actor === "SOCIETY_ADMIN"
            ? await authenticateSocietyAdminViaApi(request)
            : await authenticateMemberViaOtpApi(request);

        const headers: Record<string, string> = {
          Authorization: `Bearer ${session.accessToken}`,
          ...(validationCase.extraHeaders || {}),
        };

        const response = await request.fetch(`${apiBaseUrl}${validationCase.endpointPath}`, {
          method: validationCase.method,
          headers,
          data: validationCase.payload,
        });

        expect(response.status()).toBe(validationCase.expectedStatus);
        const body = await response.json();
        expect(body.success).toBe(false);

        if (validationCase.expectedMessageSubstring) {
          expect(String(body.message || "")).toContain(
            validationCase.expectedMessageSubstring
          );
        }
      });
    }
  });

  test.describe("Configuration, Heads, Preview & Ledger Contracts", () => {
    test("GET and PUT /configuration initialize, update, and restore billing configuration", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      const getInitialResponse = await request.get(`${apiBaseUrl}/api/admin/billing/configuration`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(getInitialResponse.status()).toBe(200);
      const initialBody = await getInitialResponse.json();
      expect(initialBody.success).toBe(true);
      expect(initialBody.data).toHaveProperty("configuration");
      expect(initialBody.data).toHaveProperty("billing_heads");
      expect(Array.isArray(initialBody.data.billing_heads)).toBe(true);

      const originalConfig = initialBody.data.configuration;
      const originalCalcMode = originalConfig.calculation_mode || "TIERED_FLAT_TYPE";
      const originalCycle = originalConfig.billing_cycle || "QUARTERLY";
      const originalDueDay = originalConfig.due_day_of_month ?? 10;

      const updateResponse = await request.put(`${apiBaseUrl}/api/admin/billing/configuration`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          calculation_mode: originalCalcMode,
          billing_cycle: originalCycle,
          due_day_of_month: originalDueDay,
          grace_period_days: originalConfig.grace_period_days ?? 5,
          fixed_monthly_rate_inr: originalConfig.fixed_monthly_rate_inr ?? 2400,
          rate_per_sqft_inr: originalConfig.rate_per_sqft_inr ?? 2.5,
          penalty_type: originalConfig.penalty_type || "FLAT_FEE",
          penalty_amount_or_rate: originalConfig.penalty_amount_or_rate ?? 500,
        },
      });
      expect(updateResponse.status()).toBe(200);
      const updateBody = await updateResponse.json();
      expect(updateBody.success).toBe(true);
      expect(updateBody.data.calculation_mode).toBe(originalCalcMode);
      expect(updateBody.data.billing_cycle).toBe(originalCycle);
    });

    test("POST /heads creates a custom billing head and persists it in GET /configuration", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const uniqueHeadName = `E2E Water Tanker ${Date.now()}`;

      const createResponse = await request.post(`${apiBaseUrl}/api/admin/billing/heads`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          head_name: uniqueHeadName,
          default_amount_inr: 175.5,
          is_mandatory: false,
        },
      });
      expect(createResponse.status()).toBe(201);
      const createBody = await createResponse.json();
      expect(createBody.success).toBe(true);
      expect(typeof createBody.data.head_id).toBe("number");

      const configResponse = await request.get(`${apiBaseUrl}/api/admin/billing/configuration`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(configResponse.status()).toBe(200);
      const configBody = await configResponse.json();
      const createdHead = (configBody.data.billing_heads as Array<Record<string, unknown>>).find(
        (head) => head.head_name === uniqueHeadName
      );
      expect(createdHead).toBeDefined();
      expect(Number(createdHead?.default_amount_inr)).toBe(175.5);
    });

    test("GET /dashboard-summary returns society billing telemetry", async ({ request }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      const response = await request.get(`${apiBaseUrl}/api/admin/billing/dashboard-summary`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(body.data).toBeTruthy();
      expect(typeof body.data).toBe("object");
    });

    test("POST /invoices/preview returns simulated flat-wise invoice breakdown", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      const response = await request.post(`${apiBaseUrl}/api/admin/billing/invoices/preview`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          billing_period_month: "2098-11",
          billing_period_label: "November 2098",
          selected_heads: [{ head_name: "Sinking Fund", amount_inr: 500 }],
          billing_cycle: "MONTHLY",
        },
      });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(body.data.billing_period_month).toBe("2098-11");
      expect(body.data.billing_period_label).toBe("November 2098");
      expect(body.data.billing_cycle).toBe("MONTHLY");
      expect(typeof body.data.flats_count).toBe("number");
      expect(typeof body.data.grand_total_inr).toBe("number");
      expect(Array.isArray(body.data.sample_flats)).toBe(true);
      expect(Array.isArray(body.data.all_flats_preview)).toBe(true);
    });

    test("GET /notice-circular returns notice circular data for both SOCIETY_ADMIN and RESIDENT", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const residentSession = await authenticateMemberViaOtpApi(request);

      for (const token of [adminSession.accessToken, residentSession.accessToken]) {
        const response = await request.get(
          `${apiBaseUrl}/api/admin/billing/notice-circular?period_label=Q3%202026`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body.success).toBe(true);
        expect(body.data).toHaveProperty("society_legal_name");
        expect(body.data).toHaveProperty("bank");
      }
    });

    test("GET /ledger and GET /ledger/:flat_id return society ledger and resident own flat statement", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const residentSession = await authenticateMemberViaOtpApi(request);

      const societyLedgerRes = await request.get(`${apiBaseUrl}/api/admin/billing/ledger`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(societyLedgerRes.status()).toBe(200);
      const societyLedgerBody = await societyLedgerRes.json();
      expect(societyLedgerBody.success).toBe(true);
      expect(Array.isArray(societyLedgerBody.data)).toBe(true);

      const residentLedgerRes = await request.get(`${apiBaseUrl}/api/admin/billing/ledger/0`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
      });
      expect(residentLedgerRes.status()).toBe(200);
      const residentLedgerBody = await residentLedgerRes.json();
      expect(residentLedgerBody.success).toBe(true);
      expect(Array.isArray(residentLedgerBody.data.ledger_entries)).toBe(true);
      expect(Array.isArray(residentLedgerBody.data.unpaid_invoices)).toBe(true);
      expect(Array.isArray(residentLedgerBody.data.payments)).toBe(true);
      expect(Array.isArray(residentLedgerBody.data.payment_submissions)).toBe(true);
      expect(residentLedgerBody.data).toHaveProperty("billing_config");
    });

    test("GET /payment-submissions supports status filter and returns list", async ({ request }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      for (const statusValue of ["PENDING", "APPROVED", "REJECTED"]) {
        const response = await request.get(
          `${apiBaseUrl}/api/admin/billing/payment-submissions?status=${statusValue}`,
          {
            headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          }
        );
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body.success).toBe(true);
        expect(Array.isArray(body.data)).toBe(true);
      }
    });

    test("GET /reports/defaulters-aging, /reports/collections, and /reports/tax-gst-output return valid report payloads", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      const agingRes = await request.get(
        `${apiBaseUrl}/api/admin/billing/reports/defaulters-aging?as_of_date=2026-12-31`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(agingRes.status()).toBe(200);
      const agingBody = await agingRes.json();
      expect(agingBody.success).toBe(true);
      expect(agingBody.data).toHaveProperty("summary_buckets");
      expect(Array.isArray(agingBody.data.defaulters)).toBe(true);

      const collectionsRes = await request.get(
        `${apiBaseUrl}/api/admin/billing/reports/collections?start_date=2026-01-01&end_date=2026-12-31&group_by=MONTHLY`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(collectionsRes.status()).toBe(200);
      const collectionsBody = await collectionsRes.json();
      expect(collectionsBody.success).toBe(true);
      expect(collectionsBody.data).toBeTruthy();

      const gstRes = await request.get(
        `${apiBaseUrl}/api/admin/billing/reports/tax-gst-output?start_date=2026-01-01&end_date=2026-12-31`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(gstRes.status()).toBe(200);
      const gstBody = await gstRes.json();
      expect(gstBody.success).toBe(true);
      expect(gstBody.data).toBeTruthy();
    });
  });
});
