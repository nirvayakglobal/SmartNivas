import { Locator, Page, expect } from "@playwright/test";

export type CommunityTabKey = "polls" | "documents" | "contacts";

export class PollsAndDocumentsManagementPage {
  readonly page: Page;
  readonly pollsTab: Locator;
  readonly documentsTab: Locator;
  readonly contactsTab: Locator;
  readonly statusNotice: Locator;

  // Polls tab locators
  readonly pollCreateForm: Locator;
  readonly pollTitleInput: Locator;
  readonly pollDescriptionTextarea: Locator;
  readonly pollTypeSelect: Locator;
  readonly pollOptionsTextarea: Locator;
  readonly pollPublishButton: Locator;

  // Documents tab locators
  readonly docUploadForm: Locator;
  readonly docTitleInput: Locator;
  readonly docFolderSelect: Locator;
  readonly docScopeSelect: Locator;
  readonly docFileInput: Locator;
  readonly docUploadButton: Locator;

  // Emergency Contacts tab locators
  readonly contactForm: Locator;
  readonly contactTitleInput: Locator;
  readonly contactSubtitleInput: Locator;
  readonly contactPhoneInput: Locator;
  readonly contactAddButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.pollsTab = page.getByTestId("community-tab-polls");
    this.documentsTab = page.getByTestId("community-tab-documents");
    this.contactsTab = page.getByTestId("community-tab-contacts");
    this.statusNotice = page.getByTestId("community-status-notice");

    this.pollCreateForm = page.getByTestId("poll-create-form");
    this.pollTitleInput = page.getByTestId("poll-title-input");
    this.pollDescriptionTextarea = page.getByTestId("poll-description-textarea");
    this.pollTypeSelect = page.getByTestId("poll-type-select");
    this.pollOptionsTextarea = page.getByTestId("poll-options-textarea");
    this.pollPublishButton = page.getByTestId("poll-publish-btn");

    this.docUploadForm = page.getByTestId("vault-doc-upload-form");
    this.docTitleInput = page.getByTestId("vault-doc-title-input");
    this.docFolderSelect = page.getByTestId("vault-doc-folder-select");
    this.docScopeSelect = page.getByTestId("vault-doc-scope-select");
    this.docFileInput = page.getByTestId("vault-doc-file-input");
    this.docUploadButton = page.getByTestId("vault-doc-upload-btn");

    this.contactForm = page.getByTestId("emergency-contact-form");
    this.contactTitleInput = page.getByTestId("emergency-contact-title-input");
    this.contactSubtitleInput = page.getByTestId("emergency-contact-subtitle-input");
    this.contactPhoneInput = page.getByTestId("emergency-contact-phone-input");
    this.contactAddButton = page.getByTestId("emergency-contact-add-btn");
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/polls-documents");
    await expect(this.page.locator("body")).not.toContainText("Application Error");
  }

  async selectTab(tabKey: CommunityTabKey): Promise<void> {
    await this.page.getByTestId(`community-tab-${tabKey}`).click();
  }

  pollCard(pollId: number): Locator {
    return this.page.getByTestId(`poll-card-${pollId}`);
  }

  pollToggleStatusButton(pollId: number): Locator {
    return this.page.getByTestId(`poll-toggle-status-${pollId}`);
  }

  documentRow(documentId: number): Locator {
    return this.page.getByTestId(`vault-doc-row-${documentId}`);
  }

  documentLink(documentId: number): Locator {
    return this.page.getByTestId(`vault-doc-link-${documentId}`);
  }

  documentDeleteButton(documentId: number): Locator {
    return this.page.getByTestId(`vault-doc-delete-${documentId}`);
  }

  contactRow(contactId: number): Locator {
    return this.page.getByTestId(`emergency-contact-row-${contactId}`);
  }

  contactDeleteButton(contactId: number): Locator {
    return this.page.getByTestId(`emergency-contact-delete-${contactId}`);
  }
}
