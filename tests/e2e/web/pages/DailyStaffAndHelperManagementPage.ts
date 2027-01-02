import { Locator, Page } from "@playwright/test";

export class DailyStaffAndHelperManagementPageObject {
  readonly page: Page;
  readonly rootContainer: Locator;

  // Alerts
  readonly successAlert: Locator;
  readonly successAlertCloseButton: Locator;
  readonly errorAlert: Locator;
  readonly errorAlertCloseButton: Locator;

  // KPI Cards
  readonly kpiRegisteredCard: Locator;
  readonly kpiInsideCard: Locator;
  readonly kpiPendingKycCard: Locator;
  readonly kpiBlacklistedCard: Locator;

  // Tabs
  readonly rosterTab: Locator;
  readonly reportsTab: Locator;

  // Roster Toolbar
  readonly searchInput: Locator;
  readonly categoryFilterSelect: Locator;
  readonly statusFilterSelect: Locator;
  readonly refreshButton: Locator;
  readonly registerOpenButton: Locator;

  // Roster States & Table
  readonly rosterLoading: Locator;
  readonly rosterEmpty: Locator;
  readonly rosterTable: Locator;

  // Reports Tab
  readonly downloadAttendanceCsvButton: Locator;
  readonly reportStartDateInput: Locator;
  readonly reportEndDateInput: Locator;
  readonly reportCategorySelect: Locator;
  readonly attendanceTable: Locator;
  readonly attendanceEmpty: Locator;
  readonly downloadBlacklistCsvButton: Locator;
  readonly blacklistAuditTable: Locator;
  readonly blacklistAuditEmpty: Locator;

  // Blacklist Modal
  readonly blacklistModal: Locator;
  readonly blacklistReasonTextarea: Locator;
  readonly blacklistCancelButton: Locator;
  readonly blacklistConfirmButton: Locator;

  // Register Staff Modal
  readonly registerModal: Locator;
  readonly registerCloseButton: Locator;
  readonly registerNameInput: Locator;
  readonly registerPhoneInput: Locator;
  readonly registerCategorySelect: Locator;
  readonly registerGenderSelect: Locator;
  readonly registerPhotoInput: Locator;
  readonly registerPhotoRemoveButton: Locator;
  readonly registerFlatsInput: Locator;
  readonly registerIdTypeSelect: Locator;
  readonly registerIdNumberInput: Locator;
  readonly registerDocTypeSelect: Locator;
  readonly registerDocInput: Locator;
  readonly registerIdVerifiedCheckbox: Locator;
  readonly registerCancelButton: Locator;
  readonly registerSubmitButton: Locator;

  // View Docs Modal
  readonly docsModal: Locator;
  readonly docsCloseButton: Locator;
  readonly docsEmpty: Locator;
  readonly docsVerifyIdButton: Locator;
  readonly docsVerifyPoliceButton: Locator;
  readonly docsActivateButton: Locator;
  readonly docsFooterCloseButton: Locator;

  // Document Preview Modal
  readonly docPreviewModal: Locator;
  readonly docPreviewCloseButton: Locator;
  readonly docPreviewDownloadLink: Locator;
  readonly docPreviewFooterCloseButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.rootContainer = page.getByTestId("daily-staff-page");

    this.successAlert = page.getByTestId("staff-success-alert");
    this.successAlertCloseButton = page.getByTestId("staff-success-alert-close");
    this.errorAlert = page.getByTestId("staff-error-alert");
    this.errorAlertCloseButton = page.getByTestId("staff-error-alert-close");

    this.kpiRegisteredCard = page.getByTestId("staff-kpi-registered");
    this.kpiInsideCard = page.getByTestId("staff-kpi-inside");
    this.kpiPendingKycCard = page.getByTestId("staff-kpi-pending-kyc");
    this.kpiBlacklistedCard = page.getByTestId("staff-kpi-blacklisted");

    this.rosterTab = page.getByTestId("staff-tab-roster");
    this.reportsTab = page.getByTestId("staff-tab-reports");

    this.searchInput = page.getByTestId("staff-search-input");
    this.categoryFilterSelect = page.getByTestId("staff-category-filter");
    this.statusFilterSelect = page.getByTestId("staff-status-filter");
    this.refreshButton = page.getByTestId("staff-refresh-btn");
    this.registerOpenButton = page.getByTestId("staff-register-open-btn");

    this.rosterLoading = page.getByTestId("staff-roster-loading");
    this.rosterEmpty = page.getByTestId("staff-roster-empty");
    this.rosterTable = page.getByTestId("staff-roster-table");

    this.downloadAttendanceCsvButton = page.getByTestId(
      "staff-download-attendance-csv-btn"
    );
    this.reportStartDateInput = page.getByTestId("staff-report-start-date");
    this.reportEndDateInput = page.getByTestId("staff-report-end-date");
    this.reportCategorySelect = page.getByTestId("staff-report-category-filter");
    this.attendanceTable = page.getByTestId("staff-attendance-table");
    this.attendanceEmpty = page.getByTestId("staff-attendance-empty");
    this.downloadBlacklistCsvButton = page.getByTestId(
      "staff-download-blacklist-csv-btn"
    );
    this.blacklistAuditTable = page.getByTestId("staff-blacklist-audit-table");
    this.blacklistAuditEmpty = page.getByTestId("staff-blacklist-audit-empty");

    this.blacklistModal = page.getByTestId("staff-blacklist-modal");
    this.blacklistReasonTextarea = page.getByTestId(
      "staff-blacklist-reason-textarea"
    );
    this.blacklistCancelButton = page.getByTestId("staff-blacklist-cancel-btn");
    this.blacklistConfirmButton = page.getByTestId(
      "staff-blacklist-confirm-btn"
    );

    this.registerModal = page.getByTestId("staff-register-modal");
    this.registerCloseButton = page.getByTestId("staff-register-close-btn");
    this.registerNameInput = page.getByTestId("staff-register-name-input");
    this.registerPhoneInput = page.getByTestId("staff-register-phone-input");
    this.registerCategorySelect = page.getByTestId(
      "staff-register-category-select"
    );
    this.registerGenderSelect = page.getByTestId(
      "staff-register-gender-select"
    );
    this.registerPhotoInput = page.getByTestId("staff-register-photo-input");
    this.registerPhotoRemoveButton = page.getByTestId(
      "staff-register-photo-remove-btn"
    );
    this.registerFlatsInput = page.getByTestId("staff-register-flats-input");
    this.registerIdTypeSelect = page.getByTestId(
      "staff-register-id-type-select"
    );
    this.registerIdNumberInput = page.getByTestId(
      "staff-register-id-number-input"
    );
    this.registerDocTypeSelect = page.getByTestId(
      "staff-register-doc-type-select"
    );
    this.registerDocInput = page.getByTestId("staff-register-doc-input");
    this.registerIdVerifiedCheckbox = page.getByTestId(
      "staff-register-id-verified-checkbox"
    );
    this.registerCancelButton = page.getByTestId("staff-register-cancel-btn");
    this.registerSubmitButton = page.getByTestId("staff-register-submit-btn");

    this.docsModal = page.getByTestId("staff-docs-modal");
    this.docsCloseButton = page.getByTestId("staff-docs-close-btn");
    this.docsEmpty = page.getByTestId("staff-docs-empty");
    this.docsVerifyIdButton = page.getByTestId("staff-docs-verify-id-btn");
    this.docsVerifyPoliceButton = page.getByTestId(
      "staff-docs-verify-police-btn"
    );
    this.docsActivateButton = page.getByTestId("staff-docs-activate-btn");
    this.docsFooterCloseButton = page.getByTestId(
      "staff-docs-footer-close-btn"
    );

    this.docPreviewModal = page.getByTestId("staff-doc-preview-modal");
    this.docPreviewCloseButton = page.getByTestId("staff-doc-preview-close-btn");
    this.docPreviewDownloadLink = page.getByTestId(
      "staff-doc-preview-download-link"
    );
    this.docPreviewFooterCloseButton = page.getByTestId(
      "staff-doc-preview-footer-close-btn"
    );
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/staff");
  }

  rosterRow(staffId: number | string): Locator {
    return this.page.getByTestId(`staff-roster-row-${staffId}`);
  }

  approveButton(staffId: number | string): Locator {
    return this.page.getByTestId(`staff-approve-btn-${staffId}`);
  }

  checkInButton(staffId: number | string): Locator {
    return this.page.getByTestId(`staff-checkin-btn-${staffId}`);
  }

  checkOutButton(staffId: number | string): Locator {
    return this.page.getByTestId(`staff-checkout-btn-${staffId}`);
  }

  viewDocsButton(staffId: number | string): Locator {
    return this.page.getByTestId(`staff-view-docs-btn-${staffId}`);
  }

  blacklistButton(staffId: number | string): Locator {
    return this.page.getByTestId(`staff-blacklist-btn-${staffId}`);
  }

  unblacklistButton(staffId: number | string): Locator {
    return this.page.getByTestId(`staff-unblacklist-btn-${staffId}`);
  }

  registerDocRemoveButton(index: number): Locator {
    return this.page.getByTestId(`staff-register-doc-remove-btn-${index}`);
  }

  docsItem(documentId: string): Locator {
    return this.page.getByTestId(`staff-docs-item-${documentId}`);
  }

  docsPreviewButton(documentId: string): Locator {
    return this.page.getByTestId(`staff-docs-preview-btn-${documentId}`);
  }

  attendanceRow(logId: number | string): Locator {
    return this.page.getByTestId(`staff-attendance-row-${logId}`);
  }

  blacklistAuditRow(auditId: number | string): Locator {
    return this.page.getByTestId(`staff-blacklist-audit-row-${auditId}`);
  }
}
