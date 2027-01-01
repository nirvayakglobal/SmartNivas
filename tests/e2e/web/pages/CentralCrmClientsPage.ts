import { Page, Locator, expect } from "@playwright/test";

export class CentralCrmClientsPage {
  readonly page: Page;
  readonly onboardClientButton: Locator;
  readonly clientsCountLabel: Locator;
  readonly onboardModalCloseButton: Locator;
  readonly onboardModalCancelButton: Locator;
  readonly onboardModalSubmitButton: Locator;
  readonly onboardErrorBanner: Locator;
  readonly societyNameInput: Locator;
  readonly societyCodeInput: Locator;
  readonly areaInput: Locator;
  readonly pinCodeInput: Locator;
  readonly cityInput: Locator;
  readonly contactNameInput: Locator;
  readonly contactPhoneInput: Locator;
  readonly planSelect: Locator;
  readonly fixedFlatsInput: Locator;
  readonly billableFlatsInput: Locator;
  readonly onboardDocTypeSelect: Locator;
  readonly onboardDocTitleInput: Locator;
  readonly onboardDocFileInput: Locator;
  readonly docsModalCloseButton: Locator;
  readonly docsModalErrorBanner: Locator;
  readonly docsModalTypeSelect: Locator;
  readonly docsModalTitleInput: Locator;
  readonly docsModalFileInput: Locator;
  readonly entitlementsModalCloseButton: Locator;
  readonly entitlementsModalCancelButton: Locator;
  readonly entitlementsModalSubmitButton: Locator;
  readonly entitlementsErrorBanner: Locator;
  readonly entitlementsMaxGatesInput: Locator;
  readonly entitlementsMaxFlatsInput: Locator;
  readonly entitlementsPhotoRetentionInput: Locator;
  readonly entitlementsLicenseStatusSelect: Locator;
  readonly entitlementsExpiryDateInput: Locator;

  constructor(page: Page) {
    this.page = page;
    this.onboardClientButton = page.getByTestId("crm-onboard-client-btn");
    this.clientsCountLabel = page.getByTestId("crm-clients-count");
    this.onboardModalCloseButton = page.getByTestId("crm-onboard-close-btn");
    this.onboardModalCancelButton = page.getByTestId("crm-onboard-cancel-btn");
    this.onboardModalSubmitButton = page.getByTestId("crm-onboard-submit-btn");
    this.onboardErrorBanner = page.getByTestId("crm-onboard-error-banner");
    this.societyNameInput = page.getByTestId("crm-onboard-society-name-input");
    this.societyCodeInput = page.getByTestId("crm-onboard-society-code-input");
    this.areaInput = page.getByTestId("crm-onboard-area-input");
    this.pinCodeInput = page.getByTestId("crm-onboard-pincode-input");
    this.cityInput = page.getByTestId("crm-onboard-city-input");
    this.contactNameInput = page.getByTestId("crm-onboard-contact-name-input");
    this.contactPhoneInput = page.getByTestId("crm-onboard-contact-phone-input");
    this.planSelect = page.getByTestId("crm-onboard-plan-select");
    this.fixedFlatsInput = page.getByTestId("crm-onboard-fixed-flats-input");
    this.billableFlatsInput = page.getByTestId("crm-onboard-billable-flats-input");
    this.onboardDocTypeSelect = page.getByTestId("crm-onboard-doc-type-select");
    this.onboardDocTitleInput = page.getByTestId("crm-onboard-doc-title-input");
    this.onboardDocFileInput = page.getByTestId("crm-onboard-doc-file-input");
    this.docsModalCloseButton = page.getByTestId("crm-docs-modal-close-btn");
    this.docsModalErrorBanner = page.getByTestId("crm-docs-modal-error-banner");
    this.docsModalTypeSelect = page.getByTestId("crm-docs-modal-type-select");
    this.docsModalTitleInput = page.getByTestId("crm-docs-modal-title-input");
    this.docsModalFileInput = page.getByTestId("crm-docs-modal-file-input");
    this.entitlementsModalCloseButton = page.getByTestId("crm-entitlements-close-btn");
    this.entitlementsModalCancelButton = page.getByTestId("crm-entitlements-cancel-btn");
    this.entitlementsModalSubmitButton = page.getByTestId("crm-entitlements-submit-btn");
    this.entitlementsErrorBanner = page.getByTestId("crm-entitlements-error-banner");
    this.entitlementsMaxGatesInput = page.getByTestId("crm-entitlements-max-gates-input");
    this.entitlementsMaxFlatsInput = page.getByTestId("crm-entitlements-max-flats-input");
    this.entitlementsPhotoRetentionInput = page.getByTestId(
      "crm-entitlements-photo-retention-input"
    );
    this.entitlementsLicenseStatusSelect = page.getByTestId(
      "crm-entitlements-license-status-select"
    );
    this.entitlementsExpiryDateInput = page.getByTestId("crm-entitlements-expiry-date-input");
  }

  async goto(): Promise<void> {
    await this.page.goto("/CRM/clients");
    await expect(this.page.locator("body")).not.toContainText("Application Error");
  }

  async openOnboardModal(): Promise<void> {
    await this.onboardClientButton.click();
    await expect(this.societyNameInput).toBeVisible();
  }

  clientRow(societyId: number): Locator {
    return this.page.getByTestId(`crm-client-row-${societyId}`);
  }

  copyActivationLinkButton(societyId: number): Locator {
    return this.page.getByTestId(`crm-copy-activation-link-${societyId}`);
  }

  clientDocsButton(societyId: number): Locator {
    return this.page.getByTestId(`crm-client-docs-btn-${societyId}`);
  }

  clientEntitlementsButton(societyId: number): Locator {
    return this.page.getByTestId(`crm-client-entitlements-btn-${societyId}`);
  }

  stagedDocumentRow(index: number): Locator {
    return this.page.getByTestId(`crm-onboard-staged-doc-${index}`);
  }

  stagedDocumentRemoveButton(index: number): Locator {
    return this.page.getByTestId(`crm-onboard-doc-remove-btn-${index}`);
  }

  modalDocumentItem(documentId: number): Locator {
    return this.page.getByTestId(`crm-docs-modal-item-${documentId}`);
  }

  modalDocumentViewLink(documentId: number): Locator {
    return this.page.getByTestId(`crm-docs-modal-view-link-${documentId}`);
  }

  modalDocumentDeleteButton(documentId: number): Locator {
    return this.page.getByTestId(`crm-docs-modal-delete-btn-${documentId}`);
  }

  entitlementToggle(flagKey: string): Locator {
    return this.page.getByTestId(`crm-entitlement-toggle-${flagKey}`);
  }
}
