import { Page, Route } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import { PollsAndDocumentsManagementPage } from "../pages/PollsAndDocumentsManagementPage";

interface PollOption {
  option_id: number;
  label: string;
  votes: number;
}

interface PollItem {
  poll_id: number;
  title: string;
  description: string;
  poll_type: "SINGLE" | "MULTIPLE";
  poll_status: "OPEN" | "CLOSED";
  options: PollOption[];
}

interface VaultDocumentItem {
  document_id: number;
  document_title: string;
  folder_name: string;
  access_scope: "RESIDENT_TENANT" | "OWNER_ONLY";
  file_name: string;
  file_url: string;
  file_size_label: string;
}

interface EmergencyContactItem {
  contact_id: number;
  title: string;
  subtitle: string;
  phone_number: string;
}

const SAMPLE_POLLS: PollItem[] = [
  {
    poll_id: 101,
    title: "Install EV Charging Stations in Basement",
    description: "Proposal to install 6 shared 7.4kW AC chargers in B1.",
    poll_type: "SINGLE",
    poll_status: "OPEN",
    options: [
      { option_id: 1, label: "Yes, Approve Budget", votes: 42 },
      { option_id: 2, label: "No, Defer to Next AGM", votes: 11 },
    ],
  },
  {
    poll_id: 102,
    title: "Diwali Cultural Event Activities",
    description: "Select preferred activities for community evening.",
    poll_type: "MULTIPLE",
    poll_status: "CLOSED",
    options: [
      { option_id: 3, label: "Garba Night", votes: 58 },
      { option_id: 4, label: "Kids Talent Show", votes: 34 },
      { option_id: 5, label: "Community Dinner", votes: 67 },
    ],
  },
];

const SAMPLE_DOCUMENTS: VaultDocumentItem[] = [
  {
    document_id: 201,
    document_title: "Registered Society Bye-Laws 2026",
    folder_name: "Bylaws",
    access_scope: "RESIDENT_TENANT",
    file_name: "society_bylaws_2026.pdf",
    file_url: "/uploads/documents/society_bylaws_2026.pdf",
    file_size_label: "1.4 MB",
  },
  {
    document_id: 202,
    document_title: "FY 2025-26 Statutory Audit Report",
    folder_name: "Audit Reports",
    access_scope: "OWNER_ONLY",
    file_name: "audit_report_fy26.pdf",
    file_url: "/uploads/documents/audit_report_fy26.pdf",
    file_size_label: "820 KB",
  },
];

const SAMPLE_CONTACTS: EmergencyContactItem[] = [
  {
    contact_id: 301,
    title: "Main Gate Security",
    subtitle: "24x7 Intercom Desk",
    phone_number: "+91 98765 00100",
  },
  {
    contact_id: 302,
    title: "Lift Maintenance Technician",
    subtitle: "Otis Emergency Breakdown",
    phone_number: "1800-209-6847",
  },
];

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
    { tokenValue: authToken, userValue: userProfile }
  );
}

interface MockCommunityApiState {
  polls: PollItem[];
  documents: VaultDocumentItem[];
  contacts: EmergencyContactItem[];
  nextPollId: number;
  nextDocId: number;
  nextContactId: number;
}

async function setupStatefulCommunityMocks(
  page: Page,
  initial?: {
    polls?: PollItem[];
    documents?: VaultDocumentItem[];
    contacts?: EmergencyContactItem[];
  }
): Promise<MockCommunityApiState> {
  const state: MockCommunityApiState = {
    polls: structuredClone(initial?.polls ?? SAMPLE_POLLS),
    documents: structuredClone(initial?.documents ?? SAMPLE_DOCUMENTS),
    contacts: structuredClone(initial?.contacts ?? SAMPLE_CONTACTS),
    nextPollId: 500,
    nextDocId: 600,
    nextContactId: 700,
  };

  await page.route("**/api/community/polls", async (route: Route) => {
    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.polls }),
      });
      return;
    }
    if (method === "POST") {
      const payload = route.request().postDataJSON() as {
        title?: string;
        description?: string;
        poll_type?: "SINGLE" | "MULTIPLE";
        options?: string[];
      };
      const cleanTitle = (payload.title || "").trim();
      const cleanOptions = (payload.options || [])
        .map((opt) => opt.trim())
        .filter(Boolean);
      if (!cleanTitle) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Poll title is required.",
          }),
        });
        return;
      }
      if (cleanOptions.length < 2) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "At least two poll options are required.",
          }),
        });
        return;
      }
      const newPollId = ++state.nextPollId;
      state.polls.unshift({
        poll_id: newPollId,
        title: cleanTitle,
        description: (payload.description || "").trim(),
        poll_type: payload.poll_type === "MULTIPLE" ? "MULTIPLE" : "SINGLE",
        poll_status: "OPEN",
        options: cleanOptions.map((label, idx) => ({
          option_id: newPollId * 10 + idx + 1,
          label,
          votes: 0,
        })),
      });
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Poll published successfully.",
          data: { poll_id: newPollId },
        }),
      });
      return;
    }
    await route.fallback();
  });

  await page.route("**/api/community/polls/*/status", async (route: Route) => {
    const urlParts = route.request().url().split("/");
    const pollId = Number(urlParts[urlParts.length - 2]);
    const payload = route.request().postDataJSON() as { poll_status?: string };
    const target = state.polls.find((item) => item.poll_id === pollId);
    if (!target) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Poll not found." }),
      });
      return;
    }
    const nextStatus = payload.poll_status === "CLOSED" ? "CLOSED" : "OPEN";
    target.poll_status = nextStatus;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: `Poll marked as ${nextStatus}.`,
      }),
    });
  });

  await page.route("**/api/community/documents", async (route: Route) => {
    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.documents }),
      });
      return;
    }
    if (method === "POST") {
      const payload = route.request().postDataJSON() as {
        document_title?: string;
        folder_name?: string;
        access_scope?: "RESIDENT_TENANT" | "OWNER_ONLY";
        file_name?: string;
        file_data_url?: string;
        file_size_label?: string;
      };
      const cleanTitle = (payload.document_title || "").trim();
      if (!cleanTitle || !payload.file_data_url) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "document_title and file_data_url are required.",
          }),
        });
        return;
      }
      const newDocId = ++state.nextDocId;
      state.documents.unshift({
        document_id: newDocId,
        document_title: cleanTitle,
        folder_name: payload.folder_name || "General",
        access_scope:
          payload.access_scope === "OWNER_ONLY"
            ? "OWNER_ONLY"
            : "RESIDENT_TENANT",
        file_name: payload.file_name || "document.pdf",
        file_url: `/uploads/documents/soc_doc_${newDocId}.pdf`,
        file_size_label: payload.file_size_label || "1 KB",
      });
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Society document uploaded.",
          data: { document_id: newDocId },
        }),
      });
      return;
    }
    await route.fallback();
  });

  await page.route("**/api/community/documents/*", async (route: Route) => {
    if (route.request().method() !== "DELETE") {
      await route.fallback();
      return;
    }
    const docId = Number(route.request().url().split("/").pop());
    const idx = state.documents.findIndex((item) => item.document_id === docId);
    if (idx === -1) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Document not found." }),
      });
      return;
    }
    state.documents.splice(idx, 1);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, message: "Document removed." }),
    });
  });

  await page.route("**/api/community/emergency-contacts", async (route: Route) => {
    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.contacts }),
      });
      return;
    }
    if (method === "POST") {
      const payload = route.request().postDataJSON() as {
        title?: string;
        subtitle?: string;
        phone_number?: string;
      };
      const cleanTitle = (payload.title || "").trim();
      const cleanPhone = (payload.phone_number || "").trim();
      if (!cleanTitle || !cleanPhone) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Contact title and phone_number are required.",
          }),
        });
        return;
      }
      const newContactId = ++state.nextContactId;
      state.contacts.push({
        contact_id: newContactId,
        title: cleanTitle,
        subtitle: (payload.subtitle || "").trim(),
        phone_number: cleanPhone,
      });
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Emergency contact added.",
          data: { contact_id: newContactId },
        }),
      });
      return;
    }
    await route.fallback();
  });

  await page.route(
    "**/api/community/emergency-contacts/*",
    async (route: Route) => {
      if (route.request().method() !== "DELETE") {
        await route.fallback();
        return;
      }
      const contactId = Number(route.request().url().split("/").pop());
      const idx = state.contacts.findIndex(
        (item) => item.contact_id === contactId
      );
      if (idx === -1) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Emergency contact not found.",
          }),
        });
        return;
      }
      state.contacts.splice(idx, 1);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Emergency contact removed.",
        }),
      });
    }
  );

  return state;
}

test.describe("W-23: Polls, Document Vault & Emergency Contacts Management", () => {
  test.describe("Route Guards & RBAC", () => {
    test("redirects unauthenticated user to /Society/Admin/login", async ({
      page,
    }) => {
      await seedAdminSession(page, { token: null, userProfile: null });
      await page.goto("/Society/Admin/polls-documents");
      await expect(page).toHaveURL(/\/Society\/Admin\/login$/);
    });

    test("redirects committee user lacking 'notices' permission to first permitted route", async ({
      page,
    }) => {
      await seedAdminSession(page, {
        userProfile: {
          user_id: 22,
          full_name: "Treasurer User",
          user_role: "COMMITTEE_MEMBER",
          is_admin_role: false,
          society_id: 101,
          web_permissions: ["billing"],
        },
      });
      await page.goto("/Society/Admin/polls-documents");
      await expect(page).toHaveURL(/\/Society\/Admin\/billing$/);
    });

    test("allows committee user with explicit 'notices' permission to access page", async ({
      page,
    }) => {
      await seedAdminSession(page, {
        userProfile: {
          user_id: 23,
          full_name: "Secretary User",
          user_role: "COMMITTEE_MEMBER",
          is_admin_role: false,
          society_id: 101,
          web_permissions: ["notices"],
        },
      });
      await setupStatefulCommunityMocks(page);
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();

      await expect(communityPage.pollsTab).toBeVisible();
      await expect(communityPage.pollsTab).toContainText("Polls & Voting (2)");
    });
  });

  test.describe("Tab Navigation & Empty States", () => {
    test("renders empty counts (0) across all three tabs when society has no data", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page, {
        polls: [],
        documents: [],
        contacts: [],
      });
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();

      await expect(communityPage.pollsTab).toContainText("Polls & Voting (0)");
      await expect(communityPage.documentsTab).toContainText(
        "Document Vault (0)"
      );
      await expect(communityPage.contactsTab).toContainText(
        "Emergency Contacts (0)"
      );
      await expect(communityPage.statusNotice).toBeHidden();
    });

    test("switches cleanly between Polls, Document Vault, and Emergency Contacts tabs", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();

      await expect(communityPage.pollCreateForm).toBeVisible();
      await expect(communityPage.pollsTab).toHaveClass(/bg-blue-600/);

      await communityPage.selectTab("documents");
      await expect(communityPage.docUploadForm).toBeVisible();
      await expect(communityPage.documentsTab).toHaveClass(/bg-blue-600/);
      await expect(communityPage.pollCreateForm).toBeHidden();

      await communityPage.selectTab("contacts");
      await expect(communityPage.contactForm).toBeVisible();
      await expect(communityPage.contactsTab).toHaveClass(/bg-blue-600/);
      await expect(communityPage.docUploadForm).toBeHidden();

      await communityPage.selectTab("polls");
      await expect(communityPage.pollCreateForm).toBeVisible();
    });
  });

  test.describe("Parameterized Field Validations", () => {
    interface ValidationCase {
      name: string;
      tab: "polls" | "documents" | "contacts";
      mode: "html5_required" | "backend_400";
      fillAction: (communityPage: PollsAndDocumentsManagementPage) => Promise<void>;
      expectedErrorText?: string;
      invalidLocator?: (communityPage: PollsAndDocumentsManagementPage) => ReturnType<Page["getByTestId"]>;
    }

    const validationCases: ValidationCase[] = [
      {
        name: "poll title empty triggers HTML5 required constraint",
        tab: "polls",
        mode: "html5_required",
        fillAction: async (communityPage) => {
          await communityPage.pollTitleInput.fill("");
          await communityPage.pollPublishButton.click();
        },
        invalidLocator: (communityPage) => communityPage.pollTitleInput,
      },
      {
        name: "poll title whitespace-only triggers backend 400 error banner",
        tab: "polls",
        mode: "backend_400",
        fillAction: async (communityPage) => {
          await communityPage.pollTitleInput.fill("   ");
          await communityPage.pollOptionsTextarea.fill("Yes\nNo");
          await communityPage.pollPublishButton.click();
        },
        expectedErrorText: "Poll title is required.",
      },
      {
        name: "poll options empty triggers HTML5 required constraint",
        tab: "polls",
        mode: "html5_required",
        fillAction: async (communityPage) => {
          await communityPage.pollTitleInput.fill("Solar Roof Installation");
          await communityPage.pollOptionsTextarea.fill("");
          await communityPage.pollPublishButton.click();
        },
        invalidLocator: (communityPage) => communityPage.pollOptionsTextarea,
      },
      {
        name: "poll with single option triggers backend 400 error banner",
        tab: "polls",
        mode: "backend_400",
        fillAction: async (communityPage) => {
          await communityPage.pollTitleInput.fill("Solar Roof Installation");
          await communityPage.pollOptionsTextarea.fill("Only Option");
          await communityPage.pollPublishButton.click();
        },
        expectedErrorText: "At least two poll options are required.",
      },
      {
        name: "poll with only one non-empty line and blank lines triggers backend 400",
        tab: "polls",
        mode: "backend_400",
        fillAction: async (communityPage) => {
          await communityPage.pollTitleInput.fill("Gym Timings");
          await communityPage.pollOptionsTextarea.fill("6 AM\n   \n");
          await communityPage.pollPublishButton.click();
        },
        expectedErrorText: "At least two poll options are required.",
      },
      {
        name: "document title empty triggers HTML5 required constraint",
        tab: "documents",
        mode: "html5_required",
        fillAction: async (communityPage) => {
          await communityPage.docTitleInput.fill("");
          await communityPage.docUploadButton.click();
        },
        invalidLocator: (communityPage) => communityPage.docTitleInput,
      },
      {
        name: "document file missing triggers HTML5 required constraint",
        tab: "documents",
        mode: "html5_required",
        fillAction: async (communityPage) => {
          await communityPage.docTitleInput.fill("Annual Budget 2027");
          await communityPage.docUploadButton.click();
        },
        invalidLocator: (communityPage) => communityPage.docFileInput,
      },
      {
        name: "document title whitespace-only with file triggers backend 400",
        tab: "documents",
        mode: "backend_400",
        fillAction: async (communityPage) => {
          await communityPage.docTitleInput.fill("   ");
          await communityPage.docFileInput.setInputFiles({
            name: "blank.pdf",
            mimeType: "application/pdf",
            buffer: Buffer.from("%PDF-1.4 test"),
          });
          await communityPage.docUploadButton.click();
        },
        expectedErrorText: "document_title and file_data_url are required.",
      },
      {
        name: "emergency contact title empty triggers HTML5 required constraint",
        tab: "contacts",
        mode: "html5_required",
        fillAction: async (communityPage) => {
          await communityPage.contactTitleInput.fill("");
          await communityPage.contactPhoneInput.fill("101");
          await communityPage.contactAddButton.click();
        },
        invalidLocator: (communityPage) => communityPage.contactTitleInput,
      },
      {
        name: "emergency contact phone empty triggers HTML5 required constraint",
        tab: "contacts",
        mode: "html5_required",
        fillAction: async (communityPage) => {
          await communityPage.contactTitleInput.fill("Fire Brigade");
          await communityPage.contactPhoneInput.fill("");
          await communityPage.contactAddButton.click();
        },
        invalidLocator: (communityPage) => communityPage.contactPhoneInput,
      },
      {
        name: "emergency contact whitespace-only title triggers backend 400",
        tab: "contacts",
        mode: "backend_400",
        fillAction: async (communityPage) => {
          await communityPage.contactTitleInput.fill("   ");
          await communityPage.contactPhoneInput.fill("101");
          await communityPage.contactAddButton.click();
        },
        expectedErrorText: "Contact title and phone_number are required.",
      },
      {
        name: "emergency contact whitespace-only phone triggers backend 400",
        tab: "contacts",
        mode: "backend_400",
        fillAction: async (communityPage) => {
          await communityPage.contactTitleInput.fill("Fire Brigade");
          await communityPage.contactPhoneInput.fill("   ");
          await communityPage.contactAddButton.click();
        },
        expectedErrorText: "Contact title and phone_number are required.",
      },
    ];

    for (const testCase of validationCases) {
      test(testCase.name, async ({ page }) => {
        await seedAdminSession(page);
        await setupStatefulCommunityMocks(page);
        const communityPage = new PollsAndDocumentsManagementPage(page);
        await communityPage.goto();

        if (testCase.tab !== "polls") {
          await communityPage.selectTab(testCase.tab);
        }

        await testCase.fillAction(communityPage);

        if (testCase.mode === "html5_required" && testCase.invalidLocator) {
          const isValid = await testCase
            .invalidLocator(communityPage)
            .evaluate((el) => (el as HTMLInputElement).checkValidity());
          expect(isValid).toBe(false);
        } else if (
          testCase.mode === "backend_400" &&
          testCase.expectedErrorText
        ) {
          await expect(communityPage.statusNotice).toBeVisible();
          await expect(communityPage.statusNotice).toContainText(
            testCase.expectedErrorText
          );
          await expect(communityPage.statusNotice).toHaveClass(/bg-rose-50/);
        }
      });
    }
  });

  test.describe("Polls & Voting CRUD & Persistence", () => {
    test("displays existing polls with options, vote counts, and status toggle labels", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();

      const openPoll = communityPage.pollCard(101);
      await expect(openPoll).toContainText(
        "Install EV Charging Stations in Basement"
      );
      await expect(openPoll).toContainText("Yes, Approve Budget");
      await expect(openPoll).toContainText("42 vote(s)");
      await expect(communityPage.pollToggleStatusButton(101)).toHaveText(
        "Close Poll"
      );

      const closedPoll = communityPage.pollCard(102);
      await expect(closedPoll).toContainText("Diwali Cultural Event Activities");
      await expect(closedPoll).toContainText("67 vote(s)");
      await expect(communityPage.pollToggleStatusButton(102)).toHaveText(
        "Reopen Poll"
      );
    });

    test("creates a SINGLE choice poll with trimmed options, resets inputs, and persists across reload", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();

      await communityPage.pollTitleInput.fill("  Approve CCTV Upgrade  ");
      await communityPage.pollDescriptionTextarea.fill(
        "Replace 12 analog cameras with 4K IP cameras."
      );
      await communityPage.pollTypeSelect.selectOption("SINGLE");
      await communityPage.pollOptionsTextarea.fill(
        "  Approve  \n\n  Reject  \n  Request Vendor Quotes  "
      );
      await communityPage.pollPublishButton.click();

      await expect(communityPage.statusNotice).toContainText(
        "Poll published successfully."
      );
      await expect(communityPage.statusNotice).toHaveClass(/bg-emerald-50/);
      await expect(communityPage.pollTitleInput).toHaveValue("");
      await expect(communityPage.pollDescriptionTextarea).toHaveValue("");
      await expect(communityPage.pollsTab).toContainText("Polls & Voting (3)");
      await expect(communityPage.pollCard(501)).toContainText(
        "Approve CCTV Upgrade"
      );
      await expect(communityPage.pollCard(501)).toContainText(
        "Request Vendor Quotes"
      );

      await page.reload();
      await expect(communityPage.pollsTab).toContainText("Polls & Voting (3)");
      await expect(communityPage.pollCard(501)).toContainText(
        "Approve CCTV Upgrade"
      );
    });

    test("creates a MULTIPLE choice poll with special characters in title", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();

      await communityPage.pollTitleInput.fill(
        'Weekend Yoga & Aerobics — Wing "A" & "B"'
      );
      await communityPage.pollTypeSelect.selectOption("MULTIPLE");
      await communityPage.pollOptionsTextarea.fill(
        "Saturday 7 AM\nSunday 7 AM\nWednesday 6 PM"
      );
      await communityPage.pollPublishButton.click();

      await expect(communityPage.statusNotice).toContainText(
        "Poll published successfully."
      );
      await expect(communityPage.pollCard(501)).toContainText(
        'Weekend Yoga & Aerobics — Wing "A" & "B"'
      );
    });

    test("toggles poll status OPEN -> CLOSED -> OPEN and persists across reload", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();

      const toggleBtn = communityPage.pollToggleStatusButton(101);
      await expect(toggleBtn).toHaveText("Close Poll");
      await toggleBtn.click();
      await expect(toggleBtn).toHaveText("Reopen Poll");

      await page.reload();
      await expect(communityPage.pollToggleStatusButton(101)).toHaveText(
        "Reopen Poll"
      );

      await communityPage.pollToggleStatusButton(101).click();
      await expect(communityPage.pollToggleStatusButton(101)).toHaveText(
        "Close Poll"
      );
    });
  });

  test.describe("Document Vault CRUD & Persistence", () => {
    test("renders existing documents with folder, access scope, and external link", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();
      await communityPage.selectTab("documents");

      const row201 = communityPage.documentRow(201);
      await expect(row201).toContainText("Registered Society Bye-Laws 2026");
      await expect(row201).toContainText("Bylaws");
      await expect(row201).toContainText("RESIDENT_TENANT");
      await expect(communityPage.documentLink(201)).toHaveAttribute(
        "target",
        "_blank"
      );

      const row202 = communityPage.documentRow(202);
      await expect(row202).toContainText("Audit Reports");
      await expect(row202).toContainText("OWNER_ONLY");
    });

    test("uploads a PDF document to AGM Minutes with OWNER_ONLY scope and persists", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();
      await communityPage.selectTab("documents");

      await communityPage.docTitleInput.fill("AGM Minutes Jan 2027");
      await communityPage.docFolderSelect.selectOption("AGM Minutes");
      await communityPage.docScopeSelect.selectOption("OWNER_ONLY");
      await communityPage.docFileInput.setInputFiles({
        name: "agm_jan_2027.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4 AGM Minutes Content"),
      });
      await communityPage.docUploadButton.click();

      await expect(communityPage.statusNotice).toContainText(
        "Society document uploaded."
      );
      await expect(communityPage.docTitleInput).toHaveValue("");
      await expect(communityPage.documentsTab).toContainText(
        "Document Vault (3)"
      );

      const createdRow = communityPage.documentRow(601);
      await expect(createdRow).toContainText("AGM Minutes Jan 2027");
      await expect(createdRow).toContainText("AGM Minutes");
      await expect(createdRow).toContainText("OWNER_ONLY");

      await page.reload();
      await communityPage.selectTab("documents");
      await expect(communityPage.documentRow(601)).toContainText(
        "AGM Minutes Jan 2027"
      );
    });

    test("deletes a document from the vault and persists removal across reload", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();
      await communityPage.selectTab("documents");

      await expect(communityPage.documentRow(201)).toBeVisible();
      await communityPage.documentDeleteButton(201).click();

      await expect(communityPage.documentRow(201)).toBeHidden();
      await expect(communityPage.documentsTab).toContainText(
        "Document Vault (1)"
      );

      await page.reload();
      await communityPage.selectTab("documents");
      await expect(communityPage.documentRow(201)).toBeHidden();
      await expect(communityPage.documentsTab).toContainText(
        "Document Vault (1)"
      );
    });
  });

  test.describe("Emergency Contacts CRUD & Persistence", () => {
    test("creates an emergency contact with subtitle, resets form, and persists across reload", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();
      await communityPage.selectTab("contacts");

      await communityPage.contactTitleInput.fill("Society Electrician");
      await communityPage.contactSubtitleInput.fill(
        "DG Backup & Panel Support"
      );
      await communityPage.contactPhoneInput.fill("+91 98250 11223");
      await communityPage.contactAddButton.click();

      await expect(communityPage.statusNotice).toContainText(
        "Emergency contact added."
      );
      await expect(communityPage.contactTitleInput).toHaveValue("");
      await expect(communityPage.contactSubtitleInput).toHaveValue("");
      await expect(communityPage.contactPhoneInput).toHaveValue("");
      await expect(communityPage.contactsTab).toContainText(
        "Emergency Contacts (3)"
      );

      const newRow = communityPage.contactRow(701);
      await expect(newRow).toContainText("Society Electrician");
      await expect(newRow).toContainText("DG Backup & Panel Support");
      await expect(newRow).toContainText("+91 98250 11223");

      await page.reload();
      await communityPage.selectTab("contacts");
      await expect(communityPage.contactRow(701)).toContainText(
        "Society Electrician"
      );
    });

    test("creates an emergency contact without optional subtitle", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();
      await communityPage.selectTab("contacts");

      await communityPage.contactTitleInput.fill("Nearest Ambulance");
      await communityPage.contactPhoneInput.fill("108");
      await communityPage.contactAddButton.click();

      await expect(communityPage.statusNotice).toContainText(
        "Emergency contact added."
      );
      await expect(communityPage.contactRow(701)).toContainText(
        "Nearest Ambulance"
      );
      await expect(communityPage.contactRow(701)).toContainText("108");
    });

    test("deletes an emergency contact and persists removal across reload", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();
      await communityPage.selectTab("contacts");

      await expect(communityPage.contactRow(301)).toBeVisible();
      await communityPage.contactDeleteButton(301).click();

      await expect(communityPage.contactRow(301)).toBeHidden();
      await expect(communityPage.contactsTab).toContainText(
        "Emergency Contacts (1)"
      );

      await page.reload();
      await communityPage.selectTab("contacts");
      await expect(communityPage.contactRow(301)).toBeHidden();
    });
  });

  test.describe("Negative Paths & API Error Handling", () => {
    test("displays error notice when POST /api/community/polls returns 403 Forbidden", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      await page.route("**/api/community/polls", async (route: Route) => {
        if (route.request().method() === "POST") {
          await route.fulfill({
            status: 403,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: "Insufficient permission to publish polls.",
            }),
          });
          return;
        }
        await route.fallback();
      });

      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();
      await communityPage.pollTitleInput.fill("Unauthorized Poll");
      await communityPage.pollPublishButton.click();

      await expect(communityPage.statusNotice).toContainText(
        "Insufficient permission to publish polls."
      );
      await expect(communityPage.statusNotice).toHaveClass(/bg-rose-50/);
    });

    test("displays error notice when POST /api/community/documents returns 500 Server Error", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      await page.route("**/api/community/documents", async (route: Route) => {
        if (route.request().method() === "POST") {
          await route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: "Document storage unavailable.",
            }),
          });
          return;
        }
        await route.fallback();
      });

      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();
      await communityPage.selectTab("documents");
      await communityPage.docTitleInput.fill("Insurance Policy");
      await communityPage.docFileInput.setInputFiles({
        name: "policy.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4"),
      });
      await communityPage.docUploadButton.click();

      await expect(communityPage.statusNotice).toContainText(
        "Document storage unavailable."
      );
    });

    test("displays error notice when POST /api/community/emergency-contacts returns 401 Unauthorized", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      await page.route(
        "**/api/community/emergency-contacts",
        async (route: Route) => {
          if (route.request().method() === "POST") {
            await route.fulfill({
              status: 401,
              contentType: "application/json",
              body: JSON.stringify({
                success: false,
                message: "Session expired. Please sign in again.",
              }),
            });
            return;
          }
          await route.fallback();
        }
      );

      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();
      await communityPage.selectTab("contacts");
      await communityPage.contactTitleInput.fill("Police Helpline");
      await communityPage.contactPhoneInput.fill("100");
      await communityPage.contactAddButton.click();

      await expect(communityPage.statusNotice).toContainText(
        "Session expired. Please sign in again."
      );
    });

    test("keeps page stable when DELETE or PATCH returns 404 Not Found", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommunityMocks(page);
      await page.route(
        "**/api/community/polls/101/status",
        async (route: Route) => {
          await route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({ success: false, message: "Poll not found." }),
          });
        }
      );
      await page.route("**/api/community/documents/201", async (route: Route) => {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Document not found.",
          }),
        });
      });
      await page.route(
        "**/api/community/emergency-contacts/301",
        async (route: Route) => {
          await route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: "Emergency contact not found.",
            }),
          });
        }
      );

      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();

      await communityPage.pollToggleStatusButton(101).click();
      await expect(communityPage.pollToggleStatusButton(101)).toHaveText(
        "Close Poll"
      );

      await communityPage.selectTab("documents");
      await communityPage.documentDeleteButton(201).click();
      await expect(communityPage.documentRow(201)).toBeVisible();

      await communityPage.selectTab("contacts");
      await communityPage.contactDeleteButton(301).click();
      await expect(communityPage.contactRow(301)).toBeVisible();
    });

    test("handles network failure on initial data load gracefully without crashing", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await page.route("**/api/community/**", async (route: Route) => {
        await route.abort("failed");
      });

      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();

      await expect(communityPage.pollsTab).toContainText("Polls & Voting (0)");
      await expect(communityPage.pollCreateForm).toBeVisible();
    });
  });
});
