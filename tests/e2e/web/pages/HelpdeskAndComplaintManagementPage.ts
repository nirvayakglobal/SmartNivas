import { Locator, Page } from "@playwright/test";

export class HelpdeskAndComplaintManagementPageObject {
  readonly page: Page;
  readonly rootContainer: Locator;

  // KPI Summary Cards
  readonly kpiOpenCard: Locator;
  readonly kpiAssignedCard: Locator;
  readonly kpiInProgressCard: Locator;
  readonly kpiResolvedCard: Locator;

  // Tabs & Primary Action
  readonly tabKanban: Locator;
  readonly tabConfig: Locator;
  readonly tabReports: Locator;
  readonly logComplaintButton: Locator;

  // Filters & Search
  readonly searchInput: Locator;
  readonly statusPillAll: Locator;
  readonly statusPillOpen: Locator;
  readonly statusPillAssigned: Locator;
  readonly statusPillInProgress: Locator;
  readonly statusPillResolved: Locator;
  readonly categoryFilterSelect: Locator;
  readonly wingFilterSelect: Locator;

  // Feedback & Table
  readonly errorBanner: Locator;
  readonly ticketsTable: Locator;
  readonly loadingStateRow: Locator;
  readonly emptyStateRow: Locator;

  // Create Ticket Modal
  readonly createModal: Locator;
  readonly createHeaderCancelButton: Locator;
  readonly createWingSelect: Locator;
  readonly createFlatInput: Locator;
  readonly createResidentNameInput: Locator;
  readonly createPhoneInput: Locator;
  readonly createCategorySelect: Locator;
  readonly createPrioritySelect: Locator;
  readonly createTitleInput: Locator;
  readonly createDescriptionTextarea: Locator;
  readonly createCancelButton: Locator;
  readonly createSubmitButton: Locator;

  // Ticket Detail Modal
  readonly detailModal: Locator;
  readonly detailCloseButton: Locator;
  readonly detailAssigneeSelect: Locator;
  readonly detailNoteInput: Locator;
  readonly detailNoteSubmitButton: Locator;
  readonly detailLightbox: Locator;
  readonly detailLightboxCloseButton: Locator;

  // Config Tab
  readonly configSection: Locator;
  readonly addCategoryButton: Locator;
  readonly categoryForm: Locator;
  readonly categoryFormHeaderCancelButton: Locator;
  readonly categoryNameInput: Locator;
  readonly categorySlaInput: Locator;
  readonly categoryColorSelect: Locator;
  readonly categoryDescriptionInput: Locator;
  readonly categoryFormCancelButton: Locator;
  readonly categoryFormSubmitButton: Locator;

  // Reports Tab
  readonly reportsSection: Locator;
  readonly reportOpenInProgressCard: Locator;
  readonly reportOverdueCard: Locator;
  readonly reportResolvedCard: Locator;
  readonly reportTopWingCard: Locator;
  readonly reportTatTable: Locator;
  readonly reportWingBreakdown: Locator;

  constructor(page: Page) {
    this.page = page;
    this.rootContainer = page.getByTestId("helpdesk-management-page");

    this.kpiOpenCard = page.getByTestId("helpdesk-kpi-open");
    this.kpiAssignedCard = page.getByTestId("helpdesk-kpi-assigned");
    this.kpiInProgressCard = page.getByTestId("helpdesk-kpi-in-progress");
    this.kpiResolvedCard = page.getByTestId("helpdesk-kpi-resolved");

    this.tabKanban = page.getByTestId("helpdesk-tab-kanban");
    this.tabConfig = page.getByTestId("helpdesk-tab-config");
    this.tabReports = page.getByTestId("helpdesk-tab-reports");
    this.logComplaintButton = page.getByTestId("helpdesk-log-complaint-btn");

    this.searchInput = page.getByTestId("helpdesk-search-input");
    this.statusPillAll = page.getByTestId("helpdesk-status-pill-all");
    this.statusPillOpen = page.getByTestId("helpdesk-status-pill-open");
    this.statusPillAssigned = page.getByTestId("helpdesk-status-pill-assigned");
    this.statusPillInProgress = page.getByTestId(
      "helpdesk-status-pill-in_progress"
    );
    this.statusPillResolved = page.getByTestId("helpdesk-status-pill-resolved");
    this.categoryFilterSelect = page.getByTestId(
      "helpdesk-category-filter-select"
    );
    this.wingFilterSelect = page.getByTestId("helpdesk-wing-filter-select");

    this.errorBanner = page.getByTestId("helpdesk-error-banner");
    this.ticketsTable = page.getByTestId("helpdesk-tickets-table");
    this.loadingStateRow = page.getByTestId("helpdesk-loading-state");
    this.emptyStateRow = page.getByTestId("helpdesk-empty-state");

    this.createModal = page.getByTestId("helpdesk-create-modal");
    this.createHeaderCancelButton = page.getByTestId(
      "helpdesk-create-header-cancel-btn"
    );
    this.createWingSelect = page.getByTestId("helpdesk-create-wing-select");
    this.createFlatInput = page.getByTestId("helpdesk-create-flat-input");
    this.createResidentNameInput = page.getByTestId(
      "helpdesk-create-resident-name-input"
    );
    this.createPhoneInput = page.getByTestId("helpdesk-create-phone-input");
    this.createCategorySelect = page.getByTestId(
      "helpdesk-create-category-select"
    );
    this.createPrioritySelect = page.getByTestId(
      "helpdesk-create-priority-select"
    );
    this.createTitleInput = page.getByTestId("helpdesk-create-title-input");
    this.createDescriptionTextarea = page.getByTestId(
      "helpdesk-create-description-textarea"
    );
    this.createCancelButton = page.getByTestId("helpdesk-create-cancel-btn");
    this.createSubmitButton = page.getByTestId("helpdesk-create-submit-btn");

    this.detailModal = page.getByTestId("ticket-detail-modal");
    this.detailCloseButton = page.getByTestId("ticket-detail-close-btn");
    this.detailAssigneeSelect = page.getByTestId("ticket-detail-assignee-select");
    this.detailNoteInput = page.getByTestId("ticket-detail-note-input");
    this.detailNoteSubmitButton = page.getByTestId(
      "ticket-detail-note-submit-btn"
    );
    this.detailLightbox = page.getByTestId("ticket-detail-lightbox");
    this.detailLightboxCloseButton = page.getByTestId(
      "ticket-detail-lightbox-close-btn"
    );

    this.configSection = page.getByTestId("helpdesk-config-section");
    this.addCategoryButton = page.getByTestId("helpdesk-add-category-btn");
    this.categoryForm = page.getByTestId("helpdesk-category-form");
    this.categoryFormHeaderCancelButton = page.getByTestId(
      "helpdesk-category-form-header-cancel-btn"
    );
    this.categoryNameInput = page.getByTestId("helpdesk-category-name-input");
    this.categorySlaInput = page.getByTestId("helpdesk-category-sla-input");
    this.categoryColorSelect = page.getByTestId("helpdesk-category-color-select");
    this.categoryDescriptionInput = page.getByTestId(
      "helpdesk-category-description-input"
    );
    this.categoryFormCancelButton = page.getByTestId(
      "helpdesk-category-form-cancel-btn"
    );
    this.categoryFormSubmitButton = page.getByTestId(
      "helpdesk-category-form-submit-btn"
    );

    this.reportsSection = page.getByTestId("helpdesk-reports-section");
    this.reportOpenInProgressCard = page.getByTestId(
      "helpdesk-report-open-in-progress"
    );
    this.reportOverdueCard = page.getByTestId("helpdesk-report-overdue");
    this.reportResolvedCard = page.getByTestId("helpdesk-report-resolved");
    this.reportTopWingCard = page.getByTestId("helpdesk-report-top-wing");
    this.reportTatTable = page.getByTestId("helpdesk-report-tat-table");
    this.reportWingBreakdown = page.getByTestId("helpdesk-report-wing-breakdown");
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/helpdesk");
  }

  getTicketRow(ticketId: string): Locator {
    return this.page.getByTestId(`helpdesk-ticket-row-${ticketId}`);
  }

  getAllTicketRows(): Locator {
    return this.ticketsTable.locator(
      "tbody tr[data-testid^='helpdesk-ticket-row-']"
    );
  }

  getTicketStatusSelect(ticketId: string): Locator {
    return this.page.getByTestId(`helpdesk-ticket-status-select-${ticketId}`);
  }

  getViewTicketButton(ticketId: string): Locator {
    return this.page.getByTestId(`helpdesk-view-ticket-btn-${ticketId}`);
  }

  getQuickAssignTrigger(ticketId: string): Locator {
    return this.page.getByTestId(`quick-assign-trigger-${ticketId}`);
  }

  getQuickAssignBackdrop(ticketId: string): Locator {
    return this.page.getByTestId(`quick-assign-backdrop-${ticketId}`);
  }

  getQuickAssignMenu(ticketId: string): Locator {
    return this.page.getByTestId(`quick-assign-menu-${ticketId}`);
  }

  getQuickAssignOption(ticketId: string, assigneeId: string): Locator {
    return this.page.getByTestId(
      `quick-assign-option-${ticketId}-${assigneeId}`
    );
  }

  getDetailStatusButton(
    status: "open" | "assigned" | "in_progress" | "resolved"
  ): Locator {
    return this.page.getByTestId(`ticket-detail-status-${status}`);
  }

  getDetailAttachment(index: number): Locator {
    return this.page.getByTestId(`ticket-detail-attachment-${index}`);
  }

  getCategoryRow(categoryId: string): Locator {
    return this.page.getByTestId(`helpdesk-category-row-${categoryId}`);
  }

  getEditCategoryButton(categoryId: string): Locator {
    return this.page.getByTestId(`helpdesk-edit-category-btn-${categoryId}`);
  }
}
