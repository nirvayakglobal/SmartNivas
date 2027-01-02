import { Locator, Page } from "@playwright/test";

export class ExpenseManagementAndAccountingPageObject {
  readonly page: Page;
  readonly rootContainer: Locator;

  // Status Alert
  readonly statusAlert: Locator;
  readonly statusAlertCloseButton: Locator;

  // KPI Cards
  readonly kpiGrossVouchersCard: Locator;
  readonly kpiTdsWithheldCard: Locator;
  readonly kpiNetPaidCard: Locator;
  readonly kpiVendorsAmcsCard: Locator;

  // Main Tabs & Primary Action
  readonly vouchersTab: Locator;
  readonly vendorsTab: Locator;
  readonly amcTab: Locator;
  readonly setupTab: Locator;
  readonly reportsTab: Locator;
  readonly recordVoucherButton: Locator;

  // Vouchers Tab Controls
  readonly voucherSearchInput: Locator;
  readonly voucherHeadFilter: Locator;
  readonly voucherVendorFilter: Locator;
  readonly vouchersTable: Locator;
  readonly vouchersEmpty: Locator;

  // Attachment Preview Modal
  readonly attachmentModal: Locator;
  readonly attachmentModalCloseButton: Locator;

  // Record Expense Voucher Modal
  readonly voucherModal: Locator;
  readonly voucherModalCloseButton: Locator;
  readonly voucherFormError: Locator;
  readonly voucherDateInput: Locator;
  readonly voucherExpenseHeadSelect: Locator;
  readonly voucherVendorSelect: Locator;
  readonly voucherAmcSelect: Locator;
  readonly voucherGrossAmountInput: Locator;
  readonly voucherTdsSelect: Locator;
  readonly voucherNetPayableDisplay: Locator;
  readonly voucherPaymentModeSelect: Locator;
  readonly voucherPaymentRefInput: Locator;
  readonly voucherBillNumberInput: Locator;
  readonly voucherAttachmentFileInput: Locator;
  readonly voucherRemarksTextarea: Locator;
  readonly voucherCancelButton: Locator;
  readonly voucherSubmitButton: Locator;

  // Vendors Tab Controls
  readonly vendorSearchInput: Locator;
  readonly vendorAddButton: Locator;
  readonly vendorsTable: Locator;
  readonly vendorsEmpty: Locator;
  readonly vendorModal: Locator;
  readonly vendorModalCloseButton: Locator;
  readonly vendorFormError: Locator;
  readonly vendorNameInput: Locator;
  readonly vendorTypeSelect: Locator;
  readonly vendorContactPersonInput: Locator;
  readonly vendorPhoneInput: Locator;
  readonly vendorEmailInput: Locator;
  readonly vendorTdsSelect: Locator;
  readonly vendorGstinInput: Locator;
  readonly vendorPanInput: Locator;
  readonly vendorBankNameInput: Locator;
  readonly vendorBankAccountInput: Locator;
  readonly vendorBankIfscInput: Locator;
  readonly vendorServiceDescInput: Locator;
  readonly vendorActiveCheckbox: Locator;
  readonly vendorCancelButton: Locator;
  readonly vendorSubmitButton: Locator;

  // AMC Tab Controls
  readonly amcAddButton: Locator;
  readonly amcEmpty: Locator;
  readonly amcCardsGrid: Locator;
  readonly amcModal: Locator;
  readonly amcModalCloseButton: Locator;
  readonly amcFormError: Locator;
  readonly amcTitleInput: Locator;
  readonly amcVendorSelect: Locator;
  readonly amcExpenseHeadSelect: Locator;
  readonly amcStartDateInput: Locator;
  readonly amcEndDateInput: Locator;
  readonly amcValueInput: Locator;
  readonly amcFrequencySelect: Locator;
  readonly amcNotesTextarea: Locator;
  readonly amcStatusSelect: Locator;
  readonly amcCancelButton: Locator;
  readonly amcSubmitButton: Locator;

  // Setup (Chart of Accounts & TDS) Tab Controls
  readonly setupExpenseHeadsSubTab: Locator;
  readonly setupTdsRatesSubTab: Locator;
  readonly setupAddHeadButton: Locator;
  readonly setupHeadsTable: Locator;
  readonly setupAddTdsButton: Locator;
  readonly setupTdsTable: Locator;

  // Head Modal
  readonly setupHeadModal: Locator;
  readonly setupHeadModalCloseButton: Locator;
  readonly setupHeadFormError: Locator;
  readonly setupHeadCategorySelect: Locator;
  readonly setupHeadNameInput: Locator;
  readonly setupHeadDescTextarea: Locator;
  readonly setupHeadCancelButton: Locator;
  readonly setupHeadSubmitButton: Locator;

  // TDS Modal
  readonly setupTdsModal: Locator;
  readonly setupTdsModalCloseButton: Locator;
  readonly setupTdsFormError: Locator;
  readonly setupTdsSectionInput: Locator;
  readonly setupTdsVendorTypeInput: Locator;
  readonly setupTdsPercentageInput: Locator;
  readonly setupTdsThresholdInput: Locator;
  readonly setupTdsCancelButton: Locator;
  readonly setupTdsSubmitButton: Locator;

  // Reports Tab Controls
  readonly reportsPnlSubTab: Locator;
  readonly reportsCashbookSubTab: Locator;
  readonly reportsVendorPayoutSubTab: Locator;
  readonly reportsStartDateInput: Locator;
  readonly reportsEndDateInput: Locator;
  readonly reportsPnlSection: Locator;
  readonly reportsCashbookSection: Locator;
  readonly reportsVendorPayoutSection: Locator;
  readonly reportsVendorSelect: Locator;

  constructor(page: Page) {
    this.page = page;
    this.rootContainer = page.getByTestId("accounts-payable-page");

    this.statusAlert = page.getByTestId("ap-status-alert");
    this.statusAlertCloseButton = page.getByTestId("ap-status-alert-close");

    this.kpiGrossVouchersCard = page.getByTestId("ap-kpi-gross-vouchers");
    this.kpiTdsWithheldCard = page.getByTestId("ap-kpi-tds-withheld");
    this.kpiNetPaidCard = page.getByTestId("ap-kpi-net-paid");
    this.kpiVendorsAmcsCard = page.getByTestId("ap-kpi-vendors-amcs");

    this.vouchersTab = page.getByTestId("ap-tab-vouchers");
    this.vendorsTab = page.getByTestId("ap-tab-vendors");
    this.amcTab = page.getByTestId("ap-tab-amc");
    this.setupTab = page.getByTestId("ap-tab-setup");
    this.reportsTab = page.getByTestId("ap-tab-reports");
    this.recordVoucherButton = page.getByTestId("ap-record-voucher-btn");

    this.voucherSearchInput = page.getByTestId("ap-voucher-search-input");
    this.voucherHeadFilter = page.getByTestId("ap-voucher-head-filter");
    this.voucherVendorFilter = page.getByTestId("ap-voucher-vendor-filter");
    this.vouchersTable = page.getByTestId("ap-vouchers-table");
    this.vouchersEmpty = page.getByTestId("ap-vouchers-empty");

    this.attachmentModal = page.getByTestId("ap-attachment-modal");
    this.attachmentModalCloseButton = page.getByTestId("ap-attachment-modal-close");

    this.voucherModal = page.getByTestId("voucher-modal");
    this.voucherModalCloseButton = page.getByTestId("voucher-modal-close");
    this.voucherFormError = page.getByTestId("voucher-form-error");
    this.voucherDateInput = page.getByTestId("voucher-date-input");
    this.voucherExpenseHeadSelect = page.getByTestId("voucher-expense-head-select");
    this.voucherVendorSelect = page.getByTestId("voucher-vendor-select");
    this.voucherAmcSelect = page.getByTestId("voucher-amc-select");
    this.voucherGrossAmountInput = page.getByTestId("voucher-gross-amount-input");
    this.voucherTdsSelect = page.getByTestId("voucher-tds-select");
    this.voucherNetPayableDisplay = page.getByTestId("voucher-net-payable-display");
    this.voucherPaymentModeSelect = page.getByTestId("voucher-payment-mode-select");
    this.voucherPaymentRefInput = page.getByTestId("voucher-payment-ref-input");
    this.voucherBillNumberInput = page.getByTestId("voucher-bill-number-input");
    this.voucherAttachmentFileInput = page.getByTestId("voucher-attachment-file-input");
    this.voucherRemarksTextarea = page.getByTestId("voucher-remarks-textarea");
    this.voucherCancelButton = page.getByTestId("voucher-cancel-btn");
    this.voucherSubmitButton = page.getByTestId("voucher-submit-btn");

    this.vendorSearchInput = page.getByTestId("vendor-search-input");
    this.vendorAddButton = page.getByTestId("vendor-add-btn");
    this.vendorsTable = page.getByTestId("vendors-table");
    this.vendorsEmpty = page.getByTestId("vendors-empty");
    this.vendorModal = page.getByTestId("vendor-modal");
    this.vendorModalCloseButton = page.getByTestId("vendor-modal-close");
    this.vendorFormError = page.getByTestId("vendor-form-error");
    this.vendorNameInput = page.getByTestId("vendor-name-input");
    this.vendorTypeSelect = page.getByTestId("vendor-type-select");
    this.vendorContactPersonInput = page.getByTestId("vendor-contact-person-input");
    this.vendorPhoneInput = page.getByTestId("vendor-phone-input");
    this.vendorEmailInput = page.getByTestId("vendor-email-input");
    this.vendorTdsSelect = page.getByTestId("vendor-tds-select");
    this.vendorGstinInput = page.getByTestId("vendor-gstin-input");
    this.vendorPanInput = page.getByTestId("vendor-pan-input");
    this.vendorBankNameInput = page.getByTestId("vendor-bank-name-input");
    this.vendorBankAccountInput = page.getByTestId("vendor-bank-account-input");
    this.vendorBankIfscInput = page.getByTestId("vendor-bank-ifsc-input");
    this.vendorServiceDescInput = page.getByTestId("vendor-service-desc-input");
    this.vendorActiveCheckbox = page.getByTestId("vendor-active-checkbox");
    this.vendorCancelButton = page.getByTestId("vendor-cancel-btn");
    this.vendorSubmitButton = page.getByTestId("vendor-submit-btn");

    this.amcAddButton = page.getByTestId("amc-add-btn");
    this.amcEmpty = page.getByTestId("amc-empty");
    this.amcCardsGrid = page.getByTestId("amc-cards-grid");
    this.amcModal = page.getByTestId("amc-modal");
    this.amcModalCloseButton = page.getByTestId("amc-modal-close");
    this.amcFormError = page.getByTestId("amc-form-error");
    this.amcTitleInput = page.getByTestId("amc-title-input");
    this.amcVendorSelect = page.getByTestId("amc-vendor-select");
    this.amcExpenseHeadSelect = page.getByTestId("amc-expense-head-select");
    this.amcStartDateInput = page.getByTestId("amc-start-date-input");
    this.amcEndDateInput = page.getByTestId("amc-end-date-input");
    this.amcValueInput = page.getByTestId("amc-value-input");
    this.amcFrequencySelect = page.getByTestId("amc-frequency-select");
    this.amcNotesTextarea = page.getByTestId("amc-notes-textarea");
    this.amcStatusSelect = page.getByTestId("amc-status-select");
    this.amcCancelButton = page.getByTestId("amc-cancel-btn");
    this.amcSubmitButton = page.getByTestId("amc-submit-btn");

    this.setupExpenseHeadsSubTab = page.getByTestId("setup-tab-expense-heads");
    this.setupTdsRatesSubTab = page.getByTestId("setup-tab-tds-rates");
    this.setupAddHeadButton = page.getByTestId("setup-add-head-btn");
    this.setupHeadsTable = page.getByTestId("setup-heads-table");
    this.setupAddTdsButton = page.getByTestId("setup-add-tds-btn");
    this.setupTdsTable = page.getByTestId("setup-tds-table");

    this.setupHeadModal = page.getByTestId("setup-head-modal");
    this.setupHeadModalCloseButton = page.getByTestId("setup-head-modal-close");
    this.setupHeadFormError = page.getByTestId("setup-head-form-error");
    this.setupHeadCategorySelect = page.getByTestId("setup-head-category-select");
    this.setupHeadNameInput = page.getByTestId("setup-head-name-input");
    this.setupHeadDescTextarea = page.getByTestId("setup-head-desc-textarea");
    this.setupHeadCancelButton = page.getByTestId("setup-head-cancel-btn");
    this.setupHeadSubmitButton = page.getByTestId("setup-head-submit-btn");

    this.setupTdsModal = page.getByTestId("setup-tds-modal");
    this.setupTdsModalCloseButton = page.getByTestId("setup-tds-modal-close");
    this.setupTdsFormError = page.getByTestId("setup-tds-form-error");
    this.setupTdsSectionInput = page.getByTestId("setup-tds-section-input");
    this.setupTdsVendorTypeInput = page.getByTestId("setup-tds-vendor-type-input");
    this.setupTdsPercentageInput = page.getByTestId("setup-tds-percentage-input");
    this.setupTdsThresholdInput = page.getByTestId("setup-tds-threshold-input");
    this.setupTdsCancelButton = page.getByTestId("setup-tds-cancel-btn");
    this.setupTdsSubmitButton = page.getByTestId("setup-tds-submit-btn");

    this.reportsPnlSubTab = page.getByTestId("reports-tab-pnl");
    this.reportsCashbookSubTab = page.getByTestId("reports-tab-cashbook");
    this.reportsVendorPayoutSubTab = page.getByTestId("reports-tab-vendor-payout");
    this.reportsStartDateInput = page.getByTestId("reports-start-date-input");
    this.reportsEndDateInput = page.getByTestId("reports-end-date-input");
    this.reportsPnlSection = page.getByTestId("reports-pnl-section");
    this.reportsCashbookSection = page.getByTestId("reports-cashbook-section");
    this.reportsVendorPayoutSection = page.getByTestId("reports-vendor-payout-section");
    this.reportsVendorSelect = page.getByTestId("reports-vendor-select");
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/accounts-payable");
  }

  viewBillButton(voucherId: number): Locator {
    return this.page.getByTestId(`ap-voucher-view-bill-${voucherId}`);
  }

  editVendorButton(vendorId: number): Locator {
    return this.page.getByTestId(`vendor-edit-btn-${vendorId}`);
  }

  amcCard(amcId: number): Locator {
    return this.page.getByTestId(`amc-card-${amcId}`);
  }

  editAmcButton(amcId: number): Locator {
    return this.page.getByTestId(`amc-edit-btn-${amcId}`);
  }

  editExpenseHeadButton(headId: number): Locator {
    return this.page.getByTestId(`setup-edit-head-btn-${headId}`);
  }

  editTdsButton(tdsConfigId: number): Locator {
    return this.page.getByTestId(`setup-edit-tds-btn-${tdsConfigId}`);
  }
}
