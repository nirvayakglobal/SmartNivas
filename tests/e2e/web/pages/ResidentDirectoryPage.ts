import { Page, Locator, expect } from "@playwright/test";

export class ResidentDirectoryPage {
  readonly page: Page;
  readonly addResidentButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.addResidentButton = page.getByRole("button", {
      name: /add resident/i,
    });
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/residents");
    await expect(this.page.locator("body")).not.toContainText(
      "Application Error"
    );
  }

  async switchTab(tabPattern: RegExp): Promise<void> {
    await this.page.getByRole("button", { name: tabPattern }).click();
  }
}
