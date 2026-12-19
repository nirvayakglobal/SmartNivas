import { Page, expect } from "@playwright/test";

export class FinancialReportsPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/reports");
    await expect(this.page.locator("body")).not.toContainText(
      "Application Error"
    );
  }

  async selectReportTab(
    tabName: "Defaulters" | "Collections" | "Tax & GST" | "Ad Revenue"
  ): Promise<void> {
    await this.page
      .getByRole("button", { name: new RegExp(tabName, "i") })
      .click();
  }
}
