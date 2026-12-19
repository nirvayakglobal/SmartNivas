import { Page, expect } from "@playwright/test";

export class CentralCrmClientsPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async goto(): Promise<void> {
    await this.page.goto("/CRM/clients");
    await expect(this.page.locator("body")).not.toContainText(
      "Application Error"
    );
  }

  async openOnboardModal(): Promise<void> {
    await this.page
      .getByRole("button", { name: /onboard new society/i })
      .click();
  }
}
