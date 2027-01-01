import { Locator, Page } from "@playwright/test";

export class SocietyDashboardOverviewPageObject {
  readonly page: Page;
  readonly rootContainer: Locator;
  readonly heroBanner: Locator;
  readonly societyNameHeading: Locator;
  readonly unitsBadge: Locator;
  readonly societySubtitle: Locator;
  readonly kpiGrid: Locator;
  readonly apartmentsKpiCard: Locator;
  readonly residentsKpiCard: Locator;
  readonly collectionsKpiCard: Locator;
  readonly societySpendKpiCard: Locator;
  readonly liveVisitorsKpiCard: Locator;
  readonly pendingActionsKpiCard: Locator;
  readonly quickActionsBar: Locator;
  readonly generateInvoicesLink: Locator;
  readonly recordExpenseLink: Locator;
  readonly kycApprovalsLink: Locator;
  readonly kycBadge: Locator;
  readonly netBalancePill: Locator;
  readonly netBalanceValue: Locator;
  readonly fullLedgerLink: Locator;
  readonly maintenanceCard: Locator;
  readonly maintenanceViewAllLink: Locator;
  readonly maintenanceOverdueList: Locator;
  readonly maintenanceOverdueEmpty: Locator;
  readonly maintenanceBillingCenterLink: Locator;
  readonly expensesCard: Locator;
  readonly expensesViewAllLink: Locator;
  readonly expensesCategoriesList: Locator;
  readonly expensesCategoriesEmpty: Locator;
  readonly expensesVouchersLink: Locator;
  readonly pendingApprovalsBanner: Locator;
  readonly pendingApprovalsReviewLink: Locator;
  readonly visitorFeedCard: Locator;
  readonly visitorFeedFullRegisterLink: Locator;
  readonly visitorFeedList: Locator;
  readonly visitorFeedEmpty: Locator;
  readonly visitorFeedTabletLogsLink: Locator;
  readonly metricsErrorAlert: Locator;
  readonly metricsLoadingIndicator: Locator;
  readonly helpdeskCard: Locator;
  readonly helpdeskPortalLink: Locator;
  readonly helpdeskTicketsList: Locator;
  readonly helpdeskTicketsEmpty: Locator;
  readonly helpdeskResolutionCenterLink: Locator;
  readonly managementHubCard: Locator;
  readonly hubWingsFlatsLink: Locator;
  readonly hubDailyStaffLink: Locator;
  readonly hubSecurityGatesLink: Locator;
  readonly hubFinancialReportsLink: Locator;
  readonly activeCircularsCard: Locator;
  readonly circularsNoticesLink: Locator;
  readonly circularsList: Locator;
  readonly circularsEmpty: Locator;

  constructor(page: Page) {
    this.page = page;
    this.rootContainer = page.getByTestId("society-dashboard-overview-page");
    this.heroBanner = page.getByTestId("dashboard-hero-banner");
    this.societyNameHeading = page.getByTestId("dashboard-society-name");
    this.unitsBadge = page.getByTestId("dashboard-units-badge");
    this.societySubtitle = page.getByTestId("dashboard-society-subtitle");
    this.kpiGrid = page.getByTestId("dashboard-kpi-grid");
    this.apartmentsKpiCard = page.getByTestId("kpi-card-apartments");
    this.residentsKpiCard = page.getByTestId("kpi-card-residents");
    this.collectionsKpiCard = page.getByTestId("kpi-card-collections");
    this.societySpendKpiCard = page.getByTestId("kpi-card-society-spend");
    this.liveVisitorsKpiCard = page.getByTestId("kpi-card-live-visitors");
    this.pendingActionsKpiCard = page.getByTestId("kpi-card-pending-actions");
    this.quickActionsBar = page.getByTestId("dashboard-quick-actions-bar");
    this.generateInvoicesLink = page.getByTestId("quick-action-generate-invoices");
    this.recordExpenseLink = page.getByTestId("quick-action-record-expense");
    this.kycApprovalsLink = page.getByTestId("quick-action-kyc-approvals");
    this.kycBadge = page.getByTestId("quick-action-kyc-badge");
    this.netBalancePill = page.getByTestId("dashboard-net-balance-pill");
    this.netBalanceValue = page.getByTestId("dashboard-net-balance-value");
    this.fullLedgerLink = page.getByTestId("financial-full-ledger-link");
    this.maintenanceCard = page.getByTestId("dashboard-maintenance-card");
    this.maintenanceViewAllLink = page.getByTestId("maintenance-view-all-link");
    this.maintenanceOverdueList = page.getByTestId("maintenance-overdue-list");
    this.maintenanceOverdueEmpty = page.getByTestId("maintenance-overdue-empty");
    this.maintenanceBillingCenterLink = page.getByTestId(
      "maintenance-billing-center-link"
    );
    this.expensesCard = page.getByTestId("dashboard-expenses-card");
    this.expensesViewAllLink = page.getByTestId("expenses-view-all-link");
    this.expensesCategoriesList = page.getByTestId("expenses-categories-list");
    this.expensesCategoriesEmpty = page.getByTestId("expenses-categories-empty");
    this.expensesVouchersLink = page.getByTestId("expenses-vouchers-link");
    this.pendingApprovalsBanner = page.getByTestId(
      "dashboard-pending-approvals-banner"
    );
    this.pendingApprovalsReviewLink = page.getByTestId(
      "pending-approvals-review-link"
    );
    this.visitorFeedCard = page.getByTestId("dashboard-visitor-feed-card");
    this.visitorFeedFullRegisterLink = page.getByTestId(
      "visitor-feed-full-register-link"
    );
    this.visitorFeedList = page.getByTestId("visitor-feed-list");
    this.visitorFeedEmpty = page.getByTestId("visitor-feed-empty");
    this.visitorFeedTabletLogsLink = page.getByTestId(
      "visitor-feed-tablet-logs-link"
    );
    this.metricsErrorAlert = page.getByTestId("dashboard-metrics-error-alert");
    this.metricsLoadingIndicator = page.getByTestId("dashboard-metrics-loading");
    this.helpdeskCard = page.getByTestId("dashboard-helpdesk-card");
    this.helpdeskPortalLink = page.getByTestId("helpdesk-portal-link");
    this.helpdeskTicketsList = page.getByTestId("helpdesk-tickets-list");
    this.helpdeskTicketsEmpty = page.getByTestId("helpdesk-tickets-empty");
    this.helpdeskResolutionCenterLink = page.getByTestId(
      "helpdesk-resolution-center-link"
    );
    this.managementHubCard = page.getByTestId("dashboard-management-hub-card");
    this.hubWingsFlatsLink = page.getByTestId("hub-link-wings-flats");
    this.hubDailyStaffLink = page.getByTestId("hub-link-daily-staff");
    this.hubSecurityGatesLink = page.getByTestId("hub-link-security-gates");
    this.hubFinancialReportsLink = page.getByTestId(
      "hub-link-financial-reports"
    );
    this.activeCircularsCard = page.getByTestId(
      "dashboard-active-circulars-card"
    );
    this.circularsNoticesLink = page.getByTestId("circulars-notices-link");
    this.circularsList = page.getByTestId("circulars-list");
    this.circularsEmpty = page.getByTestId("circulars-empty");
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/dashboard");
  }

  overdueInvoiceRow(invoiceId: number): Locator {
    return this.page.getByTestId(`overdue-invoice-row-${invoiceId}`);
  }

  visitorRow(visitLogId: number): Locator {
    return this.page.getByTestId(`visitor-feed-row-${visitLogId}`);
  }

  helpdeskTicketRow(ticketId: number): Locator {
    return this.page.getByTestId(`helpdesk-ticket-row-${ticketId}`);
  }

  helpdeskTicketManageLink(ticketId: number): Locator {
    return this.page.getByTestId(`helpdesk-ticket-manage-link-${ticketId}`);
  }

  circularRow(noticeId: number): Locator {
    return this.page.getByTestId(`circular-row-${noticeId}`);
  }
}
