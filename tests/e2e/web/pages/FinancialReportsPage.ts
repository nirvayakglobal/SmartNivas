import { Locator, Page, expect } from "@playwright/test";

export type ReportTabId = "defaulters" | "collections" | "gst" | "ad_revenue";

export class FinancialReportsPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly errorBanner: Locator;
  readonly searchInput: Locator;
  readonly exportCsvButton: Locator;
  readonly asOfDateInput: Locator;
  readonly startDateInput: Locator;
  readonly endDateInput: Locator;
  readonly groupByDailyButton: Locator;
  readonly groupByMonthlyButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole("heading", {
      name: /Financial & Statutory Reports/i,
    });
    this.errorBanner = page.getByTestId("report-error-banner");
    this.searchInput = page.getByTestId("report-search-input");
    this.exportCsvButton = page.getByTestId("report-export-csv");
    this.asOfDateInput = page.getByTestId("report-as-of-date");
    this.startDateInput = page.getByTestId("report-start-date");
    this.endDateInput = page.getByTestId("report-end-date");
    this.groupByDailyButton = page.getByTestId("report-groupby-daily");
    this.groupByMonthlyButton = page.getByTestId("report-groupby-monthly");
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/reports");
    await expect(this.page.locator("body")).not.toContainText(
      "Application Error"
    );
  }

  tabButton(tabId: ReportTabId): Locator {
    return this.page.getByTestId(`report-tab-${tabId}`);
  }

  async selectTab(tabId: ReportTabId): Promise<void> {
    await this.tabButton(tabId).click();
  }

  async selectReportTab(
    tabName: "Defaulters" | "Collections" | "Tax & GST" | "Ad Revenue"
  ): Promise<void> {
    const map: Record<string, ReportTabId> = {
      Defaulters: "defaulters",
      Collections: "collections",
      "Tax & GST": "gst",
      "Ad Revenue": "ad_revenue",
    };
    await this.selectTab(map[tabName]);
  }
}
