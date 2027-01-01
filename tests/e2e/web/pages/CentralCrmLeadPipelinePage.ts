import { Page, Locator, expect } from "@playwright/test";

export type PipelineStageKey =
  | "NEW_LEAD"
  | "DEMO_SCHEDULED"
  | "PROPOSAL_SENT"
  | "WON"
  | "LOST";

export interface LeadFormInput {
  societyName?: string;
  cityName?: string;
  contactName?: string;
  phoneNumber?: string;
  emailAddress?: string;
  followUpNotes?: string;
}

export class CentralCrmLeadPipelinePage {
  readonly page: Page;
  readonly pageContainer: Locator;
  readonly heading: Locator;
  readonly captureLeadButton: Locator;
  readonly modal: Locator;
  readonly modalTitle: Locator;
  readonly modalCloseButton: Locator;
  readonly errorBanner: Locator;
  readonly societyNameInput: Locator;
  readonly cityInput: Locator;
  readonly contactNameInput: Locator;
  readonly phoneInput: Locator;
  readonly emailInput: Locator;
  readonly notesTextarea: Locator;
  readonly cancelButton: Locator;
  readonly submitButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.pageContainer = page.getByTestId("crm-lead-pipeline-page");
    this.heading = page.getByTestId("crm-lead-pipeline-heading");
    this.captureLeadButton = page.getByTestId("crm-capture-lead-btn");
    this.modal = page.getByTestId("crm-lead-modal");
    this.modalTitle = page.getByTestId("crm-lead-modal-title");
    this.modalCloseButton = page.getByTestId("crm-lead-modal-close-btn");
    this.errorBanner = page.getByTestId("crm-lead-error-banner");
    this.societyNameInput = page.getByTestId("crm-lead-society-name-input");
    this.cityInput = page.getByTestId("crm-lead-city-input");
    this.contactNameInput = page.getByTestId("crm-lead-contact-name-input");
    this.phoneInput = page.getByTestId("crm-lead-phone-input");
    this.emailInput = page.getByTestId("crm-lead-email-input");
    this.notesTextarea = page.getByTestId("crm-lead-notes-textarea");
    this.cancelButton = page.getByTestId("crm-lead-cancel-btn");
    this.submitButton = page.getByTestId("crm-lead-submit-btn");
  }

  async goto(): Promise<void> {
    await this.page.goto("/CRM/leads");
    await expect(this.pageContainer).toBeVisible();
  }

  stageColumn(stage: PipelineStageKey): Locator {
    return this.page.getByTestId(`crm-lead-column-${stage}`);
  }

  stageCountBadge(stage: PipelineStageKey): Locator {
    return this.page.getByTestId(`crm-lead-column-count-${stage}`);
  }

  stageEmptyState(stage: PipelineStageKey): Locator {
    return this.page.getByTestId(`crm-lead-column-empty-${stage}`);
  }

  leadCard(leadId: number): Locator {
    return this.page.getByTestId(`crm-lead-card-${leadId}`);
  }

  editLeadButton(leadId: number): Locator {
    return this.page.getByTestId(`crm-edit-lead-${leadId}`);
  }

  stageSelect(leadId: number): Locator {
    return this.page.getByTestId(`crm-lead-stage-select-${leadId}`);
  }

  async openCaptureModal(): Promise<void> {
    await this.captureLeadButton.click();
    await expect(this.modal).toBeVisible();
  }

  async fillLeadForm(input: LeadFormInput): Promise<void> {
    if (input.societyName !== undefined) {
      await this.societyNameInput.fill(input.societyName);
    }
    if (input.cityName !== undefined) {
      await this.cityInput.fill(input.cityName);
    }
    if (input.contactName !== undefined) {
      await this.contactNameInput.fill(input.contactName);
    }
    if (input.phoneNumber !== undefined) {
      await this.phoneInput.fill(input.phoneNumber);
    }
    if (input.emailAddress !== undefined) {
      await this.emailInput.fill(input.emailAddress);
    }
    if (input.followUpNotes !== undefined) {
      await this.notesTextarea.fill(input.followUpNotes);
    }
  }
}
