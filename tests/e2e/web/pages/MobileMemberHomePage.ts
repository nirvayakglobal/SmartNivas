import { Page, expect } from "@playwright/test";

export class MobileMemberHomePage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async navigateToTab(
    tabName: "Home" | "Bills" | "Helpdesk" | "Community" | "Staff"
  ): Promise<void> {
    await this.page.getByText(tabName, { exact: true }).last().click();
  }

  async assertSponsoredPartnersVisible(): Promise<void> {
    await expect(
      this.page.getByText("SOCIETY PARTNERS & OFFERS")
    ).toBeVisible({ timeout: 15_000 });
  }
}
