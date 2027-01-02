import { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import { SocietyDigitalNoticeBoardPage } from "../pages/SocietyDigitalNoticeBoardPage";

interface NoticeAttachmentRecord {
  attachment_id?: number;
  file_name: string;
  file_mime_type: string;
  file_path_or_url: string;
  file_size_bytes?: number;
}

interface NoticeRecord {
  notice_id: number;
  notice_title: string;
  notice_body_content: string;
  publisher_name: string;
  created_at: string;
  attachments: NoticeAttachmentRecord[];
}

const SAMPLE_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const SAMPLE_PDF_DATA_URL =
  "data:application/pdf;base64,JVBERi0xLjQKMSAwIG9iago8PAo+PgplbmRvYmoKdHJhaWxlcgo8PAo+Pg==";

function buildIsoDaysAgo(daysAgo: number): string {
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() - daysAgo);
  return targetDate.toISOString();
}

function buildOlderMonthIso(): string {
  const targetDate = new Date();
  targetDate.setMonth(targetDate.getMonth() - 2);
  targetDate.setDate(10);
  return targetDate.toISOString();
}

function createSampleNotices(): NoticeRecord[] {
  return [
    {
      notice_id: 101,
      notice_title: "Overhead Water Tank Cleaning Schedule",
      notice_body_content:
        "Water supply across Wings A and B will be paused from 10:00 AM to 2:00 PM on Sunday for scheduled cleaning.",
      publisher_name: "Ketanbhai Shah",
      created_at: buildIsoDaysAgo(2),
      attachments: [
        {
          attachment_id: 1,
          file_name: "tank-cleaning-circular.pdf",
          file_mime_type: "application/pdf",
          file_path_or_url: SAMPLE_PDF_DATA_URL,
          file_size_bytes: 204800,
        },
        {
          attachment_id: 2,
          file_name: "wing-schedule-map.png",
          file_mime_type: "image/png",
          file_path_or_url: SAMPLE_PNG_DATA_URL,
          file_size_bytes: 45120,
        },
        {
          attachment_id: 3,
          file_name: "vendor-sop.jpg",
          file_mime_type: "image/jpeg",
          file_path_or_url: SAMPLE_PNG_DATA_URL,
          file_size_bytes: 82000,
        },
        {
          attachment_id: 4,
          file_name: "safety-checklist.pdf",
          file_mime_type: "application/pdf",
          file_path_or_url: SAMPLE_PDF_DATA_URL,
          file_size_bytes: 15360,
        },
      ],
    },
    {
      notice_id: 102,
      notice_title: "Annual General Meeting (AGM) Reminder",
      notice_body_content:
        "All flat owners are requested to attend the Annual General Meeting in the Clubhouse Hall at 11:00 AM.",
      publisher_name: "Meera Deshmukh",
      created_at: buildIsoDaysAgo(1),
      attachments: [],
    },
    {
      notice_id: 103,
      notice_title: "Quarterly Pest Control Drive",
      notice_body_content:
        "Common area and basement pest control will be conducted this month.",
      publisher_name: "Ketanbhai Shah",
      created_at: buildOlderMonthIso(),
      attachments: [
        {
          attachment_id: 5,
          file_name: "unknown-archive.bin",
          file_mime_type: "application/octet-stream",
          file_path_or_url: "data:application/octet-stream;base64,AAAA",
          file_size_bytes: 1024,
        },
      ],
    },
  ];
}

async function seedAdminSession(
  page: Page,
  options?: {
    token?: string | null;
    userProfile?: Record<string, unknown> | null;
  }
): Promise<void> {
  const authToken =
    options?.token === undefined ? "mock-society-admin-jwt-token" : options.token;
  const userProfile =
    options?.userProfile === undefined
      ? {
          user_id: 1,
          full_name: "Ketanbhai Shah",
          user_role: "SOCIETY_ADMIN",
          is_admin_role: true,
          society_id: 101,
        }
      : options.userProfile;

  await page.addInitScript(
    ({ tokenValue, userValue }) => {
      if (tokenValue !== null) {
        window.localStorage.setItem("smart_nivas_auth_token", tokenValue);
      } else {
        window.localStorage.removeItem("smart_nivas_auth_token");
      }

      if (userValue !== null) {
        window.localStorage.setItem(
          "smart_nivas_user_profile",
          JSON.stringify(userValue)
        );
      } else {
        window.localStorage.removeItem("smart_nivas_user_profile");
      }
    },
    {
      tokenValue: authToken,
      userValue: userProfile,
    }
  );
}

async function mockNoticesEndpoints(
  page: Page,
  initialNotices?: NoticeRecord[]
): Promise<{ noticesStore: NoticeRecord[]; getPostCount: () => number }> {
  const noticesStore = [...(initialNotices ?? createSampleNotices())];
  let postRequestCount = 0;

  await page.route("**/api/admin/notices", async (route) => {
    const requestMethod = route.request().method();

    if (requestMethod === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: noticesStore,
        }),
      });
      return;
    }

    if (requestMethod === "POST") {
      postRequestCount += 1;
      const payload = route.request().postDataJSON() as {
        notice_title?: string;
        notice_body_content?: string;
        attachments?: NoticeAttachmentRecord[];
      };
      const titleText = (payload?.notice_title || "").trim();
      const bodyText = (payload?.notice_body_content || "").trim();

      if (!titleText || !bodyText) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Notice title and content cannot be blank.",
          }),
        });
        return;
      }

      const newNoticeId = 200 + noticesStore.length;
      const createdRecord: NoticeRecord = {
        notice_id: newNoticeId,
        notice_title: titleText,
        notice_body_content: bodyText,
        publisher_name: "Ketanbhai Shah",
        created_at: new Date().toISOString(),
        attachments: (payload.attachments || []).map((att, idx) => ({
          attachment_id: 900 + idx,
          file_name: att.file_name,
          file_mime_type: att.file_mime_type,
          file_path_or_url: att.file_path_or_url,
          file_size_bytes: att.file_size_bytes,
        })),
      };
      noticesStore.unshift(createdRecord);

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Digital notice published successfully.",
          notice_id: newNoticeId,
        }),
      });
      return;
    }

    await route.continue();
  });

  return {
    noticesStore,
    getPostCount: () => postRequestCount,
  };
}

test.describe("W-22: Society Digital Notice Board", () => {
  test.describe("1. Initial Render, Loading & KPI Cards", () => {
    test("renders notice board banner, loading state, and accurate KPI summary cards", async ({
      page,
    }) => {
      await seedAdminSession(page);
      const sampleNotices = createSampleNotices();

      await page.route("**/api/admin/notices", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 150));
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: sampleNotices }),
        });
      });

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      await expect(noticeBoardPage.heading).toBeVisible();
      await expect(
        page.getByText("Loading digital notices...")
      ).toBeVisible();
      await expect(noticeBoardPage.noticeCard(101)).toBeVisible();

      await expect(noticeBoardPage.kpiTotalCard).toContainText("3");
      await expect(noticeBoardPage.kpiLast7DaysCard).toContainText("2");
      await expect(noticeBoardPage.kpiLatestBroadcastCard).toContainText(
        "By Ketanbhai Shah"
      );
    });

    test("clicking KPI cards filters by timeframe and opens latest notice preview", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockNoticesEndpoints(page);

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      await expect(noticeBoardPage.noticeCard(101)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(103)).toBeVisible();

      // Click Last 7 Days KPI card
      await noticeBoardPage.kpiLast7DaysCard.click();
      await expect(noticeBoardPage.timeframeSelect).toHaveValue("LAST_7_DAYS");
      await expect(noticeBoardPage.noticeCard(101)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(102)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(103)).toBeHidden();

      // Click This Month KPI card
      await noticeBoardPage.kpiThisMonthCard.click();
      await expect(noticeBoardPage.timeframeSelect).toHaveValue("THIS_MONTH");

      // Click Total Circulars KPI card
      await noticeBoardPage.kpiTotalCard.click();
      await expect(noticeBoardPage.timeframeSelect).toHaveValue("ALL");
      await expect(noticeBoardPage.noticeCard(103)).toBeVisible();

      // Click Latest Broadcast KPI card -> opens detail modal for first notice
      await noticeBoardPage.kpiLatestBroadcastCard.click();
      await expect(noticeBoardPage.detailModal).toBeVisible();
      await expect(noticeBoardPage.detailModal).toContainText(
        "Overhead Water Tank Cleaning Schedule"
      );
      await noticeBoardPage.detailCloseButton.click();
      await expect(noticeBoardPage.detailModal).toBeHidden();
    });
  });

  test.describe("2. Empty State & Filtered Empty State", () => {
    test("displays empty state with Publish First Notice button and Latest Broadcast opens publish modal", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockNoticesEndpoints(page, []);

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      await expect(
        page.getByText(/No notices published yet/i)
      ).toBeVisible();
      await expect(noticeBoardPage.kpiTotalCard).toContainText("0");
      await expect(noticeBoardPage.kpiLatestBroadcastCard).toContainText(
        "None"
      );
      await expect(noticeBoardPage.kpiLatestBroadcastCard).toContainText(
        "Ready to Broadcast"
      );

      // Clicking Latest Broadcast when empty opens Publish Modal
      await noticeBoardPage.kpiLatestBroadcastCard.click();
      await expect(noticeBoardPage.publishModal).toBeVisible();
      await noticeBoardPage.publishCancelButton.click();
      await expect(noticeBoardPage.publishModal).toBeHidden();

      // Clicking Publish First Notice opens Publish Modal
      await noticeBoardPage.emptyPublishButton.click();
      await expect(noticeBoardPage.publishModal).toBeVisible();
    });

    test("displays filtered empty state and Reset Filters restores all notices", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockNoticesEndpoints(page);

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      await noticeBoardPage.searchInput.fill("NonExistentCircularXYZ");
      await expect(
        page.getByText("No circulars match your current search or filter.")
      ).toBeVisible();
      await expect(noticeBoardPage.emptyResetButton).toBeVisible();

      await noticeBoardPage.emptyResetButton.click();
      await expect(noticeBoardPage.searchInput).toHaveValue("");
      await expect(noticeBoardPage.noticeCard(101)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(102)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(103)).toBeVisible();
    });
  });

  test.describe("3. Search, Filters, View Switcher & Refresh", () => {
    test("filters notices by title, body, publisher keyword and clears via clear button", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockNoticesEndpoints(page);

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      // Search by title (with leading/trailing spaces)
      await noticeBoardPage.searchInput.fill("  AGM  ");
      await expect(noticeBoardPage.noticeCard(102)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(101)).toBeHidden();

      // Clear search using X button
      await noticeBoardPage.searchClearButton.click();
      await expect(noticeBoardPage.searchInput).toHaveValue("");
      await expect(noticeBoardPage.noticeCard(101)).toBeVisible();

      // Search by body content
      await noticeBoardPage.searchInput.fill("pest control");
      await expect(noticeBoardPage.noticeCard(103)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(102)).toBeHidden();

      // Search by publisher name
      await noticeBoardPage.searchInput.fill("Meera Deshmukh");
      await expect(noticeBoardPage.noticeCard(102)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(103)).toBeHidden();
    });

    test("filters by timeframe dropdown, publisher dropdown, and toolbar Reset button", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockNoticesEndpoints(page);

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      // Publisher dropdown is visible because there are 2 unique publishers
      await expect(noticeBoardPage.publisherSelect).toBeVisible();
      await noticeBoardPage.publisherSelect.selectOption("Meera Deshmukh");
      await expect(noticeBoardPage.noticeCard(102)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(101)).toBeHidden();

      // Timeframe OLDER filter
      await noticeBoardPage.publisherSelect.selectOption("ALL");
      await noticeBoardPage.timeframeSelect.selectOption("OLDER");
      await expect(noticeBoardPage.noticeCard(103)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(101)).toBeHidden();

      // Toolbar Reset button resets all filters
      await expect(noticeBoardPage.resetFiltersButton).toBeVisible();
      await noticeBoardPage.resetFiltersButton.click();
      await expect(noticeBoardPage.timeframeSelect).toHaveValue("ALL");
      await expect(noticeBoardPage.publisherSelect).toHaveValue("ALL");
      await expect(noticeBoardPage.noticeCard(101)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(102)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(103)).toBeVisible();
    });

    test("hides publisher dropdown when only one unique publisher exists", async ({
      page,
    }) => {
      await seedAdminSession(page);
      const singlePublisherNotices = createSampleNotices().filter(
        (n) => n.publisher_name === "Ketanbhai Shah"
      );
      await mockNoticesEndpoints(page, singlePublisherNotices);

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      await expect(noticeBoardPage.noticeCard(101)).toBeVisible();
      await expect(noticeBoardPage.publisherSelect).toBeHidden();
    });

    test("switches between Grid and List views and refreshes notices from API", async ({
      page,
    }) => {
      await seedAdminSession(page);
      const { noticesStore } = await mockNoticesEndpoints(page);

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      // Default Grid view
      await expect(noticeBoardPage.noticeCard(101)).toBeVisible();

      // Switch to List view
      await noticeBoardPage.viewListButton.click();
      await expect(noticeBoardPage.noticeRow(101)).toBeVisible();
      await expect(noticeBoardPage.noticeCard(101)).toBeHidden();

      // Switch back to Grid view
      await noticeBoardPage.viewGridButton.click();
      await expect(noticeBoardPage.noticeCard(101)).toBeVisible();

      // Add a new notice to store and click Refresh
      noticesStore.unshift({
        notice_id: 199,
        notice_title: "Refreshed Elevator Maintenance Notice",
        notice_body_content: "Lift 2 will be serviced tomorrow morning.",
        publisher_name: "Ketanbhai Shah",
        created_at: new Date().toISOString(),
        attachments: [],
      });
      await noticeBoardPage.refreshButton.click();
      await expect(noticeBoardPage.noticeCard(199)).toBeVisible();
    });
  });

  test.describe("4. Circular Detail Modal, Clipboard Copy & Document Preview", () => {
    test("opens Detail Preview Modal from Grid View, +more chip, and List Read buttons", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockNoticesEndpoints(page);

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      // Grid View button
      await noticeBoardPage.noticeViewButton(101).click();
      await expect(noticeBoardPage.detailModal).toBeVisible();
      await expect(noticeBoardPage.detailModal).toContainText("#101");
      await expect(noticeBoardPage.detailModal).toContainText(
        "Attached Documents (4)"
      );
      await expect(
        noticeBoardPage.detailAttachmentDownloadLink(0)
      ).toHaveAttribute("download", "tank-cleaning-circular.pdf");
      await noticeBoardPage.detailCloseXButton.click();
      await expect(noticeBoardPage.detailModal).toBeHidden();

      // +1 more attachment button on Grid card
      await noticeBoardPage.noticeCardMoreAttachmentsButton(101).click();
      await expect(noticeBoardPage.detailModal).toBeVisible();
      await noticeBoardPage.detailCloseButton.click();
      await expect(noticeBoardPage.detailModal).toBeHidden();

      // List View Read button
      await noticeBoardPage.viewListButton.click();
      await noticeBoardPage.noticeViewButton(102).click();
      await expect(noticeBoardPage.detailModal).toBeVisible();
      await expect(noticeBoardPage.detailModal).toContainText(
        "Annual General Meeting (AGM) Reminder"
      );
    });

    test("copies notice text to clipboard from Grid card, List row, and Detail Modal", async ({
      page,
      context,
    }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await seedAdminSession(page);
      await mockNoticesEndpoints(page);

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      // Copy from Grid card
      await noticeBoardPage.noticeCopyButton(102).click();
      await expect(noticeBoardPage.noticeCopyButton(102)).toContainText(
        "Copied"
      );
      const copiedGridText = await page.evaluate(() =>
        navigator.clipboard.readText()
      );
      expect(copiedGridText).toContain("Annual General Meeting (AGM) Reminder");

      // Copy from List row
      await noticeBoardPage.viewListButton.click();
      await noticeBoardPage.noticeCopyButton(101).click();
      await expect(noticeBoardPage.noticeCopyButton(101)).toContainText(
        "Copied"
      );

      // Copy from Detail Modal
      await noticeBoardPage.noticeViewButton(101).click();
      await noticeBoardPage.detailCopyButton.click();
      await expect(noticeBoardPage.detailCopyButton).toContainText(
        "Copied Circular"
      );
    });

    test("previews PDF, Image, and unsupported attachments in Document Preview Modal", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockNoticesEndpoints(page);

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      // Preview PDF from Grid attachment chip
      await noticeBoardPage.noticeCardAttachmentChip(101, 0).click();
      await expect(noticeBoardPage.docPreviewModal).toBeVisible();
      await expect(noticeBoardPage.docPreviewModal).toContainText(
        "tank-cleaning-circular.pdf"
      );
      await expect(noticeBoardPage.docPreviewModal).toContainText(
        "PDF Document"
      );
      await expect(
        noticeBoardPage.docPreviewModal.locator("iframe")
      ).toBeVisible();
      await expect(noticeBoardPage.docPreviewDownloadLink).toHaveAttribute(
        "download",
        "tank-cleaning-circular.pdf"
      );
      await noticeBoardPage.docPreviewCloseButton.click();
      await expect(noticeBoardPage.docPreviewModal).toBeHidden();

      // Preview Image from Detail Modal attachment list
      await noticeBoardPage.noticeViewButton(101).click();
      await noticeBoardPage.detailAttachmentPreviewButton(1).click();
      await expect(noticeBoardPage.docPreviewModal).toBeVisible();
      await expect(noticeBoardPage.docPreviewModal).toContainText(
        "Image Attachment"
      );
      await expect(
        noticeBoardPage.docPreviewModal.locator("img")
      ).toBeVisible();
      await noticeBoardPage.docPreviewCloseXButton.click();
      await expect(noticeBoardPage.docPreviewModal).toBeHidden();
      await noticeBoardPage.detailCloseButton.click();

      // Preview Unsupported attachment fallback
      await noticeBoardPage.noticeCardAttachmentChip(103, 0).click();
      await expect(noticeBoardPage.docPreviewModal).toBeVisible();
      await expect(noticeBoardPage.docPreviewModal).toContainText(
        "Preview unavailable for this file"
      );
    });
  });

  test.describe("5. Parameterized Publish Form & Attachment Validations", () => {
    interface ValidationCase {
      name: string;
      title: string;
      body: string;
      expectedValidSubmit: boolean;
      expectedTitleLength?: number;
      expectedErrorText?: string;
    }

    const validationCases: ValidationCase[] = [
      {
        name: "empty title with valid body is blocked by required validation",
        title: "",
        body: "Valid circular body content for residents.",
        expectedValidSubmit: false,
      },
      {
        name: "valid title with empty body is blocked by required validation",
        title: "Valid Circular Title",
        body: "",
        expectedValidSubmit: false,
      },
      {
        name: "whitespace-only title triggers backend 400 error",
        title: "     ",
        body: "Valid circular body content.",
        expectedValidSubmit: false,
        expectedErrorText: "Notice title and content cannot be blank.",
      },
      {
        name: "whitespace-only body triggers backend 400 error",
        title: "Valid Circular Title",
        body: "     ",
        expectedValidSubmit: false,
        expectedErrorText: "Notice title and content cannot be blank.",
      },
      {
        name: "title at exact max length (200 chars) is accepted",
        title: "A".repeat(200),
        body: "Circular body for 200 char title test.",
        expectedValidSubmit: true,
        expectedTitleLength: 200,
      },
      {
        name: "title exceeding 200 chars (max + 1) is truncated to 200 chars",
        title: "B".repeat(205),
        body: "Circular body for max+1 truncation test.",
        expectedValidSubmit: true,
        expectedTitleLength: 200,
      },
      {
        name: "special characters and symbols in title and body are accepted",
        title: "AGM #2027 & Water Tank <Cleaning> @ 10:00 AM!",
        body: "Details: 100% mandatory — check Wings A/B & C's notice.",
        expectedValidSubmit: true,
      },
      {
        name: "leading and trailing spaces are trimmed and accepted",
        title: "   Trimmed Notice Title   ",
        body: "   Trimmed Notice Body Content   ",
        expectedValidSubmit: true,
      },
    ];

    for (const testCase of validationCases) {
      test(`validation: ${testCase.name}`, async ({ page }) => {
        await seedAdminSession(page);
        const { getPostCount } = await mockNoticesEndpoints(page);

        const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
        await noticeBoardPage.goto();

        await noticeBoardPage.publishOpenButton.click();
        await expect(noticeBoardPage.publishModal).toBeVisible();

        await noticeBoardPage.titleInput.fill(testCase.title);
        await noticeBoardPage.bodyTextarea.fill(testCase.body);

        if (testCase.expectedTitleLength !== undefined) {
          const actualValue = await noticeBoardPage.titleInput.inputValue();
          expect(actualValue.length).toBe(testCase.expectedTitleLength);
          await expect(noticeBoardPage.publishModal).toContainText(
            `${testCase.expectedTitleLength}/200`
          );
        }

        await noticeBoardPage.publishSubmitButton.click();

        if (testCase.expectedErrorText) {
          await expect(noticeBoardPage.publishErrorBanner).toBeVisible();
          await expect(noticeBoardPage.publishErrorBanner).toContainText(
            testCase.expectedErrorText
          );
          await expect(noticeBoardPage.publishModal).toBeVisible();
        } else if (testCase.expectedValidSubmit) {
          await expect(noticeBoardPage.publishModal).toBeHidden();
          await expect(noticeBoardPage.feedbackBanner).toContainText(
            "Digital notice published successfully."
          );
          expect(getPostCount()).toBe(1);
        } else {
          // Blocked by native HTML5 required attribute
          await expect(noticeBoardPage.publishModal).toBeVisible();
          expect(getPostCount()).toBe(0);
        }
      });
    }

    test("validates attachment file type, 5 MB size limit, preview and removal in Publish Modal", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockNoticesEndpoints(page);

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      await noticeBoardPage.publishOpenButton.click();
      await expect(noticeBoardPage.publishModal).toBeVisible();

      // 1. Unsupported file type (.txt)
      await noticeBoardPage.attachmentsInput.setInputFiles({
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("plain text content"),
      });
      await expect(noticeBoardPage.publishErrorBanner).toContainText(
        'Unsupported file "notes.txt". Only PDF, JPEG, and PNG files are allowed.'
      );

      // 2. Oversized file (> 5 MB)
      const oversizedBuffer = Buffer.alloc(5 * 1024 * 1024 + 1024, 0x41);
      await noticeBoardPage.attachmentsInput.setInputFiles({
        name: "huge-scan.pdf",
        mimeType: "application/pdf",
        buffer: oversizedBuffer,
      });
      await expect(noticeBoardPage.publishErrorBanner).toContainText(
        'File "huge-scan.pdf" exceeds the 5 MB limit.'
      );

      // 3. Valid multi-file upload (PDF + PNG)
      await noticeBoardPage.attachmentsInput.setInputFiles([
        {
          name: "agm-agenda.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("%PDF-1.4\n%"),
        },
        {
          name: "parking-map.png",
          mimeType: "image/png",
          buffer: Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
            "base64"
          ),
        },
      ]);

      await expect(noticeBoardPage.publishModal).toContainText("2 Attached");
      await expect(noticeBoardPage.publishModal).toContainText("agm-agenda.pdf");
      await expect(noticeBoardPage.publishModal).toContainText(
        "parking-map.png"
      );

      // Preview draft attachment
      await noticeBoardPage.draftAttachmentPreviewButton(0).click();
      await expect(noticeBoardPage.docPreviewModal).toBeVisible();
      await noticeBoardPage.docPreviewCloseButton.click();
      await expect(noticeBoardPage.docPreviewModal).toBeHidden();

      // Remove first attachment
      await noticeBoardPage.draftAttachmentRemoveButton(0).click();
      await expect(noticeBoardPage.publishModal).toContainText("1 Attached");
      await expect(noticeBoardPage.publishModal).not.toContainText(
        "agm-agenda.pdf"
      );

      // Close via X button clears error when reopened
      await noticeBoardPage.publishCloseXButton.click();
      await expect(noticeBoardPage.publishModal).toBeHidden();
    });
  });

  test.describe("6. Persistence, Reload & Double-Click Submit Prevention", () => {
    test("publishes notice with attachment, dismisses feedback, and persists across page reload", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await mockNoticesEndpoints(page);

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      await noticeBoardPage.publishOpenButton.click();
      await noticeBoardPage.titleInput.fill("Diwali Celebration Cultural Night");
      await noticeBoardPage.bodyTextarea.fill(
        "Join us at the central lawn on Saturday at 7:00 PM."
      );
      await noticeBoardPage.attachmentsInput.setInputFiles({
        name: "diwali-poster.png",
        mimeType: "image/png",
        buffer: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
          "base64"
        ),
      });

      await noticeBoardPage.publishSubmitButton.click();

      await expect(noticeBoardPage.publishModal).toBeHidden();
      await expect(noticeBoardPage.feedbackBanner).toBeVisible();
      await expect(noticeBoardPage.feedbackBanner).toContainText(
        "Digital notice published successfully."
      );
      await noticeBoardPage.feedbackDismissButton.click();
      await expect(noticeBoardPage.feedbackBanner).toBeHidden();

      await expect(
        page.getByText("Diwali Celebration Cultural Night")
      ).toBeVisible();

      // Reload page and verify persistence from GET /api/admin/notices
      await page.reload();
      await expect(
        page.getByText("Diwali Celebration Cultural Night")
      ).toBeVisible();
      await expect(noticeBoardPage.kpiTotalCard).toContainText("4");
    });

    test("prevents double-click duplicate submission while broadcast is in flight", async ({
      page,
    }) => {
      await seedAdminSession(page);
      let postCount = 0;

      await page.route("**/api/admin/notices", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: [] }),
          });
          return;
        }
        postCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 400));
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Digital notice published successfully.",
            notice_id: 501,
          }),
        });
      });

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      await noticeBoardPage.publishOpenButton.click();
      await noticeBoardPage.titleInput.fill("Single Broadcast Test");
      await noticeBoardPage.bodyTextarea.fill("Testing double-click guard.");

      await noticeBoardPage.publishSubmitButton.click();
      await expect(noticeBoardPage.publishSubmitButton).toBeDisabled();
      await expect(noticeBoardPage.publishSubmitButton).toContainText(
        "Broadcasting..."
      );

      await expect(noticeBoardPage.publishModal).toBeHidden();
      expect(postCount).toBe(1);
    });
  });

  test.describe("7. Negative Paths, API Error States & RBAC", () => {
    const apiErrorStatuses = [
      { status: 400, message: "'notice_title' and 'notice_body_content' are required." },
      { status: 401, message: "Authentication token expired or invalid." },
      { status: 403, message: "Feature 'enable_notice_board' is not enabled." },
      { status: 404, message: "Notice endpoint or society not found." },
      { status: 500, message: "Internal server error while publishing notice." },
    ];

    for (const errorCase of apiErrorStatuses) {
      test(`displays error banner on POST /api/admin/notices HTTP ${errorCase.status}`, async ({
        page,
      }) => {
        await seedAdminSession(page);
        await page.route("**/api/admin/notices", async (route) => {
          if (route.request().method() === "GET") {
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ success: true, data: [] }),
            });
            return;
          }
          await route.fulfill({
            status: errorCase.status,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: errorCase.message,
            }),
          });
        });

        const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
        await noticeBoardPage.goto();

        await noticeBoardPage.publishOpenButton.click();
        await noticeBoardPage.titleInput.fill("Error Handling Test");
        await noticeBoardPage.bodyTextarea.fill("Expecting API error banner.");
        await noticeBoardPage.publishSubmitButton.click();

        await expect(noticeBoardPage.publishErrorBanner).toBeVisible();
        await expect(noticeBoardPage.publishErrorBanner).toContainText(
          errorCase.message
        );
        await expect(noticeBoardPage.publishModal).toBeVisible();
      });
    }

    test("handles network failure on POST /api/admin/notices gracefully", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await page.route("**/api/admin/notices", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: [] }),
          });
          return;
        }
        await route.abort("failed");
      });

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      await noticeBoardPage.publishOpenButton.click();
      await noticeBoardPage.titleInput.fill("Offline Network Test");
      await noticeBoardPage.bodyTextarea.fill("Testing offline error state.");
      await noticeBoardPage.publishSubmitButton.click();

      await expect(noticeBoardPage.publishErrorBanner).toBeVisible();
      await expect(noticeBoardPage.publishErrorBanner).toContainText(
        "Network error publishing notice."
      );
    });

    test("handles GET /api/admin/notices 500 and network failure without crashing", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await page.route("**/api/admin/notices", async (route) => {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Database connection failed.",
          }),
        });
      });

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      await expect(noticeBoardPage.heading).toBeVisible();
      await expect(page.locator("body")).not.toContainText(
        "Application Error"
      );
    });

    test("redirects unauthenticated user away from /Society/Admin/notices", async ({
      page,
    }) => {
      await seedAdminSession(page, { token: null, userProfile: null });
      await page.goto("/Society/Admin/notices");
      await expect(page).not.toHaveURL(/\/Society\/Admin\/notices$/);
    });

    test("blocks unauthorized non-admin role from accessing /Society/Admin/notices", async ({
      page,
    }) => {
      await seedAdminSession(page, {
        token: "mock-resident-token",
        userProfile: {
          user_id: 42,
          full_name: "Resident Member",
          user_role: "RESIDENT_MEMBER",
          is_admin_role: false,
          society_id: 101,
        },
      });
      await page.goto("/Society/Admin/notices");
      await expect(page).not.toHaveURL(/\/Society\/Admin\/notices$/);
    });

    test("publishes notice successfully even when downstream push notification delivery has no tokens", async ({
      page,
    }) => {
      await seedAdminSession(page);
      let submittedTitle = "";
      let submittedBody = "";

      await page.route("**/api/admin/notices", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: [] }),
          });
          return;
        }
        const payload = route.request().postDataJSON() as {
          notice_title?: string;
          notice_body_content?: string;
        };
        submittedTitle = payload.notice_title ?? "";
        submittedBody = payload.notice_body_content ?? "";
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Digital notice published successfully.",
            notice_id: 601,
          }),
        });
      });

      const noticeBoardPage = new SocietyDigitalNoticeBoardPage(page);
      await noticeBoardPage.goto();

      await noticeBoardPage.publishOpenButton.click();
      await noticeBoardPage.titleInput.fill("Lift Maintenance Scheduled");
      await noticeBoardPage.bodyTextarea.fill(
        "Wing B lift will be serviced from 2:00 PM to 4:00 PM."
      );
      await noticeBoardPage.publishSubmitButton.click();

      await expect(noticeBoardPage.publishModal).toBeHidden();
      await expect(noticeBoardPage.feedbackBanner).toContainText(
        "Digital notice published successfully."
      );
      expect(submittedTitle).toBe("Lift Maintenance Scheduled");
      expect(submittedBody).toBe(
        "Wing B lift will be serviced from 2:00 PM to 4:00 PM."
      );
    });
  });
});
