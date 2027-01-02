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

const ALL_ACCOUNTS_PAYABLE_ROUTES: EndpointRouteSpec[] = [
  { routeName: "GET /api/admin/accounts-payable/expense-heads", method: "GET", path: "/api/admin/accounts-payable/expense-heads" },
  { routeName: "POST /api/admin/accounts-payable/expense-heads", method: "POST", path: "/api/admin/accounts-payable/expense-heads" },
  { routeName: "PUT /api/admin/accounts-payable/expense-heads/:id", method: "PUT", path: "/api/admin/accounts-payable/expense-heads/999999" },
  { routeName: "GET /api/admin/accounts-payable/tds-rates", method: "GET", path: "/api/admin/accounts-payable/tds-rates" },
  { routeName: "POST /api/admin/accounts-payable/tds-rates", method: "POST", path: "/api/admin/accounts-payable/tds-rates" },
  { routeName: "PUT /api/admin/accounts-payable/tds-rates/:id", method: "PUT", path: "/api/admin/accounts-payable/tds-rates/999999" },
  { routeName: "GET /api/admin/accounts-payable/vendors", method: "GET", path: "/api/admin/accounts-payable/vendors" },
  { routeName: "POST /api/admin/accounts-payable/vendors", method: "POST", path: "/api/admin/accounts-payable/vendors" },
  { routeName: "PUT /api/admin/accounts-payable/vendors/:id", method: "PUT", path: "/api/admin/accounts-payable/vendors/999999" },
  { routeName: "GET /api/admin/accounts-payable/amc-contracts", method: "GET", path: "/api/admin/accounts-payable/amc-contracts" },
  { routeName: "POST /api/admin/accounts-payable/amc-contracts", method: "POST", path: "/api/admin/accounts-payable/amc-contracts" },
  { routeName: "PUT /api/admin/accounts-payable/amc-contracts/:id", method: "PUT", path: "/api/admin/accounts-payable/amc-contracts/999999" },
  { routeName: "GET /api/admin/accounts-payable/vouchers", method: "GET", path: "/api/admin/accounts-payable/vouchers" },
  { routeName: "POST /api/admin/accounts-payable/vouchers", method: "POST", path: "/api/admin/accounts-payable/vouchers" },
  { routeName: "GET /api/admin/accounts-payable/reports/profit-loss", method: "GET", path: "/api/admin/accounts-payable/reports/profit-loss" },
  { routeName: "GET /api/admin/accounts-payable/reports/cashbook-ledger", method: "GET", path: "/api/admin/accounts-payable/reports/cashbook-ledger" },
  { routeName: "GET /api/admin/accounts-payable/reports/vendor-payouts", method: "GET", path: "/api/admin/accounts-payable/reports/vendor-payouts?vendor_id=999999" },
];

interface AccountsPayableValidationCase {
  caseName: string;
  method: HttpMethod;
  endpointPath: string;
  payload?: Record<string, unknown>;
  expectedStatus: number;
  expectedErrorSubstring: string;
}

const VALIDATION_CASES: AccountsPayableValidationCase[] = [
  // Chart of Accounts (Expense Heads)
  {
    caseName: "POST /expense-heads rejects missing category_code with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/expense-heads",
    payload: { head_name: "Lift Maintenance" },
    expectedStatus: 400,
    expectedErrorSubstring: "Both category_code and head_name are required",
  },
  {
    caseName: "POST /expense-heads rejects missing head_name with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/expense-heads",
    payload: { category_code: "UTILITIES" },
    expectedStatus: 400,
    expectedErrorSubstring: "Both category_code and head_name are required",
  },
  {
    caseName: "POST /expense-heads rejects empty category_code and head_name with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/expense-heads",
    payload: { category_code: "", head_name: "" },
    expectedStatus: 400,
    expectedErrorSubstring: "Both category_code and head_name are required",
  },
  {
    caseName: "PUT /expense-heads/:id rejects missing category_code with 400",
    method: "PUT",
    endpointPath: "/api/admin/accounts-payable/expense-heads/999999",
    payload: { head_name: "Updated Head" },
    expectedStatus: 400,
    expectedErrorSubstring: "Both category_code and head_name are required",
  },
  {
    caseName: "PUT /expense-heads/:id rejects missing head_name with 400",
    method: "PUT",
    endpointPath: "/api/admin/accounts-payable/expense-heads/999999",
    payload: { category_code: "REPAIRS" },
    expectedStatus: 400,
    expectedErrorSubstring: "Both category_code and head_name are required",
  },

  // TDS Tax Rates Configuration
  {
    caseName: "POST /tds-rates rejects missing section_code with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/tds-rates",
    payload: { vendor_type: "Contractor - Company", tds_percentage: 2.0 },
    expectedStatus: 400,
    expectedErrorSubstring: "section_code, vendor_type, and tds_percentage are required",
  },
  {
    caseName: "POST /tds-rates rejects missing vendor_type with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/tds-rates",
    payload: { section_code: "194C", tds_percentage: 2.0 },
    expectedStatus: 400,
    expectedErrorSubstring: "section_code, vendor_type, and tds_percentage are required",
  },
  {
    caseName: "POST /tds-rates rejects missing tds_percentage with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/tds-rates",
    payload: { section_code: "194C", vendor_type: "Contractor - Company" },
    expectedStatus: 400,
    expectedErrorSubstring: "section_code, vendor_type, and tds_percentage are required",
  },
  {
    caseName: "PUT /tds-rates/:id rejects missing section_code with 400",
    method: "PUT",
    endpointPath: "/api/admin/accounts-payable/tds-rates/999999",
    payload: { vendor_type: "Professional", tds_percentage: 10.0 },
    expectedStatus: 400,
    expectedErrorSubstring: "section_code, vendor_type, and tds_percentage are required",
  },
  {
    caseName: "PUT /tds-rates/:id rejects missing tds_percentage with 400",
    method: "PUT",
    endpointPath: "/api/admin/accounts-payable/tds-rates/999999",
    payload: { section_code: "194J", vendor_type: "Professional" },
    expectedStatus: 400,
    expectedErrorSubstring: "section_code, vendor_type, and tds_percentage are required",
  },

  // Vendor Directory
  {
    caseName: "POST /vendors rejects missing vendor_name with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/vendors",
    payload: { contact_phone: "9876543210" },
    expectedStatus: 400,
    expectedErrorSubstring: "vendor_name and contact_phone are required",
  },
  {
    caseName: "POST /vendors rejects missing contact_phone with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/vendors",
    payload: { vendor_name: "Apex Elevators Pvt Ltd" },
    expectedStatus: 400,
    expectedErrorSubstring: "vendor_name and contact_phone are required",
  },
  {
    caseName: "PUT /vendors/:id rejects missing vendor_name with 400",
    method: "PUT",
    endpointPath: "/api/admin/accounts-payable/vendors/999999",
    payload: { contact_phone: "9876543210" },
    expectedStatus: 400,
    expectedErrorSubstring: "vendor_name and contact_phone are required",
  },
  {
    caseName: "PUT /vendors/:id rejects missing contact_phone with 400",
    method: "PUT",
    endpointPath: "/api/admin/accounts-payable/vendors/999999",
    payload: { vendor_name: "Apex Elevators Pvt Ltd" },
    expectedStatus: 400,
    expectedErrorSubstring: "vendor_name and contact_phone are required",
  },

  // AMC Contracts
  {
    caseName: "POST /amc-contracts rejects empty payload with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/amc-contracts",
    payload: {},
    expectedStatus: 400,
    expectedErrorSubstring: "Missing required fields for AMC contract",
  },
  {
    caseName: "POST /amc-contracts rejects missing contract_value_inr with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/amc-contracts",
    payload: {
      vendor_id: 1,
      expense_head_id: 1,
      contract_title: "Annual Lift AMC",
      start_date: "2026-04-01",
      end_date: "2027-03-31",
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Missing required fields for AMC contract",
  },
  {
    caseName: "POST /amc-contracts rejects non-existent vendor_id with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/amc-contracts",
    payload: {
      vendor_id: 99999999,
      expense_head_id: 1,
      contract_title: "Invalid Vendor AMC",
      start_date: "2026-04-01",
      end_date: "2027-03-31",
      contract_value_inr: 50000,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Selected vendor does not belong to this society",
  },
  {
    caseName: "PUT /amc-contracts/:id rejects missing required fields with 400",
    method: "PUT",
    endpointPath: "/api/admin/accounts-payable/amc-contracts/999999",
    payload: { vendor_id: 1, expense_head_id: 1 },
    expectedStatus: 400,
    expectedErrorSubstring: "Missing required fields for AMC contract",
  },

  // Expense Vouchers
  {
    caseName: "POST /vouchers rejects empty payload with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/vouchers",
    payload: {},
    expectedStatus: 400,
    expectedErrorSubstring: "voucher_date, expense_head_id, and gross_amount_inr are required",
  },
  {
    caseName: "POST /vouchers rejects missing gross_amount_inr with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/vouchers",
    payload: { voucher_date: "2026-08-15", expense_head_id: 1 },
    expectedStatus: 400,
    expectedErrorSubstring: "voucher_date, expense_head_id, and gross_amount_inr are required",
  },
  {
    caseName: "POST /vouchers rejects non-existent expense_head_id with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/vouchers",
    payload: {
      voucher_date: "2026-08-15",
      expense_head_id: 99999999,
      gross_amount_inr: 2500,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Selected expense head does not belong to this society",
  },
  {
    caseName: "POST /vouchers rejects non-existent vendor_id with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/vouchers",
    payload: {
      voucher_date: "2026-08-15",
      expense_head_id: 1,
      vendor_id: 99999999,
      gross_amount_inr: 2500,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Selected vendor does not belong to this society",
  },
  {
    caseName: "POST /vouchers rejects non-existent amc_id with 400",
    method: "POST",
    endpointPath: "/api/admin/accounts-payable/vouchers",
    payload: {
      voucher_date: "2026-08-15",
      expense_head_id: 1,
      amc_id: 99999999,
      gross_amount_inr: 2500,
    },
    expectedStatus: 400,
    expectedErrorSubstring: "Selected AMC contract does not belong to this society",
  },

  // Financial Reports
  {
    caseName: "GET /reports/vendor-payouts rejects missing vendor_id with 400",
    method: "GET",
    endpointPath: "/api/admin/accounts-payable/reports/vendor-payouts",
    expectedStatus: 400,
    expectedErrorSubstring: "vendor_id is required for vendor payout summary",
  },
];

test.describe("A-07: Society Accounts Payable Controller API Contracts", () => {
  test.describe("Authentication & Privacy-Wall RBAC Guards", () => {
    for (const routeSpec of ALL_ACCOUNTS_PAYABLE_ROUTES) {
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
      const response = await request.get(`${apiBaseUrl}/api/admin/accounts-payable/expense-heads`, {
        headers: { Authorization: "Bearer malformed.jwt.token" },
      });
      expect(response.status()).toBe(401);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error_code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    test("enforces strict privacy wall (403 PRIVACY_WALL_RESTRICTION) for SUPER_ADMIN across accounts-payable endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdminSession = await authenticateSuperAdminViaApi(request);

      for (const routeSpec of ALL_ACCOUNTS_PAYABLE_ROUTES) {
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

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for SECURITY_GUARD across accounts-payable endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);

      for (const routeSpec of ALL_ACCOUNTS_PAYABLE_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${guardSession.accessToken}` },
          data: routeSpec.method === "GET" ? undefined : {},
        });
        expect(response.status(), `${routeSpec.routeName} must block SECURITY_GUARD`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for RESIDENT across accounts-payable endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);

      for (const routeSpec of ALL_ACCOUNTS_PAYABLE_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: routeSpec.method === "GET" ? undefined : {},
        });
        expect(response.status(), `${routeSpec.routeName} must block RESIDENT`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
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
        expect(String(body.error_message || "")).toContain(validationCase.expectedErrorSubstring);
      });
    }
  });

  test.describe("CRUD Lifecycles, TDS Calculations & Financial Reports", () => {
    test("Expense Heads: POST, GET (all & only_active), and PUT lifecycle persists correctly", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const uniqueSuffix = Date.now();
      const headName = `E2E Generator Fuel ${uniqueSuffix}`;

      const createResponse = await request.post(
        `${apiBaseUrl}/api/admin/accounts-payable/expense-heads`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            category_code: "  utilities ",
            head_name: `  ${headName}  `,
            description: "Diesel for DG backup",
          },
        }
      );
      expect(createResponse.status()).toBe(201);
      const createBody = await createResponse.json();
      expect(createBody.success).toBe(true);
      expect(typeof createBody.expense_head_id).toBe("number");
      const createdHeadId = createBody.expense_head_id as number;

      const listResponse = await request.get(
        `${apiBaseUrl}/api/admin/accounts-payable/expense-heads`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(listResponse.status()).toBe(200);
      const listBody = await listResponse.json();
      expect(listBody.success).toBe(true);
      const createdHead = (listBody.expense_heads as Array<Record<string, unknown>>).find(
        (head) => head.expense_head_id === createdHeadId
      );
      expect(createdHead).toBeDefined();
      expect(createdHead?.category_code).toBe("UTILITIES");
      expect(createdHead?.head_name).toBe(headName);

      const updateResponse = await request.put(
        `${apiBaseUrl}/api/admin/accounts-payable/expense-heads/${createdHeadId}`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            category_code: "repairs",
            head_name: `${headName} Updated`,
            description: "Updated DG fuel description",
            is_active: false,
          },
        }
      );
      expect(updateResponse.status()).toBe(200);
      const updateBody = await updateResponse.json();
      expect(updateBody.success).toBe(true);

      const activeOnlyResponse = await request.get(
        `${apiBaseUrl}/api/admin/accounts-payable/expense-heads?only_active=true`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(activeOnlyResponse.status()).toBe(200);
      const activeOnlyBody = await activeOnlyResponse.json();
      const inactivePresent = (activeOnlyBody.expense_heads as Array<Record<string, unknown>>).some(
        (head) => head.expense_head_id === createdHeadId
      );
      expect(inactivePresent).toBe(false);
    });

    test("TDS Tax Rates: POST, GET (all & only_active), and PUT lifecycle persists correctly", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const uniqueSection = `194E2E${String(Date.now()).slice(-4)}`;

      const createResponse = await request.post(
        `${apiBaseUrl}/api/admin/accounts-payable/tds-rates`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            section_code: ` ${uniqueSection.toLowerCase()} `,
            vendor_type: "Contractor - Company",
            tds_percentage: 2.0,
            threshold_limit_inr: 30000.0,
          },
        }
      );
      expect(createResponse.status()).toBe(201);
      const createBody = await createResponse.json();
      expect(createBody.success).toBe(true);
      expect(typeof createBody.tds_config_id).toBe("number");
      const createdTdsId = createBody.tds_config_id as number;

      const listResponse = await request.get(
        `${apiBaseUrl}/api/admin/accounts-payable/tds-rates`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(listResponse.status()).toBe(200);
      const listBody = await listResponse.json();
      expect(listBody.success).toBe(true);
      const createdRule = (listBody.tds_rates as Array<Record<string, unknown>>).find(
        (rule) => rule.tds_config_id === createdTdsId
      );
      expect(createdRule).toBeDefined();
      expect(createdRule?.section_code).toBe(uniqueSection);
      expect(Number(createdRule?.tds_percentage)).toBe(2.0);

      const updateResponse = await request.put(
        `${apiBaseUrl}/api/admin/accounts-payable/tds-rates/${createdTdsId}`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            section_code: uniqueSection,
            vendor_type: "Contractor - Individual",
            tds_percentage: 1.0,
            threshold_limit_inr: 50000.0,
            is_active: false,
          },
        }
      );
      expect(updateResponse.status()).toBe(200);

      const activeOnlyResponse = await request.get(
        `${apiBaseUrl}/api/admin/accounts-payable/tds-rates?only_active=true`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(activeOnlyResponse.status()).toBe(200);
      const activeOnlyBody = await activeOnlyResponse.json();
      const inactivePresent = (activeOnlyBody.tds_rates as Array<Record<string, unknown>>).some(
        (rule) => rule.tds_config_id === createdTdsId
      );
      expect(inactivePresent).toBe(false);
    });

    test("Vendors, AMC Contracts, Vouchers (with TDS calculation), and Financial Reports end-to-end contract", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const uniqueSuffix = Date.now();

      // 1. Create active Expense Head
      const headRes = await request.post(`${apiBaseUrl}/api/admin/accounts-payable/expense-heads`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          category_code: "AMC_SERVICES",
          head_name: `E2E Elevator AMC ${uniqueSuffix}`,
          description: "Annual lift maintenance",
        },
      });
      expect(headRes.status()).toBe(201);
      const headId = (await headRes.json()).expense_head_id as number;

      // 2. Create Vendor
      const vendorRes = await request.post(`${apiBaseUrl}/api/admin/accounts-payable/vendors`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          vendor_name: `E2E Schindler Services ${uniqueSuffix}`,
          contact_phone: "9820012345",
          vendor_type: "Contractor - Company",
          contact_person: "Rohan Mehta",
          contact_email: `rohan.${uniqueSuffix}@example.com`,
          gstin: "27aabcu9603r1zm",
          pan_number: "aabcu9603r",
          bank_name: "HDFC Bank",
          bank_account_number: "50200012345678",
          bank_ifsc_code: "hdfc0000123",
        },
      });
      expect(vendorRes.status()).toBe(201);
      const vendorBody = await vendorRes.json();
      expect(vendorBody.success).toBe(true);
      const vendorId = vendorBody.vendor_id as number;

      // Verify Vendor GET + PUT
      const vendorsListRes = await request.get(`${apiBaseUrl}/api/admin/accounts-payable/vendors`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(vendorsListRes.status()).toBe(200);
      const vendorsListBody = await vendorsListRes.json();
      const createdVendor = (vendorsListBody.vendors as Array<Record<string, unknown>>).find(
        (vendor) => vendor.vendor_id === vendorId
      );
      expect(createdVendor?.gstin).toBe("27AABCU9603R1ZM");
      expect(createdVendor?.pan_number).toBe("AABCU9603R");
      expect(createdVendor?.bank_ifsc_code).toBe("HDFC0000123");

      const vendorUpdateRes = await request.put(
        `${apiBaseUrl}/api/admin/accounts-payable/vendors/${vendorId}`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            vendor_name: `E2E Schindler Services ${uniqueSuffix} Ltd`,
            contact_phone: "9820012346",
            vendor_type: "Contractor - Company",
            is_active: true,
          },
        }
      );
      expect(vendorUpdateRes.status()).toBe(200);

      // 3. Create & Update AMC Contract
      const amcRes = await request.post(`${apiBaseUrl}/api/admin/accounts-payable/amc-contracts`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          vendor_id: vendorId,
          expense_head_id: headId,
          contract_title: `Lift Comprehensive AMC ${uniqueSuffix}`,
          start_date: "2026-04-01",
          end_date: "2027-03-31",
          contract_value_inr: 120000,
          billing_frequency: "QUARTERLY",
          notes: "Covers 4 passenger lifts",
        },
      });
      expect(amcRes.status()).toBe(201);
      const amcId = (await amcRes.json()).amc_id as number;

      const amcListRes = await request.get(`${apiBaseUrl}/api/admin/accounts-payable/amc-contracts`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(amcListRes.status()).toBe(200);
      const amcListBody = await amcListRes.json();
      const createdAmc = (amcListBody.amc_contracts as Array<Record<string, unknown>>).find(
        (contract) => contract.amc_id === amcId
      );
      expect(createdAmc).toBeDefined();
      expect(createdAmc).toHaveProperty("calculated_health_status");

      const amcUpdateRes = await request.put(
        `${apiBaseUrl}/api/admin/accounts-payable/amc-contracts/${amcId}`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            vendor_id: vendorId,
            expense_head_id: headId,
            contract_title: `Lift Comprehensive AMC ${uniqueSuffix} Renewed`,
            start_date: "2026-04-01",
            end_date: "2027-03-31",
            contract_value_inr: 125000,
            billing_frequency: "QUARTERLY",
            status: "ACTIVE",
          },
        }
      );
      expect(amcUpdateRes.status()).toBe(200);

      // 4. Record Expense Voucher with TDS
      const voucherRes = await request.post(`${apiBaseUrl}/api/admin/accounts-payable/vouchers`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          voucher_date: "2026-08-15",
          expense_head_id: headId,
          vendor_id: vendorId,
          amc_id: amcId,
          gross_amount_inr: 15000,
          tds_percentage: 10,
          payment_mode: "BANK_TRANSFER",
          payment_reference_number: `NEFT-${uniqueSuffix}`,
          invoice_bill_number: `INV-${uniqueSuffix}`,
          payment_status: "PAID",
          remarks: "Q2 AMC installment",
        },
      });
      expect(voucherRes.status()).toBe(201);
      const voucherBody = await voucherRes.json();
      expect(voucherBody.success).toBe(true);
      expect(typeof voucherBody.voucher_id).toBe("number");
      expect(String(voucherBody.voucher_number)).toMatch(/^VCH-202608-\d{4}$/);
      expect(Number(voucherBody.gross_amount_inr)).toBe(15000);
      expect(Number(voucherBody.tds_deducted_amount_inr)).toBe(1500);
      expect(Number(voucherBody.net_payable_amount_inr)).toBe(13500);

      // Verify filtered GET /vouchers
      const vouchersListRes = await request.get(
        `${apiBaseUrl}/api/admin/accounts-payable/vouchers?start_date=2026-08-01&end_date=2026-08-31&vendor_id=${vendorId}&expense_head_id=${headId}`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(vouchersListRes.status()).toBe(200);
      const vouchersListBody = await vouchersListRes.json();
      expect(vouchersListBody.success).toBe(true);
      const recordedVoucher = (vouchersListBody.vouchers as Array<Record<string, unknown>>).find(
        (voucher) => voucher.voucher_id === voucherBody.voucher_id
      );
      expect(recordedVoucher).toBeDefined();
      expect(Number(recordedVoucher?.net_payable_amount_inr)).toBe(13500);

      // 5. Financial Reports
      const pnlRes = await request.get(
        `${apiBaseUrl}/api/admin/accounts-payable/reports/profit-loss?start_date=2026-04-01&end_date=2027-03-31`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(pnlRes.status()).toBe(200);
      const pnlBody = await pnlRes.json();
      expect(pnlBody.success).toBe(true);
      expect(pnlBody.report).toBeTruthy();

      const cashbookRes = await request.get(
        `${apiBaseUrl}/api/admin/accounts-payable/reports/cashbook-ledger?start_date=2026-04-01&end_date=2027-03-31`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(cashbookRes.status()).toBe(200);
      const cashbookBody = await cashbookRes.json();
      expect(cashbookBody.success).toBe(true);
      expect(cashbookBody.ledger).toHaveProperty("total_credit_inflow_inr");
      expect(cashbookBody.ledger).toHaveProperty("total_debit_outflow_inr");
      expect(cashbookBody.ledger).toHaveProperty("closing_net_balance_inr");
      expect(Array.isArray(cashbookBody.ledger.ledger_transactions)).toBe(true);

      const vendorPayoutRes = await request.get(
        `${apiBaseUrl}/api/admin/accounts-payable/reports/vendor-payouts?vendor_id=${vendorId}&start_date=2026-04-01&end_date=2027-03-31`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(vendorPayoutRes.status()).toBe(200);
      const vendorPayoutBody = await vendorPayoutRes.json();
      expect(vendorPayoutBody.success).toBe(true);
      expect(vendorPayoutBody.payout_summary).toBeTruthy();
    });
  });
});
