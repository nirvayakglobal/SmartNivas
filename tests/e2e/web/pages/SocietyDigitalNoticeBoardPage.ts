import { Locator, Page, expect } from "@playwright/test";

export class SocietyDigitalNoticeBoardPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly feedbackBanner: Locator;
  readonly feedbackDismissButton: Locator;

  // KPI Cards
  readonly kpiTotalCard: Locator;
  readonly kpiThisMonthCard: Locator;
  readonly kpiLast7DaysCard: Locator;
  readonly kpiLatestBroadcastCard: Locator;

  // Toolbar Controls
  readonly searchInput: Locator;
  readonly searchClearButton: Locator;
  readonly timeframeSelect: Locator;
  readonly publisherSelect: Locator;
  readonly refreshButton: Locator;
  readonly resetFiltersButton: Locator;
  readonly viewGridButton: Locator;
  readonly viewListButton: Locator;
  readonly publishOpenButton: Locator;

  // Empty State Controls
  readonly emptyPublishButton: Locator;
  readonly emptyResetButton: Locator;

  // Publish Notice Modal
  readonly publishModal: Locator;
  readonly publishCloseXButton: Locator;
  readonly publishErrorBanner: Locator;
  readonly titleInput: Locator;
  readonly bodyTextarea: Locator;
  readonly attachmentsInput: Locator;
  readonly publishCancelButton: Locator;
  readonly publishSubmitButton: Locator;

  // Detail Preview Modal
  readonly detailModal: Locator;
  readonly detailCloseXButton: Locator;
  readonly detailCopyButton: Locator;
  readonly detailCloseButton: Locator;

  // Document Preview Modal
  readonly docPreviewModal: Locator;
  readonly docPreviewCloseXButton: Locator;
  readonly docPreviewDownloadLink: Locator;
  readonly docPreviewCloseButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole("heading", {
      name: /Society Digital Notice Board/i,
    });
    this.feedbackBanner = page.getByTestId("notice-feedback-banner");
    this.feedbackDismissButton = page.getByTestId(
      "notice-feedback-dismiss-btn"
    );

    this.kpiTotalCard = page.getByTestId("notice-kpi-total-card");
    this.kpiThisMonthCard = page.getByTestId("notice-kpi-month-card");
    this.kpiLast7DaysCard = page.getByTestId("notice-kpi-7days-card");
    this.kpiLatestBroadcastCard = page.getByTestId("notice-kpi-latest-card");

    this.searchInput = page.getByTestId("notice-search-input");
    this.searchClearButton = page.getByTestId("notice-search-clear-btn");
    this.timeframeSelect = page.getByTestId("notice-timeframe-select");
    this.publisherSelect = page.getByTestId("notice-publisher-select");
    this.refreshButton = page.getByTestId("notice-refresh-btn");
    this.resetFiltersButton = page.getByTestId("notice-reset-filters-btn");
    this.viewGridButton = page.getByTestId("notice-view-grid-btn");
    this.viewListButton = page.getByTestId("notice-view-list-btn");
    this.publishOpenButton = page.getByTestId("notice-publish-open-btn");

    this.emptyPublishButton = page.getByTestId("notice-empty-publish-btn");
    this.emptyResetButton = page.getByTestId("notice-empty-reset-btn");

    this.publishModal = page.getByTestId("notice-publish-modal");
    this.publishCloseXButton = page.getByTestId("notice-publish-close-x-btn");
    this.publishErrorBanner = page.getByTestId("notice-publish-error-banner");
    this.titleInput = page.getByTestId("notice-title-input");
    this.bodyTextarea = page.getByTestId("notice-body-textarea");
    this.attachmentsInput = page.getByTestId("notice-attachments-input");
    this.publishCancelButton = page.getByTestId("notice-publish-cancel-btn");
    this.publishSubmitButton = page.getByTestId("notice-publish-submit-btn");

    this.detailModal = page.getByTestId("notice-detail-modal");
    this.detailCloseXButton = page.getByTestId("notice-detail-close-x-btn");
    this.detailCopyButton = page.getByTestId("notice-detail-copy-btn");
    this.detailCloseButton = page.getByTestId("notice-detail-close-btn");

    this.docPreviewModal = page.getByTestId("notice-doc-preview-modal");
    this.docPreviewCloseXButton = page.getByTestId(
      "notice-doc-preview-close-x-btn"
    );
    this.docPreviewDownloadLink = page.getByTestId(
      "notice-doc-preview-download-link"
    );
    this.docPreviewCloseButton = page.getByTestId(
      "notice-doc-preview-close-btn"
    );
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/notices");
    await expect(this.page.locator("body")).not.toContainText(
      "Application Error"
    );
  }

  noticeCard(noticeId: number): Locator {
    return this.page.getByTestId(`notice-card-${noticeId}`);
  }

  noticeRow(noticeId: number): Locator {
    return this.page.getByTestId(`notice-row-${noticeId}`);
  }

  noticeCopyButton(noticeId: number): Locator {
    return this.page.getByTestId(`notice-copy-btn-${noticeId}`);
  }

  noticeViewButton(noticeId: number): Locator {
    return this.page.getByTestId(`notice-view-btn-${noticeId}`);
  }

  noticeCardAttachmentChip(noticeId: number, index: number): Locator {
    return this.page.getByTestId(`notice-card-att-${noticeId}-${index}`);
  }

  noticeCardMoreAttachmentsButton(noticeId: number): Locator {
    return this.page.getByTestId(`notice-card-more-att-${noticeId}`);
  }

  detailAttachmentPreviewButton(index: number): Locator {
    return this.page.getByTestId(`notice-detail-att-preview-btn-${index}`);
  }

  detailAttachmentDownloadLink(index: number): Locator {
    return this.page.getByTestId(`notice-detail-att-download-link-${index}`);
  }

  draftAttachmentPreviewButton(index: number): Locator {
    return this.page.getByTestId(`notice-draft-att-preview-btn-${index}`);
  }

  draftAttachmentRemoveButton(index: number): Locator {
    return this.page.getByTestId(`notice-draft-att-remove-btn-${index}`);
  }
}
