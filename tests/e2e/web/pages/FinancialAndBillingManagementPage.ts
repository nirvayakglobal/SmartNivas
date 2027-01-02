import { Locator, Page } from "@playwright/test";

export class FinancialAndBillingManagementPageObject {
  readonly page: Page;
  readonly rootContainer: Locator;

  // KPI Cards
  readonly kpiTotalInvoicedCard: Locator;
  readonly kpiCollectedCard: Locator;
  readonly kpiOutstandingCard: Locator;
  readonly kpiRegisteredFlatsCard: Locator;

  // Pricing Engine & Trends
  readonly modifyRatesButton: Locator;
  readonly emptyTrendsContainer: Locator;
  readonly generateFirstBatchButton: Locator;

  // Operations Toolbar
  readonly paymentApprovalsButton: Locator;
  readonly rulesSetupButton: Locator;
  readonly recordPaymentButton: Locator;
  readonly generateInvoicesButton: Locator;

  // Ledger Section
  readonly ledgerSearchInput: Locator;
  readonly ledgerTypeSelect: Locator;
  readonly ledgerStatusAllButton: Locator;
  readonly ledgerStatusDefaultersButton: Locator;
  readonly ledgerStatusClearedButton: Locator;
  readonly ledgerLoadingRow: Locator;
  readonly ledgerEmptyRow: Locator;

  // Approvals Section
  readonly approvalFilterPendingButton: Locator;
  readonly approvalFilterApprovedButton: Locator;
  readonly approvalFilterRejectedButton: Locator;
  readonly approvalFilterAllButton: Locator;
  readonly approveSelectedButton: Locator;
  readonly approveAllButton: Locator;
  readonly approvalFeedbackBanner: Locator;
  readonly selectAllPendingCheckbox: Locator;

  // Flat Statement Modal
  readonly statementModalBackdrop: Locator;
  readonly statementModal: Locator;
  readonly statementCloseButton: Locator;

  // Screenshot Preview Modal
  readonly screenshotModalBackdrop: Locator;
  readonly screenshotModal: Locator;
  readonly screenshotCloseButton: Locator;

  // Reject Submission Modal
  readonly rejectModalBackdrop: Locator;
  readonly rejectModal: Locator;
  readonly rejectReasonTextarea: Locator;
  readonly rejectCancelButton: Locator;
  readonly rejectConfirmButton: Locator;

  // Bulk Invoice Generator Modal
  readonly bulkInvoiceModalBackdrop: Locator;
  readonly bulkInvoiceModal: Locator;
  readonly bulkInvoiceCloseButton: Locator;
  readonly bulkInvoiceErrorAlert: Locator;
  readonly bulkInvoiceSuccessAlert: Locator;
  readonly bulkInvoiceCycleQuarterlyButton: Locator;
  readonly bulkInvoiceCycleMonthlyButton: Locator;
  readonly bulkInvoiceCycleYearlyButton: Locator;
  readonly bulkInvoicePeriodKeyInput: Locator;
  readonly bulkInvoicePeriodLabelInput: Locator;
  readonly bulkInvoiceDueDateInput: Locator;
  readonly bulkInvoiceDuplicateWarning: Locator;
  readonly bulkInvoiceCancelButton: Locator;
  readonly bulkInvoicePreviewButton: Locator;
  readonly bulkInvoiceBackButton: Locator;
  readonly bulkInvoiceSubmitButton: Locator;

  // Payment Reconciliation Drawer
  readonly paymentDrawerBackdrop: Locator;
  readonly paymentDrawer: Locator;
  readonly paymentDrawerCloseButton: Locator;
  readonly paymentDrawerErrorAlert: Locator;
  readonly paymentDrawerSuccessAlert: Locator;
  readonly paymentFlatSelect: Locator;
  readonly paymentInvoiceSelect: Locator;
  readonly paymentAmountInput: Locator;
  readonly paymentModeSelect: Locator;
  readonly paymentDateInput: Locator;
  readonly paymentUtrInput: Locator;
  readonly paymentChequeNumberInput: Locator;
  readonly paymentChequeDateInput: Locator;
  readonly paymentBankNameInput: Locator;
  readonly paymentSlipUrlInput: Locator;
  readonly paymentNotesTextarea: Locator;
  readonly paymentCancelButton: Locator;
  readonly paymentSubmitButton: Locator;

  // Billing Configuration Modal
  readonly configModalBackdrop: Locator;
  readonly configModal: Locator;
  readonly configCloseButton: Locator;
  readonly configTabCalculationButton: Locator;
  readonly configTabCycleButton: Locator;
  readonly configTabBankButton: Locator;
  readonly configErrorAlert: Locator;
  readonly configSuccessAlert: Locator;
  readonly configModeTieredRadio: Locator;
  readonly configModeFixedRadio: Locator;
  readonly configFixedRateInput: Locator;
  readonly configModeSqftRadio: Locator;
  readonly configSqftRateInput: Locator;
  readonly configNewCategoryInput: Locator;
  readonly configAddCategoryButton: Locator;
  readonly configDueDayInput: Locator;
  readonly configGraceDaysInput: Locator;
  readonly configPenaltyTypeSelect: Locator;
  readonly configPenaltyAmountInput: Locator;
  readonly configEnableGstCheckbox: Locator;
  readonly configGstRateInput: Locator;
  readonly configGstExemptionInput: Locator;
  readonly configBeneficiaryInput: Locator;
  readonly configBankNameInput: Locator;
  readonly configAccountNumberInput: Locator;
  readonly configIfscInput: Locator;
  readonly configUpiVpaInput: Locator;
  readonly configCancelButton: Locator;
  readonly configNextButton: Locator;
  readonly configSaveButton: Locator;

  // Invoice UPI QR Modal
  readonly upiQrModalBackdrop: Locator;
  readonly upiQrModal: Locator;
  readonly upiQrCloseButton: Locator;
  readonly upiQrErrorAlert: Locator;
  readonly upiQrFooterCloseButton: Locator;

  // Edit Flat Classification Modal
  readonly editFlatModalBackdrop: Locator;
  readonly editFlatModal: Locator;
  readonly editFlatCloseButton: Locator;
  readonly editFlatErrorAlert: Locator;
  readonly editFlatTypeSelect: Locator;
  readonly editFlatOccupancySelect: Locator;
  readonly editFlatCancelButton: Locator;
  readonly editFlatSaveButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.rootContainer = page.getByTestId("billing-page");

    this.kpiTotalInvoicedCard = page.getByTestId("billing-kpi-total-invoiced");
    this.kpiCollectedCard = page.getByTestId("billing-kpi-collected");
    this.kpiOutstandingCard = page.getByTestId("billing-kpi-outstanding");
    this.kpiRegisteredFlatsCard = page.getByTestId("billing-kpi-registered-flats");

    this.modifyRatesButton = page.getByTestId("billing-modify-rates-btn");
    this.emptyTrendsContainer = page.getByTestId("billing-empty-trends");
    this.generateFirstBatchButton = page.getByTestId("billing-generate-first-batch-btn");

    this.paymentApprovalsButton = page.getByTestId("billing-payment-approvals-btn");
    this.rulesSetupButton = page.getByTestId("billing-rules-setup-btn");
    this.recordPaymentButton = page.getByTestId("billing-record-payment-btn");
    this.generateInvoicesButton = page.getByTestId("billing-generate-invoices-btn");

    this.ledgerSearchInput = page.getByTestId("billing-ledger-search-input");
    this.ledgerTypeSelect = page.getByTestId("billing-ledger-type-select");
    this.ledgerStatusAllButton = page.getByTestId("billing-ledger-status-all");
    this.ledgerStatusDefaultersButton = page.getByTestId("billing-ledger-status-defaulters");
    this.ledgerStatusClearedButton = page.getByTestId("billing-ledger-status-cleared");
    this.ledgerLoadingRow = page.getByTestId("billing-ledger-loading");
    this.ledgerEmptyRow = page.getByTestId("billing-ledger-empty");

    this.approvalFilterPendingButton = page.getByTestId("billing-approval-filter-pending");
    this.approvalFilterApprovedButton = page.getByTestId("billing-approval-filter-approved");
    this.approvalFilterRejectedButton = page.getByTestId("billing-approval-filter-rejected");
    this.approvalFilterAllButton = page.getByTestId("billing-approval-filter-all");
    this.approveSelectedButton = page.getByTestId("billing-approve-selected-btn");
    this.approveAllButton = page.getByTestId("billing-approve-all-btn");
    this.approvalFeedbackBanner = page.getByTestId("billing-approval-feedback");
    this.selectAllPendingCheckbox = page.getByTestId("billing-select-all-pending-checkbox");

    this.statementModalBackdrop = page.getByTestId("billing-statement-modal-backdrop");
    this.statementModal = page.getByTestId("billing-statement-modal");
    this.statementCloseButton = page.getByTestId("billing-statement-close-btn");

    this.screenshotModalBackdrop = page.getByTestId("billing-screenshot-modal-backdrop");
    this.screenshotModal = page.getByTestId("billing-screenshot-modal");
    this.screenshotCloseButton = page.getByTestId("billing-screenshot-close-btn");

    this.rejectModalBackdrop = page.getByTestId("billing-reject-modal-backdrop");
    this.rejectModal = page.getByTestId("billing-reject-modal");
    this.rejectReasonTextarea = page.getByTestId("billing-reject-reason-textarea");
    this.rejectCancelButton = page.getByTestId("billing-reject-cancel-btn");
    this.rejectConfirmButton = page.getByTestId("billing-reject-confirm-btn");

    this.bulkInvoiceModalBackdrop = page.getByTestId("bulk-invoice-modal-backdrop");
    this.bulkInvoiceModal = page.getByTestId("bulk-invoice-modal");
    this.bulkInvoiceCloseButton = page.getByTestId("bulk-invoice-close-btn");
    this.bulkInvoiceErrorAlert = page.getByTestId("bulk-invoice-error-alert");
    this.bulkInvoiceSuccessAlert = page.getByTestId("bulk-invoice-success-alert");
    this.bulkInvoiceCycleQuarterlyButton = page.getByTestId("bulk-invoice-cycle-quarterly");
    this.bulkInvoiceCycleMonthlyButton = page.getByTestId("bulk-invoice-cycle-monthly");
    this.bulkInvoiceCycleYearlyButton = page.getByTestId("bulk-invoice-cycle-yearly");
    this.bulkInvoicePeriodKeyInput = page.getByTestId("bulk-invoice-period-key-input");
    this.bulkInvoicePeriodLabelInput = page.getByTestId("bulk-invoice-period-label-input");
    this.bulkInvoiceDueDateInput = page.getByTestId("bulk-invoice-due-date-input");
    this.bulkInvoiceDuplicateWarning = page.getByTestId("bulk-invoice-duplicate-warning");
    this.bulkInvoiceCancelButton = page.getByTestId("bulk-invoice-cancel-btn");
    this.bulkInvoicePreviewButton = page.getByTestId("bulk-invoice-preview-btn");
    this.bulkInvoiceBackButton = page.getByTestId("bulk-invoice-back-btn");
    this.bulkInvoiceSubmitButton = page.getByTestId("bulk-invoice-submit-btn");

    this.paymentDrawerBackdrop = page.getByTestId("payment-drawer-backdrop");
    this.paymentDrawer = page.getByTestId("payment-drawer");
    this.paymentDrawerCloseButton = page.getByTestId("payment-drawer-close-btn");
    this.paymentDrawerErrorAlert = page.getByTestId("payment-drawer-error-alert");
    this.paymentDrawerSuccessAlert = page.getByTestId("payment-drawer-success-alert");
    this.paymentFlatSelect = page.getByTestId("payment-flat-select");
    this.paymentInvoiceSelect = page.getByTestId("payment-invoice-select");
    this.paymentAmountInput = page.getByTestId("payment-amount-input");
    this.paymentModeSelect = page.getByTestId("payment-mode-select");
    this.paymentDateInput = page.getByTestId("payment-date-input");
    this.paymentUtrInput = page.getByTestId("payment-utr-input");
    this.paymentChequeNumberInput = page.getByTestId("payment-cheque-number-input");
    this.paymentChequeDateInput = page.getByTestId("payment-cheque-date-input");
    this.paymentBankNameInput = page.getByTestId("payment-bank-name-input");
    this.paymentSlipUrlInput = page.getByTestId("payment-slip-url-input");
    this.paymentNotesTextarea = page.getByTestId("payment-notes-textarea");
    this.paymentCancelButton = page.getByTestId("payment-cancel-btn");
    this.paymentSubmitButton = page.getByTestId("payment-submit-btn");

    this.configModalBackdrop = page.getByTestId("billing-config-modal-backdrop");
    this.configModal = page.getByTestId("billing-config-modal");
    this.configCloseButton = page.getByTestId("billing-config-close-btn");
    this.configTabCalculationButton = page.getByTestId("billing-config-tab-calculation");
    this.configTabCycleButton = page.getByTestId("billing-config-tab-cycle");
    this.configTabBankButton = page.getByTestId("billing-config-tab-bank");
    this.configErrorAlert = page.getByTestId("billing-config-error-alert");
    this.configSuccessAlert = page.getByTestId("billing-config-success-alert");
    this.configModeTieredRadio = page.getByTestId("billing-config-mode-tiered");
    this.configModeFixedRadio = page.getByTestId("billing-config-mode-fixed");
    this.configFixedRateInput = page.getByTestId("billing-config-fixed-rate-input");
    this.configModeSqftRadio = page.getByTestId("billing-config-mode-sqft");
    this.configSqftRateInput = page.getByTestId("billing-config-sqft-rate-input");
    this.configNewCategoryInput = page.getByTestId("billing-config-new-category-input");
    this.configAddCategoryButton = page.getByTestId("billing-config-add-category-btn");
    this.configDueDayInput = page.getByTestId("billing-config-due-day-input");
    this.configGraceDaysInput = page.getByTestId("billing-config-grace-days-input");
    this.configPenaltyTypeSelect = page.getByTestId("billing-config-penalty-type-select");
    this.configPenaltyAmountInput = page.getByTestId("billing-config-penalty-amount-input");
    this.configEnableGstCheckbox = page.getByTestId("billing-config-enable-gst-checkbox");
    this.configGstRateInput = page.getByTestId("billing-config-gst-rate-input");
    this.configGstExemptionInput = page.getByTestId("billing-config-gst-exemption-input");
    this.configBeneficiaryInput = page.getByTestId("billing-config-beneficiary-input");
    this.configBankNameInput = page.getByTestId("billing-config-bank-name-input");
    this.configAccountNumberInput = page.getByTestId("billing-config-account-number-input");
    this.configIfscInput = page.getByTestId("billing-config-ifsc-input");
    this.configUpiVpaInput = page.getByTestId("billing-config-upi-vpa-input");
    this.configCancelButton = page.getByTestId("billing-config-cancel-btn");
    this.configNextButton = page.getByTestId("billing-config-next-btn");
    this.configSaveButton = page.getByTestId("billing-config-save-btn");

    this.upiQrModalBackdrop = page.getByTestId("upi-qr-modal-backdrop");
    this.upiQrModal = page.getByTestId("upi-qr-modal");
    this.upiQrCloseButton = page.getByTestId("upi-qr-close-btn");
    this.upiQrErrorAlert = page.getByTestId("upi-qr-error-alert");
    this.upiQrFooterCloseButton = page.getByTestId("upi-qr-footer-close-btn");

    this.editFlatModalBackdrop = page.getByTestId("edit-flat-classification-modal-backdrop");
    this.editFlatModal = page.getByTestId("edit-flat-classification-modal");
    this.editFlatCloseButton = page.getByTestId("edit-flat-close-btn");
    this.editFlatErrorAlert = page.getByTestId("edit-flat-error-alert");
    this.editFlatTypeSelect = page.getByTestId("edit-flat-type-select");
    this.editFlatOccupancySelect = page.getByTestId("edit-flat-occupancy-select");
    this.editFlatCancelButton = page.getByTestId("edit-flat-cancel-btn");
    this.editFlatSaveButton = page.getByTestId("edit-flat-save-btn");
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/billing");
  }

  ledgerRow(flatId: number): Locator {
    return this.page.getByTestId(`billing-ledger-row-${flatId}`);
  }

  editFlatButton(flatId: number): Locator {
    return this.page.getByTestId(`billing-edit-flat-${flatId}`);
  }

  viewStatementButton(flatId: number): Locator {
    return this.page.getByTestId(`billing-view-statement-${flatId}`);
  }

  recordPayButton(flatId: number): Locator {
    return this.page.getByTestId(`billing-record-pay-${flatId}`);
  }

  statementQrButton(invoiceId: number): Locator {
    return this.page.getByTestId(`billing-statement-qr-${invoiceId}`);
  }

  submissionCheckbox(submissionId: number): Locator {
    return this.page.getByTestId(`billing-submission-checkbox-${submissionId}`);
  }

  approveSubmissionButton(submissionId: number): Locator {
    return this.page.getByTestId(`billing-approve-submission-${submissionId}`);
  }

  rejectSubmissionButton(submissionId: number): Locator {
    return this.page.getByTestId(`billing-reject-submission-${submissionId}`);
  }

  viewScreenshotButton(submissionId: number): Locator {
    return this.page.getByTestId(`billing-view-screenshot-${submissionId}`);
  }

  deleteCategoryButton(categoryKey: string): Locator {
    return this.page.getByTestId(`billing-config-delete-category-${categoryKey}`);
  }
}
