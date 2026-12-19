import { Page, Locator, expect } from "@playwright/test";

export class SocietyAdvertisementPage {
  readonly page: Page;
  readonly addAdvertisementButton: Locator;
  readonly searchInput: Locator;

  constructor(page: Page) {
    this.page = page;
    this.addAdvertisementButton = page.getByRole("button", {
      name: /add advertisement/i,
    });
    this.searchInput = page.getByPlaceholder(
      "Search advertiser, title, email..."
    );
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/ads");
    await expect(this.page.locator("body")).not.toContainText(
      "Application Error"
    );
  }

  async filterByStatusTab(
    tabLabel: "All Ads" | "Active" | "Scheduled" | "Paused" | "Expired"
  ): Promise<void> {
    await this.page
      .getByRole("button", { name: new RegExp(`^${tabLabel}$`, "i") })
      .click();
  }

  async searchAdvertisements(query: string): Promise<void> {
    await this.searchInput.fill(query);
  }

  async openCreateModal(): Promise<void> {
    await this.addAdvertisementButton.click();
  }

  async fillAndSubmitAdvertisementForm(formValues: {
    advertiserName: string;
    adTitle: string;
    adDescription: string;
    contactEmail: string;
    contactPhone: string;
    ctaLabel: string;
    targetUrl: string;
    earningAmountInr: string;
    paymentStatus: "PENDING" | "RECEIVED" | "PARTIAL";
    receivedAmountInr?: string;
    paymentReference?: string;
    paymentReceivedDate?: string;
    startDate: string;
    endDate: string;
  }): Promise<void> {
    const modalForm = this.page.locator("form").last();
    await modalForm
      .getByPlaceholder("e.g., FreshMart Superstore")
      .fill(formValues.advertiserName);
    await modalForm
      .getByPlaceholder("e.g., 20% Off Weekend Grocery Delivery")
      .fill(formValues.adTitle);
    await modalForm
      .getByPlaceholder(
        "Full offer details shown when residents tap the ad in the mobile app..."
      )
      .fill(formValues.adDescription);
    await modalForm
      .getByPlaceholder("sponsor@example.com")
      .fill(formValues.contactEmail);
    await modalForm
      .getByPlaceholder("+91 98765 43210")
      .fill(formValues.contactPhone);
    await modalForm.getByPlaceholder("Learn More").fill(formValues.ctaLabel);
    await modalForm
      .getByPlaceholder("https://example.com/offer")
      .fill(formValues.targetUrl);
    await modalForm.getByPlaceholder("5000").fill(formValues.earningAmountInr);

    await modalForm.getByRole("combobox").first().selectOption(formValues.paymentStatus);

    if (
      formValues.paymentStatus === "PARTIAL" &&
      formValues.receivedAmountInr
    ) {
      await modalForm
        .getByPlaceholder("2000")
        .fill(formValues.receivedAmountInr);
    }

    if (formValues.paymentStatus !== "PENDING" && formValues.paymentReference) {
      await modalForm
        .getByPlaceholder("UTR / Cheque / Receipt No.")
        .fill(formValues.paymentReference);
    }

    const dateInputs = modalForm.locator('input[type="date"]');
    if (formValues.paymentStatus !== "PENDING") {
      await dateInputs
        .nth(0)
        .fill(formValues.paymentReceivedDate || formValues.startDate);
      await dateInputs.nth(1).fill(formValues.startDate);
      await dateInputs.nth(2).fill(formValues.endDate);
    } else {
      await dateInputs.nth(0).fill(formValues.startDate);
      await dateInputs.nth(1).fill(formValues.endDate);
    }

    await modalForm
      .getByRole("button", { name: /publish advertisement|save changes/i })
      .click();
  }
}
