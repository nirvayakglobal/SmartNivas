import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  authenticateSuperAdminViaApi,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface ValidationCase {
  caseName: string;
  endpointPath: string;
  method: HttpMethod;
  payload?: Record<string, unknown> | null;
  sendRawInvalidJson?: boolean;
  expectedStatus: number;
  expectedErrorCode?: string;
  expectedMessageSubstring?: string;
}

const VALIDATION_CASES: ValidationCase[] = [
  // POST /api/central/leads
  {
    caseName: "POST /leads rejects invalid JSON body with 400 INVALID_JSON_BODY",
    endpointPath: "/api/central/leads",
    method: "POST",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedErrorCode: "INVALID_JSON_BODY",
  },
  {
    caseName: "POST /leads rejects missing prospective_society_name with 400 MISSING_REQUIRED_FIELDS",
    endpointPath: "/api/central/leads",
    method: "POST",
    payload: {
      contact_person_name: "Rajesh Patel",
      contact_phone_number: "9876543210",
    },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELDS",
  },
  {
    caseName: "POST /leads rejects missing contact_person_name with 400 MISSING_REQUIRED_FIELDS",
    endpointPath: "/api/central/leads",
    method: "POST",
    payload: {
      prospective_society_name: "Shanti Niketan CHS",
      contact_phone_number: "9876543210",
    },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELDS",
  },
  {
    caseName: "POST /leads rejects missing contact_phone_number with 400 MISSING_REQUIRED_FIELDS",
    endpointPath: "/api/central/leads",
    method: "POST",
    payload: {
      prospective_society_name: "Shanti Niketan CHS",
      contact_person_name: "Rajesh Patel",
    },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELDS",
  },
  {
    caseName: "POST /leads rejects whitespace-only prospective_society_name with 400 CREATE_LEAD_FAILED",
    endpointPath: "/api/central/leads",
    method: "POST",
    payload: {
      prospective_society_name: "   ",
      contact_person_name: "Rajesh Patel",
      contact_phone_number: "9876543210",
    },
    expectedStatus: 400,
    expectedErrorCode: "CREATE_LEAD_FAILED",
  },

  // PATCH /api/central/leads/<lead_id>/stage
  {
    caseName: "PATCH /leads/:id/stage rejects missing pipeline_stage with 400 MISSING_PIPELINE_STAGE",
    endpointPath: "/api/central/leads/1/stage",
    method: "PATCH",
    payload: { follow_up_notes: "Called secretary" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_PIPELINE_STAGE",
  },
  {
    caseName: "PATCH /leads/:id/stage rejects invalid pipeline_stage enum with 400 UPDATE_STAGE_FAILED",
    endpointPath: "/api/central/leads/1/stage",
    method: "PATCH",
    payload: { pipeline_stage: "INVALID_STAGE" },
    expectedStatus: 400,
    expectedErrorCode: "UPDATE_STAGE_FAILED",
  },
  {
    caseName: "PATCH /leads/:id/stage rejects unknown lead_id with 400 UPDATE_STAGE_FAILED",
    endpointPath: "/api/central/leads/99999999/stage",
    method: "PATCH",
    payload: { pipeline_stage: "DEMO_SCHEDULED" },
    expectedStatus: 400,
    expectedErrorCode: "UPDATE_STAGE_FAILED",
    expectedMessageSubstring: "not found",
  },

  // PUT /api/central/leads/<lead_id>
  {
    caseName: "PUT /leads/:id rejects invalid JSON body with 400",
    endpointPath: "/api/central/leads/1",
    method: "PUT",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
  },
  {
    caseName: "PUT /leads/:id rejects non-10-digit phone number with 400 UPDATE_LEAD_FAILED",
    endpointPath: "/api/central/leads/1",
    method: "PUT",
    payload: {
      prospective_society_name: "Shanti Niketan CHS",
      contact_person_name: "Rajesh Patel",
      contact_phone_number: "12345",
    },
    expectedStatus: 400,
    expectedErrorCode: "UPDATE_LEAD_FAILED",
    expectedMessageSubstring: "10 digits",
  },
  {
    caseName: "PUT /leads/:id rejects empty society name with 400 UPDATE_LEAD_FAILED",
    endpointPath: "/api/central/leads/1",
    method: "PUT",
    payload: {
      prospective_society_name: "   ",
      contact_person_name: "Rajesh Patel",
      contact_phone_number: "9876543210",
    },
    expectedStatus: 400,
    expectedErrorCode: "UPDATE_LEAD_FAILED",
  },
  {
    caseName: "PUT /leads/:id rejects unknown lead_id with 400 UPDATE_LEAD_FAILED",
    endpointPath: "/api/central/leads/99999999",
    method: "PUT",
    payload: {
      prospective_society_name: "Shanti Niketan CHS",
      contact_person_name: "Rajesh Patel",
      contact_phone_number: "9876543210",
    },
    expectedStatus: 400,
    expectedErrorCode: "UPDATE_LEAD_FAILED",
  },

  // POST /api/central/plans
  {
    caseName: "POST /plans rejects invalid JSON body with 400",
    endpointPath: "/api/central/plans",
    method: "POST",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
  },
  {
    caseName: "POST /plans rejects non-numeric base_price_inr with 400",
    endpointPath: "/api/central/plans",
    method: "POST",
    payload: {
      plan_name: "Invalid Numeric Plan",
      base_price_inr: "not-a-number",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid numeric value",
  },
  {
    caseName: "POST /plans rejects invalid pricing_model with 400",
    endpointPath: "/api/central/plans",
    method: "POST",
    payload: {
      plan_name: "Bad Model Plan",
      pricing_model: "TIERED",
      base_price_inr: 15000,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid pricing model",
  },
  {
    caseName: "POST /plans rejects invalid billing_cycle with 400",
    endpointPath: "/api/central/plans",
    method: "POST",
    payload: {
      plan_name: "Bad Cycle Plan",
      billing_cycle: "WEEKLY",
      base_price_inr: 15000,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid billing cycle",
  },
  {
    caseName: "POST /plans rejects empty plan_name with 400",
    endpointPath: "/api/central/plans",
    method: "POST",
    payload: {
      plan_name: "   ",
      billing_cycle: "YEARLY",
      base_price_inr: 15000,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Plan name cannot be empty",
  },
  {
    caseName: "POST /plans rejects plan_name exceeding 80 characters with 400",
    endpointPath: "/api/central/plans",
    method: "POST",
    payload: {
      plan_name: "P".repeat(81),
      billing_cycle: "YEARLY",
      base_price_inr: 15000,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "80 characters",
  },
  {
    caseName: "POST /plans rejects max_flats_allowed <= 0 with 400",
    endpointPath: "/api/central/plans",
    method: "POST",
    payload: {
      plan_name: "Zero Flats Plan",
      max_flats_allowed: 0,
      base_price_inr: 15000,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "at least 1",
  },
  {
    caseName: "POST /plans rejects negative base_price_inr for FIXED model with 400",
    endpointPath: "/api/central/plans",
    method: "POST",
    payload: {
      plan_name: "Negative Price Plan",
      pricing_model: "FIXED",
      base_price_inr: -1,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "cannot be negative",
  },
  {
    caseName: "POST /plans rejects zero per_flat_monthly_price_inr for PER_FLAT model with 400",
    endpointPath: "/api/central/plans",
    method: "POST",
    payload: {
      plan_name: "Zero Per Flat Plan",
      pricing_model: "PER_FLAT",
      per_flat_monthly_price_inr: 0,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "greater than zero",
  },

  // PUT /api/central/plans/<plan_id>
  {
    caseName: "PUT /plans/:id rejects invalid JSON body with 400",
    endpointPath: "/api/central/plans/1",
    method: "PUT",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
  },
  {
    caseName: "PUT /plans/:id rejects unknown plan_id with 404",
    endpointPath: "/api/central/plans/99999999",
    method: "PUT",
    payload: {
      plan_name: "Missing Plan Update",
      billing_cycle: "YEARLY",
      pricing_model: "FIXED",
      base_price_inr: 12000,
      max_flats_allowed: 100,
    },
    expectedStatus: 404,
    expectedMessageSubstring: "not found",
  },

  // POST /api/central/clients
  {
    caseName: "POST /clients rejects invalid JSON body with 400",
    endpointPath: "/api/central/clients",
    method: "POST",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
  },
  {
    caseName: "POST /clients rejects missing society_legal_name with 400 MISSING_REQUIRED_FIELD",
    endpointPath: "/api/central/clients",
    method: "POST",
    payload: {
      city_name: "Ahmedabad",
      rwa_contact_person_name: "Meera Shah",
      rwa_contact_phone_number: "9876543210",
      subscribed_plan_id: 1,
    },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELD",
  },
  {
    caseName: "POST /clients rejects missing city_name with 400 MISSING_REQUIRED_FIELD",
    endpointPath: "/api/central/clients",
    method: "POST",
    payload: {
      society_legal_name: "Green Valley CHS",
      rwa_contact_person_name: "Meera Shah",
      rwa_contact_phone_number: "9876543210",
      subscribed_plan_id: 1,
    },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELD",
  },
  {
    caseName: "POST /clients rejects missing rwa_contact_person_name with 400 MISSING_REQUIRED_FIELD",
    endpointPath: "/api/central/clients",
    method: "POST",
    payload: {
      society_legal_name: "Green Valley CHS",
      city_name: "Ahmedabad",
      rwa_contact_phone_number: "9876543210",
      subscribed_plan_id: 1,
    },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELD",
  },
  {
    caseName: "POST /clients rejects missing rwa_contact_phone_number with 400 MISSING_REQUIRED_FIELD",
    endpointPath: "/api/central/clients",
    method: "POST",
    payload: {
      society_legal_name: "Green Valley CHS",
      city_name: "Ahmedabad",
      rwa_contact_person_name: "Meera Shah",
      subscribed_plan_id: 1,
    },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELD",
  },
  {
    caseName: "POST /clients rejects missing subscribed_plan_id with 400 MISSING_REQUIRED_FIELD",
    endpointPath: "/api/central/clients",
    method: "POST",
    payload: {
      society_legal_name: "Green Valley CHS",
      city_name: "Ahmedabad",
      rwa_contact_person_name: "Meera Shah",
      rwa_contact_phone_number: "9876543210",
    },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELD",
  },
  {
    caseName: "POST /clients rejects non-existent subscribed_plan_id with 400 ONBOARDING_FAILED",
    endpointPath: "/api/central/clients",
    method: "POST",
    payload: {
      society_legal_name: "Green Valley CHS",
      city_name: "Ahmedabad",
      rwa_contact_person_name: "Meera Shah",
      rwa_contact_phone_number: "9876543210",
      subscribed_plan_id: 99999999,
    },
    expectedStatus: 400,
    expectedErrorCode: "ONBOARDING_FAILED",
  },

  // POST /api/central/clients/<society_id>/documents
  {
    caseName: "POST /clients/:id/documents rejects missing file_name with 400 MISSING_DOCUMENT_FIELDS",
    endpointPath: "/api/central/clients/1/documents",
    method: "POST",
    payload: {
      file_data_url: "data:text/plain;base64,SGVsbG8=",
    },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_DOCUMENT_FIELDS",
  },
  {
    caseName: "POST /clients/:id/documents rejects missing file_data_url with 400 MISSING_DOCUMENT_FIELDS",
    endpointPath: "/api/central/clients/1/documents",
    method: "POST",
    payload: {
      file_name: "contract.pdf",
    },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_DOCUMENT_FIELDS",
  },
  {
    caseName: "POST /clients/:id/documents rejects unknown society_id with 400",
    endpointPath: "/api/central/clients/99999999/documents",
    method: "POST",
    payload: {
      file_name: "contract.pdf",
      file_data_url: "data:text/plain;base64,SGVsbG8=",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "not found",
  },

  // DELETE /api/central/clients/<society_id>/documents/<document_id>
  {
    caseName: "DELETE /clients/:id/documents/:docId returns 404 for unknown document",
    endpointPath: "/api/central/clients/99999999/documents/99999999",
    method: "DELETE",
    expectedStatus: 404,
  },

  // PUT /api/central/clients/<society_id>/entitlements
  {
    caseName: "PUT /clients/:id/entitlements rejects invalid JSON body with 400",
    endpointPath: "/api/central/clients/1/entitlements",
    method: "PUT",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
  },
  {
    caseName: "PUT /clients/:id/entitlements rejects invalid license_status with 400",
    endpointPath: "/api/central/clients/1/entitlements",
    method: "PUT",
    payload: {
      license_status: "EXPIRED_INVALID",
      subscription_expiry_date: "2028-12-31",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid license status",
  },
  {
    caseName: "PUT /clients/:id/entitlements rejects invalid expiry date format with 400",
    endpointPath: "/api/central/clients/1/entitlements",
    method: "PUT",
    payload: {
      license_status: "ACTIVE",
      subscription_expiry_date: "31-12-2028",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "YYYY-MM-DD",
  },
  {
    caseName: "PUT /clients/:id/entitlements rejects unknown society_id with 400",
    endpointPath: "/api/central/clients/99999999/entitlements",
    method: "PUT",
    payload: {
      license_status: "ACTIVE",
      subscription_expiry_date: "2028-12-31",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "not found",
  },

  // POST /api/central/invoices
  {
    caseName: "POST /invoices rejects invalid JSON body with 400",
    endpointPath: "/api/central/invoices",
    method: "POST",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
  },
  {
    caseName: "POST /invoices rejects missing required fields with 400",
    endpointPath: "/api/central/invoices",
    method: "POST",
    payload: {
      society_id: 1,
      base_amount_inr: 5000,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "required",
  },
  {
    caseName: "POST /invoices rejects base_amount_inr <= 0 with 400",
    endpointPath: "/api/central/invoices",
    method: "POST",
    payload: {
      society_id: 1,
      base_amount_inr: 0,
      billing_period_start: "2027-01-01",
      billing_period_end: "2027-12-31",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "greater than zero",
  },
  {
    caseName: "POST /invoices rejects unknown society_id with 400",
    endpointPath: "/api/central/invoices",
    method: "POST",
    payload: {
      society_id: 99999999,
      base_amount_inr: 10000,
      billing_period_start: "2027-01-01",
      billing_period_end: "2027-12-31",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "not found",
  },

  // PATCH /api/central/invoices/<invoice_id>/status
  {
    caseName: "PATCH /invoices/:id/status rejects missing payment_status with 400",
    endpointPath: "/api/central/invoices/1/status",
    method: "PATCH",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "payment_status",
  },
  {
    caseName: "PATCH /invoices/:id/status rejects invalid payment_status enum with 400",
    endpointPath: "/api/central/invoices/1/status",
    method: "PATCH",
    payload: { payment_status: "REFUNDED" },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid payment status",
  },
  {
    caseName: "PATCH /invoices/:id/status rejects unknown invoice_id with 400",
    endpointPath: "/api/central/invoices/99999999/status",
    method: "PATCH",
    payload: { payment_status: "PAID" },
    expectedStatus: 400,
    expectedMessageSubstring: "not found",
  },

  // Provisioner endpoints
  {
    caseName: "POST /provisioner/societies/:id/bulk-generate returns 403 CRM_PROVISIONING_DISABLED",
    endpointPath: "/api/central/provisioner/societies/1/bulk-generate",
    method: "POST",
    payload: { wing_names_list: ["A"] },
    expectedStatus: 403,
    expectedErrorCode: "CRM_PROVISIONING_DISABLED",
  },
  {
    caseName: "POST /provisioner/societies/:id/flats returns 403 CRM_PROVISIONING_DISABLED",
    endpointPath: "/api/central/provisioner/societies/1/flats",
    method: "POST",
    payload: { wing_name: "A", floor_number: 1, flat_number: "101" },
    expectedStatus: 403,
    expectedErrorCode: "CRM_PROVISIONING_DISABLED",
  },
  {
    caseName: "PATCH /provisioner/societies/:id/flats/:flatId rejects empty flat_number with 400 MODIFY_FLAT_FAILED",
    endpointPath: "/api/central/provisioner/societies/1/flats/1",
    method: "PATCH",
    payload: { flat_number: "   ", floor_number: 1 },
    expectedStatus: 400,
    expectedErrorCode: "MODIFY_FLAT_FAILED",
  },
  {
    caseName: "DELETE /provisioner/societies/:id/flats/:flatId rejects unknown flat with 400 DELETE_FLAT_FAILED",
    endpointPath: "/api/central/provisioner/societies/99999999/flats/99999999",
    method: "DELETE",
    expectedStatus: 400,
    expectedErrorCode: "DELETE_FLAT_FAILED",
  },
];

interface RbacRouteCase {
  method: HttpMethod;
  endpointPath: string;
  payload?: Record<string, unknown>;
}

const PROTECTED_CENTRAL_CRM_ROUTES: RbacRouteCase[] = [
  { method: "GET", endpointPath: "/api/central/leads" },
  {
    method: "POST",
    endpointPath: "/api/central/leads",
    payload: {
      prospective_society_name: "Test",
      contact_person_name: "Test",
      contact_phone_number: "9876543210",
    },
  },
  { method: "GET", endpointPath: "/api/central/plans" },
  { method: "GET", endpointPath: "/api/central/clients" },
  {
    method: "POST",
    endpointPath: "/api/central/clients/preview-code",
    payload: { society_legal_name: "Test Society" },
  },
  { method: "GET", endpointPath: "/api/central/invoices" },
  {
    method: "GET",
    endpointPath: "/api/central/provisioner/societies/1/flats",
  },
];

test.describe("A-02: API Contracts — niravayak_central_crm_controller", () => {
  test.describe("Parameterized Input & Schema Validation Cases", () => {
    for (const testCase of VALIDATION_CASES) {
      test(testCase.caseName, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const superAdmin = await authenticateSuperAdminViaApi(request);
        const targetUrl = `${apiBaseUrl}${testCase.endpointPath}`;

        const headers: Record<string, string> = {
          Authorization: `Bearer ${superAdmin.accessToken}`,
        };

        let response;
        if (testCase.sendRawInvalidJson) {
          headers["Content-Type"] = "application/json";
          response = await request.fetch(targetUrl, {
            method: testCase.method,
            headers,
            data: "{invalid-json",
          });
        } else {
          response = await request.fetch(targetUrl, {
            method: testCase.method,
            headers,
            data: testCase.payload ?? undefined,
          });
        }

        expect(response.status()).toBe(testCase.expectedStatus);
        const responseBody = await response.json();
        expect(responseBody.success).toBe(false);

        if (testCase.expectedErrorCode) {
          expect(responseBody.error_code).toBe(testCase.expectedErrorCode);
        }
        if (testCase.expectedMessageSubstring) {
          expect(String(responseBody.message || "").toLowerCase()).toContain(
            testCase.expectedMessageSubstring.toLowerCase()
          );
        }
      });
    }
  });

  test.describe("Authentication & Strict SUPER_ADMIN RBAC Guards", () => {
    test("rejects unauthenticated requests across Central CRM endpoints with 401 MISSING_AUTHORIZATION_HEADER", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();

      for (const routeCase of PROTECTED_CENTRAL_CRM_ROUTES) {
        const response = await request.fetch(
          `${apiBaseUrl}${routeCase.endpointPath}`,
          {
            method: routeCase.method,
            data: routeCase.payload,
          }
        );
        expect(response.status()).toBe(401);
        const responseBody = await response.json();
        expect(responseBody.success).toBe(false);
        expect(responseBody.error_code).toBe("MISSING_AUTHORIZATION_HEADER");
      }
    });

    test("blocks SOCIETY_ADMIN, SECURITY_GUARD, and RESIDENT roles with 403", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const nonSuperAdminSessions = [
        await authenticateSocietyAdminViaApi(request),
        await authenticateGuardViaApi(request),
        await authenticateMemberViaOtpApi(request),
      ];

      for (const session of nonSuperAdminSessions) {
        for (const routeCase of PROTECTED_CENTRAL_CRM_ROUTES) {
          const response = await request.fetch(
            `${apiBaseUrl}${routeCase.endpointPath}`,
            {
              method: routeCase.method,
              headers: {
                Authorization: `Bearer ${session.accessToken}`,
              },
              data: routeCase.payload,
            }
          );
          expect(response.status()).toBe(403);
          const responseBody = await response.json();
          expect(responseBody.success).toBe(false);
        }
      }
    });
  });

  test.describe("Leads, Plans, Onboarding, Documents, Entitlements & Invoices Lifecycle", () => {
    test("completes Lead create -> list -> stage update -> details update lifecycle", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdmin = await authenticateSuperAdminViaApi(request);
      const authHeaders = {
        Authorization: `Bearer ${superAdmin.accessToken}`,
      };
      const uniqueSuffix = String(Date.now()).slice(-6);

      const createResponse = await request.post(`${apiBaseUrl}/api/central/leads`, {
        headers: authHeaders,
        data: {
          prospective_society_name: `A02 Test Residency ${uniqueSuffix}`,
          city_name: "Ahmedabad",
          contact_person_name: "Kiran Desai",
          contact_phone_number: `98${uniqueSuffix}12`,
          contact_email_address: `kiran.${uniqueSuffix}@smartnivas.test`,
          follow_up_notes: "Initial inquiry from A02 contract test",
        },
      });
      expect(createResponse.status()).toBe(201);
      const createBody = await createResponse.json();
      expect(createBody.success).toBe(true);
      const createdLeadId = createBody.data.lead_id;
      expect(typeof createdLeadId).toBe("number");

      const listResponse = await request.get(`${apiBaseUrl}/api/central/leads`, {
        headers: authHeaders,
      });
      expect(listResponse.status()).toBe(200);
      const listBody = await listResponse.json();
      expect(listBody.success).toBe(true);
      expect(
        listBody.data.some(
          (leadItem: Record<string, unknown>) => leadItem.lead_id === createdLeadId
        )
      ).toBe(true);

      const stageResponse = await request.patch(
        `${apiBaseUrl}/api/central/leads/${createdLeadId}/stage`,
        {
          headers: authHeaders,
          data: {
            pipeline_stage: "DEMO_SCHEDULED",
            follow_up_notes: "Demo booked for Friday",
          },
        }
      );
      expect(stageResponse.status()).toBe(200);
      const stageBody = await stageResponse.json();
      expect(stageBody.success).toBe(true);

      const updateDetailsResponse = await request.put(
        `${apiBaseUrl}/api/central/leads/${createdLeadId}`,
        {
          headers: authHeaders,
          data: {
            prospective_society_name: `A02 Test Residency Updated ${uniqueSuffix}`,
            city_name: "Surat",
            contact_person_name: "Kiran Desai",
            contact_phone_number: "9898989898",
            follow_up_notes: "Updated contact phone",
          },
        }
      );
      expect(updateDetailsResponse.status()).toBe(200);
      const updateDetailsBody = await updateDetailsResponse.json();
      expect(updateDetailsBody.success).toBe(true);
    });

    test("completes Subscription Plan create (FIXED & PER_FLAT) -> list -> update lifecycle", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdmin = await authenticateSuperAdminViaApi(request);
      const authHeaders = {
        Authorization: `Bearer ${superAdmin.accessToken}`,
      };
      const uniqueSuffix = String(Date.now()).slice(-6);

      const createFixedResponse = await request.post(
        `${apiBaseUrl}/api/central/plans`,
        {
          headers: authHeaders,
          data: {
            plan_name: `A02 Fixed Plan ${uniqueSuffix}`,
            billing_cycle: "YEARLY",
            pricing_model: "FIXED",
            base_price_inr: 24000,
            max_flats_allowed: 150,
            max_gates_allowed: 3,
            photo_retention_days: 60,
            enable_walkin_approval: true,
            enable_preapproval_passcode: true,
            enable_visitor_photo: true,
            enable_leave_at_gate: true,
            enable_notice_board: true,
          },
        }
      );
      expect(createFixedResponse.status()).toBe(201);
      const fixedBody = await createFixedResponse.json();
      expect(fixedBody.success).toBe(true);
      const fixedPlanId = fixedBody.data.plan_id;
      expect(typeof fixedPlanId).toBe("number");

      const createPerFlatResponse = await request.post(
        `${apiBaseUrl}/api/central/plans`,
        {
          headers: authHeaders,
          data: {
            plan_name: `A02 PerFlat Plan ${uniqueSuffix}`,
            billing_cycle: "MONTHLY",
            pricing_model: "PER_FLAT",
            per_flat_monthly_price_inr: 25,
            max_flats_allowed: 200,
            max_gates_allowed: 4,
            photo_retention_days: 45,
          },
        }
      );
      expect(createPerFlatResponse.status()).toBe(201);
      const perFlatBody = await createPerFlatResponse.json();
      expect(perFlatBody.success).toBe(true);

      const listResponse = await request.get(`${apiBaseUrl}/api/central/plans`, {
        headers: authHeaders,
      });
      expect(listResponse.status()).toBe(200);
      const listBody = await listResponse.json();
      expect(
        listBody.data.some(
          (planItem: Record<string, unknown>) => planItem.plan_id === fixedPlanId
        )
      ).toBe(true);

      const updatePlanResponse = await request.put(
        `${apiBaseUrl}/api/central/plans/${fixedPlanId}`,
        {
          headers: authHeaders,
          data: {
            plan_name: `A02 Fixed Plan Updated ${uniqueSuffix}`,
            billing_cycle: "QUARTERLY",
            pricing_model: "FIXED",
            base_price_inr: 8000,
            max_flats_allowed: 180,
            max_gates_allowed: 4,
            photo_retention_days: 90,
          },
        }
      );
      expect(updatePlanResponse.status()).toBe(200);
      const updatePlanBody = await updatePlanResponse.json();
      expect(updatePlanBody.success).toBe(true);
    });

    test("previews unique society code for empty and valid society legal names", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdmin = await authenticateSuperAdminViaApi(request);
      const authHeaders = {
        Authorization: `Bearer ${superAdmin.accessToken}`,
      };

      const emptyPreviewResponse = await request.post(
        `${apiBaseUrl}/api/central/clients/preview-code`,
        {
          headers: authHeaders,
          data: { society_legal_name: "" },
        }
      );
      expect(emptyPreviewResponse.status()).toBe(200);
      const emptyPreviewBody = await emptyPreviewResponse.json();
      expect(emptyPreviewBody.data.society_unique_code).toBe("");

      const validPreviewResponse = await request.post(
        `${apiBaseUrl}/api/central/clients/preview-code`,
        {
          headers: authHeaders,
          data: {
            society_legal_name: "Silver Oak Residency CHS",
            area_name: "Bopal",
            pin_code: "380058",
            city_name: "Ahmedabad",
          },
        }
      );
      expect(validPreviewResponse.status()).toBe(200);
      const validPreviewBody = await validPreviewResponse.json();
      expect(validPreviewBody.success).toBe(true);
      expect(validPreviewBody.data.society_unique_code).toMatch(
        /^[A-Z0-9-]+$/
      );
    });

    test("onboards society client, enforces PER_FLAT quota error, manages documents, entitlements, invoices & topology", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdmin = await authenticateSuperAdminViaApi(request);
      const authHeaders = {
        Authorization: `Bearer ${superAdmin.accessToken}`,
      };
      const uniqueSuffix = String(Date.now()).slice(-6);

      // 1. Create a FIXED plan and a PER_FLAT plan
      const fixedPlanResp = await request.post(`${apiBaseUrl}/api/central/plans`, {
        headers: authHeaders,
        data: {
          plan_name: `A02 Onboard Fixed ${uniqueSuffix}`,
          billing_cycle: "YEARLY",
          pricing_model: "FIXED",
          base_price_inr: 10000,
          max_flats_allowed: 80,
        },
      });
      expect(fixedPlanResp.status()).toBe(201);
      const fixedPlanId = (await fixedPlanResp.json()).data.plan_id;

      const perFlatPlanResp = await request.post(`${apiBaseUrl}/api/central/plans`, {
        headers: authHeaders,
        data: {
          plan_name: `A02 Onboard PerFlat ${uniqueSuffix}`,
          billing_cycle: "MONTHLY",
          pricing_model: "PER_FLAT",
          per_flat_monthly_price_inr: 20,
          max_flats_allowed: 100,
        },
      });
      expect(perFlatPlanResp.status()).toBe(201);
      const perFlatPlanId = (await perFlatPlanResp.json()).data.plan_id;

      // 2. Reject PER_FLAT onboarding when billable_flats_count and topology_config are both omitted
      const missingFlatsOnboardResp = await request.post(
        `${apiBaseUrl}/api/central/clients`,
        {
          headers: authHeaders,
          data: {
            society_legal_name: `A02 Missing Flats ${uniqueSuffix}`,
            city_name: "Ahmedabad",
            rwa_contact_person_name: "Neha Mehta",
            rwa_contact_phone_number: `97${uniqueSuffix}21`,
            subscribed_plan_id: perFlatPlanId,
          },
        }
      );
      expect(missingFlatsOnboardResp.status()).toBe(400);
      const missingFlatsBody = await missingFlatsOnboardResp.json();
      expect(missingFlatsBody.error_code).toBe("DOCUMENT_UPLOAD_ERROR");

      // 3. Onboard society with FIXED plan + topology_config
      const onboardResp = await request.post(`${apiBaseUrl}/api/central/clients`, {
        headers: authHeaders,
        data: {
          society_legal_name: `A02 Lotus Enclave ${uniqueSuffix}`,
          area_name: "Satellite",
          pin_code: "380015",
          city_name: "Ahmedabad",
          rwa_contact_person_name: "Suresh Shah",
          rwa_contact_phone_number: `96${uniqueSuffix}33`,
          subscribed_plan_id: fixedPlanId,
          topology_config: {
            numbering_format: "FLOOR_PREFIX_3DIGIT",
            wings_config: [
              {
                wing_name: "A",
                start_floor_number: 1,
                end_floor_number: 1,
                flats_per_floor_count: 2,
              },
            ],
          },
        },
      });
      expect(onboardResp.status()).toBe(201);
      const onboardBody = await onboardResp.json();
      expect(onboardBody.success).toBe(true);
      const societyId = onboardBody.data.society_id;
      const societyCode = onboardBody.data.society_unique_code;
      expect(typeof societyId).toBe("number");
      expect(typeof onboardBody.data.bootstrap_activation_token).toBe("string");
      expect(onboardBody.data.flats_created_count).toBe(2);

      // 4. Reject duplicate society_unique_code
      const duplicateCodeResp = await request.post(
        `${apiBaseUrl}/api/central/clients`,
        {
          headers: authHeaders,
          data: {
            society_legal_name: `A02 Duplicate Code ${uniqueSuffix}`,
            society_unique_code: societyCode,
            city_name: "Ahmedabad",
            rwa_contact_person_name: "Other Admin",
            rwa_contact_phone_number: `95${uniqueSuffix}44`,
            subscribed_plan_id: fixedPlanId,
          },
        }
      );
      expect(duplicateCodeResp.status()).toBe(400);
      const duplicateCodeBody = await duplicateCodeResp.json();
      expect(duplicateCodeBody.error_code).toBe("ONBOARDING_FAILED");

      // 5. Upload, list, and delete onboarding document
      const uploadDocResp = await request.post(
        `${apiBaseUrl}/api/central/clients/${societyId}/documents`,
        {
          headers: authHeaders,
          data: {
            document_type: "SIGNED_CONTRACT",
            document_title: "Service Agreement",
            file_name: "agreement.txt",
            file_data_url: "data:text/plain;base64,U21hcnROaXZhcw==",
            file_size_bytes: 10,
          },
        }
      );
      expect(uploadDocResp.status()).toBe(201);
      const uploadedDoc = (await uploadDocResp.json()).data;
      const documentId = uploadedDoc.document_id;

      const listDocsResp = await request.get(
        `${apiBaseUrl}/api/central/clients/${societyId}/documents`,
        { headers: authHeaders }
      );
      expect(listDocsResp.status()).toBe(200);
      const listDocsBody = await listDocsResp.json();
      expect(
        listDocsBody.data.some(
          (docItem: Record<string, unknown>) => docItem.document_id === documentId
        )
      ).toBe(true);

      const deleteDocResp = await request.delete(
        `${apiBaseUrl}/api/central/clients/${societyId}/documents/${documentId}`,
        { headers: authHeaders }
      );
      expect(deleteDocResp.status()).toBe(200);

      // 6. Update society entitlements
      const entitlementsResp = await request.put(
        `${apiBaseUrl}/api/central/clients/${societyId}/entitlements`,
        {
          headers: authHeaders,
          data: {
            max_gates_allowed: 5,
            photo_retention_days: 90,
            enable_walkin_approval: true,
            enable_preapproval_passcode: true,
            enable_visitor_photo: true,
            enable_leave_at_gate: true,
            enable_notice_board: true,
            license_status: "ACTIVE",
            subscription_expiry_date: "2028-12-31",
            billable_flats_count: 100,
          },
        }
      );
      expect(entitlementsResp.status()).toBe(200);

      // 7. Create manual B2B invoice (verify 18% GST) and update payment status
      const createInvoiceResp = await request.post(
        `${apiBaseUrl}/api/central/invoices`,
        {
          headers: authHeaders,
          data: {
            society_id: societyId,
            base_amount_inr: 10000,
            billing_period_start: "2027-01-01",
            billing_period_end: "2027-12-31",
          },
        }
      );
      expect(createInvoiceResp.status()).toBe(201);
      const invoiceData = (await createInvoiceResp.json()).data;
      expect(invoiceData.gst_amount_inr).toBe(1800);
      expect(invoiceData.total_amount_inr).toBe(11800);

      const markPaidResp = await request.patch(
        `${apiBaseUrl}/api/central/invoices/${invoiceData.invoice_id}/status`,
        {
          headers: authHeaders,
          data: { payment_status: "PAID" },
        }
      );
      expect(markPaidResp.status()).toBe(200);

      // 8. Provisioner GET flats, PATCH flat, DELETE flat
      const getFlatsResp = await request.get(
        `${apiBaseUrl}/api/central/provisioner/societies/${societyId}/flats`,
        { headers: authHeaders }
      );
      expect(getFlatsResp.status()).toBe(200);
      const flatsData = (await getFlatsResp.json()).data;
      expect(flatsData.flats.length).toBeGreaterThanOrEqual(2);
      const firstFlatId = flatsData.flats[0].flat_id;

      const patchFlatResp = await request.patch(
        `${apiBaseUrl}/api/central/provisioner/societies/${societyId}/flats/${firstFlatId}`,
        {
          headers: authHeaders,
          data: {
            flat_number: "101-A",
            floor_number: 1,
            flat_type: "PENTHOUSE",
            super_builtup_area_sqft: 1850,
          },
        }
      );
      expect(patchFlatResp.status()).toBe(200);

      const deleteFlatResp = await request.delete(
        `${apiBaseUrl}/api/central/provisioner/societies/${societyId}/flats/${firstFlatId}`,
        { headers: authHeaders }
      );
      expect(deleteFlatResp.status()).toBe(200);
    });
  });
});
