import { Locator, Page } from "../../../e2e/node_modules/@playwright/test";

export class CentralWingAndFlatProvisionerPageObject {
  readonly page: Page;
  readonly routePath = "/CRM/wing-provisioner";

  // Header & Society Selector
  readonly societySelect: Locator;
  readonly refreshTopologyButton: Locator;
  readonly projectedRateInput: Locator;

  // Feedback Banners
  readonly feedbackBanner: Locator;
  readonly errorBanner: Locator;

  // Bulk Provisioner Form
  readonly bulkForm: Locator;
  readonly numberingStyleSelect: Locator;
  readonly includeWingPrefixCheckbox: Locator;
  readonly startingSequenceInput: Locator;
  readonly addWingButton: Locator;
  readonly bulkSubmitButton: Locator;

  // Controls Bar
  readonly searchInput: Locator;
  readonly filterWingAllButton: Locator;
  readonly viewMatrixButton: Locator;
  readonly viewTableButton: Locator;
  readonly addSingleUnitButton: Locator;

  // Matrix & Table States
  readonly loadingState: Locator;
  readonly emptyMatrixState: Locator;
  readonly unitsTable: Locator;
  readonly emptyTableState: Locator;

  // Add Single Flat Modal
  readonly addFlatModal: Locator;
  readonly addFlatForm: Locator;
  readonly addModalCloseButton: Locator;
  readonly addModalError: Locator;
  readonly addWingInput: Locator;
  readonly addFloorInput: Locator;
  readonly addFlatNumberInput: Locator;
  readonly addFlatTypeSelect: Locator;
  readonly addAreaInput: Locator;
  readonly addModalCancelButton: Locator;
  readonly addModalSubmitButton: Locator;

  // Edit Flat Modal
  readonly editFlatModal: Locator;
  readonly editFlatForm: Locator;
  readonly editModalCloseButton: Locator;
  readonly editModalError: Locator;
  readonly editFlatNumberInput: Locator;
  readonly editFloorInput: Locator;
  readonly editFlatTypeSelect: Locator;
  readonly editAreaInput: Locator;
  readonly editModalCancelButton: Locator;
  readonly editModalSubmitButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.societySelect = page.getByTestId("provisioner-society-select");
    this.refreshTopologyButton = page.getByTestId("provisioner-refresh-topology-btn");
    this.projectedRateInput = page.getByTestId("provisioner-projected-rate-input");

    this.feedbackBanner = page.getByTestId("provisioner-feedback-banner");
    this.errorBanner = page.getByTestId("provisioner-error-banner");

    this.bulkForm = page.getByTestId("provisioner-bulk-form");
    this.numberingStyleSelect = page.getByTestId("provisioner-numbering-style-select");
    this.includeWingPrefixCheckbox = page.getByTestId("provisioner-include-wing-prefix-checkbox");
    this.startingSequenceInput = page.getByTestId("provisioner-starting-sequence-input");
    this.addWingButton = page.getByTestId("provisioner-add-wing-btn");
    this.bulkSubmitButton = page.getByTestId("provisioner-bulk-submit-btn");

    this.searchInput = page.getByTestId("provisioner-search-input");
    this.filterWingAllButton = page.getByTestId("provisioner-filter-wing-all");
    this.viewMatrixButton = page.getByTestId("provisioner-view-matrix-btn");
    this.viewTableButton = page.getByTestId("provisioner-view-table-btn");
    this.addSingleUnitButton = page.getByTestId("provisioner-add-single-unit-btn");

    this.loadingState = page.getByTestId("provisioner-loading-state");
    this.emptyMatrixState = page.getByTestId("provisioner-empty-matrix-state");
    this.unitsTable = page.getByTestId("provisioner-units-table");
    this.emptyTableState = page.getByTestId("provisioner-empty-table-state");

    this.addFlatModal = page.getByTestId("provisioner-add-flat-modal");
    this.addFlatForm = page.getByTestId("provisioner-add-flat-form");
    this.addModalCloseButton = page.getByTestId("provisioner-add-modal-close-btn");
    this.addModalError = page.getByTestId("provisioner-add-modal-error");
    this.addWingInput = page.getByTestId("provisioner-add-wing-input");
    this.addFloorInput = page.getByTestId("provisioner-add-floor-input");
    this.addFlatNumberInput = page.getByTestId("provisioner-add-flat-number-input");
    this.addFlatTypeSelect = page.getByTestId("provisioner-add-flat-type-select");
    this.addAreaInput = page.getByTestId("provisioner-add-area-input");
    this.addModalCancelButton = page.getByTestId("provisioner-add-modal-cancel-btn");
    this.addModalSubmitButton = page.getByTestId("provisioner-add-modal-submit-btn");

    this.editFlatModal = page.getByTestId("provisioner-edit-flat-modal");
    this.editFlatForm = page.getByTestId("provisioner-edit-flat-form");
    this.editModalCloseButton = page.getByTestId("provisioner-edit-modal-close-btn");
    this.editModalError = page.getByTestId("provisioner-edit-modal-error");
    this.editFlatNumberInput = page.getByTestId("provisioner-edit-flat-number-input");
    this.editFloorInput = page.getByTestId("provisioner-edit-floor-input");
    this.editFlatTypeSelect = page.getByTestId("provisioner-edit-flat-type-select");
    this.editAreaInput = page.getByTestId("provisioner-edit-area-input");
    this.editModalCancelButton = page.getByTestId("provisioner-edit-modal-cancel-btn");
    this.editModalSubmitButton = page.getByTestId("provisioner-edit-modal-submit-btn");
  }

  wingConfigCard(index: number): Locator {
    return this.page.getByTestId(`provisioner-wing-config-${index}`);
  }

  wingNameInput(index: number): Locator {
    return this.page.getByTestId(`provisioner-wing-name-input-${index}`);
  }

  wingStartFloorInput(index: number): Locator {
    return this.page.getByTestId(`provisioner-wing-start-floor-input-${index}`);
  }

  wingEndFloorInput(index: number): Locator {
    return this.page.getByTestId(`provisioner-wing-end-floor-input-${index}`);
  }

  wingFlatsPerFloorInput(index: number): Locator {
    return this.page.getByTestId(`provisioner-wing-flats-per-floor-input-${index}`);
  }

  removeWingButton(index: number): Locator {
    return this.page.getByTestId(`provisioner-remove-wing-btn-${index}`);
  }

  customizeFloorsButton(index: number): Locator {
    return this.page.getByTestId(`provisioner-customize-floors-btn-${index}`);
  }

  floorOverrideInput(wingIndex: number, floorNumber: number): Locator {
    return this.page.getByTestId(`provisioner-floor-override-input-${wingIndex}-${floorNumber}`);
  }

  filterWingButton(wingName: string): Locator {
    return this.page.getByTestId(`provisioner-filter-wing-${wingName}`);
  }

  wingAddUnitButton(wingName: string): Locator {
    return this.page.getByTestId(`provisioner-wing-add-unit-btn-${wingName}`);
  }

  matrixFlatCard(flatId: number): Locator {
    return this.page.getByTestId(`provisioner-matrix-flat-card-${flatId}`);
  }

  matrixEditFlatButton(flatId: number): Locator {
    return this.page.getByTestId(`provisioner-matrix-edit-flat-btn-${flatId}`);
  }

  matrixDeleteFlatButton(flatId: number): Locator {
    return this.page.getByTestId(`provisioner-matrix-delete-flat-btn-${flatId}`);
  }

  floorQuickAddButton(wingName: string, floorNumber: number): Locator {
    return this.page.getByTestId(`provisioner-floor-quick-add-btn-${wingName}-${floorNumber}`);
  }

  tableAreaInput(flatId: number): Locator {
    return this.page.getByTestId(`provisioner-table-area-input-${flatId}`);
  }

  tableAreaSaveButton(flatId: number): Locator {
    return this.page.getByTestId(`provisioner-table-area-save-btn-${flatId}`);
  }

  tableEditFlatButton(flatId: number): Locator {
    return this.page.getByTestId(`provisioner-table-edit-flat-btn-${flatId}`);
  }

  tableDeleteFlatButton(flatId: number): Locator {
    return this.page.getByTestId(`provisioner-table-delete-flat-btn-${flatId}`);
  }
}
