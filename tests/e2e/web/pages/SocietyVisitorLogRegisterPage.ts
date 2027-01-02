import { Locator, Page } from "@playwright/test";

export class SocietyVisitorLogRegisterPageObject {
  readonly page: Page;
  readonly rootContainer: Locator;
  readonly heroBanner: Locator;
  readonly feedbackBanner: Locator;
  readonly feedbackDismissButton: Locator;
  readonly kpiTotalCard: Locator;
  readonly kpiOnCampusCard: Locator;
  readonly kpiCheckedOutCard: Locator;
  readonly kpiDeliveriesCard: Locator;
  readonly searchInput: Locator;
  readonly statusPillAll: Locator;
  readonly statusPillOnCampus: Locator;
  readonly statusPillCheckedOut: Locator;
  readonly categorySelect: Locator;
  readonly entriesCountBadge: Locator;
  readonly refreshButton: Locator;
  readonly table: Locator;
  readonly loadingStateRow: Locator;
  readonly emptyStateRow: Locator;

  constructor(page: Page) {
    this.page = page;
    this.rootContainer = page.getByTestId("visitor-log-register-page");
    this.heroBanner = page.getByTestId("visitor-log-hero-banner");
    this.feedbackBanner = page.getByTestId("visitor-log-feedback-banner");
    this.feedbackDismissButton = page.getByTestId(
      "visitor-log-feedback-dismiss-btn"
    );
    this.kpiTotalCard = page.getByTestId("visitor-log-kpi-total");
    this.kpiOnCampusCard = page.getByTestId("visitor-log-kpi-on-campus");
    this.kpiCheckedOutCard = page.getByTestId("visitor-log-kpi-checked-out");
    this.kpiDeliveriesCard = page.getByTestId("visitor-log-kpi-deliveries");
    this.searchInput = page.getByTestId("visitor-log-search-input");
    this.statusPillAll = page.getByTestId("visitor-log-status-pill-all");
    this.statusPillOnCampus = page.getByTestId(
      "visitor-log-status-pill-on_campus"
    );
    this.statusPillCheckedOut = page.getByTestId(
      "visitor-log-status-pill-checked_out"
    );
    this.categorySelect = page.getByTestId("visitor-log-category-select");
    this.entriesCountBadge = page.getByTestId("visitor-log-entries-count");
    this.refreshButton = page.getByTestId("visitor-log-refresh-btn");
    this.table = page.getByTestId("visitor-log-table");
    this.loadingStateRow = page.getByTestId("visitor-log-loading-state");
    this.emptyStateRow = page.getByTestId("visitor-log-empty-state");
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/visitor-logs");
  }

  getRow(visitLogId: number): Locator {
    return this.page.getByTestId(`visitor-log-row-${visitLogId}`);
  }

  getStatusBadge(visitLogId: number): Locator {
    return this.page.getByTestId(`visitor-log-status-badge-${visitLogId}`);
  }

  getCheckoutButton(visitLogId: number): Locator {
    return this.page.getByTestId(`visitor-log-checkout-btn-${visitLogId}`);
  }

  getAllRows(): Locator {
    return this.table.locator("tbody tr[data-testid^='visitor-log-row-']");
  }
}
