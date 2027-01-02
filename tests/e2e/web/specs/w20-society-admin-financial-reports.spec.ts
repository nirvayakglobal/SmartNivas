import { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import {
  FinancialReportsPage,
  ReportTabId,
} from "../pages/FinancialReportsPage";

interface DefaulterRow {
  flat_id: number;
  wing_name: string;
  flat_number: string;
  resident_name: string | null;
  resident_phone: string | null;
  occupancy_status: string;
  max_days_overdue: number;
  bucket_0_to_30_inr: number;
  bucket_31_to_60_inr: number;
  bucket_61_to_90_inr: number;
  bucket_90_plus_inr: number;
  total_overdue_balance_inr: number;
}

interface CollectionReceiptRow {
  payment_id: number;
  receipt_number: string;
  payment_date: string;
  wing_name: string;
  flat_number: string;
  resident_name: string | null;
  payment_mode: "UPI" | "CHEQUE" | "CASH" | "NEFT";
  transaction_reference: string | null;
  cheque_number: string | null;
  bank_name: string | null;
  amount_paid_inr: number;
}

interface GstInvoiceRow {
  invoice_id: number;
  invoice_number: string;
  issue_date: string;
  wing_name: string;
  flat_number: string;
  resident_name: string | null;
  taxable_amount_inr: number;
  gst_rate_percent: number;
  cgst_inr: number;
  sgst_inr: number;
  gst_amount_inr: number;
  total_invoice_amount_inr: number;
}

interface AdRevenueRow {
  ad_id: number;
  advertiser_name: string;
  contact_email: string | null;
  ad_title: string;
  start_date: string;
  end_date: string;
  payment_status: "RECEIVED" | "PARTIAL" | "PENDING";
  payment_reference: string | null;
  payment_received_date: string | null;
  received_amount_inr: number;
  earning_amount_inr: number;
}

const SAMPLE_DEFAULTERS_DATA = {
  defaulter_units_count: 3,
  summary_buckets: {
    bucket_0_to_30_inr: 4500,
    bucket_31_to_60_inr: 8200,
    bucket_61_to_90_inr: 12000,
    bucket_90_plus_inr: 25000,
    grand_total_overdue_inr: 49700,
  },
  defaulters: [
    {
      flat_id: 101,
      wing_name: "A",
      flat_number: "101",
      resident_name: "Aarav Mehta, Sr.",
      resident_phone: "9876500001",
      occupancy_status: "Occupied",
      max_days_overdue: 112,
      bucket_0_to_30_inr: 0,
      bucket_31_to_60_inr: 0,
      bucket_61_to_90_inr: 0,
      bucket_90_plus_inr: 25000,
      total_overdue_balance_inr: 25000,
    },
    {
      flat_id: 102,
      wing_name: "B",
      flat_number: "204",
      resident_name: "Neha Desai",
      resident_phone: "9876500002",
      occupancy_status: "Occupied",
      max_days_overdue: 75,
      bucket_0_to_30_inr: 0,
      bucket_31_to_60_inr: 8200,
      bucket_61_to_90_inr: 12000,
      bucket_90_plus_inr: 0,
      total_overdue_balance_inr: 20200,
    },
    {
      flat_id: 103,
      wing_name: "C",
      flat_number: "305",
      resident_name: null,
      resident_phone: null,
      occupancy_status: "Vacant",
      max_days_overdue: 22,
      bucket_0_to_30_inr: 4500,
      bucket_31_to_60_inr: 0,
      bucket_61_to_90_inr: 0,
      bucket_90_plus_inr: 0,
      total_overdue_balance_inr: 4500,
    },
  ] as DefaulterRow[],
};

const SAMPLE_COLLECTIONS_DATA = {
  summary: {
    total_collected_inr: 48500,
    total_transactions_count: 4,
    total_upi_inr: 12500,
    total_cheque_inr: 18000,
    total_neft_inr: 15000,
    total_cash_inr: 3000,
  },
  receipts: [
    {
      payment_id: 501,
      receipt_number: "RCPT-2027-001",
      payment_date: "2027-01-02",
      wing_name: "A",
      flat_number: "102",
      resident_name: "Rohan Joshi",
      payment_mode: "UPI",
      transaction_reference: "UPI-REF-991122",
      cheque_number: null,
      bank_name: null,
      amount_paid_inr: 12500,
    },
    {
      payment_id: 502,
      receipt_number: "RCPT-2027-002",
      payment_date: "2027-01-02",
      wing_name: "B",
      flat_number: "301",
      resident_name: "Priya Nair",
      payment_mode: "CHEQUE",
      transaction_reference: null,
      cheque_number: "445566",
      bank_name: "HDFC Bank",
      amount_paid_inr: 18000,
    },
    {
      payment_id: 503,
      receipt_number: "RCPT-2027-003",
      payment_date: "2027-01-01",
      wing_name: "C",
      flat_number: "402",
      resident_name: "Vikram Patel",
      payment_mode: "NEFT",
      transaction_reference: "NEFT-882211",
      cheque_number: null,
      bank_name: null,
      amount_paid_inr: 15000,
    },
    {
      payment_id: 504,
      receipt_number: "RCPT-2027-004",
      payment_date: "2027-01-01",
      wing_name: "D",
      flat_number: "104",
      resident_name: "Sunita Rao",
      payment_mode: "CASH",
      transaction_reference: null,
      cheque_number: null,
      bank_name: null,
      amount_paid_inr: 3000,
    },
  ] as CollectionReceiptRow[],
};

const SAMPLE_GST_DATA = {
  society: {
    gstin: "24AABCS1429B1Z5",
  },
  summary: {
    total_gross_invoiced_inr: 16800,
    total_exempt_inr: 5000,
    total_taxable_inr: 10000,
    total_cgst_inr: 900,
    total_sgst_inr: 900,
    total_gst_inr: 1800,
  },
  invoice_register: [
    {
      invoice_id: 701,
      invoice_number: "INV-2027-101",
      issue_date: "2027-01-01",
      wing_name: "A",
      flat_number: "501",
      resident_name: "Kiran Kulkarni",
      taxable_amount_inr: 10000,
      gst_rate_percent: 18,
      cgst_inr: 900,
      sgst_inr: 900,
      gst_amount_inr: 1800,
      total_invoice_amount_inr: 11800,
    },
    {
      invoice_id: 702,
      invoice_number: "INV-2027-102",
      issue_date: "2027-01-01",
      wing_name: "B",
      flat_number: "102",
      resident_name: "Deepak Sharma",
      taxable_amount_inr: 5000,
      gst_rate_percent: 0,
      cgst_inr: 0,
      sgst_inr: 0,
      gst_amount_inr: 0,
      total_invoice_amount_inr: 5000,
    },
  ] as GstInvoiceRow[],
};

const SAMPLE_AD_REVENUE_DATA = {
  summary: {
    total_earning_inr: 65000,
    received_earning_inr: 35000,
    pending_earning_inr: 30000,
    total_ads_count: 3,
  },
  rows: [
    {
      ad_id: 801,
      advertiser_name: "Apex Fiber Broadband",
      contact_email: "ads@apexfiber.in",
      ad_title: "1 Gbps Society Launch Offer",
      start_date: "2027-01-01",
      end_date: "2027-01-31",
      payment_status: "RECEIVED",
      payment_reference: "UTR-900112",
      payment_received_date: "2027-01-02",
      received_amount_inr: 25000,
      earning_amount_inr: 25000,
    },
    {
      ad_id: 802,
      advertiser_name: "GreenBasket Organics",
      contact_email: "marketing@greenbasket.in",
      ad_title: "Weekend Farmers Market",
      start_date: "2027-01-05",
      end_date: "2027-01-20",
      payment_status: "PARTIAL",
      payment_reference: "CHQ-3311",
      payment_received_date: "2027-01-05",
      received_amount_inr: 10000,
      earning_amount_inr: 20000,
    },
    {
      ad_id: 803,
      advertiser_name: "Sunrise Dental Clinic",
      contact_email: null,
      ad_title: "Free Dental Checkup Camp",
      start_date: "2027-01-10",
      end_date: "2027-01-25",
      payment_status: "PENDING",
      payment_reference: null,
      payment_received_date: null,
      received_amount_inr: 0,
      earning_amount_inr: 20000,
    },
  ] as AdRevenueRow[],
};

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
        window.localStorage.setItem(
          "smart_nivas_user_profile",
          JSON.stringify(userValue)
        );
      } else {
        window.localStorage.removeItem("smart_nivas_user_profile");
      }
    },
    {
      tokenValue: authToken,
      userValue: userProfile,
    }
  );
}

async function mockAllReportEndpoints(
  page: Page,
  overrides?: {
    defaulters?: unknown;
    collections?: unknown;
    gst?: unknown;
    adRevenue?: unknown;
  }
): Promise<void> {
  await page.route("**/api/admin/billing/reports/defaulters-aging*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: overrides?.defaulters ?? SAMPLE_DEFAULTERS_DATA,
      }),
    });
  });

  await page.route("**/api/admin/billing/reports/collections*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: overrides?.collections ?? SAMPLE_COLLECTIONS_DATA,
      }),
    });
  });

  await page.route("**/api/admin/billing/reports/tax-gst-output*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: overrides?.gst ?? SAMPLE_GST_DATA,
      }),
    });
  });

  await page.route("**/api/admin/ads/reports/revenue*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: overrides?.adRevenue ?? SAMPLE_AD_REVENUE_DATA,
      }),
    });
  });
}

test.describe("W-20: Financial & Statutory Reports (FinancialReportsPage)", () => {
  test.describe("Tab 1: Defaulters & Aging Report", () => {
    test("defaults to Defaulters tab, shows as-of-date filter, and hides period/groupBy controls", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page);
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();

      await expect(reportsPage.heading).toBeVisible();
      await expect(reportsPage.asOfDateInput).toBeVisible();
      await expect(reportsPage.startDateInput).toBeHidden();
      await expect(reportsPage.endDateInput).toBeHidden();
      await expect(reportsPage.groupByDailyButton).toBeHidden();
      await expect(reportsPage.groupByMonthlyButton).toBeHidden();
      await expect(reportsPage.tabButton("defaulters")).toHaveClass(/bg-blue-600/);
    });

    test("renders all 4 aging bucket stat cards and total arrears", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page);
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();

      await expect(page.getByTestId("defaulters-bucket-0-30")).toContainText("4,500");
      await expect(page.getByTestId("defaulters-bucket-31-60")).toContainText("8,200");
      await expect(page.getByTestId("defaulters-bucket-61-90")).toContainText("12,000");
      await expect(page.getByTestId("defaulters-bucket-90-plus")).toContainText("25,000");
      await expect(page.getByTestId("defaulters-total-arrears")).toContainText("49,700");
    });

    test("renders defaulter rows with overdue badge thresholds and vacant fallback", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page);
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();

      const tableBody = page.getByTestId("defaulters-table").locator("tbody");
      await expect(tableBody.locator("tr")).toHaveCount(3);
      await expect(tableBody).toContainText("A-101");
      await expect(tableBody).toContainText("Aarav Mehta, Sr.");
      await expect(tableBody.getByText("112 days")).toHaveClass(/bg-rose-100/);
      await expect(tableBody.getByText("75 days")).toHaveClass(/bg-orange-100/);
      await expect(tableBody.getByText("22 days")).toHaveClass(/bg-amber-100/);
      await expect(tableBody).toContainText("C-305");
      await expect(tableBody).toContainText("Vacant");
    });

    test("changing Aging As of Date triggers API reload with updated as_of_date query param", async ({
      page,
    }) => {
      await seedAdminSession(page);
      const requestedUrls: string[] = [];
      await page.route("**/api/admin/billing/reports/defaulters-aging*", async (route) => {
        requestedUrls.push(route.request().url());
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: SAMPLE_DEFAULTERS_DATA }),
        });
      });

      const reportsPage = new FinancialReportsPage(page);
      await reportsPage.goto();

      await Promise.all([
        page.waitForResponse((response) =>
          response.url().includes("defaulters-aging?as_of_date=2026-12-15")
        ),
        reportsPage.asOfDateInput.fill("2026-12-15"),
      ]);

      expect(
        requestedUrls.some((url) => url.includes("as_of_date=2026-12-15"))
      ).toBeTruthy();
    });

    test("shows empty defaulters state and hides CSV export button when list is empty", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page, {
        defaulters: {
          defaulter_units_count: 0,
          summary_buckets: {
            bucket_0_to_30_inr: 0,
            bucket_31_to_60_inr: 0,
            bucket_61_to_90_inr: 0,
            bucket_90_plus_inr: 0,
            grand_total_overdue_inr: 0,
          },
          defaulters: [],
        },
      });
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();

      await expect(page.getByTestId("defaulters-table")).toContainText(
        "Excellent! Zero Defaulters."
      );
      await expect(reportsPage.exportCsvButton).toBeHidden();
    });

    test("displays loading indicator while defaulters report is in flight", async ({
      page,
    }) => {
      await seedAdminSession(page);
      let resolvePending!: () => void;
      const pendingPromise = new Promise<void>((resolve) => {
        resolvePending = resolve;
      });
      await page.route("**/api/admin/billing/reports/defaulters-aging*", async (route) => {
        await pendingPromise;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: SAMPLE_DEFAULTERS_DATA }),
        });
      });

      const reportsPage = new FinancialReportsPage(page);
      await reportsPage.goto();

      await expect(page.getByTestId("defaulters-table")).toContainText(
        "Analyzing aging buckets..."
      );
      resolvePending();
      await expect(page.getByTestId("defaulters-table")).toContainText("A-101");
    });
  });

  test.describe("Tab 2: Collection Register", () => {
    test("switches to Collections tab, shows period & Daily/Monthly toggles, and renders 5 payment mode cards", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page);
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();
      await reportsPage.selectTab("collections");

      await expect(reportsPage.asOfDateInput).toBeHidden();
      await expect(reportsPage.startDateInput).toBeVisible();
      await expect(reportsPage.endDateInput).toBeVisible();
      await expect(reportsPage.groupByDailyButton).toBeVisible();
      await expect(reportsPage.groupByMonthlyButton).toBeVisible();

      await expect(page.getByTestId("collections-total")).toContainText("48,500");
      await expect(page.getByTestId("collections-total")).toContainText("4 Total Receipts");
      await expect(page.getByTestId("collections-upi")).toContainText("12,500");
      await expect(page.getByTestId("collections-cheque")).toContainText("18,000");
      await expect(page.getByTestId("collections-neft")).toContainText("15,000");
      await expect(page.getByTestId("collections-cash")).toContainText("3,000");
    });

    test("renders all 4 payment modes with cheque bank formatting and reference fallback", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page);
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();
      await reportsPage.selectTab("collections");

      const tableBody = page.getByTestId("collections-table").locator("tbody");
      await expect(tableBody.locator("tr")).toHaveCount(4);
      await expect(tableBody).toContainText("RCPT-2027-001");
      await expect(tableBody).toContainText("UPI-REF-991122");
      await expect(tableBody).toContainText("Cheque #445566 (HDFC Bank)");
      await expect(tableBody).toContainText("NEFT-882211");
      await expect(tableBody).toContainText("CASH");
    });

    test("toggling Monthly and Daily sends corresponding group_by parameter", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page);
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();
      await reportsPage.selectTab("collections");

      await Promise.all([
        page.waitForResponse((response) =>
          response.url().includes("reports/collections") &&
          response.url().includes("group_by=MONTHLY")
        ),
        reportsPage.groupByMonthlyButton.click(),
      ]);
      await expect(reportsPage.groupByMonthlyButton).toHaveClass(/bg-blue-600/);

      await Promise.all([
        page.waitForResponse((response) =>
          response.url().includes("reports/collections") &&
          response.url().includes("group_by=DAILY")
        ),
        reportsPage.groupByDailyButton.click(),
      ]);
      await expect(reportsPage.groupByDailyButton).toHaveClass(/bg-blue-600/);
    });

    test("changing startDate and endDate reloads collections report with updated query params", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page);
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();
      await reportsPage.selectTab("collections");

      await Promise.all([
        page.waitForResponse((response) =>
          response.url().includes("reports/collections") &&
          response.url().includes("start_date=2026-11-01")
        ),
        reportsPage.startDateInput.fill("2026-11-01"),
      ]);

      await Promise.all([
        page.waitForResponse((response) =>
          response.url().includes("reports/collections") &&
          response.url().includes("end_date=2026-11-30")
        ),
        reportsPage.endDateInput.fill("2026-11-30"),
      ]);
    });

    test("shows empty collections state and hides CSV export button when receipts array is empty", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page, {
        collections: {
          summary: {
            total_collected_inr: 0,
            total_transactions_count: 0,
            total_upi_inr: 0,
            total_cheque_inr: 0,
            total_neft_inr: 0,
            total_cash_inr: 0,
          },
          receipts: [],
        },
      });
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();
      await reportsPage.selectTab("collections");

      await expect(page.getByTestId("collections-table")).toContainText(
        "No payments received during this selected timeframe."
      );
      await expect(reportsPage.exportCsvButton).toBeHidden();
    });
  });

  test.describe("Tab 3: GST Output Statement", () => {
    test("renders Society GSTIN, 6 statutory summary cards, and GSTR-1 invoice register", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page);
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();
      await reportsPage.selectTab("gst");

      await expect(reportsPage.groupByDailyButton).toBeHidden();
      await expect(page.getByTestId("gst-society-gstin")).toContainText("24AABCS1429B1Z5");
      await expect(page.getByTestId("gst-gross-billed")).toContainText("16,800");
      await expect(page.getByTestId("gst-exempt")).toContainText("5,000");
      await expect(page.getByTestId("gst-taxable")).toContainText("10,000");
      await expect(page.getByTestId("gst-cgst")).toContainText("900");
      await expect(page.getByTestId("gst-sgst")).toContainText("900");
      await expect(page.getByTestId("gst-total-output")).toContainText("1,800");

      const tableBody = page.getByTestId("gst-table").locator("tbody");
      await expect(tableBody.locator("tr")).toHaveCount(2);
      await expect(tableBody).toContainText("INV-2027-101");
      await expect(tableBody).toContainText("18%");
      await expect(tableBody).toContainText("INV-2027-102");
      await expect(tableBody).toContainText("Exempt");
      await expect(tableBody).toContainText("₹0.00");
    });

    test("renders NOT CONFIGURED fallback when society GSTIN is missing", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page, {
        gst: {
          society: { gstin: null },
          summary: SAMPLE_GST_DATA.summary,
          invoice_register: [],
        },
      });
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();
      await reportsPage.selectTab("gst");

      await expect(page.getByTestId("gst-society-gstin")).toContainText("NOT CONFIGURED");
      await expect(page.getByTestId("gst-table")).toContainText(
        "No invoices found for the selected period."
      );
      await expect(reportsPage.exportCsvButton).toBeHidden();
    });
  });

  test.describe("Tab 4: Ad Revenue Report", () => {
    test("renders 4 ad revenue summary cards and rows for RECEIVED, PARTIAL, and PENDING", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page);
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();
      await reportsPage.selectTab("ad_revenue");

      await expect(page.getByTestId("ad-rev-total")).toContainText("65,000");
      await expect(page.getByTestId("ad-rev-received")).toContainText("35,000");
      await expect(page.getByTestId("ad-rev-pending")).toContainText("30,000");
      await expect(page.getByTestId("ad-rev-count")).toContainText("3");

      const tableBody = page.getByTestId("ad-rev-table").locator("tbody");
      await expect(tableBody.locator("tr")).toHaveCount(3);
      await expect(tableBody).toContainText("Apex Fiber Broadband");
      await expect(tableBody).toContainText("RECEIVED");
      await expect(tableBody).toContainText("UTR-900112 (2027-01-02)");
      await expect(tableBody).toContainText("GreenBasket Organics");
      await expect(tableBody).toContainText("PARTIAL");
      await expect(tableBody).toContainText("Sunrise Dental Clinic");
      await expect(tableBody).toContainText("PENDING");
    });

    test("shows empty ad revenue state and hides CSV export button when rows array is empty", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page, {
        adRevenue: {
          summary: {
            total_earning_inr: 0,
            received_earning_inr: 0,
            pending_earning_inr: 0,
            total_ads_count: 0,
          },
          rows: [],
        },
      });
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();
      await reportsPage.selectTab("ad_revenue");

      await expect(page.getByTestId("ad-rev-table")).toContainText(
        "No advertisements found in this date range."
      );
      await expect(reportsPage.exportCsvButton).toBeHidden();
    });
  });

  test.describe("Parameterized Input Field Validations & Search Filtering", () => {
    interface SearchValidationCase {
      label: string;
      tab: ReportTabId;
      tableTestId: string;
      query: string;
      expectedRowCount: number;
      expectedText?: string;
    }

    const validationCases: SearchValidationCase[] = [
      {
        label: "Defaulters: match by flat number",
        tab: "defaulters",
        tableTestId: "defaulters-table",
        query: "204",
        expectedRowCount: 1,
        expectedText: "Neha Desai",
      },
      {
        label: "Defaulters: case-insensitive resident name match",
        tab: "defaulters",
        tableTestId: "defaulters-table",
        query: "aarav",
        expectedRowCount: 1,
        expectedText: "A-101",
      },
      {
        label: "Defaulters: special characters yield 0 rows without crash",
        tab: "defaulters",
        tableTestId: "defaulters-table",
        query: "@#$%^&*",
        expectedRowCount: 0,
      },
      {
        label: "Defaulters: empty search shows all 3 rows",
        tab: "defaulters",
        tableTestId: "defaulters-table",
        query: "",
        expectedRowCount: 3,
      },
      {
        label: "Collections: match by receipt number",
        tab: "collections",
        tableTestId: "collections-table",
        query: "RCPT-2027-002",
        expectedRowCount: 1,
        expectedText: "Priya Nair",
      },
      {
        label: "Collections: match by cheque number",
        tab: "collections",
        tableTestId: "collections-table",
        query: "445566",
        expectedRowCount: 1,
        expectedText: "B-301",
      },
      {
        label: "Collections: non-matching query yields 0 rows",
        tab: "collections",
        tableTestId: "collections-table",
        query: "NON_EXISTENT_QUERY_999",
        expectedRowCount: 0,
      },
      {
        label: "GST: match by invoice number",
        tab: "gst",
        tableTestId: "gst-table",
        query: "INV-2027-102",
        expectedRowCount: 1,
        expectedText: "B-102",
      },
      {
        label: "GST: match by wing name",
        tab: "gst",
        tableTestId: "gst-table",
        query: "a",
        expectedRowCount: 1,
        expectedText: "INV-2027-101",
      },
      {
        label: "Ad Revenue: trimmed leading/trailing spaces still match",
        tab: "ad_revenue",
        tableTestId: "ad-rev-table",
        query: "  greenbasket  ",
        expectedRowCount: 1,
        expectedText: "Weekend Farmers Market",
      },
      {
        label: "Ad Revenue: match by campaign title",
        tab: "ad_revenue",
        tableTestId: "ad-rev-table",
        query: "Dental",
        expectedRowCount: 1,
        expectedText: "Sunrise Dental Clinic",
      },
      {
        label: "Ad Revenue: whitespace-only search shows all 3 rows",
        tab: "ad_revenue",
        tableTestId: "ad-rev-table",
        query: "   ",
        expectedRowCount: 3,
      },
    ];

    for (const testCase of validationCases) {
      test(testCase.label, async ({ page }) => {
        await seedAdminSession(page);
        await mockAllReportEndpoints(page);
        const reportsPage = new FinancialReportsPage(page);

        await reportsPage.goto();
        if (testCase.tab !== "defaulters") {
          await reportsPage.selectTab(testCase.tab);
        }

        await reportsPage.searchInput.fill(testCase.query);
        const rows = page.getByTestId(testCase.tableTestId).locator("tbody tr");
        await expect(rows).toHaveCount(testCase.expectedRowCount);
        if (testCase.expectedText) {
          await expect(page.getByTestId(testCase.tableTestId)).toContainText(
            testCase.expectedText
          );
        }
      });
    }
  });

  test.describe("CSV Export Downloads", () => {
    const exportCases: Array<{
      tab: ReportTabId;
      buttonLabel: string;
      filenamePrefix: string;
    }> = [
      {
        tab: "defaulters",
        buttonLabel: "Download Aging CSV",
        filenamePrefix: "defaulters_aging_report_",
      },
      {
        tab: "collections",
        buttonLabel: "Download Receipts CSV",
        filenamePrefix: "collection_receipts_report_",
      },
      {
        tab: "gst",
        buttonLabel: "Download GSTR-1 Register CSV",
        filenamePrefix: "gst_output_register_",
      },
      {
        tab: "ad_revenue",
        buttonLabel: "Download Ad Revenue CSV",
        filenamePrefix: "society_ad_revenue_report_",
      },
    ];

    for (const exportCase of exportCases) {
      test(`exports CSV with prefix ${exportCase.filenamePrefix} on ${exportCase.tab} tab`, async ({
        page,
      }) => {
        await seedAdminSession(page);
        await mockAllReportEndpoints(page);
        const reportsPage = new FinancialReportsPage(page);

        await reportsPage.goto();
        if (exportCase.tab !== "defaulters") {
          await reportsPage.selectTab(exportCase.tab);
        }

        await expect(reportsPage.exportCsvButton).toContainText(
          exportCase.buttonLabel
        );

        const [download] = await Promise.all([
          page.waitForEvent("download"),
          reportsPage.exportCsvButton.click(),
        ]);

        expect(download.suggestedFilename()).toMatch(
          new RegExp(`^${exportCase.filenamePrefix}\\d{4}-\\d{2}-\\d{2}\\.csv$`)
        );
      });
    }
  });

  test.describe("Negative Paths, API Error States & RBAC", () => {
    test("400 Bad Request on Collections API renders error banner", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page);
      await page.route("**/api/admin/billing/reports/collections*", async (route) => {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "start_date and end_date query parameters are required.",
          }),
        });
      });

      const reportsPage = new FinancialReportsPage(page);
      await reportsPage.goto();
      await reportsPage.selectTab("collections");

      await expect(reportsPage.errorBanner).toBeVisible();
      await expect(reportsPage.errorBanner).toContainText(
        "start_date and end_date query parameters are required."
      );
    });

    test("401 Unauthorized on Defaulters API displays error message", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await page.route("**/api/admin/billing/reports/defaulters-aging*", async (route) => {
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Authentication token expired or invalid.",
          }),
        });
      });

      const reportsPage = new FinancialReportsPage(page);
      await reportsPage.goto();

      await expect(reportsPage.errorBanner).toBeVisible();
      await expect(reportsPage.errorBanner).toContainText(
        "Authentication token expired or invalid."
      );
    });

    test("403 Forbidden on GST Output API displays error message", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page);
      await page.route("**/api/admin/billing/reports/tax-gst-output*", async (route) => {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Insufficient committee role permissions for reports.",
          }),
        });
      });

      const reportsPage = new FinancialReportsPage(page);
      await reportsPage.goto();
      await reportsPage.selectTab("gst");

      await expect(reportsPage.errorBanner).toBeVisible();
      await expect(reportsPage.errorBanner).toContainText(
        "Insufficient committee role permissions for reports."
      );
    });

    test("404 Not Found on Ad Revenue API displays error message", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockAllReportEndpoints(page);
      await page.route("**/api/admin/ads/reports/revenue*", async (route) => {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Society revenue ledger not found.",
          }),
        });
      });

      const reportsPage = new FinancialReportsPage(page);
      await reportsPage.goto();
      await reportsPage.selectTab("ad_revenue");

      await expect(reportsPage.errorBanner).toBeVisible();
      await expect(reportsPage.errorBanner).toContainText(
        "Society revenue ledger not found."
      );
    });

    test.describe("500 Internal Server Error handling", () => {
      test.use({
        errorListenerOptions: {
          allowedServerErrorUrlPatterns: [/\/api\/admin\/.*reports/],
          allowedConsoleErrorPatterns: [/500 \(Internal Server Error\)|status of 500/i],
        },
      });

      test("500 Server Error on Ad Revenue API renders error banner cleanly", async ({
        page,
      }) => {
        await seedAdminSession(page);
        await mockAllReportEndpoints(page);
        await page.route("**/api/admin/ads/reports/revenue*", async (route) => {
          await route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: "Unexpected database aggregation failure.",
            }),
          });
        });

        const reportsPage = new FinancialReportsPage(page);
        await reportsPage.goto();
        await reportsPage.selectTab("ad_revenue");

        await expect(reportsPage.errorBanner).toBeVisible();
        await expect(reportsPage.errorBanner).toContainText(
          "Unexpected database aggregation failure."
        );
      });
    });

    test.describe("Network failure handling", () => {
      test.use({
        errorListenerOptions: {
          allowedConsoleErrorPatterns: [/Failed to fetch|net::ERR_FAILED/i],
        },
      });

      test("network abort renders fallback Network error fetching report data.", async ({
        page,
      }) => {
        await seedAdminSession(page);
        await page.route("**/api/admin/billing/reports/defaulters-aging*", async (route) => {
          await route.abort("failed");
        });

        const reportsPage = new FinancialReportsPage(page);
        await reportsPage.goto();

        await expect(reportsPage.errorBanner).toBeVisible();
        await expect(reportsPage.errorBanner).toContainText(
          "Network error fetching report data."
        );
      });
    });

    test("unauthenticated user without token is redirected away from Financial Reports", async ({
      page,
    }) => {
      await seedAdminSession(page, { token: null, userProfile: null });
      const reportsPage = new FinancialReportsPage(page);

      await reportsPage.goto();

      await expect(page).toHaveURL(/\/(login|Society\/Admin\/login)/i);
    });

    test("unauthorized role without reports permission cannot access FinancialReportsPage", async ({
      page,
    }) => {
      await seedAdminSession(page, {
        userProfile: {
          user_id: 99,
          full_name: "Guard User",
          user_role: "SECURITY_GUARD",
          is_admin_role: false,
          society_id: 101,
          permissions: ["visitors"],
        },
      });

      const reportsPage = new FinancialReportsPage(page);
      await reportsPage.goto();

      await expect(reportsPage.heading).toBeHidden();
    });
  });
});
