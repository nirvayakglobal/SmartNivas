import { expect, Locator, Page } from "@playwright/test";

export class SocietyAdminBootstrapActivationPageObject {
  readonly page: Page;
  readonly pageHeading: Locator;
  readonly activationForm: Locator;
  readonly contextCard: Locator;
  readonly contextSocietyName: Locator;
  readonly contextSocietyCode: Locator;
  readonly contextFlatSync: Locator;
  readonly errorBanner: Locator;
  readonly tokenInput: Locator;
  readonly tokenAutofillBadge: Locator;
  readonly mobileInput: Locator;
  readonly fullNameInput: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly submitButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.pageHeading = page.getByTestId("activate-page-heading");
    this.activationForm = page.getByTestId("activate-form");
    this.contextCard = page.getByTestId("activate-context-card");
    this.contextSocietyName = page.getByTestId("activate-context-society-name");
    this.contextSocietyCode = page.getByTestId("activate-context-society-code");
    this.contextFlatSync = page.getByTestId("activate-context-flat-sync");
    this.errorBanner = page.getByTestId("activate-error-banner");
    this.tokenInput = page.getByTestId("activate-token-input");
    this.tokenAutofillBadge = page.getByTestId("activate-token-autofill-badge");
    this.mobileInput = page.getByTestId("activate-mobile-input");
    this.fullNameInput = page.getByTestId("activate-fullname-input");
    this.passwordInput = page.getByTestId("activate-password-input");
    this.confirmPasswordInput = page.getByTestId("activate-confirm-password-input");
    this.submitButton = page.getByTestId("activate-submit-btn");
  }

  async goto(tokenQuery?: string): Promise<void> {
    const targetUrl =
      tokenQuery !== undefined
        ? `/Society/Admin/activate?token=${tokenQuery}`
        : "/Society/Admin/activate";
    await this.page.goto(targetUrl, { waitUntil: "domcontentloaded" });
    await expect(this.pageHeading).toBeVisible();
    await expect(this.tokenInput).toBeVisible();
    await expect(this.submitButton).toBeVisible();
  }

  async fillActivationForm(params: {
    token?: string;
    fullName?: string;
    password: string;
    confirmPassword: string;
  }): Promise<void> {
    if (params.token !== undefined && (await this.tokenInput.isEnabled())) {
      await this.tokenInput.fill(params.token);
    }
    if (params.fullName !== undefined) {
      await this.fullNameInput.fill(params.fullName);
    }
    await this.passwordInput.fill(params.password);
    await this.confirmPasswordInput.fill(params.confirmPassword);
  }

  async submit(): Promise<void> {
    await this.submitButton.click();
  }

  async expectErrorBanner(expectedTextOrPattern: string | RegExp): Promise<void> {
    await expect(this.errorBanner).toBeVisible();
    await expect(this.errorBanner).toContainText(expectedTextOrPattern);
  }
}
