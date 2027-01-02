import { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import { FinancialAndBillingManagementPageObject } from "../pages/FinancialAndBillingManagementPage";

interface DashboardSummaryRecord {
  total_billed_inr: number;
  total_invoices_issued: number;
  total_collected_inr: number;
  total_outstanding_inr: number;
  defaulters_count: number;
  monthly_trends: Array<{
    billing_period_label: string;
    billed_amount: number;
    collected_amount: number;
  }>;
}

interface FlatLedgerRecord {
  flat_id: number;
  wing_name: string;
  flat_number: string;
  flat_type: string;
  occupancy_status: "OWNER_OCCUPIED" | "TENANT_OCCUPIED" | "VACANT";
  resident_name: string | null;
  resident_phone: string | null;
  total_billed_inr: number;
  total_paid_inr: number;
  current_outstanding_inr: number;
}

interface BillingConfigurationRecord {
  calculation_mode: "TIERED_FLAT_TYPE" | "FIXED_PER_FLAT" | "PER_SQFT_AREA";
  billing_cycle: "QUARTERLY" | "MONTHLY" | "YEARLY";
  fixed_monthly_rate_inr: number;
  rate_per_sqft_inr: number;
  parsed_flat_type_rates: Record<
    string,
    {
      owner_monthly: number;
      tenant_monthly: number;
      owner_quarterly: number;
      tenant_quarterly: number;
      owner_yearly: number;
      tenant_yearly: number;
    }
  >;
  due_day_of_month: number;
  grace_period_days: number;
  penalty_type: "FLAT_FEE" | "PERCENTAGE_MONTHLY";
  penalty_amount_or_rate: number;
  beneficiary_name: string;
  bank_name: string;
  account_number: string;
  ifsc_code: string;
  upi_vpa: string;
  enable_gst: boolean;
  gst_rate_percent: number;
  gst_exemption_limit_inr: number;
}

interface BillingHeadRecord {
  head_id: number;
  head_name: string;
  default_amount_inr: number;
  is_mandatory: boolean;
}

interface PaymentSubmissionRecord {
  submission_id: number;
  wing_name: string;
  flat_number: string;
  resident_name: string;
  invoice_number: string;
  billing_period_label: string;
  amount_paid_inr: number;
  payment_mode: string;
  payment_date: string;
  transaction_reference: string | null;
  screenshot_url: string | null;
  approval_status: "PENDING" | "APPROVED" | "REJECTED";
  reviewed_by_name?: string | null;
}

const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const DEFAULT_SUMMARY: DashboardSummaryRecord = {
  total_billed_inr: 35400,
  total_invoices_issued: 4,
  total_collected_inr: 15900,
  total_outstanding_inr: 19500,
  defaulters_count: 2,
  monthly_trends: [
    { billing_period_label: "Q2 2026", billed_amount: 16800, collected_amount: 15900 },
    { billing_period_label: "Q3 2026", billed_amount: 18600, collected_amount: 0 },
  ],
};

const DEFAULT_LEDGER: FlatLedgerRecord[] = [
  {
    flat_id: 201,
    wing_name: "A",
    flat_number: "101",
    flat_type: "REGULAR",
    occupancy_status: "OWNER_OCCUPIED",
    resident_name: "Rajesh Patel",
    resident_phone: "9876500101",
    total_billed_inr: 7200,
    total_paid_inr: 7200,
    current_outstanding_inr: 0,
  },
  {
    flat_id: 202,
    wing_name: "A",
    flat_number: "102",
    flat_type: "REGULAR",
    occupancy_status: "TENANT_OCCUPIED",
    resident_name: "Neha Desai",
    resident_phone: "9876500102",
    total_billed_inr: 9000,
    total_paid_inr: 0,
    current_outstanding_inr: 9000,
  },
  {
    flat_id: 203,
    wing_name: "B",
    flat_number: "501",
    flat_type: "PENTHOUSE",
    occupancy_status: "TENANT_OCCUPIED",
    resident_name: "Vikram Mehta",
    resident_phone: "9876500501",
    total_billed_inr: 10500,
    total_paid_inr: 0,
    current_outstanding_inr: 10500,
  },
  {
    flat_id: 204,
    wing_name: "B",
    flat_number: "502",
    flat_type: "PENTHOUSE",
    occupancy_status: "OWNER_OCCUPIED",
    resident_name: "Anita Shah",
    resident_phone: "9876500502",
    total_billed_inr: 8700,
    total_paid_inr: 8700,
    current_outstanding_inr: 0,
  },
];

const DEFAULT_CONFIG: BillingConfigurationRecord = {
  calculation_mode: "TIERED_FLAT_TYPE",
  billing_cycle: "QUARTERLY",
  fixed_monthly_rate_inr: 2400,
  rate_per_sqft_inr: 2.5,
  parsed_flat_type_rates: {
    REGULAR: {
      owner_monthly: 2400,
      tenant_monthly: 3000,
      owner_quarterly: 7200,
      tenant_quarterly: 9000,
      owner_yearly: 28800,
      tenant_yearly: 36000,
    },
    PENTHOUSE: {
      owner_monthly: 2900,
      tenant_monthly: 3500,
      owner_quarterly: 8700,
      tenant_quarterly: 10500,
      owner_yearly: 34800,
      tenant_yearly: 42000,
    },
  },
  due_day_of_month: 10,
  grace_period_days: 5,
  penalty_type: "FLAT_FEE",
  penalty_amount_or_rate: 500,
  beneficiary_name: "SHILP SERENITY CO OP HOUSING SOC LTD",
  bank_name: "ICICI Bank",
  account_number: "182905001234",
  ifsc_code: "ICIC0001829",
  upi_vpa: "shilpserenity@icici",
  enable_gst: false,
  gst_rate_percent: 18,
  gst_exemption_limit_inr: 7500,
};

const DEFAULT_HEADS: BillingHeadRecord[] = [
  { head_id: 1, head_name: "General Maintenance", default_amount_inr: 2400, is_mandatory: true },
  { head_id: 2, head_name: "Sinking Fund", default_amount_inr: 500, is_mandatory: true },
  { head_id: 3, head_name: "Clubhouse Fee", default_amount_inr: 300, is_mandatory: false },
];

const DEFAULT_SUBMISSIONS: PaymentSubmissionRecord[] = [
  {
    submission_id: 901,
    wing_name: "A",
    flat_number: "102",
    resident_name: "Neha Desai",
    invoice_number: "INV-2026-102",
    billing_period_label: "Q3 2026",
    amount_paid_inr: 9000,
    payment_mode: "UPI",
    payment_date: "2026-10-05",
    transaction_reference: "UTR9988776655",
    screenshot_url: TINY_PNG_DATA_URL,
    approval_status: "PENDING",
  },
  {
    submission_id: 902,
    wing_name: "B",
    flat_number: "501",
    resident_name: "Vikram Mehta",
    invoice_number: "INV-2026-501",
    billing_period_label: "Q3 2026",
    amount_paid_inr: 10500,
    payment_mode: "NEFT_IMPS",
    payment_date: "2026-10-06",
    transaction_reference: "NEFT1122334455",
    screenshot_url: null,
    approval_status: "PENDING",
  },
  {
    submission_id: 903,
    wing_name: "A",
    flat_number: "101",
    resident_name: "Rajesh Patel",
    invoice_number: "INV-2026-101",
    billing_period_label: "Q3 2026",
    amount_paid_inr: 7200,
    payment_mode: "UPI",
    payment_date: "2026-10-02",
    transaction_reference: "UTR5544332211",
    screenshot_url: null,
    approval_status: "APPROVED",
    reviewed_by_name: "Ketanbhai Shah",
  },
  {
    submission_id: 904,
    wing_name: "B",
    flat_number: "502",
    resident_name: "Anita Shah",
    invoice_number: "INV-2026-502",
    billing_period_label: "Q3 2026",
    amount_paid_inr: 8700,
    payment_mode: "CHEQUE",
    payment_date: "2026-10-03",
    transaction_reference: "CHQ-000123",
    screenshot_url: null,
    approval_status: "REJECTED",
    reviewed_by_name: "Ketanbhai Shah",
  },
];

async function seedAdminSession(
  page: Page,
  options?: {
    token?: string | null;
    userProfile?: Record<string, unknown> | null;
  }
): Promise<void> {
  const authToken =
    options?.token === undefined ? "mock-society-admin-jwt-token" : options.token;
  const userProfile =
    options?.userProfile === undefined
      ? {
          user_id: 1,
          full_name: "Ketanbhai Shah",
          user_role: "SOCIETY_ADMIN",
          is_admin_role: true,
          society_id: 101,
          permissions: ["billing", "residents", "reports"],
        }
      : options.userProfile;

  await page.addInitScript(
    ({ tokenValue, userValue }) => {
      if (tokenValue !== null) {
        window.localStorage.setItem("smart_nivas_auth_token", tokenValue);
      } else {
        window.localStorage.removeItem("smart_nivas_auth_token");
      }

      if (userValue !== null) {
        window.localStorage.setItem("smart_nivas_user_profile", JSON.stringify(userValue));
      } else {
        window.localStorage.removeItem("smart_nivas_user_profile");
      }
    },
    { tokenValue: authToken, userValue: userProfile }
  );
}

async function mockBillingBaseline(
  page: Page,
  overrides?: {
    summary?: DashboardSummaryRecord;
    ledger?: FlatLedgerRecord[];
    config?: BillingConfigurationRecord;
    heads?: BillingHeadRecord[];
    submissions?: PaymentSubmissionRecord[];
  }
): Promise<void> {
  const summaryData = overrides?.summary ?? DEFAULT_SUMMARY;
  const ledgerData = overrides?.ledger ?? DEFAULT_LEDGER;
  const configData = overrides?.config ?? DEFAULT_CONFIG;
  const headsData = overrides?.heads ?? DEFAULT_HEADS;
  const submissionsData = overrides?.submissions ?? DEFAULT_SUBMISSIONS;

  await page.route("**/api/admin/billing/dashboard-summary", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: summaryData }),
    });
  });

  await page.route("**/api/admin/billing/ledger", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: ledgerData }),
    });
  });

  await page.route("**/api/admin/billing/configuration", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: { configuration: configData, billing_heads: headsData },
        }),
      });
      return;
    }
    await route.fallback();
  });

  await page.route("**/api/admin/billing/payment-submissions*", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: submissionsData }),
      });
      return;
    }
    await route.fallback();
  });
}

test.describe("W-18: Maintenance & Billing Management", () => {
  test.describe("1. Initial Load, KPI Cards & Pricing Engine", () => {
    test("loads dashboard summary KPIs, pricing engine card, and ledger rows", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await expect(billingPage.rootContainer).toBeVisible();
      await expect(billingPage.kpiTotalInvoicedCard).toContainText("35,400");
      await expect(billingPage.kpiCollectedCard).toContainText("15,900");
      await expect(billingPage.kpiOutstandingCard).toContainText("19,500");
      await expect(billingPage.kpiRegisteredFlatsCard).toContainText("4");
      await expect(billingPage.ledgerRow(201)).toBeVisible();
      await expect(billingPage.ledgerRow(202)).toBeVisible();
      await expect(billingPage.ledgerRow(203)).toBeVisible();
      await expect(billingPage.ledgerRow(204)).toBeVisible();
    });

    test("KPI cards filter ledger to Cleared, Defaulters, and reset to All", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.kpiCollectedCard.click();
      await expect(billingPage.ledgerRow(201)).toBeVisible();
      await expect(billingPage.ledgerRow(204)).toBeVisible();
      await expect(billingPage.ledgerRow(202)).toBeHidden();

      await billingPage.kpiOutstandingCard.click();
      await expect(billingPage.ledgerRow(202)).toBeVisible();
      await expect(billingPage.ledgerRow(203)).toBeVisible();
      await expect(billingPage.ledgerRow(201)).toBeHidden();

      await billingPage.kpiRegisteredFlatsCard.click();
      await expect(billingPage.ledgerRow(201)).toBeVisible();
      await expect(billingPage.ledgerRow(202)).toBeVisible();

      await billingPage.kpiTotalInvoicedCard.click();
      await expect(billingPage.ledgerRow(203)).toBeVisible();
    });

    test("renders empty trends CTA when monthly_trends is empty and opens invoice modal", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page, {
        summary: { ...DEFAULT_SUMMARY, monthly_trends: [] },
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await expect(billingPage.emptyTrendsContainer).toBeVisible();
      await billingPage.generateFirstBatchButton.click();
      await expect(billingPage.bulkInvoiceModal).toBeVisible();
    });
  });

  test.describe("2. Ledger Search, Category & Status Filters", () => {
    test("filters ledger by resident name, wing, flat number, and shows empty state on miss", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.ledgerSearchInput.fill("neha");
      await expect(billingPage.ledgerRow(202)).toBeVisible();
      await expect(billingPage.ledgerRow(201)).toBeHidden();

      await billingPage.ledgerSearchInput.fill("501");
      await expect(billingPage.ledgerRow(203)).toBeVisible();
      await expect(billingPage.ledgerRow(202)).toBeHidden();

      await billingPage.ledgerSearchInput.fill("NON_EXISTENT_UNIT_999");
      await expect(billingPage.ledgerEmptyRow).toBeVisible();

      await billingPage.ledgerSearchInput.fill("");
      await expect(billingPage.ledgerRow(201)).toBeVisible();
    });

    test("filters ledger by category dropdown and status pills", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.ledgerTypeSelect.selectOption("PENTHOUSE");
      await expect(billingPage.ledgerRow(203)).toBeVisible();
      await expect(billingPage.ledgerRow(204)).toBeVisible();
      await expect(billingPage.ledgerRow(201)).toBeHidden();

      await billingPage.ledgerTypeSelect.selectOption("TENANTS");
      await expect(billingPage.ledgerRow(202)).toBeVisible();
      await expect(billingPage.ledgerRow(203)).toBeVisible();
      await expect(billingPage.ledgerRow(204)).toBeHidden();

      await billingPage.ledgerTypeSelect.selectOption("ALL");
      await billingPage.ledgerStatusDefaultersButton.click();
      await expect(billingPage.ledgerRow(202)).toBeVisible();
      await expect(billingPage.ledgerRow(201)).toBeHidden();

      await billingPage.ledgerStatusClearedButton.click();
      await expect(billingPage.ledgerRow(201)).toBeVisible();
      await expect(billingPage.ledgerRow(202)).toBeHidden();

      await billingPage.ledgerStatusAllButton.click();
      await expect(billingPage.ledgerRow(201)).toBeVisible();
      await expect(billingPage.ledgerRow(202)).toBeVisible();
    });
  });

  test.describe("3. Flat Statement & Dynamic UPI QR Modals", () => {
    test("opens flat statement, displays unpaid invoices and ledger entries, and opens UPI QR modal", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      await page.route("**/api/admin/billing/ledger/202", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              unpaid_invoices: [
                {
                  invoice_id: 7001,
                  invoice_number: "INV-2026-102",
                  billing_period_label: "Q3 2026",
                  due_date: "2026-10-10",
                  outstanding_balance_inr: 9000,
                },
              ],
              ledger_entries: [
                {
                  entry_id: 1,
                  entry_date: "2026-10-01",
                  description: "Q3 Maintenance Debit",
                  debit_amount_inr: 9000,
                  credit_amount_inr: 0,
                  running_balance_inr: 9000,
                },
              ],
            },
          }),
        });
      });

      await page.route("**/api/admin/billing/invoices/7001/upi-qr", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              flat_id: 202,
              flat_number: "A-102",
              invoice_number: "INV-2026-102",
              resident_name: "Neha Desai",
              amount_due_inr: 9000,
              upi_vpa: "shilpserenity@icici",
              upi_intent_uri: "upi://pay?pa=shilpserenity@icici&am=9000&cu=INR",
              bank_details: {
                bank_name: "ICICI Bank",
                account_number: "182905001234",
                ifsc_code: "ICIC0001829",
              },
            },
          }),
        });
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.viewStatementButton(202).click();
      await expect(billingPage.statementModal).toBeVisible();
      await expect(billingPage.statementModal).toContainText("INV-2026-102");
      await expect(billingPage.statementModal).toContainText("Q3 Maintenance Debit");

      await billingPage.statementQrButton(7001).click();
      await expect(billingPage.upiQrModal).toBeVisible();
      await expect(billingPage.upiQrModal).toContainText("shilpserenity@icici");
      await expect(billingPage.upiQrModal).toContainText("ICIC0001829");

      await billingPage.upiQrFooterCloseButton.click();
      await expect(billingPage.upiQrModal).toBeHidden();

      await billingPage.statementCloseButton.click();
      await expect(billingPage.statementModal).toBeHidden();
    });

    test("shows 404 error alert inside UPI QR modal when invoice is missing", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      await page.route("**/api/admin/billing/ledger/202", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              unpaid_invoices: [
                {
                  invoice_id: 7999,
                  invoice_number: "INV-MISSING",
                  billing_period_label: "Q3 2026",
                  due_date: "2026-10-10",
                  outstanding_balance_inr: 9000,
                },
              ],
              ledger_entries: [],
            },
          }),
        });
      });

      await page.route("**/api/admin/billing/invoices/7999/upi-qr", async (route) => {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Invoice or configuration not found." }),
        });
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.viewStatementButton(202).click();
      await billingPage.statementQrButton(7999).click();
      await expect(billingPage.upiQrErrorAlert).toContainText("Invoice or configuration not found.");
      await billingPage.upiQrCloseButton.click();
      await expect(billingPage.upiQrModal).toBeHidden();
    });
  });

  test.describe("4. Edit Flat Classification Modal", () => {
    test("updates flat classification and occupancy status and persists in ledger row", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      await page.route("**/api/admin/billing/flats/201/classification", async (route) => {
        const body = route.request().postDataJSON();
        expect(body.flat_type).toBe("PENTHOUSE");
        expect(body.occupancy_status).toBe("TENANT_OCCUPIED");
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, message: "Updated" }),
        });
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.editFlatButton(201).click();
      await expect(billingPage.editFlatModal).toBeVisible();
      await billingPage.editFlatTypeSelect.selectOption("PENTHOUSE");
      await billingPage.editFlatOccupancySelect.selectOption("TENANT_OCCUPIED");
      await billingPage.editFlatSaveButton.click();

      await expect(billingPage.editFlatModal).toBeHidden();
      await expect(billingPage.ledgerRow(201)).toContainText("PENTHOUSE");
      await expect(billingPage.ledgerRow(201)).toContainText("Tenant");
    });

    test("displays error alert on 400 from flat classification update and supports cancel", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      await page.route("**/api/admin/billing/flats/201/classification", async (route) => {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Invalid flat classification." }),
        });
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.editFlatButton(201).click();
      await billingPage.editFlatSaveButton.click();
      await expect(billingPage.editFlatErrorAlert).toContainText("Invalid flat classification.");

      await billingPage.editFlatCancelButton.click();
      await expect(billingPage.editFlatModal).toBeHidden();
    });
  });

  test.describe("5. Bulk Invoice Generator Modal (Wizard)", () => {
    test("switches cycles, toggles heads, previews breakdown, and generates bulk invoices", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      await page.route("**/api/admin/billing/invoices/preview", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              flats_count: 4,
              billing_period_label: "Monthly Test Period",
              grand_total_inr: 11800,
              already_generated_count: 0,
              sample_flats: [
                {
                  flat_id: 201,
                  wing_name: "A",
                  flat_number: "101",
                  flat_type: "REGULAR",
                  occupancy_status: "OWNER_OCCUPIED",
                  resident_name: "Rajesh Patel",
                  base_maintenance_inr: 2400,
                  total_invoice_inr: 2900,
                },
              ],
            },
          }),
        });
      });

      await page.route("**/api/admin/billing/invoices/generate", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, message: "Generated 4 invoices successfully." }),
        });
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.generateInvoicesButton.click();
      await expect(billingPage.bulkInvoiceModal).toBeVisible();

      await billingPage.bulkInvoiceCycleMonthlyButton.click();
      await expect(billingPage.bulkInvoicePeriodKeyInput).toHaveValue(/^\d{4}-\d{2}$/);
      await billingPage.bulkInvoiceCycleYearlyButton.click();
      await expect(billingPage.bulkInvoicePeriodKeyInput).toHaveValue(/^\d{4}-YR$/);
      await billingPage.bulkInvoiceCycleQuarterlyButton.click();

      const clubhouseCheckbox = page.getByTestId("bulk-invoice-head-checkbox-clubhouse-fee");
      const clubhouseAmount = page.getByTestId("bulk-invoice-head-amount-clubhouse-fee");
      await expect(clubhouseAmount).toBeDisabled();
      await clubhouseCheckbox.check();
      await expect(clubhouseAmount).toBeEnabled();
      await clubhouseAmount.fill("450");

      await billingPage.bulkInvoicePreviewButton.click();
      await expect(billingPage.bulkInvoiceSubmitButton).toBeVisible();
      await expect(billingPage.bulkInvoiceModal).toContainText("11,800");

      await billingPage.bulkInvoiceBackButton.click();
      await expect(billingPage.bulkInvoicePreviewButton).toBeVisible();

      await billingPage.bulkInvoicePreviewButton.click();
      await billingPage.bulkInvoiceSubmitButton.click();
      await expect(billingPage.bulkInvoiceSuccessAlert).toContainText("Generated 4 invoices successfully.");
    });

    test("disables generate submit button when duplicate invoices already exist in preview", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      await page.route("**/api/admin/billing/invoices/preview", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              flats_count: 4,
              billing_period_label: "Q3 2026",
              grand_total_inr: 35400,
              already_generated_count: 4,
              sample_flats: [],
            },
          }),
        });
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.generateInvoicesButton.click();
      await billingPage.bulkInvoicePreviewButton.click();
      await expect(billingPage.bulkInvoiceDuplicateWarning).toBeVisible();
      await expect(billingPage.bulkInvoiceSubmitButton).toBeDisabled();

      await billingPage.bulkInvoiceCloseButton.click();
      await expect(billingPage.bulkInvoiceModal).toBeHidden();
    });
  });

  test.describe("6. Payment Reconciliation Drawer", () => {
    test("preselects flat from ledger row, switches payment modes, and prevents double-submit", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      await page.route("**/api/admin/billing/ledger/202", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              unpaid_invoices: [
                {
                  invoice_id: 7001,
                  invoice_number: "INV-2026-102",
                  billing_period_label: "Q3 2026",
                  outstanding_balance_inr: 9000,
                },
              ],
              ledger_entries: [],
            },
          }),
        });
      });

      let postCallCount = 0;
      await page.route("**/api/admin/billing/payments/record", async (route) => {
        postCallCount += 1;
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Recorded",
            data: { receipt_number: "RCPT-2026-0091" },
          }),
        });
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.recordPayButton(202).click();
      await expect(billingPage.paymentDrawer).toBeVisible();
      await expect(billingPage.paymentFlatSelect).toHaveValue("202");
      await expect(billingPage.paymentAmountInput).toHaveValue("9000");

      await billingPage.paymentModeSelect.selectOption("CHEQUE");
      await expect(billingPage.paymentChequeNumberInput).toBeVisible();
      await expect(billingPage.paymentBankNameInput).toBeVisible();
      await expect(billingPage.paymentUtrInput).toBeHidden();

      await billingPage.paymentModeSelect.selectOption("CASH");
      await expect(billingPage.paymentChequeNumberInput).toBeHidden();
      await expect(billingPage.paymentBankNameInput).toBeHidden();

      await billingPage.paymentModeSelect.selectOption("UPI");
      await billingPage.paymentUtrInput.fill("UTR-123456");
      await billingPage.paymentNotesTextarea.fill("Verified at office");

      await billingPage.paymentSubmitButton.click();
      await expect(billingPage.paymentDrawerSuccessAlert).toContainText("RCPT-2026-0091");
      expect(postCallCount).toBe(1);
    });
  });

  test.describe("7. Billing Configuration Modal (3 Tabs & Custom Categories)", () => {
    test("navigates 3 tabs, auto-calculates tiered rates, adds/deletes custom category, and saves config", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      let savedPayload: Record<string, unknown> | null = null;
      await page.route("**/api/admin/billing/configuration", async (route) => {
        if (route.request().method() === "PUT") {
          savedPayload = route.request().postDataJSON();
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              data: { ...DEFAULT_CONFIG, ...savedPayload },
            }),
          });
          return;
        }
        await route.fallback();
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.rulesSetupButton.click();
      await expect(billingPage.configModal).toBeVisible();

      await billingPage.configNewCategoryInput.fill("DUPLEX");
      await billingPage.configAddCategoryButton.click();
      await expect(billingPage.deleteCategoryButton("DUPLEX")).toBeVisible();

      // Duplicate category check
      await billingPage.configNewCategoryInput.fill("DUPLEX");
      await billingPage.configAddCategoryButton.click();
      await expect(billingPage.configErrorAlert).toContainText("already exists");

      // Switch calculation modes to verify conditional inputs
      await billingPage.configModeFixedRadio.check();
      await expect(billingPage.configFixedRateInput).toBeVisible();
      await billingPage.configModeSqftRadio.check();
      await expect(billingPage.configSqftRateInput).toBeVisible();
      await billingPage.configModeTieredRadio.check();

      // Tab 2: Cycle & Penalty & GST
      await billingPage.configNextButton.click();
      await expect(billingPage.configDueDayInput).toBeVisible();
      await billingPage.configEnableGstCheckbox.check();
      await billingPage.configGstRateInput.fill("18");

      // Tab 3: Bank & UPI
      await billingPage.configNextButton.click();
      await expect(billingPage.configIfscInput).toBeVisible();
      await billingPage.configIfscInput.fill("icic0009999");
      await expect(billingPage.configIfscInput).toHaveValue("ICIC0009999");
      await billingPage.configUpiVpaInput.fill("  SOCIETY@ICICI  ");
      await expect(billingPage.configUpiVpaInput).toHaveValue("society@icici");

      await billingPage.configSaveButton.click();
      await expect(billingPage.configSuccessAlert).toContainText("updated successfully");
      expect(savedPayload).not.toBeNull();
    });
  });

  test.describe("8. Payment Proof Approvals Tab (Filter, Bulk Approve, Reject, Screenshot)", () => {
    test("filters submissions, previews screenshot, bulk approves selected, and rejects with reason", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      await page.route("**/api/admin/billing/payment-submissions/bulk-approve", async (route) => {
        const body = route.request().postDataJSON();
        expect(body.submission_ids).toEqual([901]);
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, message: "Approved 1 payment submission." }),
        });
      });

      await page.route("**/api/admin/billing/payment-submissions/902/reject", async (route) => {
        const body = route.request().postDataJSON();
        expect(body.rejection_reason).toBe("UTR mismatch in bank statement");
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, message: "Submission rejected." }),
        });
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.paymentApprovalsButton.click();
      await expect(billingPage.approveAllButton).toContainText("Approve All Pending (2)");

      // View screenshot modal
      await billingPage.viewScreenshotButton(901).click();
      await expect(billingPage.screenshotModal).toBeVisible();
      await billingPage.screenshotCloseButton.click();
      await expect(billingPage.screenshotModal).toBeHidden();

      // Select single submission and bulk approve
      await billingPage.submissionCheckbox(901).check();
      await expect(billingPage.approveSelectedButton).toContainText("Approve Selected (1)");
      await billingPage.approveSelectedButton.click();
      await expect(billingPage.approvalFeedbackBanner).toContainText("Approved 1 payment submission.");

      // Reject flow
      await billingPage.rejectSubmissionButton(902).click();
      await expect(billingPage.rejectModal).toBeVisible();
      await billingPage.rejectReasonTextarea.fill("UTR mismatch in bank statement");
      await billingPage.rejectConfirmButton.click();
      await expect(billingPage.rejectModal).toBeHidden();
      await expect(billingPage.approvalFeedbackBanner).toContainText("Submission rejected.");

      // Filter tabs
      await billingPage.approvalFilterApprovedButton.click();
      await expect(page.getByText("INV-2026-101")).toBeVisible();
      await billingPage.approvalFilterRejectedButton.click();
      await expect(page.getByText("INV-2026-502")).toBeVisible();
      await billingPage.approvalFilterAllButton.click();
      await expect(page.getByText("INV-2026-102")).toBeVisible();
    });

    test("select-all pending checkbox toggles all pending rows", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.paymentApprovalsButton.click();
      await billingPage.selectAllPendingCheckbox.check();
      await expect(billingPage.approveSelectedButton).toContainText("Approve Selected (2)");
      await billingPage.selectAllPendingCheckbox.uncheck();
      await expect(billingPage.approveSelectedButton).toBeHidden();
    });
  });

  test.describe("9. Parameterized Field Validations", () => {
    const validationCases = [
      {
        name: "Bulk Invoice empty period key returns 400 error alert",
        target: "bulk_invoice" as const,
        periodKey: "",
        dueDate: "2026-10-10",
        expectedError: "billing_period_month is required",
      },
      {
        name: "Bulk Invoice special characters in period key returns 400 error alert",
        target: "bulk_invoice" as const,
        periodKey: "  @@@INVALID@@  ",
        dueDate: "2026-10-10",
        expectedError: "Invalid billing period key format",
      },
      {
        name: "Payment Drawer zero amount returns 400 error alert",
        target: "payment_drawer" as const,
        amount: "0",
        utr: "UTR123",
        expectedError: "Amount must be greater than zero",
      },
      {
        name: "Payment Drawer negative amount returns 400 error alert",
        target: "payment_drawer" as const,
        amount: "-500",
        utr: "UTR123",
        expectedError: "Amount must be greater than zero",
      },
      {
        name: "Config Modal due day out of range (>28) returns 400 error alert",
        target: "config_modal" as const,
        dueDay: "35",
        graceDays: "5",
        expectedError: "Due day must be between 1 and 28",
      },
      {
        name: "Config Modal grace days negative (-1) returns 400 error alert",
        target: "config_modal" as const,
        dueDay: "10",
        graceDays: "-1",
        expectedError: "Grace period days cannot be negative",
      },
    ];

    for (const testCase of validationCases) {
      test(testCase.name, async ({ page }) => {
        await seedAdminSession(page);
        await mockBillingBaseline(page);

        if (testCase.target === "bulk_invoice") {
          await page.route("**/api/admin/billing/invoices/preview", async (route) => {
            await route.fulfill({
              status: 400,
              contentType: "application/json",
              body: JSON.stringify({ success: false, message: testCase.expectedError }),
            });
          });
        } else if (testCase.target === "payment_drawer") {
          await page.route("**/api/admin/billing/ledger/202", async (route) => {
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({
                success: true,
                data: { unpaid_invoices: [], ledger_entries: [] },
              }),
            });
          });
          await page.route("**/api/admin/billing/payments/record", async (route) => {
            await route.fulfill({
              status: 400,
              contentType: "application/json",
              body: JSON.stringify({ success: false, message: testCase.expectedError }),
            });
          });
        } else if (testCase.target === "config_modal") {
          await page.route("**/api/admin/billing/configuration", async (route) => {
            if (route.request().method() === "PUT") {
              await route.fulfill({
                status: 400,
                contentType: "application/json",
                body: JSON.stringify({ success: false, message: testCase.expectedError }),
              });
              return;
            }
            await route.fallback();
          });
        }

        const billingPage = new FinancialAndBillingManagementPageObject(page);
        await billingPage.goto();

        if (testCase.target === "bulk_invoice") {
          await billingPage.generateInvoicesButton.click();
          await billingPage.bulkInvoicePeriodKeyInput.fill(testCase.periodKey);
          await billingPage.bulkInvoiceDueDateInput.fill(testCase.dueDate);
          await billingPage.bulkInvoicePreviewButton.click();
          await expect(billingPage.bulkInvoiceErrorAlert).toContainText(testCase.expectedError);
        } else if (testCase.target === "payment_drawer") {
          await billingPage.recordPayButton(202).click();
          await billingPage.paymentAmountInput.fill(testCase.amount);
          await billingPage.paymentUtrInput.fill(testCase.utr);
          await billingPage.paymentSubmitButton.click();
          await expect(billingPage.paymentDrawerErrorAlert).toContainText(testCase.expectedError);
        } else if (testCase.target === "config_modal") {
          await billingPage.rulesSetupButton.click();
          await billingPage.configTabCycleButton.click();
          await billingPage.configDueDayInput.fill(testCase.dueDay);
          await billingPage.configGraceDaysInput.fill(testCase.graceDays);
          await billingPage.configSaveButton.click();
          await expect(billingPage.configErrorAlert).toContainText(testCase.expectedError);
        }
      });
    }
  });

  test.describe("10. Negative API Paths, Network Failures, RBAC & Persistence", () => {
    test("handles 500 server error gracefully when loading billing dashboard", async ({ page }) => {
      await seedAdminSession(page);
      await page.route("**/api/admin/billing/**", async (route) => {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Internal Server Error" }),
        });
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await expect(billingPage.rootContainer).toBeVisible();
      await expect(billingPage.ledgerEmptyRow).toBeVisible();
    });

    test("handles network abort gracefully on payment approval", async ({ page }) => {
      await seedAdminSession(page);
      await mockBillingBaseline(page);

      await page.route("**/api/admin/billing/payment-submissions/901/approve", async (route) => {
        await route.abort("failed");
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.paymentApprovalsButton.click();
      await billingPage.approveSubmissionButton(901).click();
      await expect(billingPage.approvalFeedbackBanner).toContainText(
        "Failed to approve payment submission."
      );
    });

    test("redirects unauthenticated user away from billing route", async ({ page }) => {
      await seedAdminSession(page, { token: null, userProfile: null });
      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await expect(page).not.toHaveURL(/\/Society\/Admin\/billing$/);
    });

    test("blocks RESIDENT role from accessing billing admin portal", async ({ page }) => {
      await seedAdminSession(page, {
        token: "mock-resident-token",
        userProfile: {
          user_id: 55,
          full_name: "Neha Desai",
          user_role: "RESIDENT",
          is_admin_role: false,
          society_id: 101,
        },
      });
      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await expect(billingPage.rootContainer).toBeHidden();
    });

    test("persists updated flat classification across full page reload", async ({ page }) => {
      await seedAdminSession(page);

      let persistedLedger = [...DEFAULT_LEDGER];
      await page.route("**/api/admin/billing/dashboard-summary", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: DEFAULT_SUMMARY }),
        });
      });
      await page.route("**/api/admin/billing/configuration", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: { configuration: DEFAULT_CONFIG, billing_heads: DEFAULT_HEADS },
          }),
        });
      });
      await page.route("**/api/admin/billing/payment-submissions*", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: DEFAULT_SUBMISSIONS }),
        });
      });
      await page.route("**/api/admin/billing/ledger", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: persistedLedger }),
        });
      });
      await page.route("**/api/admin/billing/flats/201/classification", async (route) => {
        const body = route.request().postDataJSON();
        persistedLedger = persistedLedger.map((f) =>
          f.flat_id === 201
            ? { ...f, flat_type: body.flat_type, occupancy_status: body.occupancy_status }
            : f
        );
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, message: "Updated" }),
        });
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();

      await billingPage.editFlatButton(201).click();
      await billingPage.editFlatTypeSelect.selectOption("PENTHOUSE");
      await billingPage.editFlatOccupancySelect.selectOption("TENANT_OCCUPIED");
      await billingPage.editFlatSaveButton.click();

      await page.reload();
      await expect(billingPage.ledgerRow(201)).toContainText("PENTHOUSE");
      await expect(billingPage.ledgerRow(201)).toContainText("Tenant");
    });
  });
});
