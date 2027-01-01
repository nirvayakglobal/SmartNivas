import { expect, Locator, Page } from "@playwright/test";

export class UnifiedPortalLoginPageObject {
  readonly page: Page;
  readonly identifierInput: Locator;
  readonly passwordInput: Locator;
  readonly passwordToggleButton: Locator;
  readonly submitButton: Locator;
  readonly errorBanner: Locator;
  readonly portalHeading: Locator;
  readonly portalSubtitle: Locator;
  readonly loginForm: Locator;
  readonly privacyPolicyLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.identifierInput = page.getByTestId("login-identifier-input");
    this.passwordInput = page.getByTestId("login-password-input");
    this.passwordToggleButton = page.getByTestId("login-password-toggle");
    this.submitButton = page.getByTestId("login-submit-btn");
    this.errorBanner = page.getByTestId("login-error-banner");
    this.portalHeading = page.getByTestId("login-portal-title");
    this.portalSubtitle = page.getByTestId("login-portal-subtitle");
    this.loginForm = page.getByTestId("login-form");
    this.privacyPolicyLink = page.getByTestId("login-privacy-policy-link");
  }

  async gotoRoute(routePath: string): Promise<void> {
    await this.page.goto(routePath, { waitUntil: "domcontentloaded" });
    await expect(this.identifierInput).toBeVisible();
    await expect(this.passwordInput).toBeVisible();
    await expect(this.submitButton).toBeVisible();
  }

  async fillCredentials(identifier: string, password: string): Promise<void> {
    await this.identifierInput.fill(identifier);
    await this.passwordInput.fill(password);
  }

  async submitLogin(): Promise<void> {
    await this.submitButton.click();
  }

  async loginWith(identifier: string, password: string): Promise<void> {
    await this.fillCredentials(identifier, password);
    await this.submitLogin();
  }

  async expectErrorBanner(expectedTextOrPattern: string | RegExp): Promise<void> {
    await expect(this.errorBanner).toBeVisible();
    await expect(this.errorBanner).toContainText(expectedTextOrPattern);
  }
}
