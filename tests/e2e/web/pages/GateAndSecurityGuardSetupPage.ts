import { expect, Locator, Page } from "../../../e2e/node_modules/@playwright/test";

export class GateAndSecurityGuardSetupPageObject {
  readonly page: Page;

  // Society Code Banner
  readonly societyCodeValue: Locator;
  readonly copySocietyCodeButton: Locator;
  readonly regenerateSocietyCodeButton: Locator;

  // KPI Cards
  readonly kpiGatesCount: Locator;
  readonly kpiTotalGuardsCard: Locator;
  readonly kpiActiveGuardsCard: Locator;
  readonly kpiPreviousGuardsCard: Locator;

  // Gates Section
  readonly addGateNameInput: Locator;
  readonly addGateSubmitButton: Locator;
  readonly gateFeedbackBanner: Locator;
  readonly gateErrorBanner: Locator;

  // Create Guard Section
  readonly createGuardNameInput: Locator;
  readonly createGuardPhoneInput: Locator;
  readonly createGuardPinInput: Locator;
  readonly createGuardGeneratePinButton: Locator;
  readonly createGuardPinToggleButton: Locator;
  readonly createGuardSubmitButton: Locator;
  readonly guardFeedbackBanner: Locator;
  readonly guardErrorBanner: Locator;

  // Guard Roster
  readonly guardRosterSearchInput: Locator;
  readonly guardFilterAllButton: Locator;
  readonly guardFilterActiveButton: Locator;
  readonly guardFilterInactiveButton: Locator;

  // Edit Guard Modal
  readonly editGuardModal: Locator;
  readonly editGuardCloseButton: Locator;
  readonly editGuardErrorBanner: Locator;
  readonly editGuardNameInput: Locator;
  readonly editGuardPhoneInput: Locator;
  readonly editGuardPinInput: Locator;
  readonly editGuardPinToggleButton: Locator;
  readonly editGuardCancelButton: Locator;
  readonly editGuardSaveButton: Locator;

  // Geofence Section
  readonly geofenceRefreshStatusButton: Locator;
  readonly geofenceFeedbackBanner: Locator;
  readonly geofenceErrorBanner: Locator;
  readonly geofenceTrackingCheckbox: Locator;
  readonly geofenceLatitudeInput: Locator;
  readonly geofenceLongitudeInput: Locator;
  readonly geofenceRadiusInput: Locator;
  readonly geofenceUseGpsButton: Locator;
  readonly geofencePreviewMapLink: Locator;
  readonly geofenceSaveButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.societyCodeValue = page.getByTestId("society-code-value");
    this.copySocietyCodeButton = page.getByTestId("copy-society-code-btn");
    this.regenerateSocietyCodeButton = page.getByTestId("regenerate-society-code-btn");

    this.kpiGatesCount = page.getByTestId("kpi-gates-count");
    this.kpiTotalGuardsCard = page.getByTestId("kpi-total-guards-card");
    this.kpiActiveGuardsCard = page.getByTestId("kpi-active-guards-card");
    this.kpiPreviousGuardsCard = page.getByTestId("kpi-previous-guards-card");

    this.addGateNameInput = page.getByTestId("add-gate-name-input");
    this.addGateSubmitButton = page.getByTestId("add-gate-submit-btn");
    this.gateFeedbackBanner = page.getByTestId("gate-feedback-banner");
    this.gateErrorBanner = page.getByTestId("gate-error-banner");

    this.createGuardNameInput = page.getByTestId("create-guard-name-input");
    this.createGuardPhoneInput = page.getByTestId("create-guard-phone-input");
    this.createGuardPinInput = page.getByTestId("create-guard-pin-input");
    this.createGuardGeneratePinButton = page.getByTestId("create-guard-generate-pin-btn");
    this.createGuardPinToggleButton = page.getByTestId("create-guard-pin-toggle-btn");
    this.createGuardSubmitButton = page.getByTestId("create-guard-submit-btn");
    this.guardFeedbackBanner = page.getByTestId("guard-feedback-banner");
    this.guardErrorBanner = page.getByTestId("guard-error-banner");

    this.guardRosterSearchInput = page.getByTestId("guard-roster-search-input");
    this.guardFilterAllButton = page.getByTestId("guard-filter-all-btn");
    this.guardFilterActiveButton = page.getByTestId("guard-filter-active-btn");
    this.guardFilterInactiveButton = page.getByTestId("guard-filter-inactive-btn");

    this.editGuardModal = page.getByTestId("edit-guard-modal");
    this.editGuardCloseButton = page.getByTestId("edit-guard-close-btn");
    this.editGuardErrorBanner = page.getByTestId("edit-guard-error-banner");
    this.editGuardNameInput = page.getByTestId("edit-guard-name-input");
    this.editGuardPhoneInput = page.getByTestId("edit-guard-phone-input");
    this.editGuardPinInput = page.getByTestId("edit-guard-pin-input");
    this.editGuardPinToggleButton = page.getByTestId("edit-guard-pin-toggle-btn");
    this.editGuardCancelButton = page.getByTestId("edit-guard-cancel-btn");
    this.editGuardSaveButton = page.getByTestId("edit-guard-save-btn");

    this.geofenceRefreshStatusButton = page.getByTestId("geofence-refresh-status-btn");
    this.geofenceFeedbackBanner = page.getByTestId("geofence-feedback-banner");
    this.geofenceErrorBanner = page.getByTestId("geofence-error-banner");
    this.geofenceTrackingCheckbox = page.getByTestId("geofence-tracking-checkbox");
    this.geofenceLatitudeInput = page.getByTestId("geofence-latitude-input");
    this.geofenceLongitudeInput = page.getByTestId("geofence-longitude-input");
    this.geofenceRadiusInput = page.getByTestId("geofence-radius-input");
    this.geofenceUseGpsButton = page.getByTestId("geofence-use-gps-btn");
    this.geofencePreviewMapLink = page.getByTestId("geofence-preview-map-link");
    this.geofenceSaveButton = page.getByTestId("geofence-save-btn");
  }

  gateItem(gateId: number): Locator {
    return this.page.getByTestId(`gate-item-${gateId}`);
  }

  guardRow(userId: number): Locator {
    return this.page.getByTestId(`guard-row-${userId}`);
  }

  editGuardButton(userId: number): Locator {
    return this.page.getByTestId(`edit-guard-btn-${userId}`);
  }

  toggleGuardStatusButton(userId: number): Locator {
    return this.page.getByTestId(`toggle-guard-status-btn-${userId}`);
  }

  geofenceGuardRow(guardUserId: number): Locator {
    return this.page.getByTestId(`geofence-guard-row-${guardUserId}`);
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/gates", { waitUntil: "domcontentloaded" });
    await expect(this.addGateNameInput).toBeVisible();
    await expect(this.createGuardNameInput).toBeVisible();
    await expect(this.geofenceSaveButton).toBeVisible();
  }
}
