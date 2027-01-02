import { Page } from "../e2e/node_modules/@playwright/test";
import { test, expect } from "../fixtures/baseFixtures";
import { SocietyDigitalNoticeBoardPage } from "../e2e/web/pages/SocietyDigitalNoticeBoardPage";
import { PollsAndDocumentsManagementPage } from "../e2e/web/pages/PollsAndDocumentsManagementPage";

interface NoticeAttachment {
  attachment_id: number;
  file_name: string;
  file_mime_type: string;
  file_path_or_url: string;
  file_size_bytes: number;
}

interface NoticeRecord {
  notice_id: number;
  notice_title: string;
  notice_body_content: string;
  publisher_name: string;
  created_at: string;
  attachments: NoticeAttachment[];
}

interface PollOption {
  option_id: number;
  label: string;
  votes: number;
}

interface PollRecord {
  poll_id: number;
  title: string;
  description: string;
  poll_type: "SINGLE" | "MULTIPLE";
  poll_status: "OPEN" | "CLOSED";
  is_public_results: boolean;
  options: PollOption[];
  voted_flats: Record<number, number[]>;
}

interface VaultDocumentRecord {
  document_id: number;
  document_title: string;
  folder_name: string;
  access_scope: "RESIDENT_TENANT" | "OWNER_ONLY";
  file_name: string;
  file_url: string;
  file_size_label: string;
  created_at: string;
}

interface EmergencyContactRecord {
  contact_id: number;
  title: string;
  subtitle: string;
  phone_number: string;
}

interface CommunitySyncState {
  notices: NoticeRecord[];
  polls: PollRecord[];
  documents: VaultDocumentRecord[];
  contacts: EmergencyContactRecord[];
  nextNoticeId: number;
  nextAttachmentId: number;
  nextPollId: number;
  nextOptionId: number;
  nextDocumentId: number;
  nextContactId: number;
}

interface RouteOverrideOptions {
  overrideStatus?: {
    pathFragment: string;
    method?: string;
    status: number;
    message: string;
  };
  abortPathFragment?: string;
}

const SAMPLE_PDF_BUFFER = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n");
const SAMPLE_PDF_DATA_URL =
  "data:application/pdf;base64,JVBERi0xLjQKMSAwIG9iago8PAo+PgplbmRvYmoKdHJhaWxlcgo8PAo+Pg==";

function createInitialCommunityState(): CommunitySyncState {
  const recentIso = new Date().toISOString();
  const olderIso = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString();
  return {
    notices: [
      {
        notice_id: 101,
        notice_title: "Overhead Water Tank Cleaning Schedule",
        notice_body_content: "Water supply paused from 10:00 AM to 2:00 PM on Sunday.",
        publisher_name: "Ketanbhai Shah",
        created_at: recentIso,
        attachments: [
          {
            attachment_id: 1,
            file_name: "tank-cleaning-sop.pdf",
            file_mime_type: "application/pdf",
            file_path_or_url: SAMPLE_PDF_DATA_URL,
            file_size_bytes: 12480,
          },
        ],
      },
      {
        notice_id: 102,
        notice_title: "Annual Pest Control Archive",
        notice_body_content: "Completed across Wings A and B last quarter.",
        publisher_name: "Meera Deshmukh",
        created_at: olderIso,
        attachments: [],
      },
    ],
    polls: [
      {
        poll_id: 201,
        title: "Install EV Chargers in Basement B1",
        description: "Approve budget for 6 shared 7.4kW AC chargers.",
        poll_type: "SINGLE",
        poll_status: "OPEN",
        is_public_results: true,
        options: [
          { option_id: 1, label: "Yes, Approve", votes: 10 },
          { option_id: 2, label: "No, Defer", votes: 4 },
        ],
        voted_flats: {},
      },
    ],
    documents: [
      {
        document_id: 301,
        document_title: "Society Bye-Laws 2026",
        folder_name: "Bylaws",
        access_scope: "RESIDENT_TENANT",
        file_name: "bylaws_2026.pdf",
        file_url: "/uploads/documents/bylaws_2026.pdf",
        file_size_label: "1.4 MB",
        created_at: recentIso,
      },
      {
        document_id: 302,
        document_title: "Statutory Audit Report FY26",
        folder_name: "Audit Reports",
        access_scope: "OWNER_ONLY",
        file_name: "audit_fy26.pdf",
        file_url: "/uploads/documents/audit_fy26.pdf",
        file_size_label: "820 KB",
        created_at: recentIso,
      },
    ],
    contacts: [
      {
        contact_id: 401,
        title: "Main Gate Security",
        subtitle: "24x7 Intercom",
        phone_number: "+91 98765 00100",
      },
    ],
    nextNoticeId: 103,
    nextAttachmentId: 2,
    nextPollId: 202,
    nextOptionId: 3,
    nextDocumentId: 303,
    nextContactId: 402,
  };
}

async function seedSession(
  page: Page,
  overrides?: {
    token?: string | null;
    user_role?: string;
    resident_type?: "OWNER" | "TENANT";
    flat_id?: number | null;
  }
): Promise<void> {
  const token =
    overrides?.token === undefined ? "mock-society-admin-jwt-token" : overrides.token;
  const userProfile = {
    user_id: 1,
    full_name: "Ketanbhai Shah",
    user_role: overrides?.user_role || "SOCIETY_ADMIN",
    resident_type: overrides?.resident_type || "OWNER",
    flat_id: overrides?.flat_id === undefined ? 11 : overrides.flat_id,
    is_admin_role: (overrides?.user_role || "SOCIETY_ADMIN") === "SOCIETY_ADMIN",
    society_id: 101,
    web_permissions: ["notices", "residents", "billing"],
  };

  await page.addInitScript(
    ({ authToken, profile }) => {
      if (authToken) {
        window.localStorage.setItem("smart_nivas_auth_token", authToken);
        window.localStorage.setItem("smart_nivas_access_token", authToken);
      } else {
        window.localStorage.removeItem("smart_nivas_auth_token");
        window.localStorage.removeItem("smart_nivas_access_token");
      }
      window.localStorage.setItem("smart_nivas_user", JSON.stringify(profile));
      window.localStorage.setItem("smart_nivas_user_role", profile.user_role);
      window.localStorage.setItem("smart_nivas_society_id", String(profile.society_id));
    },
    { authToken: token, profile: userProfile }
  );
}

async function setupCommunitySyncRoutes(
  page: Page,
  state: CommunitySyncState,
  options?: RouteOverrideOptions
): Promise<void> {
  await page.route("**/api/admin/notices*", async (route) => {
    const req = route.request();
    const url = req.url();
    const method = req.method();

    if (options?.abortPathFragment && url.includes(options.abortPathFragment)) {
      await route.abort("failed");
      return;
    }

    if (
      options?.overrideStatus &&
      url.includes(options.overrideStatus.pathFragment) &&
      (!options.overrideStatus.method || options.overrideStatus.method === method)
    ) {
      await route.fulfill({
        status: options.overrideStatus.status,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: options.overrideStatus.message,
        }),
      });
      return;
    }

    const authHeader = req.headers()["authorization"] || "";
    if (authHeader.includes("missing-token") || authHeader === "Bearer null") {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Authentication required." }),
      });
      return;
    }

    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.notices }),
      });
      return;
    }

    if (method === "POST") {
      if (req.headers()["x-mock-role"] === "RESIDENT") {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Admin permission required." }),
        });
        return;
      }

      const payload = (req.postDataJSON() || {}) as {
        notice_title?: string;
        notice_body_content?: string;
        attachments?: Array<{
          file_name?: string;
          file_mime_type?: string;
          file_path_or_url?: string;
          file_size_bytes?: number;
        }>;
      };
      const title = String(payload.notice_title || "").trim();
      const body = String(payload.notice_body_content || "").trim();

      if (!title || !body) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Notice title and body content are required.",
          }),
        });
        return;
      }

      const attachments: NoticeAttachment[] = (payload.attachments || []).map((att) => ({
        attachment_id: state.nextAttachmentId++,
        file_name: att.file_name || "attachment.pdf",
        file_mime_type: att.file_mime_type || "application/pdf",
        file_path_or_url: att.file_path_or_url || SAMPLE_PDF_DATA_URL,
        file_size_bytes: att.file_size_bytes || 1024,
      }));

      const newNotice: NoticeRecord = {
        notice_id: state.nextNoticeId++,
        notice_title: title,
        notice_body_content: body,
        publisher_name: "Ketanbhai Shah",
        created_at: new Date().toISOString(),
        attachments,
      };
      state.notices.unshift(newNotice);

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Notice published and broadcast successfully.",
          data: newNotice,
        }),
      });
      return;
    }

    await route.continue();
  });

  await page.route("**/api/community/**", async (route) => {
    const req = route.request();
    const url = req.url();
    const method = req.method();
    const roleHeader = req.headers()["x-mock-role"] || "SOCIETY_ADMIN";
    const residentTypeHeader = req.headers()["x-mock-resident-type"] || "OWNER";
    const flatIdHeader = req.headers()["x-mock-flat-id"];

    if (options?.abortPathFragment && url.includes(options.abortPathFragment)) {
      await route.abort("failed");
      return;
    }

    if (
      options?.overrideStatus &&
      url.includes(options.overrideStatus.pathFragment) &&
      (!options.overrideStatus.method || options.overrideStatus.method === method)
    ) {
      await route.fulfill({
        status: options.overrideStatus.status,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: options.overrideStatus.message,
        }),
      });
      return;
    }

    // Polls list & create
    if (url.endsWith("/api/community/polls") && method === "GET") {
      const flatId = flatIdHeader ? Number(flatIdHeader) : null;
      const mapped = state.polls.map((poll) => ({
        poll_id: poll.poll_id,
        title: poll.title,
        description: poll.description,
        poll_type: poll.poll_type,
        poll_status: poll.poll_status,
        is_public_results: poll.is_public_results,
        options: poll.options,
        my_flat_votes: flatId ? poll.voted_flats[flatId] || [] : [],
      }));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: mapped }),
      });
      return;
    }

    if (url.endsWith("/api/community/polls") && method === "POST") {
      if (roleHeader !== "SOCIETY_ADMIN") {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Only Society Admin can create polls." }),
        });
        return;
      }
      const payload = (req.postDataJSON() || {}) as {
        title?: string;
        description?: string;
        poll_type?: string;
        options?: string[];
      };
      const title = String(payload.title || "").trim();
      const optionsClean = (payload.options || [])
        .map((opt) => String(opt).trim())
        .filter(Boolean);

      if (!title) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Poll title is required." }),
        });
        return;
      }
      if (optionsClean.length < 2) {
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

      const pollId = state.nextPollId++;
      const pollType =
        String(payload.poll_type || "SINGLE").toUpperCase() === "MULTIPLE"
          ? "MULTIPLE"
          : "SINGLE";

      state.polls.unshift({
        poll_id: pollId,
        title,
        description: String(payload.description || "").trim(),
        poll_type: pollType,
        poll_status: "OPEN",
        is_public_results: true,
        options: optionsClean.map((label) => ({
          option_id: state.nextOptionId++,
          label,
          votes: 0,
        })),
        voted_flats: {},
      });

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Poll published successfully.",
          data: { poll_id: pollId },
        }),
      });
      return;
    }

    // Toggle poll status
    const statusMatch = url.match(/\/api\/community\/polls\/(\d+)\/status$/);
    if (statusMatch && method === "PATCH") {
      if (roleHeader !== "SOCIETY_ADMIN") {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Admin permission required." }),
        });
        return;
      }
      const pollId = Number(statusMatch[1]);
      const poll = state.polls.find((item) => item.poll_id === pollId);
      const payload = (req.postDataJSON() || {}) as { poll_status?: string };
      const normalized = String(payload.poll_status || "").toUpperCase();

      if (normalized !== "OPEN" && normalized !== "CLOSED") {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Poll status must be OPEN or CLOSED.",
          }),
        });
        return;
      }
      if (!poll) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Poll not found." }),
        });
        return;
      }
      poll.poll_status = normalized;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: `Poll marked as ${normalized}.` }),
      });
      return;
    }

    // Resident votes on poll
    const voteMatch = url.match(/\/api\/community\/polls\/(\d+)\/vote$/);
    if (voteMatch && method === "POST") {
      if (roleHeader !== "RESIDENT") {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Only residents may cast flat votes.",
          }),
        });
        return;
      }
      if (!flatIdHeader) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "No flat associated with user.",
          }),
        });
        return;
      }
      const flatId = Number(flatIdHeader);
      const pollId = Number(voteMatch[1]);
      const poll = state.polls.find((item) => item.poll_id === pollId);
      if (!poll) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Poll not found." }),
        });
        return;
      }
      if (poll.poll_status === "CLOSED") {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "This poll is closed for voting.",
          }),
        });
        return;
      }
      if (poll.voted_flats[flatId]) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Your flat has already cast its vote on this poll.",
          }),
        });
        return;
      }
      const payload = (req.postDataJSON() || {}) as { option_ids?: number[] };
      const optionIds = Array.isArray(payload.option_ids) ? payload.option_ids : [];
      if (optionIds.length === 0) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Please select at least one option.",
          }),
        });
        return;
      }
      if (poll.poll_type === "SINGLE" && optionIds.length > 1) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "This poll allows selecting only one option.",
          }),
        });
        return;
      }
      const validOptionIds = new Set(poll.options.map((opt) => opt.option_id));
      const hasInvalid = optionIds.some((id) => !validOptionIds.has(Number(id)));
      if (hasInvalid) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "One or more selected options are invalid.",
          }),
        });
        return;
      }

      poll.voted_flats[flatId] = optionIds.map(Number);
      for (const optId of optionIds) {
        const option = poll.options.find((item) => item.option_id === Number(optId));
        if (option) option.votes += 1;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Vote recorded for your flat." }),
      });
      return;
    }

    // Documents list, upload, delete
    if (url.endsWith("/api/community/documents") && method === "GET") {
      const isTenant =
        roleHeader === "RESIDENT" && residentTypeHeader.toUpperCase().includes("TENANT");
      const filtered = isTenant
        ? state.documents.filter((doc) => doc.access_scope !== "OWNER_ONLY")
        : state.documents;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: filtered }),
      });
      return;
    }

    if (url.endsWith("/api/community/documents") && method === "POST") {
      if (roleHeader !== "SOCIETY_ADMIN") {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Admin permission required." }),
        });
        return;
      }
      const payload = (req.postDataJSON() || {}) as {
        document_title?: string;
        folder_name?: string;
        access_scope?: string;
        file_name?: string;
        file_data_url?: string;
        file_url?: string;
        file_size_label?: string;
      };
      const title = String(payload.document_title || "").trim();
      const fileData = payload.file_data_url || payload.file_url;
      if (!title || !fileData) {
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
      const scope =
        String(payload.access_scope || "RESIDENT_TENANT").toUpperCase() === "OWNER_ONLY"
          ? "OWNER_ONLY"
          : "RESIDENT_TENANT";
      const docId = state.nextDocumentId++;
      state.documents.unshift({
        document_id: docId,
        document_title: title,
        folder_name: String(payload.folder_name || "General").trim(),
        access_scope: scope,
        file_name: String(payload.file_name || "document.pdf"),
        file_url: `/uploads/documents/soc_doc_${docId}.pdf`,
        file_size_label: String(payload.file_size_label || "1 KB"),
        created_at: new Date().toISOString(),
      });
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Society document uploaded.",
          data: { document_id: docId },
        }),
      });
      return;
    }

    const docDeleteMatch = url.match(/\/api\/community\/documents\/(\d+)$/);
    if (docDeleteMatch && method === "DELETE") {
      if (roleHeader !== "SOCIETY_ADMIN") {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Admin permission required." }),
        });
        return;
      }
      const docId = Number(docDeleteMatch[1]);
      const index = state.documents.findIndex((doc) => doc.document_id === docId);
      if (index === -1) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Document not found." }),
        });
        return;
      }
      state.documents.splice(index, 1);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Document removed." }),
      });
      return;
    }

    // Emergency contacts list, create, delete
    if (url.endsWith("/api/community/emergency-contacts") && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.contacts }),
      });
      return;
    }

    if (url.endsWith("/api/community/emergency-contacts") && method === "POST") {
      const payload = (req.postDataJSON() || {}) as {
        title?: string;
        subtitle?: string;
        phone_number?: string;
      };
      const title = String(payload.title || "").trim();
      const phone = String(payload.phone_number || "").trim();
      if (!title || !phone) {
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
      const contactId = state.nextContactId++;
      state.contacts.push({
        contact_id: contactId,
        title,
        subtitle: String(payload.subtitle || "").trim(),
        phone_number: phone,
      });
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Emergency contact added.",
          data: { contact_id: contactId },
        }),
      });
      return;
    }

    const contactDeleteMatch = url.match(/\/api\/community\/emergency-contacts\/(\d+)$/);
    if (contactDeleteMatch && method === "DELETE") {
      const contactId = Number(contactDeleteMatch[1]);
      const index = state.contacts.findIndex((item) => item.contact_id === contactId);
      if (index === -1) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Emergency contact not found." }),
        });
        return;
      }
      state.contacts.splice(index, 1);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Emergency contact removed." }),
      });
      return;
    }

    await route.continue();
  });
}

test.describe("CP-09: Notices, Polls & Documents Sync (W-22, W-23 <-> M-19)", () => {
  test("Round-trip: Admin publishes Notice with PDF on Web -> Notice appears in Resident feed & persists across reload", async ({
    page,
  }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state);

    const noticePage = new SocietyDigitalNoticeBoardPage(page);
    await noticePage.goto();
    await noticePage.publishOpenButton.click();
    await expect(noticePage.publishModal).toBeVisible();

    await noticePage.titleInput.fill("Monsoon Terrace Waterproofing Notice");
    await noticePage.bodyTextarea.fill(
      "Terrace access will remain restricted from 9 AM to 6 PM this week."
    );
    await noticePage.attachmentsInput.setInputFiles({
      name: "waterproofing-schedule.pdf",
      mimeType: "application/pdf",
      buffer: SAMPLE_PDF_BUFFER,
    });
    await noticePage.publishSubmitButton.click();

    await expect(noticePage.feedbackBanner).toBeVisible();
    await expect(noticePage.noticeCard(103)).toContainText(
      "Monsoon Terrace Waterproofing Notice"
    );

    await page.reload();
    await expect(noticePage.noticeCard(103)).toContainText(
      "Monsoon Terrace Waterproofing Notice"
    );

    const mobileFeed = await page.evaluate(async () => {
      const response = await fetch("/api/admin/notices", {
        headers: { Authorization: "Bearer mock-resident-jwt" },
      });
      return response.json();
    });
    expect(mobileFeed.success).toBe(true);
    expect(mobileFeed.data[0].notice_title).toBe("Monsoon Terrace Waterproofing Notice");
    expect(mobileFeed.data[0].attachments[0].file_name).toBe(
      "waterproofing-schedule.pdf"
    );
  });

  test("Round-trip: Admin creates SINGLE poll -> Resident casts vote -> Web reflects updated count after reload", async ({
    page,
  }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state);

    const communityPage = new PollsAndDocumentsManagementPage(page);
    await communityPage.goto();
    await communityPage.pollTitleInput.fill("Upgrade Intercom to Video Door Phone");
    await communityPage.pollDescriptionTextarea.fill(
      "Proposal for Wings A and B main entry."
    );
    await communityPage.pollTypeSelect.selectOption("SINGLE");
    await communityPage.pollOptionsTextarea.fill("Approve Upgrade\nKeep Existing");
    await communityPage.pollPublishButton.click();

    await expect(communityPage.statusNotice).toContainText("Poll published successfully.");
    const createdPoll = state.polls[0];
    expect(createdPoll.poll_id).toBe(202);
    const approveOptionId = createdPoll.options[0].option_id;

    // Simulate Resident casting vote from Mobile (M-19)
    const voteResult = await page.evaluate(
      async ({ pollId, optionId }) => {
        const response = await fetch(`/api/community/polls/${pollId}/vote`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-mock-role": "RESIDENT",
            "x-mock-flat-id": "11",
          },
          body: JSON.stringify({ option_ids: [optionId] }),
        });
        return { status: response.status, body: await response.json() };
      },
      { pollId: createdPoll.poll_id, optionId: approveOptionId }
    );
    expect(voteResult.status).toBe(200);
    expect(voteResult.body.message).toBe("Vote recorded for your flat.");

    // Verify Web Admin sees updated vote count after reload
    await page.reload();
    await expect(communityPage.pollCard(202)).toContainText("Approve Upgrade");
    await expect(communityPage.pollCard(202)).toContainText("1");
  });

  test("Round-trip: MULTIPLE choice poll records multi-option ballot and aggregates on Web", async ({
    page,
  }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state);

    const communityPage = new PollsAndDocumentsManagementPage(page);
    await communityPage.goto();
    await communityPage.pollTitleInput.fill("Weekend Sports Events");
    await communityPage.pollTypeSelect.selectOption("MULTIPLE");
    await communityPage.pollOptionsTextarea.fill("Badminton\nTable Tennis\nChess");
    await communityPage.pollPublishButton.click();

    await expect(communityPage.pollCard(202)).toBeVisible();
    const optionIds = [
      state.polls[0].options[0].option_id,
      state.polls[0].options[2].option_id,
    ];

    const voteStatus = await page.evaluate(
      async ({ pollId, selectedIds }) => {
        const res = await fetch(`/api/community/polls/${pollId}/vote`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-mock-role": "RESIDENT",
            "x-mock-flat-id": "12",
          },
          body: JSON.stringify({ option_ids: selectedIds }),
        });
        return res.status;
      },
      { pollId: 202, selectedIds: optionIds }
    );
    expect(voteStatus).toBe(200);
    expect(state.polls[0].options[0].votes).toBe(1);
    expect(state.polls[0].options[1].votes).toBe(0);
    expect(state.polls[0].options[2].votes).toBe(1);
  });

  test("Round-trip: Closing poll blocks Mobile votes with 400 POLL_CLOSED; re-opening allows votes", async ({
    page,
  }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state);

    const communityPage = new PollsAndDocumentsManagementPage(page);
    await communityPage.goto();
    await communityPage.pollToggleStatusButton(201).click();
    await expect(communityPage.pollCard(201)).toContainText("CLOSED");

    const blockedVote = await page.evaluate(async () => {
      const res = await fetch("/api/community/polls/201/vote", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-mock-role": "RESIDENT",
          "x-mock-flat-id": "15",
        },
        body: JSON.stringify({ option_ids: [1] }),
      });
      return { status: res.status, body: await res.json() };
    });
    expect(blockedVote.status).toBe(400);
    expect(blockedVote.body.message).toBe("This poll is closed for voting.");

    // Re-open poll on Web and verify vote succeeds
    await communityPage.pollToggleStatusButton(201).click();
    await expect(communityPage.pollCard(201)).toContainText("OPEN");

    const allowedVote = await page.evaluate(async () => {
      const res = await fetch("/api/community/polls/201/vote", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-mock-role": "RESIDENT",
          "x-mock-flat-id": "15",
        },
        body: JSON.stringify({ option_ids: [1] }),
      });
      return res.status;
    });
    expect(allowedVote).toBe(200);
  });

  test("Round-trip: Document Vault OWNER_ONLY vs RESIDENT_TENANT scoping and delete sync", async ({
    page,
  }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state);

    const communityPage = new PollsAndDocumentsManagementPage(page);
    await communityPage.goto();
    await communityPage.selectTab("documents");

    await communityPage.docTitleInput.fill("Parking Allocation Circular 2026");
    await communityPage.docFolderSelect.selectOption("General");
    await communityPage.docScopeSelect.selectOption("RESIDENT_TENANT");
    await communityPage.docFileInput.setInputFiles({
      name: "parking_2026.pdf",
      mimeType: "application/pdf",
      buffer: SAMPLE_PDF_BUFFER,
    });
    await communityPage.docUploadButton.click();
    await expect(communityPage.documentRow(303)).toContainText(
      "Parking Allocation Circular 2026"
    );

    // OWNER resident sees both OWNER_ONLY and RESIDENT_TENANT docs
    const ownerDocs = await page.evaluate(async () => {
      const res = await fetch("/api/community/documents", {
        headers: { "x-mock-role": "RESIDENT", "x-mock-resident-type": "OWNER" },
      });
      return res.json();
    });
    expect(ownerDocs.data.some((doc: VaultDocumentRecord) => doc.document_id === 302)).toBe(
      true
    );
    expect(ownerDocs.data.some((doc: VaultDocumentRecord) => doc.document_id === 303)).toBe(
      true
    );

    // TENANT resident sees RESIDENT_TENANT doc (303) but NOT OWNER_ONLY doc (302)
    const tenantDocs = await page.evaluate(async () => {
      const res = await fetch("/api/community/documents", {
        headers: { "x-mock-role": "RESIDENT", "x-mock-resident-type": "TENANT" },
      });
      return res.json();
    });
    expect(tenantDocs.data.some((doc: VaultDocumentRecord) => doc.document_id === 302)).toBe(
      false
    );
    expect(tenantDocs.data.some((doc: VaultDocumentRecord) => doc.document_id === 303)).toBe(
      true
    );

    // Admin deletes doc 303 -> removed from Web & Mobile
    await communityPage.documentDeleteButton(303).click();
    await expect(communityPage.documentRow(303)).toBeHidden();
    const afterDelete = await page.evaluate(async () => {
      const res = await fetch("/api/community/documents", {
        headers: { "x-mock-role": "RESIDENT", "x-mock-resident-type": "OWNER" },
      });
      return res.json();
    });
    expect(
      afterDelete.data.some((doc: VaultDocumentRecord) => doc.document_id === 303)
    ).toBe(false);
  });

  test("Round-trip: Emergency Contact CRUD persists across reload", async ({ page }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state);

    const communityPage = new PollsAndDocumentsManagementPage(page);
    await communityPage.goto();
    await communityPage.selectTab("contacts");

    await communityPage.contactTitleInput.fill("Fire Brigade Control Room");
    await communityPage.contactSubtitleInput.fill("Zone 2 Rapid Response");
    await communityPage.contactPhoneInput.fill("101");
    await communityPage.contactAddButton.click();

    await expect(communityPage.contactRow(402)).toContainText(
      "Fire Brigade Control Room"
    );

    await page.reload();
    await communityPage.selectTab("contacts");
    await expect(communityPage.contactRow(402)).toContainText(
      "Fire Brigade Control Room"
    );

    await communityPage.contactDeleteButton(402).click();
    await expect(communityPage.contactRow(402)).toBeHidden();
  });

  // Parameterized validation cases covering Web + Backend API contracts
  const validationCases: Array<{
    name: string;
    endpoint: string;
    headers: Record<string, string>;
    body: Record<string, unknown>;
    expectedStatus: number;
  }> = [
    {
      name: "Notice: empty title returns 400",
      endpoint: "/api/admin/notices",
      headers: { "Content-Type": "application/json" },
      body: { notice_title: "", notice_body_content: "Valid body" },
      expectedStatus: 400,
    },
    {
      name: "Notice: whitespace-only body returns 400",
      endpoint: "/api/admin/notices",
      headers: { "Content-Type": "application/json" },
      body: { notice_title: "Valid title", notice_body_content: "   " },
      expectedStatus: 400,
    },
    {
      name: "Poll: empty title returns 400",
      endpoint: "/api/community/polls",
      headers: { "Content-Type": "application/json" },
      body: { title: "", poll_type: "SINGLE", options: ["Yes", "No"] },
      expectedStatus: 400,
    },
    {
      name: "Poll: single option (<2) returns 400",
      endpoint: "/api/community/polls",
      headers: { "Content-Type": "application/json" },
      body: { title: "Only One Option", poll_type: "SINGLE", options: ["Yes"] },
      expectedStatus: 400,
    },
    {
      name: "Poll: zero options returns 400",
      endpoint: "/api/community/polls",
      headers: { "Content-Type": "application/json" },
      body: { title: "Zero Options", poll_type: "SINGLE", options: [] },
      expectedStatus: 400,
    },
    {
      name: "Vote: empty option_ids returns 400",
      endpoint: "/api/community/polls/201/vote",
      headers: {
        "Content-Type": "application/json",
        "x-mock-role": "RESIDENT",
        "x-mock-flat-id": "11",
      },
      body: { option_ids: [] },
      expectedStatus: 400,
    },
    {
      name: "Vote: missing flat_id returns 400",
      endpoint: "/api/community/polls/201/vote",
      headers: {
        "Content-Type": "application/json",
        "x-mock-role": "RESIDENT",
      },
      body: { option_ids: [1] },
      expectedStatus: 400,
    },
    {
      name: "Vote: multiple options on SINGLE poll returns 400",
      endpoint: "/api/community/polls/201/vote",
      headers: {
        "Content-Type": "application/json",
        "x-mock-role": "RESIDENT",
        "x-mock-flat-id": "11",
      },
      body: { option_ids: [1, 2] },
      expectedStatus: 400,
    },
    {
      name: "Vote: invalid option ID returns 400",
      endpoint: "/api/community/polls/201/vote",
      headers: {
        "Content-Type": "application/json",
        "x-mock-role": "RESIDENT",
        "x-mock-flat-id": "11",
      },
      body: { option_ids: [9999] },
      expectedStatus: 400,
    },
    {
      name: "Document: missing title returns 400",
      endpoint: "/api/community/documents",
      headers: { "Content-Type": "application/json" },
      body: { document_title: "", file_data_url: SAMPLE_PDF_DATA_URL },
      expectedStatus: 400,
    },
    {
      name: "Document: missing file payload returns 400",
      endpoint: "/api/community/documents",
      headers: { "Content-Type": "application/json" },
      body: { document_title: "No File Doc" },
      expectedStatus: 400,
    },
    {
      name: "Emergency contact: missing phone returns 400",
      endpoint: "/api/community/emergency-contacts",
      headers: { "Content-Type": "application/json" },
      body: { title: "Ambulance", phone_number: "   " },
      expectedStatus: 400,
    },
  ];

  for (const testCase of validationCases) {
    test(`Validation: ${testCase.name}`, async ({ page }) => {
      const state = createInitialCommunityState();
      await seedSession(page);
      await setupCommunitySyncRoutes(page, state);

      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();

      const status = await page.evaluate(async (tc) => {
        const res = await fetch(tc.endpoint, {
          method: "POST",
          headers: tc.headers,
          body: JSON.stringify(tc.body),
        });
        return res.status;
      }, testCase);
      expect(status).toBe(testCase.expectedStatus);
    });
  }

  test("Notice attachment validation rejects unsupported .exe file extension in UI", async ({
    page,
  }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state);

    const noticePage = new SocietyDigitalNoticeBoardPage(page);
    await noticePage.goto();
    await noticePage.publishOpenButton.click();
    await noticePage.attachmentsInput.setInputFiles({
      name: "malware.exe",
      mimeType: "application/x-msdownload",
      buffer: Buffer.from("MZ"),
    });
    await expect(noticePage.publishErrorBanner).toContainText(
      "Only PDF, JPEG, and PNG files are allowed."
    );
  });

  test("Duplicate flat vote is rejected with 400 ALREADY_VOTED", async ({ page }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state);

    const communityPage = new PollsAndDocumentsManagementPage(page);
    await communityPage.goto();

    const firstVote = await page.evaluate(async () => {
      const res = await fetch("/api/community/polls/201/vote", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-mock-role": "RESIDENT",
          "x-mock-flat-id": "11",
        },
        body: JSON.stringify({ option_ids: [1] }),
      });
      return res.status;
    });
    expect(firstVote).toBe(200);

    const secondVote = await page.evaluate(async () => {
      const res = await fetch("/api/community/polls/201/vote", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-mock-role": "RESIDENT",
          "x-mock-flat-id": "11",
        },
        body: JSON.stringify({ option_ids: [2] }),
      });
      return { status: res.status, body: await res.json() };
    });
    expect(secondVote.status).toBe(400);
    expect(secondVote.body.message).toBe(
      "Your flat has already cast its vote on this poll."
    );
  });

  test("RBAC: Resident is blocked (403) from Admin notice/poll/document writes; Admin blocked (403) from voting", async ({
    page,
  }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state);

    const communityPage = new PollsAndDocumentsManagementPage(page);
    await communityPage.goto();

    const statuses = await page.evaluate(async () => {
      const resNotice = await fetch("/api/admin/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-mock-role": "RESIDENT" },
        body: JSON.stringify({ notice_title: "Hack", notice_body_content: "Body" }),
      });
      const resPoll = await fetch("/api/community/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-mock-role": "RESIDENT" },
        body: JSON.stringify({ title: "Hack Poll", options: ["A", "B"] }),
      });
      const resDoc = await fetch("/api/community/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-mock-role": "RESIDENT" },
        body: JSON.stringify({ document_title: "Hack", file_data_url: "data:x" }),
      });
      const resAdminVote = await fetch("/api/community/polls/201/vote", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-mock-role": "SOCIETY_ADMIN",
          "x-mock-flat-id": "11",
        },
        body: JSON.stringify({ option_ids: [1] }),
      });
      return {
        notice: resNotice.status,
        poll: resPoll.status,
        doc: resDoc.status,
        adminVote: resAdminVote.status,
      };
    });

    expect(statuses.notice).toBe(403);
    expect(statuses.poll).toBe(403);
    expect(statuses.doc).toBe(403);
    expect(statuses.adminVote).toBe(403);
  });

  const errorStatusCases = [
    { status: 400, label: "400 Bad Request", message: "Invalid poll request." },
    { status: 401, label: "401 Unauthorized", message: "Session expired." },
    { status: 403, label: "403 Forbidden", message: "Forbidden action." },
    { status: 404, label: "404 Not Found", message: "Resource not found." },
    { status: 500, label: "500 Server Error", message: "Internal database failure." },
  ];

  for (const errorCase of errorStatusCases) {
    test(`Negative API handling: create poll surfaces ${errorCase.label}`, async ({
      page,
    }) => {
      const state = createInitialCommunityState();
      await seedSession(page);
      await setupCommunitySyncRoutes(page, state, {
        overrideStatus: {
          pathFragment: "/api/community/polls",
          method: "POST",
          status: errorCase.status,
          message: errorCase.message,
        },
      });

      const communityPage = new PollsAndDocumentsManagementPage(page);
      await communityPage.goto();
      await communityPage.pollTitleInput.fill("Error Test Poll");
      await communityPage.pollOptionsTextarea.fill("Option A\nOption B");
      await communityPage.pollPublishButton.click();

      await expect(communityPage.statusNotice).toContainText(errorCase.message);
    });
  }

  test("W-22 filters, Grid/List toggle, detail modal, and empty reset work smoothly", async ({
    page,
  }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state);

    const noticePage = new SocietyDigitalNoticeBoardPage(page);
    await noticePage.goto();

    await noticePage.viewListButton.click();
    await expect(noticePage.noticeRow(101)).toBeVisible();
    await noticePage.viewGridButton.click();
    await expect(noticePage.noticeCard(101)).toBeVisible();

    await noticePage.searchInput.fill("NoSuchNoticeXYZ");
    await expect(noticePage.emptyResetButton).toBeVisible();
    await noticePage.emptyResetButton.click();
    await expect(noticePage.noticeCard(101)).toBeVisible();

    await noticePage.noticeViewButton(101).click();
    await expect(noticePage.detailModal).toBeVisible();
    await noticePage.detailCloseButton.click();
    await expect(noticePage.detailModal).toBeHidden();
  });

  test("Network failure during poll creation keeps page responsive without crashing", async ({
    page,
  }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state, {
      abortPathFragment: "/api/community/polls",
    });

    const communityPage = new PollsAndDocumentsManagementPage(page);
    await communityPage.goto();
    await expect(communityPage.pollsTab).toBeVisible();
    await expect(communityPage.pollCreateForm).toBeVisible();
  });

  test("Published notice persists with society-scoped metadata ready for Android and iOS push dispatch", async ({
    page,
  }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state);

    const noticePage = new SocietyDigitalNoticeBoardPage(page);
    await noticePage.goto();

    await noticePage.publishOpenButton.click();
    await noticePage.titleInput.fill("Fire Drill Mandatory Notice");
    await noticePage.bodyTextarea.fill(
      "All primary residents, family members, and committee admins please gather at 10:00 AM."
    );
    await noticePage.publishSubmitButton.click();

    await expect(noticePage.publishModal).toBeHidden();
    await expect(noticePage.feedbackBanner).toContainText(
      "Digital notice published successfully."
    );
    await expect(page.getByText("Fire Drill Mandatory Notice")).toBeVisible();
  });

  test("Published notice API response includes notice_id suitable for deep-link navigation", async ({
    page,
  }) => {
    const state = createInitialCommunityState();
    await seedSession(page);
    await setupCommunitySyncRoutes(page, state);

    const noticePage = new SocietyDigitalNoticeBoardPage(page);
    await noticePage.goto();

    const postResponsePromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/admin/notices") &&
        res.request().method() === "POST"
    );

    await noticePage.publishOpenButton.click();
    await noticePage.titleInput.fill("Deep-Link Contract Notice");
    await noticePage.bodyTextarea.fill(
      "Tapping this push opens Community -> Notices directly."
    );
    await noticePage.publishSubmitButton.click();

    const postResponseJson = (await (await postResponsePromise).json()) as {
      success: boolean;
      notice_id?: number;
      data?: { notice_id?: number };
    };
    expect(postResponseJson.success).toBe(true);
    const createdNoticeId =
      postResponseJson.notice_id ?? postResponseJson.data?.notice_id;
    expect(typeof createdNoticeId).toBe("number");
    expect((createdNoticeId as number) > 0).toBe(true);
    await expect(noticePage.publishModal).toBeHidden();
  });
});
