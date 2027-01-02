import { Page, Locator, expect } from "@playwright/test";

export class ResidentDirectoryPage {
  readonly page: Page;
  readonly setupWingsButton: Locator;
  readonly addFlatButton: Locator;
  readonly transferButton: Locator;
  readonly importCsvButton: Locator;
  readonly exportCsvButton: Locator;
  readonly addResidentButton: Locator;
  readonly tabWingsAndFlats: Locator;
  readonly tabMembers: Locator;
  readonly tabApprovals: Locator;
  readonly feedbackAlert: Locator;
  readonly errorAlert: Locator;

  constructor(page: Page) {
    this.page = page;
    this.setupWingsButton = page.getByTestId("residents-setup-wings-btn");
    this.addFlatButton = page.getByTestId("residents-add-flat-btn");
    this.transferButton = page.getByTestId("residents-transfer-btn");
    this.importCsvButton = page.getByTestId("residents-import-csv-btn");
    this.exportCsvButton = page.getByTestId("residents-export-csv-btn");
    this.addResidentButton = page.getByTestId("residents-add-resident-btn");
    this.tabWingsAndFlats = page.getByTestId("residents-tab-wings-and-flats");
    this.tabMembers = page.getByTestId("residents-tab-members");
    this.tabApprovals = page.getByTestId("residents-tab-approvals");
    this.feedbackAlert = page.getByTestId("residents-feedback-alert");
    this.errorAlert = page.getByTestId("residents-error-alert");
  }

  async goto(tab?: "WINGS_AND_FLATS" | "MEMBERS_PER_FLAT" | "MOBILE_APP_APPROVAL"): Promise<void> {
    const targetUrl = tab
      ? `/Society/Admin/residents?tab=${tab}`
      : "/Society/Admin/residents";
    await this.page.goto(targetUrl);
    await expect(this.page.locator("body")).not.toContainText("Application Error");
  }

  async switchTab(tabTestId: "residents-tab-wings-and-flats" | "residents-tab-members" | "residents-tab-approvals"): Promise<void> {
    await this.page.getByTestId(tabTestId).click();
  }
}
