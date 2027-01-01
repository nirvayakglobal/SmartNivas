import { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import { SocietyDashboardOverviewPageObject } from "../pages/SocietyDashboardOverviewPage";

interface DashboardMetricsPayload {
  total_flats_count: number;
  owner_occupied_count: number;
  tenant_occupied_count: number;
  vacant_flats_count: number;
  total_residents_count: number;
  total_guards_count: number;
  total_gates_count: number;
  active_campus_visitors_count: number;
  total_notices_count: number;
  pending_approvals_count: number;
  open_helpdesk_tickets_count: number;
  total_active_staff_count: number;
  staff_on_campus_count: number;
  total_billed_amount_inr: number;
  total_collected_amount_inr: number;
  total_due_amount_inr: number;
  overdue_invoices_count: number;
  paid_invoices_count: number;
  total_invoices_count: number;
  total_expenses_amount_inr: number;
  paid_expenses_amount_inr: number;
  pending_expenses_amount_inr: number;
  total_expense_vouchers_count: number;
  top_expense_categories: Array<{
    head_name: string;
    head_total_inr: number;
  }>;
  recent_expense_vouchers: Array<Record<string, unknown>>;
  top_overdue_invoices: Array<{
    invoice_id: number;
    wing_name: string;
    flat_number: string;
    invoice_number: string;
    billing_period_label: string;
    due_date: string | null;
    outstanding_balance_inr: number;
    payment_status: string;
  }>;
  recent_visitors: Array<{
    visit_log_id: number;
    visitor_full_name: string;
    visitor_category: "DELIVERY" | "SERVICE" | "GUEST" | string;
    company_brand_name: string | null;
    vehicle_registration_number: string | null;
    wing_name: string | null;
    flat_number: string | null;
    visitor_phone_number: string;
    approval_status: string;
    entry_timestamp: string | null;
    exit_timestamp: string | null;
  }>;
  recent_tickets: Array<{
    ticket_id: number;
    ticket_number: string;
    priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | string;
    title: string;
    wing_name: string;
    flat_number: string;
    status: string;
  }>;
  recent_notices: Array<{
    notice_id: number;
    notice_title: string;
    notice_body_content: string;
  }>;
}

const FULL_DASHBOARD_METRICS: DashboardMetricsPayload = {
  total_flats_count: 120,
  owner_occupied_count: 72,
  tenant_occupied_count: 24,
  vacant_flats_count: 24,
  total_residents_count: 340,
  total_guards_count: 8,
  total_gates_count: 3,
  active_campus_visitors_count: 14,
  total_notices_count: 6,
  pending_approvals_count: 5,
  open_helpdesk_tickets_count: 7,
  total_active_staff_count: 42,
  staff_on_campus_count: 19,
  total_billed_amount_inr: 600000,
  total_collected_amount_inr: 450000,
  total_due_amount_inr: 150000,
  overdue_invoices_count: 12,
  paid_invoices_count: 96,
  total_invoices_count: 120,
  total_expenses_amount_inr: 280000,
  paid_expenses_amount_inr: 210000,
  pending_expenses_amount_inr: 70000,
  total_expense_vouchers_count: 18,
  top_expense_categories: [
    { head_name: "Security Agency", head_total_inr: 140000 },
    { head_name: "Electricity & DG", head_total_inr: 84000 },
  ],
  recent_expense_vouchers: [],
  top_overdue_invoices: [
    {
      invoice_id: 501,
      wing_name: "A",
      flat_number: "402",
      invoice_number: "INV-2026-0402",
      billing_period_label: "April 2026",
      due_date: "2026-04-15",
      outstanding_balance_inr: 12500,
      payment_status: "OVERDUE",
    },
    {
      invoice_id: 502,
      wing_name: "B",
      flat_number: "101",
      invoice_number: "INV-2026-0101",
      billing_period_label: "March 2026",
      due_date: null,
      outstanding_balance_inr: 6250,
      payment_status: "PENDING",
    },
  ],
  recent_visitors: [
    {
      visit_log_id: 901,
      visitor_full_name: "Ramesh Courier",
      visitor_category: "DELIVERY",
      company_brand_name: "Amazon",
      vehicle_registration_number: "GJ01AB1234",
      wing_name: "A",
      flat_number: "402",
      visitor_phone_number: "9876543210",
      approval_status: "APPROVED",
      entry_timestamp: "2026-04-10T10:15:00Z",
      exit_timestamp: null,
    },
    {
      visit_log_id: 902,
      visitor_full_name: "Suresh Electrician",
      visitor_category: "SERVICE",
      company_brand_name: "UrbanClap",
      vehicle_registration_number: null,
      wing_name: null,
      flat_number: null,
      visitor_phone_number: "9876543211",
      approval_status: "PASSCODE_VERIFIED",
      entry_timestamp: "2026-04-10T09:30:00Z",
      exit_timestamp: "2026-04-10T11:00:00Z",
    },
  ],
  recent_tickets: [
    {
      ticket_id: 701,
      ticket_number: "TKT-101",
      priority: "CRITICAL",
      title: "Main Lift Stuck on Floor 4",
      wing_name: "A",
      flat_number: "402",
      status: "OPEN",
    },
    {
      ticket_id: 702,
      ticket_number: "TKT-102",
      priority: "HIGH",
      title: "Basement Water Leakage",
      wing_name: "B",
      flat_number: "101",
      status: "IN_PROGRESS",
    },
    {
      ticket_id: 703,
      ticket_number: "TKT-103",
      priority: "MEDIUM",
      title: "Corridor Light Flickering",
      wing_name: "C",
      flat_number: "205",
      status: "OPEN",
    },
  ],
  recent_notices: [
    {
      notice_id: 301,
      notice_title: "Annual General Meeting Notice",
      notice_body_content:
        "All flat owners are invited to attend the AGM in the Clubhouse this Sunday.",
    },
  ],
};

const EMPTY_DASHBOARD_METRICS: DashboardMetricsPayload = {
  total_flats_count: 0,
  owner_occupied_count: 0,
  tenant_occupied_count: 0,
  vacant_flats_count: 0,
  total_residents_count: 0,
  total_guards_count: 0,
  total_gates_count: 0,
  active_campus_visitors_count: 0,
  total_notices_count: 0,
  pending_approvals_count: 0,
  open_helpdesk_tickets_count: 0,
  total_active_staff_count: 0,
  staff_on_campus_count: 0,
  total_billed_amount_inr: 0,
  total_collected_amount_inr: 0,
  total_due_amount_inr: 0,
  overdue_invoices_count: 0,
  paid_invoices_count: 0,
  total_invoices_count: 0,
  total_expenses_amount_inr: 0,
  paid_expenses_amount_inr: 0,
  pending_expenses_amount_inr: 0,
  total_expense_vouchers_count: 0,
  top_expense_categories: [],
  recent_expense_vouchers: [],
  top_overdue_invoices: [],
  recent_visitors: [],
  recent_tickets: [],
  recent_notices: [],
};

async function seedAdminSession(
  page: Page,
  options?: {
    token?: string | null;
    userProfile?: Record<string, unknown> | null;
    societyProfile?: Record<string, unknown> | string | null;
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
    ({ tokenValue, userValue, societyValue }) => {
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

      if (societyValue === undefined || societyValue === null) {
        window.localStorage.removeItem("smart_nivas_society_profile");
      } else if (typeof societyValue === "string") {
        window.localStorage.setItem("smart_nivas_society_profile", societyValue);
      } else {
        window.localStorage.setItem(
          "smart_nivas_society_profile",
          JSON.stringify(societyValue)
        );
      }
    },
    {
      tokenValue: authToken,
      userValue: userProfile,
      societyValue: options?.societyProfile,
    }
  );
}

async function mockDashboardMetricsEndpoint(
  page: Page,
  metrics: DashboardMetricsPayload
): Promise<void> {
  await page.route("**/api/admin/dashboard/metrics", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: metrics }),
    });
  });
}

test.describe("W-11: Society Dashboard Overview — Telemetry, Financial Cockpit & Navigation", () => {
  test("sends Authorization Bearer token to GET /api/admin/dashboard/metrics", async ({
    page,
  }) => {
    let capturedAuthHeader: string | undefined;
    await seedAdminSession(page, { token: "token-w11-verify-999" });

    await page.route("**/api/admin/dashboard/metrics", async (route) => {
      capturedAuthHeader = route.request().headers()["authorization"];
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: FULL_DASHBOARD_METRICS }),
      });
    });

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(dashboardPage.rootContainer).toBeVisible();
    expect(capturedAuthHeader).toBe("Bearer token-w11-verify-999");
  });

  test("renders default society name and city when smart_nivas_society_profile is absent", async ({
    page,
  }) => {
    await seedAdminSession(page, { societyProfile: null });
    await mockDashboardMetricsEndpoint(page, FULL_DASHBOARD_METRICS);

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(dashboardPage.societyNameHeading).toHaveText("Shilp Serenity");
    await expect(dashboardPage.unitsBadge).toHaveText("120 Units");
    await expect(dashboardPage.societySubtitle).toContainText("Ahmedabad");
  });

  test("renders custom society name and city from smart_nivas_society_profile", async ({
    page,
  }) => {
    await seedAdminSession(page, {
      societyProfile: {
        society_legal_name: "Shaligram Prime RWA",
        city_name: "Surat",
      },
    });
    await mockDashboardMetricsEndpoint(page, FULL_DASHBOARD_METRICS);

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(dashboardPage.societyNameHeading).toHaveText(
      "Shaligram Prime RWA"
    );
    await expect(dashboardPage.societySubtitle).toContainText("Surat");
  });

  test("renders all 6 KPI summary cards with computed occupancy and collection rates", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockDashboardMetricsEndpoint(page, FULL_DASHBOARD_METRICS);

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(dashboardPage.apartmentsKpiCard).toContainText("120");
    await expect(dashboardPage.apartmentsKpiCard).toContainText("80% Occupied");

    await expect(dashboardPage.residentsKpiCard).toContainText("340");
    await expect(dashboardPage.residentsKpiCard).toContainText("Active Members");

    await expect(dashboardPage.collectionsKpiCard).toContainText("₹4,50,000");
    await expect(dashboardPage.collectionsKpiCard).toContainText("75% • Due ₹1,50,000");

    await expect(dashboardPage.societySpendKpiCard).toContainText("₹2,80,000");
    await expect(dashboardPage.societySpendKpiCard).toContainText("18 bills recorded");

    await expect(dashboardPage.liveVisitorsKpiCard).toContainText("14");
    await expect(dashboardPage.liveVisitorsKpiCard).toContainText("3 Gates Live");

    await expect(dashboardPage.pendingActionsKpiCard).toContainText("12");
    await expect(dashboardPage.pendingActionsKpiCard).toContainText("5 KYC • 7 Tkts");
    await expect(dashboardPage.pendingActionsKpiCard).toHaveClass(/border-amber-200/);
  });

  test("displays loading indicator while metrics request is in flight", async ({
    page,
  }) => {
    await seedAdminSession(page);

    let releaseResponse: (() => void) | undefined;
    const responseGate = new Promise<void>((resolve) => {
      releaseResponse = resolve;
    });

    await page.route("**/api/admin/dashboard/metrics", async (route) => {
      await responseGate;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: FULL_DASHBOARD_METRICS }),
      });
    });

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(dashboardPage.metricsLoadingIndicator).toBeVisible();
    await expect(dashboardPage.metricsLoadingIndicator).toHaveText(
      "Loading live gate activity..."
    );

    releaseResponse?.();
    await expect(dashboardPage.visitorRow(901)).toBeVisible();
    await expect(dashboardPage.metricsLoadingIndicator).toBeHidden();
  });

  test("displays positive net society balance with emerald styling and + prefix", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockDashboardMetricsEndpoint(page, FULL_DASHBOARD_METRICS);

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    // 450,000 collected - 210,000 paid = +240,000
    await expect(dashboardPage.netBalanceValue).toHaveText("+₹2,40,000");
    await expect(dashboardPage.netBalanceValue).toHaveClass(/text-emerald-700/);
  });

  test("displays negative net society balance with rose styling when paid expenses exceed collections", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockDashboardMetricsEndpoint(page, {
      ...FULL_DASHBOARD_METRICS,
      total_collected_amount_inr: 100000,
      paid_expenses_amount_inr: 250000,
    });

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(dashboardPage.netBalanceValue).toHaveText("₹-1,50,000");
    await expect(dashboardPage.netBalanceValue).toHaveClass(/text-rose-700/);
  });

  test("renders Maintenance Billing & Recovery card with overdue invoice rows and Immediate due fallback", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockDashboardMetricsEndpoint(page, FULL_DASHBOARD_METRICS);

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(dashboardPage.maintenanceCard).toContainText("75% Collected");
    await expect(dashboardPage.maintenanceCard).toContainText("₹6,00,000");
    await expect(dashboardPage.maintenanceCard).toContainText("120 Invoices");
    await expect(dashboardPage.maintenanceCard).toContainText("96 Paid Full");
    await expect(dashboardPage.maintenanceCard).toContainText("12 Overdue Flats");

    const firstInvoiceRow = dashboardPage.overdueInvoiceRow(501);
    await expect(firstInvoiceRow).toContainText("Wing A - Flat 402");
    await expect(firstInvoiceRow).toContainText("INV-2026-0402");
    await expect(firstInvoiceRow).toContainText("April 2026 • Due: 2026-04-15");
    await expect(firstInvoiceRow).toContainText("₹12,500");
    await expect(firstInvoiceRow).toContainText("OVERDUE");

    const secondInvoiceRow = dashboardPage.overdueInvoiceRow(502);
    await expect(secondInvoiceRow).toContainText("March 2026 • Due: Immediate");
    await expect(secondInvoiceRow).toContainText("PENDING");
  });

  test("renders Expense Management & Payables card with category breakdown percentages", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockDashboardMetricsEndpoint(page, FULL_DASHBOARD_METRICS);

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(dashboardPage.expensesCard).toContainText("₹2,80,000");
    await expect(dashboardPage.expensesCard).toContainText("₹2,10,000");
    await expect(dashboardPage.expensesCard).toContainText("₹70,000");
    await expect(dashboardPage.expensesCard).toContainText("18 Bills Recorded");

    await expect(dashboardPage.expensesCategoriesList).toContainText(
      "Security Agency"
    );
    await expect(dashboardPage.expensesCategoriesList).toContainText(
      "₹1,40,000 (50%)"
    );
    await expect(dashboardPage.expensesCategoriesList).toContainText(
      "Electricity & DG"
    );
    await expect(dashboardPage.expensesCategoriesList).toContainText(
      "₹84,000 (30%)"
    );
  });

  test("shows pending registration banner and KYC badge when pending_approvals_count > 0", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockDashboardMetricsEndpoint(page, FULL_DASHBOARD_METRICS);

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(dashboardPage.kycBadge).toBeVisible();
    await expect(dashboardPage.kycBadge).toHaveText("5");
    await expect(dashboardPage.pendingApprovalsBanner).toBeVisible();
    await expect(dashboardPage.pendingApprovalsBanner).toContainText(
      "5 Resident Registration Requests Awaiting Verification"
    );
  });

  test("renders empty states, zero division guards, and hides pending banner when all metrics are 0", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockDashboardMetricsEndpoint(page, EMPTY_DASHBOARD_METRICS);

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(dashboardPage.apartmentsKpiCard).toContainText("0% Occupied");
    await expect(dashboardPage.collectionsKpiCard).toContainText("0% • Due ₹0");
    await expect(dashboardPage.netBalanceValue).toHaveText("+₹0");
    await expect(dashboardPage.pendingActionsKpiCard).toHaveClass(
      /border-\[#E2E8F0\]/
    );

    await expect(dashboardPage.kycBadge).toBeHidden();
    await expect(dashboardPage.pendingApprovalsBanner).toBeHidden();

    await expect(dashboardPage.maintenanceOverdueEmpty).toHaveText(
      "All maintenance invoices are fully collected!"
    );
    await expect(dashboardPage.expensesCategoriesEmpty).toHaveText(
      "No expense vouchers recorded yet."
    );
    await expect(dashboardPage.visitorFeedEmpty).toHaveText(
      "No visitor check-ins recorded today."
    );
    await expect(dashboardPage.helpdeskTicketsEmpty).toHaveText(
      "No active complaints found. Society operations running smoothly!"
    );
    await expect(dashboardPage.circularsEmpty).toHaveText(
      "No active notices broadcasted."
    );
  });

  test("renders Helpdesk priority tickets and Active Circulars", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockDashboardMetricsEndpoint(page, FULL_DASHBOARD_METRICS);

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    const criticalRow = dashboardPage.helpdeskTicketRow(701);
    await expect(criticalRow).toContainText("TKT-101");
    await expect(criticalRow).toContainText("CRITICAL");
    await expect(criticalRow).toContainText("Main Lift Stuck on Floor 4");
    await expect(criticalRow).toContainText("A - Flat 402");
    await expect(criticalRow).toContainText("OPEN");

    const highRow = dashboardPage.helpdeskTicketRow(702);
    await expect(highRow).toContainText("HIGH");

    const mediumRow = dashboardPage.helpdeskTicketRow(703);
    await expect(mediumRow).toContainText("MEDIUM");

    const circular = dashboardPage.circularRow(301);
    await expect(circular).toContainText("Annual General Meeting Notice");
    await expect(circular).toContainText(
      "All flat owners are invited to attend the AGM"
    );
  });
});

test.describe("W-11: Parameterized Visitor Feed Status Badges", () => {
  const visitorStatusCases = [
    {
      caseName: "APPROVED without exit_timestamp renders Inside Campus",
      visitLogId: 1001,
      approvalStatus: "APPROVED",
      exitTimestamp: null,
      expectedBadge: "Inside Campus",
    },
    {
      caseName: "PASSCODE_VERIFIED without exit_timestamp renders Inside Campus",
      visitLogId: 1002,
      approvalStatus: "PASSCODE_VERIFIED",
      exitTimestamp: null,
      expectedBadge: "Inside Campus",
    },
    {
      caseName: "any status with exit_timestamp renders Exited",
      visitLogId: 1003,
      approvalStatus: "APPROVED",
      exitTimestamp: "2026-04-10T11:30:00Z",
      expectedBadge: "Exited",
    },
    {
      caseName: "LEAVE_AT_GATE renders Leave at Gate",
      visitLogId: 1004,
      approvalStatus: "LEAVE_AT_GATE",
      exitTimestamp: null,
      expectedBadge: "Leave at Gate",
    },
    {
      caseName: "DENIED renders Denied",
      visitLogId: 1005,
      approvalStatus: "DENIED",
      exitTimestamp: null,
      expectedBadge: "Denied",
    },
    {
      caseName: "PENDING renders Pending",
      visitLogId: 1006,
      approvalStatus: "PENDING",
      exitTimestamp: null,
      expectedBadge: "Pending",
    },
  ];

  for (const testCase of visitorStatusCases) {
    test(testCase.caseName, async ({ page }) => {
      await seedAdminSession(page);
      await mockDashboardMetricsEndpoint(page, {
        ...EMPTY_DASHBOARD_METRICS,
        recent_visitors: [
          {
            visit_log_id: testCase.visitLogId,
            visitor_full_name: `Visitor ${testCase.visitLogId}`,
            visitor_category: "GUEST",
            company_brand_name: null,
            vehicle_registration_number: null,
            wing_name: null,
            flat_number: null,
            visitor_phone_number: "9900112233",
            approval_status: testCase.approvalStatus,
            entry_timestamp: "2026-04-10T10:00:00Z",
            exit_timestamp: testCase.exitTimestamp,
          },
        ],
      });

      const dashboardPage = new SocietyDashboardOverviewPageObject(page);
      await dashboardPage.goto();

      const row = dashboardPage.visitorRow(testCase.visitLogId);
      await expect(row).toBeVisible();
      await expect(row).toContainText(testCase.expectedBadge);
      await expect(row).toContainText("Visiting Flat Campus");
    });
  }
});

test.describe("W-11: Navigation Links Across KPI Cards, Quick Actions & Hub", () => {
  const navigationCases = [
    {
      caseName: "Apartments KPI card links to residents WINGS_AND_FLATS tab",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.apartmentsKpiCard,
      expectedHref: "/Society/Admin/residents?tab=WINGS_AND_FLATS",
    },
    {
      caseName: "Residents KPI card links to residents MEMBERS_PER_FLAT tab",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.residentsKpiCard,
      expectedHref: "/Society/Admin/residents?tab=MEMBERS_PER_FLAT",
    },
    {
      caseName: "Collections KPI card links to billing",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.collectionsKpiCard,
      expectedHref: "/Society/Admin/billing",
    },
    {
      caseName: "Society Spend KPI card links to accounts-payable",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.societySpendKpiCard,
      expectedHref: "/Society/Admin/accounts-payable",
    },
    {
      caseName: "Live Visitors KPI card links to visitor-logs",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.liveVisitorsKpiCard,
      expectedHref: "/Society/Admin/visitor-logs",
    },
    {
      caseName: "Pending Actions KPI card links to MOBILE_APP_APPROVAL tab",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.pendingActionsKpiCard,
      expectedHref: "/Society/Admin/residents?tab=MOBILE_APP_APPROVAL",
    },
    {
      caseName: "Quick Action Generate Invoices links to billing",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.generateInvoicesLink,
      expectedHref: "/Society/Admin/billing",
    },
    {
      caseName: "Quick Action Record Expense links to accounts-payable",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.recordExpenseLink,
      expectedHref: "/Society/Admin/accounts-payable",
    },
    {
      caseName: "Quick Action KYC Approvals links to MOBILE_APP_APPROVAL tab",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.kycApprovalsLink,
      expectedHref: "/Society/Admin/residents?tab=MOBILE_APP_APPROVAL",
    },
    {
      caseName: "Full Ledger links to reports",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.fullLedgerLink,
      expectedHref: "/Society/Admin/reports",
    },
    {
      caseName: "Maintenance View All & Billing Center link to billing",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.maintenanceBillingCenterLink,
      expectedHref: "/Society/Admin/billing",
    },
    {
      caseName: "Expenses Vouchers link goes to accounts-payable",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.expensesVouchersLink,
      expectedHref: "/Society/Admin/accounts-payable",
    },
    {
      caseName: "Pending Approvals Review Documents links to MOBILE_APP_APPROVAL",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.pendingApprovalsReviewLink,
      expectedHref: "/Society/Admin/residents?tab=MOBILE_APP_APPROVAL",
    },
    {
      caseName: "Full Gate Register links to visitor-logs",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.visitorFeedFullRegisterLink,
      expectedHref: "/Society/Admin/visitor-logs",
    },
    {
      caseName: "Helpdesk Portal links to helpdesk",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.helpdeskPortalLink,
      expectedHref: "/Society/Admin/helpdesk",
    },
    {
      caseName: "Ticket Manage button links to helpdesk",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.helpdeskTicketManageLink(701),
      expectedHref: "/Society/Admin/helpdesk",
    },
    {
      caseName: "Management Hub Wings & Flats links to residents",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.hubWingsFlatsLink,
      expectedHref: "/Society/Admin/residents?tab=WINGS_AND_FLATS",
    },
    {
      caseName: "Management Hub Daily Staff links to staff",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.hubDailyStaffLink,
      expectedHref: "/Society/Admin/staff",
    },
    {
      caseName: "Management Hub Security Gates links to gates",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.hubSecurityGatesLink,
      expectedHref: "/Society/Admin/gates",
    },
    {
      caseName: "Management Hub Financial Reports links to reports",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.hubFinancialReportsLink,
      expectedHref: "/Society/Admin/reports",
    },
    {
      caseName: "Active Circulars Notices link goes to notices",
      getLocator: (dashboardPage: SocietyDashboardOverviewPageObject) =>
        dashboardPage.circularsNoticesLink,
      expectedHref: "/Society/Admin/notices",
    },
  ];

  for (const navCase of navigationCases) {
    test(navCase.caseName, async ({ page }) => {
      await seedAdminSession(page);
      await mockDashboardMetricsEndpoint(page, FULL_DASHBOARD_METRICS);

      const dashboardPage = new SocietyDashboardOverviewPageObject(page);
      await dashboardPage.goto();

      const targetLink = navCase.getLocator(dashboardPage);
      await expect(targetLink).toBeVisible();
      await expect(targetLink).toHaveAttribute("href", navCase.expectedHref);
    });
  }
});

test.describe("W-11: Negative Paths, API Error States & RBAC Guards", () => {
  test.use({
    errorListenerOptions: {
      allowedServerErrorUrlPatterns: [/\/api\/admin\/dashboard\/metrics/],
      allowedConsoleErrorPatterns: [
        /Failed to load resource/,
        /Failed to fetch dashboard metrics/,
      ],
    },
  });

  const apiErrorCases = [
    {
      status: 400,
      message: "Invalid society identifier in metrics request.",
    },
    {
      status: 401,
      message: "Authentication token expired. Please log in again.",
    },
    {
      status: 403,
      message: "Forbidden: missing dashboard permission.",
    },
    {
      status: 404,
      message: "Society dashboard metrics endpoint not found.",
    },
    {
      status: 500,
      message: "Internal server error while aggregating society metrics.",
    },
  ];

  for (const errorCase of apiErrorCases) {
    test(`displays error alert on HTTP ${errorCase.status} from /api/admin/dashboard/metrics`, async ({
      page,
    }) => {
      await seedAdminSession(page);

      await page.route("**/api/admin/dashboard/metrics", async (route) => {
        await route.fulfill({
          status: errorCase.status,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: errorCase.message,
          }),
        });
      });

      const dashboardPage = new SocietyDashboardOverviewPageObject(page);
      await dashboardPage.goto();

      await expect(dashboardPage.metricsErrorAlert).toBeVisible();
      await expect(dashboardPage.metricsErrorAlert).toHaveText(
        errorCase.message
      );
    });
  }

  test("displays network error alert when /api/admin/dashboard/metrics fails at network layer", async ({
    page,
  }) => {
    await seedAdminSession(page);

    await page.route("**/api/admin/dashboard/metrics", async (route) => {
      await route.abort("failed");
    });

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(dashboardPage.metricsErrorAlert).toBeVisible();
    await expect(dashboardPage.metricsErrorAlert).toHaveText(
      "Network error while loading society dashboard metrics."
    );
  });

  test("handles malformed smart_nivas_society_profile JSON gracefully without crashing", async ({
    page,
  }) => {
    await seedAdminSession(page, { societyProfile: "{invalid-json" });
    await mockDashboardMetricsEndpoint(page, FULL_DASHBOARD_METRICS);

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(dashboardPage.societyNameHeading).toHaveText("Shilp Serenity");
    await expect(dashboardPage.societySubtitle).toContainText("Ahmedabad");
  });

  test("redirects unauthenticated user without smart_nivas_user_profile to /Society/Admin/login", async ({
    page,
  }) => {
    await seedAdminSession(page, { token: null, userProfile: null });

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(page).toHaveURL(/\/Society\/Admin\/login/);
  });

  test("redirects user without dashboard permission to their first permitted route", async ({
    page,
  }) => {
    await seedAdminSession(page, {
      userProfile: {
        user_id: 22,
        full_name: "Helpdesk Operator",
        user_role: "COMMITTEE_MEMBER",
        is_admin_role: false,
        web_permissions: ["helpdesk"],
      },
    });

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(page).toHaveURL(/\/Society\/Admin\/helpdesk/);
  });

  test("redirects user with empty web_permissions array to /Society/Admin/login", async ({
    page,
  }) => {
    await seedAdminSession(page, {
      userProfile: {
        user_id: 23,
        full_name: "Revoked Member",
        user_role: "COMMITTEE_MEMBER",
        is_admin_role: false,
        web_permissions: [],
      },
    });

    const dashboardPage = new SocietyDashboardOverviewPageObject(page);
    await dashboardPage.goto();

    await expect(page).toHaveURL(/\/Society\/Admin\/login/);
  });
});
