import { test, expect } from "../../../fixtures/baseFixtures";
import type { Page } from "@playwright/test";

interface B2bInvoiceRecord {
  invoice_id: number;
  society_id: number;
  invoice_number: string;
  society_legal_name: string;
  society_unique_code: string;
  base_amount_inr: number;
  gst_amount_inr: number;
  total_amount_inr: number;
  billing_period_start: string;
  billing_period_end: string;
  payment_status: "PAID" | "UNPAID" | "CANCELLED";
  billed_flats_count: number | null;
  per_flat_rate_inr: number | null;
  created_at: string;
}

interface SocietyClientRecord {
  society_id: number;
  society_legal_name: string;
  society_unique_code: string;
  pricing_model: "FIXED" | "PER_FLAT";
  billing_cycle: "MONTHLY" | "QUARTERLY" | "YEARLY";
  plan_name: string;
  base_price_inr: number;
  per_flat_monthly_price_inr: number;
  billable_flats_count: number;
}

const CRM_INVOICES_ROUTE = "/CRM/invoices";

const DEFAULT_SOCIETY_CLIENTS: SocietyClientRecord[] = [
  {
    society_id: 101,
    society_legal_name: "Gokuldham Co-operative Housing Society",
    society_unique_code: "GOKUL101",
    pricing_model: "FIXED",
    billing_cycle: "YEARLY",
    plan_name: "Starter Society",
    base_price_inr: 19999,
    per_flat_monthly_price_inr: 0,
    billable_flats_count: 80,
  },
  {
    society_id: 102,
    society_legal_name: "Surya Heights Residency",
    society_unique_code: "SURYA102",
    pricing_model: "PER_FLAT",
    billing_cycle: "MONTHLY",
    plan_name: "SmartNivas Pro",
    base_price_inr: 0,
    per_flat_monthly_price_inr: 15,
    billable_flats_count: 100,
  },
  {
    society_id: 103,
    society_legal_name: "Emerald Greens Society",
    society_unique_code: "EMERALD103",
    pricing_model: "PER_FLAT",
    billing_cycle: "QUARTERLY",
    plan_name: "SmartNivas Pro",
    base_price_inr: 0,
    per_flat_monthly_price_inr: 20,
    billable_flats_count: 50,
  },
  {
    society_id: 104,
    society_legal_name: "Skyline Enclave",
    society_unique_code: "SKYLINE104",
    pricing_model: "PER_FLAT",
    billing_cycle: "YEARLY",
    plan_name: "SmartNivas Enterprise",
    base_price_inr: 0,
    per_flat_monthly_price_inr: 12,
    billable_flats_count: 120,
  },
];

const DEFAULT_INVOICES: B2bInvoiceRecord[] = [
  {
    invoice_id: 1,
    society_id: 101,
    invoice_number: "INV-202604-GOKUL101-1001",
    society_legal_name: "Gokuldham Co-operative Housing Society",
    society_unique_code: "GOKUL101",
    base_amount_inr: 19999,
    gst_amount_inr: 3599.82,
    total_amount_inr: 23598.82,
    billing_period_start: "2026-04-01",
    billing_period_end: "2027-03-31",
    payment_status: "PAID",
    billed_flats_count: null,
    per_flat_rate_inr: null,
    created_at: "2026-04-01T10:00:00Z",
  },
  {
    invoice_id: 2,
    society_id: 102,
    invoice_number: "INV-202604-SURYA102-1002",
    society_legal_name: "Surya Heights Residency",
    society_unique_code: "SURYA102",
    base_amount_inr: 1500,
    gst_amount_inr: 270,
    total_amount_inr: 1770,
    billing_period_start: "2026-04-01",
    billing_period_end: "2026-04-30",
    payment_status: "UNPAID",
    billed_flats_count: 100,
    per_flat_rate_inr: 15,
    created_at: "2026-04-02T10:00:00Z",
  },
  {
    invoice_id: 3,
    society_id: 103,
    invoice_number: "INV-202604-EMERALD103-1003",
    society_legal_name: "Emerald Greens Society",
    society_unique_code: "EMERALD103",
    base_amount_inr: 3000,
    gst_amount_inr: 540,
    total_amount_inr: 3540,
    billing_period_start: "2026-04-01",
    billing_period_end: "2026-06-30",
    payment_status: "CANCELLED",
    billed_flats_count: 50,
    per_flat_rate_inr: 20,
    created_at: "2026-04-03T10:00:00Z",
  },
];

async function seedSuperAdminSession(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("smart_nivas_auth_token", "mock-super-admin-jwt-token");
    localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify({
        user_id: 1,
        full_name: "Niravayak Super Admin",
        user_role: "SUPER_ADMIN",
        is_admin_role: true,
      })
    );
  });
}

async function mockInvoicesAndClientsApi(
  page: Page,
  options?: {
    initialInvoices?: B2bInvoiceRecord[];
    initialClients?: SocietyClientRecord[];
  }
): Promise<{
  getInvoices: () => B2bInvoiceRecord[];
  getPostPayloads: () => Array<Record<string, unknown>>;
  getPatchPayloads: () => Array<{ invoiceId: number; paymentStatus: string }>;
}> {
  const invoicesState: B2bInvoiceRecord[] = (
    options?.initialInvoices ?? DEFAULT_INVOICES
  ).map((record) => ({ ...record }));
  const clientsState: SocietyClientRecord[] = (
    options?.initialClients ?? DEFAULT_SOCIETY_CLIENTS
  ).map((client) => ({ ...client }));

  const postPayloads: Array<Record<string, unknown>> = [];
  const patchPayloads: Array<{ invoiceId: number; paymentStatus: string }> = [];
  let nextInvoiceId =
    invoicesState.reduce(
      (maxId, record) => Math.max(maxId, record.invoice_id),
      0
    ) + 1;

  await page.route("**/api/central/clients", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: clientsState }),
    });
  });

  await page.route("**/api/central/invoices", async (route) => {
    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: invoicesState }),
      });
      return;
    }

    if (method === "POST") {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      postPayloads.push(payload);

      const societyId = Number(payload.society_id);
      const baseAmountInr = Number(payload.base_amount_inr);
      const billingPeriodStart = String(payload.billing_period_start ?? "");
      const billingPeriodEnd = String(payload.billing_period_end ?? "");
      const matchedSociety = clientsState.find(
        (client) => client.society_id === societyId
      );

      if (!matchedSociety) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Society client not found.",
          }),
        });
        return;
      }

      if (!Number.isFinite(baseAmountInr) || baseAmountInr <= 0) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Base amount must be greater than zero.",
          }),
        });
        return;
      }

      if (!billingPeriodStart || !billingPeriodEnd) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message:
              "society_id, base_amount_inr, billing_period_start, and billing_period_end are required.",
          }),
        });
        return;
      }

      const gstAmountInr = Math.round(baseAmountInr * 0.18 * 100) / 100;
      const totalAmountInr = Math.round((baseAmountInr + gstAmountInr) * 100) / 100;
      const createdId = nextInvoiceId++;
      const createdInvoice: B2bInvoiceRecord = {
        invoice_id: createdId,
        society_id: societyId,
        invoice_number: `INV-202604-${matchedSociety.society_unique_code}-${1000 + createdId}`,
        society_legal_name: matchedSociety.society_legal_name,
        society_unique_code: matchedSociety.society_unique_code,
        base_amount_inr: baseAmountInr,
        gst_amount_inr: gstAmountInr,
        total_amount_inr: totalAmountInr,
        billing_period_start: billingPeriodStart,
        billing_period_end: billingPeriodEnd,
        payment_status: "UNPAID",
        billed_flats_count:
          payload.billed_flats_count !== null &&
          payload.billed_flats_count !== undefined
            ? Number(payload.billed_flats_count)
            : null,
        per_flat_rate_inr:
          payload.per_flat_rate_inr !== null &&
          payload.per_flat_rate_inr !== undefined
            ? Number(payload.per_flat_rate_inr)
            : null,
        created_at: "2026-04-05T10:00:00Z",
      };

      invoicesState.unshift(createdInvoice);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "B2B GST invoice generated successfully.",
          data: createdInvoice,
        }),
      });
      return;
    }

    await route.continue();
  });

  await page.route("**/api/central/invoices/*/status", async (route) => {
    const urlParts = route.request().url().split("/");
    const invoiceId = Number(urlParts[urlParts.length - 2]);
    const payload = route.request().postDataJSON() as { payment_status?: string };
    const nextStatus = String(payload.payment_status ?? "");
    patchPayloads.push({ invoiceId, paymentStatus: nextStatus });

    const validStatuses = ["PAID", "UNPAID", "CANCELLED"];
    if (!validStatuses.includes(nextStatus)) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Invalid payment status.",
        }),
      });
      return;
    }

    const targetInvoice = invoicesState.find(
      (record) => record.invoice_id === invoiceId
    );
    if (!targetInvoice) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Invoice record not found.",
        }),
      });
      return;
    }

    targetInvoice.payment_status = nextStatus as B2bInvoiceRecord["payment_status"];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Invoice payment status updated successfully.",
      }),
    });
  });

  return {
    getInvoices: () => invoicesState,
    getPostPayloads: () => postPayloads,
    getPatchPayloads: () => patchPayloads,
  };
}

interface ValidationTestCase {
  caseName: string;
  field: "base_amount_inr" | "billing_period_start" | "billing_period_end";
  value: string;
  expectSubmitBlocked: boolean;
}

const VALIDATION_CASES: ValidationTestCase[] = [
  {
    caseName: "base_amount_inr empty is blocked by required validation",
    field: "base_amount_inr",
    value: "",
    expectSubmitBlocked: true,
  },
  {
    caseName: "base_amount_inr zero (0) is blocked by min=1 validation",
    field: "base_amount_inr",
    value: "0",
    expectSubmitBlocked: true,
  },
  {
    caseName: "base_amount_inr negative (-100) is blocked by min=1 validation",
    field: "base_amount_inr",
    value: "-100",
    expectSubmitBlocked: true,
  },
  {
    caseName: "base_amount_inr below minimum (0.5) is blocked by min=1 validation",
    field: "base_amount_inr",
    value: "0.5",
    expectSubmitBlocked: true,
  },
  {
    caseName: "base_amount_inr whitespace only is blocked by required validation",
    field: "base_amount_inr",
    value: "   ",
    expectSubmitBlocked: true,
  },
  {
    caseName: "base_amount_inr minimum boundary (1) succeeds and creates invoice",
    field: "base_amount_inr",
    value: "1",
    expectSubmitBlocked: false,
  },
  {
    caseName: "base_amount_inr decimal (1234.56) succeeds with step=0.01",
    field: "base_amount_inr",
    value: "1234.56",
    expectSubmitBlocked: false,
  },
  {
    caseName: "base_amount_inr large value (9999999.99) succeeds",
    field: "base_amount_inr",
    value: "9999999.99",
    expectSubmitBlocked: false,
  },
  {
    caseName: "billing_period_start empty is blocked by required validation",
    field: "billing_period_start",
    value: "",
    expectSubmitBlocked: true,
  },
  {
    caseName: "billing_period_end empty is blocked by required validation",
    field: "billing_period_end",
    value: "",
    expectSubmitBlocked: true,
  },
];

test.describe("W-09: B2B GST Invoicing & Client Renewals", () => {
  test.describe("1. Parameterized Field Validations", () => {
    for (const testCase of VALIDATION_CASES) {
      test(`Validation: ${testCase.caseName}`, async ({ page }) => {
        await seedSuperAdminSession(page);
        const apiTracker = await mockInvoicesAndClientsApi(page);

        await page.goto(CRM_INVOICES_ROUTE);
        await expect(page.getByTestId("b2b-invoices-page")).toBeVisible();

        await page.getByTestId("generate-b2b-invoice-btn").click();
        await expect(page.getByTestId("b2b-invoice-modal")).toBeVisible();

        if (testCase.field === "base_amount_inr") {
          await page
            .getByTestId("b2b-invoice-base-amount-input")
            .fill(testCase.value);
        } else if (testCase.field === "billing_period_start") {
          await page
            .getByTestId("b2b-invoice-start-date-input")
            .fill(testCase.value);
        } else if (testCase.field === "billing_period_end") {
          await page
            .getByTestId("b2b-invoice-end-date-input")
            .fill(testCase.value);
        }

        await page.getByTestId("b2b-invoice-submit-btn").click();

        if (testCase.expectSubmitBlocked) {
          await expect(page.getByTestId("b2b-invoice-modal")).toBeVisible();
          expect(apiTracker.getPostPayloads()).toHaveLength(0);
        } else {
          await expect(page.getByTestId("b2b-invoice-modal")).toBeHidden();
          expect(apiTracker.getPostPayloads()).toHaveLength(1);
        }
      });
    }

    test("Validation: empty society client list prevents POST submission", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      const apiTracker = await mockInvoicesAndClientsApi(page, {
        initialClients: [],
        initialInvoices: [],
      });

      await page.goto(CRM_INVOICES_ROUTE);
      await page.getByTestId("generate-b2b-invoice-btn").click();
      await expect(page.getByTestId("b2b-invoice-modal")).toBeVisible();
      await page.getByTestId("b2b-invoice-submit-btn").click();

      await expect(page.getByTestId("b2b-invoice-modal")).toBeVisible();
      expect(apiTracker.getPostPayloads()).toHaveLength(0);
    });
  });

  test.describe("2. Rendering, States, Search, Modal & Plan Defaults", () => {
    test("displays loading row while GET /api/central/invoices is pending then renders invoices and realized revenue", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      let releaseInvoicesResponse!: () => void;
      const invoicesGate = new Promise<void>((resolve) => {
        releaseInvoicesResponse = resolve;
      });

      await page.route("**/api/central/clients", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: DEFAULT_SOCIETY_CLIENTS }),
        });
      });

      await page.route("**/api/central/invoices", async (route) => {
        await invoicesGate;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: DEFAULT_INVOICES }),
        });
      });

      await page.goto(CRM_INVOICES_ROUTE);
      await expect(page.getByTestId("b2b-invoices-loading-row")).toBeVisible();

      releaseInvoicesResponse();

      await expect(page.getByTestId("b2b-invoices-loading-row")).toBeHidden();
      await expect(page.getByTestId("b2b-invoice-row-1")).toBeVisible();
      await expect(page.getByTestId("b2b-invoice-row-2")).toBeVisible();
      await expect(page.getByTestId("b2b-invoice-row-3")).toBeVisible();

      // Only PAID invoice (23,598.82) counts toward TOTAL REALIZED REVENUE
      await expect(page.getByTestId("b2b-total-realized-revenue")).toContainText(
        "₹23,598.82"
      );

      // Verify status badges for PAID, UNPAID, CANCELLED
      await expect(
        page.getByTestId("b2b-invoice-status-badge-1")
      ).toHaveText("PAID");
      await expect(
        page.getByTestId("b2b-invoice-status-badge-2")
      ).toHaveText("UNPAID");
      await expect(
        page.getByTestId("b2b-invoice-status-badge-3")
      ).toHaveText("CANCELLED");
    });

    test("renders empty state when API returns zero invoices", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockInvoicesAndClientsApi(page, { initialInvoices: [] });

      await page.goto(CRM_INVOICES_ROUTE);
      await expect(page.getByTestId("b2b-invoices-empty-row")).toBeVisible();
      await expect(page.getByTestId("b2b-invoices-empty-row")).toContainText(
        "No matching B2B invoices found."
      );
      await expect(page.getByTestId("b2b-total-realized-revenue")).toHaveText(
        "₹0"
      );
    });

    test("search filters invoices by invoice number, society name, and society code", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockInvoicesAndClientsApi(page);

      await page.goto(CRM_INVOICES_ROUTE);
      await expect(page.getByTestId("b2b-invoice-row-1")).toBeVisible();

      const searchInput = page.getByTestId("b2b-invoice-search-input");

      // Search by invoice number
      await searchInput.fill("INV-202604-SURYA102-1002");
      await expect(page.getByTestId("b2b-invoice-row-2")).toBeVisible();
      await expect(page.getByTestId("b2b-invoice-row-1")).toBeHidden();
      await expect(page.getByTestId("b2b-invoice-row-3")).toBeHidden();

      // Search by society legal name (case-insensitive)
      await searchInput.fill("emerald greens");
      await expect(page.getByTestId("b2b-invoice-row-3")).toBeVisible();
      await expect(page.getByTestId("b2b-invoice-row-1")).toBeHidden();
      await expect(page.getByTestId("b2b-invoice-row-2")).toBeHidden();

      // Search by society unique code
      await searchInput.fill("gokul101");
      await expect(page.getByTestId("b2b-invoice-row-1")).toBeVisible();
      await expect(page.getByTestId("b2b-invoice-row-2")).toBeHidden();

      // Non-matching search shows empty state
      await searchInput.fill("NONEXISTENT_SOCIETY_999");
      await expect(page.getByTestId("b2b-invoices-empty-row")).toBeVisible();

      // Clearing search restores all rows
      await searchInput.fill("");
      await expect(page.getByTestId("b2b-invoice-row-1")).toBeVisible();
      await expect(page.getByTestId("b2b-invoice-row-2")).toBeVisible();
      await expect(page.getByTestId("b2b-invoice-row-3")).toBeVisible();
    });

    test("modal opens and closes via Cancel without issuing POST request", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      const apiTracker = await mockInvoicesAndClientsApi(page);

      await page.goto(CRM_INVOICES_ROUTE);
      await page.getByTestId("generate-b2b-invoice-btn").click();
      await expect(page.getByTestId("b2b-invoice-modal")).toBeVisible();

      await page.getByTestId("b2b-invoice-cancel-btn").click();
      await expect(page.getByTestId("b2b-invoice-modal")).toBeHidden();
      expect(apiTracker.getPostPayloads()).toHaveLength(0);
    });

    test("switching society client applies FIXED vs PER_FLAT (MONTHLY, QUARTERLY, YEARLY) defaults and banner", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockInvoicesAndClientsApi(page);

      await page.goto(CRM_INVOICES_ROUTE);
      await page.getByTestId("generate-b2b-invoice-btn").click();

      const societySelect = page.getByTestId("b2b-invoice-society-select");
      const baseAmountInput = page.getByTestId("b2b-invoice-base-amount-input");

      // Default society 101 is FIXED (19999), no per-flat banner
      await expect(societySelect).toHaveValue("101");
      await expect(baseAmountInput).toHaveValue("19999");
      await expect(page.getByTestId("b2b-invoice-per-flat-banner")).toBeHidden();

      // Select society 102: PER_FLAT MONTHLY (15 * 100 * 1 = 1500)
      await societySelect.selectOption("102");
      await expect(baseAmountInput).toHaveValue("1500");
      await expect(page.getByTestId("b2b-invoice-per-flat-banner")).toBeVisible();
      await expect(
        page.getByTestId("b2b-invoice-per-flat-banner")
      ).toContainText("100 flats × 1 mo (MONTHLY)");

      // Select society 103: PER_FLAT QUARTERLY (20 * 50 * 3 = 3000)
      await societySelect.selectOption("103");
      await expect(baseAmountInput).toHaveValue("3000");
      await expect(
        page.getByTestId("b2b-invoice-per-flat-banner")
      ).toContainText("50 flats × 3 mo (QUARTERLY)");

      // Select society 104: PER_FLAT YEARLY (12 * 120 * 12 = 17280)
      await societySelect.selectOption("104");
      await expect(baseAmountInput).toHaveValue("17280");
      await expect(
        page.getByTestId("b2b-invoice-per-flat-banner")
      ).toContainText("120 flats × 12 mo (YEARLY)");
    });
  });

  test.describe("3. Full CRUD Persistence & Double-Click Prevention", () => {
    test("full lifecycle: Create -> Reload -> Update PAID -> Reload -> Update CANCELLED -> Reload", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      const apiTracker = await mockInvoicesAndClientsApi(page);

      await page.goto(CRM_INVOICES_ROUTE);
      await page.getByTestId("generate-b2b-invoice-btn").click();

      // Select PER_FLAT society 102 and create invoice
      await page.getByTestId("b2b-invoice-society-select").selectOption("102");
      await page.getByTestId("b2b-invoice-base-amount-input").fill("10000");
      await page
        .getByTestId("b2b-invoice-start-date-input")
        .fill("2026-05-01");
      await page.getByTestId("b2b-invoice-end-date-input").fill("2027-04-30");
      await page.getByTestId("b2b-invoice-submit-btn").click();

      await expect(page.getByTestId("b2b-invoice-modal")).toBeHidden();
      expect(apiTracker.getPostPayloads()).toHaveLength(1);
      expect(apiTracker.getPostPayloads()[0]).toMatchObject({
        society_id: 102,
        base_amount_inr: 10000,
        billed_flats_count: 100,
        per_flat_rate_inr: 15,
        billing_period_start: "2026-05-01",
        billing_period_end: "2027-04-30",
      });

      // Created invoice id is 4 (10000 + 1800 GST = 11800 total, UNPAID)
      await expect(page.getByTestId("b2b-invoice-row-4")).toBeVisible();
      await expect(page.getByTestId("b2b-invoice-row-4")).toContainText(
        "₹11,800"
      );
      await expect(
        page.getByTestId("b2b-invoice-status-badge-4")
      ).toHaveText("UNPAID");

      // Reload and verify persistence
      await page.reload();
      await expect(page.getByTestId("b2b-invoice-row-4")).toBeVisible();

      // Update status to PAID
      await page
        .getByTestId("b2b-invoice-status-select-4")
        .selectOption("PAID");
      await expect(
        page.getByTestId("b2b-invoice-status-badge-4")
      ).toHaveText("PAID");
      await expect(page.getByTestId("b2b-total-realized-revenue")).toContainText(
        "₹35,398.82"
      );

      // Reload and verify PAID status persisted
      await page.reload();
      await expect(
        page.getByTestId("b2b-invoice-status-badge-4")
      ).toHaveText("PAID");

      // Update status to CANCELLED
      await page
        .getByTestId("b2b-invoice-status-select-4")
        .selectOption("CANCELLED");
      await expect(
        page.getByTestId("b2b-invoice-status-badge-4")
      ).toHaveText("CANCELLED");
      await expect(page.getByTestId("b2b-total-realized-revenue")).toContainText(
        "₹23,598.82"
      );

      // Reload and verify CANCELLED status persisted
      await page.reload();
      await expect(
        page.getByTestId("b2b-invoice-status-badge-4")
      ).toHaveText("CANCELLED");
    });

    test("prevents double-click duplicate submission while POST /api/central/invoices is in-flight", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      let postRequestCount = 0;
      let releasePost!: () => void;
      const postGate = new Promise<void>((resolve) => {
        releasePost = resolve;
      });

      await page.route("**/api/central/clients", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: DEFAULT_SOCIETY_CLIENTS }),
        });
      });

      await page.route("**/api/central/invoices", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: DEFAULT_INVOICES }),
          });
          return;
        }
        if (route.request().method() === "POST") {
          postRequestCount += 1;
          await postGate;
          await route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              message: "B2B GST invoice generated successfully.",
              data: { invoice_id: 99 },
            }),
          });
        }
      });

      await page.goto(CRM_INVOICES_ROUTE);
      await page.getByTestId("generate-b2b-invoice-btn").click();

      const submitBtn = page.getByTestId("b2b-invoice-submit-btn");
      await submitBtn.click();

      await expect(submitBtn).toBeDisabled();
      await expect(submitBtn).toHaveText("Generating...");

      // Attempt forced second click while disabled
      await submitBtn.click({ force: true });
      expect(postRequestCount).toBe(1);

      releasePost();
      await expect(page.getByTestId("b2b-invoice-modal")).toBeHidden();
    });
  });

  test.describe("4. Negative API Error Paths & Network Failures", () => {
    const ERROR_STATUS_CODES: Array<{ status: number; message: string }> = [
      { status: 400, message: "Base amount must be greater than zero." },
      { status: 401, message: "Unauthorized." },
      { status: 403, message: "Super Admin privileges required." },
      { status: 404, message: "Invoice endpoint not found." },
      { status: 500, message: "Internal Server Error." },
    ];

    for (const errorCase of ERROR_STATUS_CODES) {
      test(`POST /api/central/invoices HTTP ${errorCase.status} keeps modal open and re-enables submit`, async ({
        page,
      }) => {
        await seedSuperAdminSession(page);
        await page.route("**/api/central/clients", async (route) => {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              data: DEFAULT_SOCIETY_CLIENTS,
            }),
          });
        });
        await page.route("**/api/central/invoices", async (route) => {
          if (route.request().method() === "GET") {
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ success: true, data: DEFAULT_INVOICES }),
            });
            return;
          }
          await route.fulfill({
            status: errorCase.status,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: errorCase.message,
            }),
          });
        });

        await page.goto(CRM_INVOICES_ROUTE);
        await page.getByTestId("generate-b2b-invoice-btn").click();
        await page.getByTestId("b2b-invoice-submit-btn").click();

        await expect(page.getByTestId("b2b-invoice-modal")).toBeVisible();
        await expect(page.getByTestId("b2b-invoice-submit-btn")).toBeEnabled();
        await expect(page.getByTestId("b2b-invoice-submit-btn")).toHaveText(
          "Create Invoice"
        );
      });
    }

    for (const errorCase of ERROR_STATUS_CODES) {
      test(`PATCH /api/central/invoices/:id/status HTTP ${errorCase.status} does not mutate persisted status`, async ({
        page,
      }) => {
        await seedSuperAdminSession(page);
        await mockInvoicesAndClientsApi(page);

        await page.route("**/api/central/invoices/*/status", async (route) => {
          await route.fulfill({
            status: errorCase.status,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: errorCase.message,
            }),
          });
        });

        await page.goto(CRM_INVOICES_ROUTE);
        await page
          .getByTestId("b2b-invoice-status-select-2")
          .selectOption("PAID");

        await expect(
          page.getByTestId("b2b-invoice-status-badge-2")
        ).toHaveText("UNPAID");
      });
    }

    test("GET /api/central/invoices HTTP 500 clears loading state and renders empty table cleanly", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await page.route("**/api/central/clients", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: DEFAULT_SOCIETY_CLIENTS }),
        });
      });
      await page.route("**/api/central/invoices", async (route) => {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Internal Server Error",
          }),
        });
      });

      await page.goto(CRM_INVOICES_ROUTE);
      await expect(page.getByTestId("b2b-invoices-loading-row")).toBeHidden();
      await expect(page.getByTestId("b2b-invoices-empty-row")).toBeVisible();
    });

    test("network failure during POST /api/central/invoices recovers gracefully", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await page.route("**/api/central/clients", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: DEFAULT_SOCIETY_CLIENTS }),
        });
      });
      await page.route("**/api/central/invoices", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: DEFAULT_INVOICES }),
          });
          return;
        }
        await route.abort("failed");
      });

      await page.goto(CRM_INVOICES_ROUTE);
      await page.getByTestId("generate-b2b-invoice-btn").click();
      await page.getByTestId("b2b-invoice-submit-btn").click();

      await expect(page.getByTestId("b2b-invoice-modal")).toBeVisible();
      await expect(page.getByTestId("b2b-invoice-submit-btn")).toBeEnabled();
    });
  });

  test.describe("5. Authentication & RBAC Guards", () => {
    test("unauthenticated user visiting /CRM/invoices is redirected to /CRM/login", async ({
      page,
    }) => {
      await page.goto(CRM_INVOICES_ROUTE);
      await expect(page).toHaveURL(/\/CRM\/login/);
    });

    const UNAUTHORIZED_ROLES = [
      { user_role: "SOCIETY_ADMIN", is_admin_role: true },
      { user_role: "RESIDENT", is_admin_role: false },
      { user_role: "SECURITY_GUARD", is_admin_role: false },
      { user_role: "COMMITTEE_MEMBER", is_admin_role: false },
    ];

    for (const roleSpec of UNAUTHORIZED_ROLES) {
      test(`RBAC: ${roleSpec.user_role} is blocked from /CRM/invoices and redirected to /CRM/login`, async ({
        page,
      }) => {
        await page.addInitScript((role) => {
          localStorage.setItem("smart_nivas_auth_token", "mock-non-super-token");
          localStorage.setItem(
            "smart_nivas_user_profile",
            JSON.stringify({
              user_id: 42,
              full_name: "Unauthorized User",
              user_role: role.user_role,
              is_admin_role: role.is_admin_role,
            })
          );
        }, roleSpec);

        await page.goto(CRM_INVOICES_ROUTE);
        await expect(page).toHaveURL(/\/CRM\/login/);
      });
    }
  });
});
