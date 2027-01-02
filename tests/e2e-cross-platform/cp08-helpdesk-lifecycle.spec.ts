import { Page } from "../e2e/node_modules/@playwright/test";
import { test, expect } from "../fixtures/baseFixtures";
import { HelpdeskAndComplaintManagementPageObject } from "../e2e/web/pages/HelpdeskAndComplaintManagementPage";

interface HelpdeskCategoryRecord {
  category_id: string;
  category_name: string;
  description: string;
  sla_resolution_hours: number;
  icon_name: string;
  badge_color: string;
  is_active: boolean;
}

interface HelpdeskNoteRecord {
  note_id: string;
  ticket_id: string;
  author_id: string;
  author_name: string;
  author_role: string;
  note_text: string;
  is_internal: boolean;
  created_at: string;
}

interface HelpdeskTicketRecord {
  ticket_id: string;
  ticket_number: string;
  society_id: number;
  category_id: string;
  category_name: string;
  sla_resolution_hours: number;
  wing_name: string;
  flat_number: string;
  flat_id: number | null;
  resident_id: number | null;
  resident_name: string;
  resident_phone: string;
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "ASSIGNED" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  assigned_to_type: "UNASSIGNED" | "STAFF" | "VENDOR";
  assigned_to_id: string | null;
  assigned_to_name: string | null;
  attachments: string[];
  notes: HelpdeskNoteRecord[];
  is_overdue: boolean;
  hours_delta: number;
  turnaround_minutes: number;
  created_at: string;
}

interface MockHelpdeskState {
  categories: HelpdeskCategoryRecord[];
  assignees: {
    staff: Array<{ id: string; name: string; type: "STAFF"; category: string }>;
    vendors: Array<{ id: string; name: string; type: "VENDOR"; category: string }>;
  };
  tickets: HelpdeskTicketRecord[];
  nextTicketSeq: number;
  nextNoteSeq: number;
}

const RESIDENT_PHONE = process.env.E2E_RESIDENT_PHONE || "9876500101";
const RESIDENT_PASSWORD = process.env.E2E_RESIDENT_PASSWORD || "Pass@123";
const RESIDENT_USER_ID = 501;
const RESIDENT_FLAT_ID = 101;
const OTHER_RESIDENT_USER_ID = 502;
const OTHER_RESIDENT_FLAT_ID = 102;

const SAMPLE_ATTACHMENT_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

function createInitialHelpdeskState(): MockHelpdeskState {
  return {
    categories: [
      {
        category_id: "cat-plumbing",
        category_name: "Plumbing",
        description: "Water leaks, seepage, and pipe repairs",
        sla_resolution_hours: 24,
        icon_name: "Wrench",
        badge_color: "blue",
        is_active: true,
      },
      {
        category_id: "cat-electric",
        category_name: "Electric",
        description: "Power faults, flickering lights, and wiring",
        sla_resolution_hours: 12,
        icon_name: "Zap",
        badge_color: "amber",
        is_active: true,
      },
    ],
    assignees: {
      staff: [
        {
          id: "staff-101",
          name: "Ramesh Electrician",
          type: "STAFF",
          category: "Electrical",
        },
        {
          id: "staff-102",
          name: "Suresh Plumber",
          type: "STAFF",
          category: "Plumbing",
        },
      ],
      vendors: [
        {
          id: "vendor-201",
          name: "Apex Elevators AMC",
          type: "VENDOR",
          category: "Lift Maintenance",
        },
      ],
    },
    tickets: [],
    nextTicketSeq: 1001,
    nextNoteSeq: 1,
  };
}

async function seedMockWebAdminSession(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "smart_nivas_auth_token",
      "e2e-cp08-society-admin-token"
    );
    window.localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify({
        user_id: 901,
        full_name: "CP08 Society Admin",
        user_role: "SOCIETY_ADMIN",
        society_id: 101,
        is_admin_role: true,
        role_name: "Secretary",
        web_permissions: ["helpdesk", "dashboard", "residents"],
      })
    );
    window.localStorage.setItem(
      "smart_nivas_society_profile",
      JSON.stringify({
        society_id: 101,
        society_legal_name: "CP08 Residency",
        society_unique_code: "CP08RES",
        max_flats_allowed: 120,
      })
    );
  });
}

function resolveRequestRole(
  authHeader: string | undefined
): "ADMIN" | "RESIDENT" | "OTHER_RESIDENT" | "UNAUTH" {
  if (!authHeader) return "UNAUTH";
  if (authHeader.includes("e2e-cp08-other-resident-token")) {
    return "OTHER_RESIDENT";
  }
  if (authHeader.includes("e2e-cp08-resident-token")) {
    return "RESIDENT";
  }
  if (authHeader.includes("e2e-cp08-society-admin-token")) {
    return "ADMIN";
  }
  return "ADMIN";
}

async function setupHelpdeskLifecycleApiRoutes(
  page: Page,
  state: MockHelpdeskState,
  options?: {
    listErrorStatus?: number;
    listErrorMessage?: string;
    abortListRequest?: boolean;
    noteDelayMs?: number;
    onNoteRequest?: () => void;
  }
): Promise<void> {
  await page.route("**/api/auth/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          user: {
            user_id: 901,
            full_name: "CP08 Society Admin",
            user_role: "SOCIETY_ADMIN",
            society_id: 101,
            is_admin_role: true,
            web_permissions: ["helpdesk", "dashboard", "residents"],
          },
          society: {
            society_id: 101,
            society_legal_name: "CP08 Residency",
            max_flats_allowed: 120,
          },
        },
      }),
    });
  });

  await page.route("**/api/admin/helpdesk/categories", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          categories: state.categories,
        }),
      });
      return;
    }
    await route.fallback();
  });

  await page.route("**/api/admin/helpdesk/assignees", async (route) => {
    const role = resolveRequestRole(route.request().headers()["authorization"]);
    if (role !== "ADMIN") {
      await route.fulfill({
        status: role === "UNAUTH" ? 401 : 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Admin access required.",
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        assignees: state.assignees,
      }),
    });
  });

  await page.route("**/api/admin/helpdesk/tickets", async (route) => {
    const requestUrl = new URL(route.request().url());
    const authHeader = route.request().headers()["authorization"];
    const role = resolveRequestRole(authHeader);

    if (role === "UNAUTH") {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Authentication required.",
        }),
      });
      return;
    }

    if (route.request().method() === "GET") {
      if (options?.abortListRequest) {
        await route.abort("failed");
        return;
      }
      if (options?.listErrorStatus) {
        await route.fulfill({
          status: options.listErrorStatus,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error_message:
              options.listErrorMessage || "Failed to load tickets",
          }),
        });
        return;
      }

      const categoryFilter = requestUrl.searchParams.get("category_id");
      const wingFilter = requestUrl.searchParams.get("wing");
      const searchFilter = requestUrl.searchParams.get("search")?.toLowerCase();

      let filtered = [...state.tickets];
      if (role === "RESIDENT") {
        filtered = filtered.filter(
          (ticket) =>
            ticket.flat_id === RESIDENT_FLAT_ID ||
            ticket.resident_id === RESIDENT_USER_ID
        );
      } else if (role === "OTHER_RESIDENT") {
        filtered = filtered.filter(
          (ticket) =>
            ticket.flat_id === OTHER_RESIDENT_FLAT_ID ||
            ticket.resident_id === OTHER_RESIDENT_USER_ID
        );
      }

      if (categoryFilter && categoryFilter !== "ALL") {
        filtered = filtered.filter(
          (ticket) => ticket.category_id === categoryFilter
        );
      }
      if (wingFilter && wingFilter !== "ALL") {
        filtered = filtered.filter((ticket) => ticket.wing_name === wingFilter);
      }
      if (searchFilter) {
        filtered = filtered.filter(
          (ticket) =>
            ticket.ticket_number.toLowerCase().includes(searchFilter) ||
            ticket.title.toLowerCase().includes(searchFilter) ||
            ticket.flat_number.toLowerCase().includes(searchFilter)
        );
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          tickets: filtered,
          count: filtered.length,
        }),
      });
      return;
    }

    if (route.request().method() === "POST") {
      const payload = (route.request().postDataJSON() || {}) as Record<
        string,
        unknown
      >;
      const missingFields = ["category_id", "title", "description"].filter(
        (field) =>
          typeof payload[field] !== "string" ||
          String(payload[field]).trim().length === 0
      );
      if (missingFields.length > 0) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error_message: `Missing required fields: ${missingFields.join(", ")}`,
          }),
        });
        return;
      }

      const categoryId = String(payload.category_id);
      const matchedCategory = state.categories.find(
        (cat) => cat.category_id === categoryId
      );
      const seq = state.nextTicketSeq++;
      const newTicket: HelpdeskTicketRecord = {
        ticket_id: `tkt-${seq}`,
        ticket_number: `TKT-${seq}`,
        society_id: 101,
        category_id: categoryId,
        category_name: matchedCategory?.category_name || String(payload.category_name || "General"),
        sla_resolution_hours: matchedCategory?.sla_resolution_hours || 24,
        wing_name: String(payload.wing_name || "Wing A"),
        flat_number: String(payload.flat_number || "A-101"),
        flat_id:
          role === "RESIDENT"
            ? RESIDENT_FLAT_ID
            : role === "OTHER_RESIDENT"
            ? OTHER_RESIDENT_FLAT_ID
            : Number(payload.flat_id || RESIDENT_FLAT_ID),
        resident_id:
          role === "RESIDENT"
            ? RESIDENT_USER_ID
            : role === "OTHER_RESIDENT"
            ? OTHER_RESIDENT_USER_ID
            : Number(payload.resident_id || RESIDENT_USER_ID),
        resident_name: String(payload.resident_name || "Priya Sharma"),
        resident_phone: String(payload.resident_phone || RESIDENT_PHONE),
        title: String(payload.title).trim(),
        description: String(payload.description).trim(),
        priority: (String(payload.priority || "MEDIUM").toUpperCase() as HelpdeskTicketRecord["priority"]),
        status: "OPEN",
        assigned_to_type: "UNASSIGNED",
        assigned_to_id: null,
        assigned_to_name: null,
        attachments: Array.isArray(payload.attachments)
          ? (payload.attachments as string[])
          : [],
        notes: [],
        is_overdue: false,
        hours_delta: 0,
        turnaround_minutes: 0,
        created_at: new Date().toISOString(),
      };

      state.tickets.unshift(newTicket);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ success: true, ticket: newTicket }),
      });
      return;
    }

    await route.fallback();
  });

  await page.route("**/api/admin/helpdesk/tickets/*/assign", async (route) => {
    const role = resolveRequestRole(route.request().headers()["authorization"]);
    if (role !== "ADMIN") {
      await route.fulfill({
        status: role === "UNAUTH" ? 401 : 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Only Society Admin can assign tickets.",
        }),
      });
      return;
    }

    const match = route.request().url().match(/\/tickets\/([^/]+)\/assign/);
    const ticketId = match ? match[1] : "";
    const payload = (route.request().postDataJSON() || {}) as Record<
      string,
      unknown
    >;
    if (!payload.assigned_to_id || !payload.assigned_to_name) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Assignee name and ID are required",
        }),
      });
      return;
    }

    const target = state.tickets.find((ticket) => ticket.ticket_id === ticketId);
    if (!target) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Ticket not found",
        }),
      });
      return;
    }

    target.assigned_to_type = String(
      payload.assigned_to_type || "STAFF"
    ) as HelpdeskTicketRecord["assigned_to_type"];
    target.assigned_to_id = String(payload.assigned_to_id);
    target.assigned_to_name = String(payload.assigned_to_name);
    if (target.status === "OPEN") {
      target.status = "ASSIGNED";
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, ticket: target }),
    });
  });

  await page.route("**/api/admin/helpdesk/tickets/*/status", async (route) => {
    const role = resolveRequestRole(route.request().headers()["authorization"]);
    if (role === "UNAUTH") {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Authentication required.",
        }),
      });
      return;
    }

    const match = route.request().url().match(/\/tickets\/([^/]+)\/status/);
    const ticketId = match ? match[1] : "";
    const payload = (route.request().postDataJSON() || {}) as Record<
      string,
      unknown
    >;
    const newStatus = String(payload.status || "").toUpperCase();
    if (!newStatus) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "New status is required",
        }),
      });
      return;
    }

    if (
      (role === "RESIDENT" || role === "OTHER_RESIDENT") &&
      newStatus !== "CLOSED"
    ) {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Residents can only close resolved tickets.",
        }),
      });
      return;
    }

    const target = state.tickets.find((ticket) => ticket.ticket_id === ticketId);
    if (!target) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Ticket not found",
        }),
      });
      return;
    }

    if (role === "OTHER_RESIDENT" && target.resident_id !== OTHER_RESIDENT_USER_ID) {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Not authorized to close this ticket.",
        }),
      });
      return;
    }

    target.status = newStatus as HelpdeskTicketRecord["status"];
    if (newStatus === "RESOLVED") {
      target.turnaround_minutes = 45;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, ticket: target }),
    });
  });

  await page.route("**/api/admin/helpdesk/tickets/*/notes", async (route) => {
    const role = resolveRequestRole(route.request().headers()["authorization"]);
    if (role === "UNAUTH") {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Authentication required.",
        }),
      });
      return;
    }

    options?.onNoteRequest?.();
    if (options?.noteDelayMs) {
      await new Promise((resolve) => setTimeout(resolve, options.noteDelayMs));
    }

    const match = route.request().url().match(/\/tickets\/([^/]+)\/notes/);
    const ticketId = match ? match[1] : "";
    const target = state.tickets.find((ticket) => ticket.ticket_id === ticketId);
    if (!target) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Ticket not found",
        }),
      });
      return;
    }

    if (role === "OTHER_RESIDENT" && target.resident_id !== OTHER_RESIDENT_USER_ID) {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Not authorized to comment on this ticket.",
        }),
      });
      return;
    }

    const payload = (route.request().postDataJSON() || {}) as Record<
      string,
      unknown
    >;
    const noteText = String(payload.note_text || "").trim();
    if (!noteText) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Note text is required",
        }),
      });
      return;
    }

    const newNote: HelpdeskNoteRecord = {
      note_id: `note-${state.nextNoteSeq++}`,
      ticket_id: ticketId,
      author_id: role === "ADMIN" ? "901" : String(RESIDENT_USER_ID),
      author_name:
        role === "ADMIN"
          ? String(payload.author_name || "Society Admin")
          : "Priya Sharma",
      author_role: role === "ADMIN" ? "ADMIN" : "RESIDENT",
      note_text: noteText,
      is_internal: role === "ADMIN" ? Boolean(payload.is_internal ?? true) : false,
      created_at: new Date().toISOString(),
    };

    target.notes.push(newNote);
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ success: true, note: newNote }),
    });
  });

  await page.route("**/api/admin/helpdesk/tickets/*", async (route) => {
    const role = resolveRequestRole(route.request().headers()["authorization"]);
    if (role === "UNAUTH") {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Authentication required.",
        }),
      });
      return;
    }

    const match = route.request().url().match(/\/tickets\/([^/?]+)$/);
    const ticketId = match ? match[1] : "";
    const target = state.tickets.find((ticket) => ticket.ticket_id === ticketId);
    if (!target) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Ticket not found",
        }),
      });
      return;
    }

    if (
      (role === "RESIDENT" && target.resident_id !== RESIDENT_USER_ID) ||
      (role === "OTHER_RESIDENT" &&
        target.resident_id !== OTHER_RESIDENT_USER_ID)
    ) {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_message: "Not authorized to view this ticket.",
        }),
      });
      return;
    }

    const visibleNotes =
      role === "ADMIN"
        ? target.notes
        : target.notes.filter((note) => !note.is_internal);

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        ticket: { ...target, notes: visibleNotes },
      }),
    });
  });
}

test.describe("CP-08: Helpdesk & Complaint Lifecycle (M-14 <-> W-21 <-> A-09)", () => {
  test.describe("1. End-to-End Mobile -> Web -> Mobile Round-Trip Flow", () => {
    test("CP-08.1: Resident raises complaint on Mobile -> Admin assigns & resolves on Web -> Resident closes with feedback on Mobile", async ({
      page,
      runMaestro,
    }) => {
      // Step 1 (Mobile: M-14): Resident raises complaint via Helpdesk form
      runMaestro(
        "tests/e2e/mobile/flows/m14_helpdesk_validation_and_creation.yaml",
        {
          E2E_RESIDENT_PHONE: RESIDENT_PHONE,
          E2E_RESIDENT_PASSWORD: RESIDENT_PASSWORD,
        }
      );

      // Step 2 (Web: W-21): Admin locates ticket, assigns electrician, marks RESOLVED
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();
      await expect(helpdeskPage.rootContainer).toBeVisible();
      await helpdeskPage.searchInput.fill("Basement corridor flickering light #B2!");
      await expect(helpdeskPage.ticketsTable).toContainText(
        "Basement corridor flickering light #B2!"
      );

      const firstRow = helpdeskPage.getAllTicketRows().first();
      await firstRow.click();
      await expect(helpdeskPage.detailModal).toBeVisible();
      await helpdeskPage.detailAssigneeSelect.selectOption("staff-101");
      await helpdeskPage.getDetailStatusButton("in_progress").click();
      await helpdeskPage.getDetailStatusButton("resolved").click();
      await helpdeskPage.detailCloseButton.click();

      // Step 3 (Mobile: M-14): Resident views timeline & closes RESOLVED ticket with rating
      runMaestro(
        "tests/e2e/mobile/flows/m14_helpdesk_ticket_timeline_and_closure.yaml",
        {
          E2E_RESIDENT_PHONE: RESIDENT_PHONE,
          E2E_RESIDENT_PASSWORD: RESIDENT_PASSWORD,
        }
      );
    });
  });

  test.describe("2. State Sync, Lifecycle Transitions & Internal Note Privacy", () => {
    test("syncs Resident-raised ticket through OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED with reload persistence", async ({
      page,
    }) => {
      const state = createInitialHelpdeskState();
      await seedMockWebAdminSession(page);
      await setupHelpdeskLifecycleApiRoutes(page, state);

      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();
      await expect(helpdeskPage.emptyStateRow).toBeVisible();

      // 1. Resident creates ticket via Mobile API
      const createRes = await page.request.post("/api/admin/helpdesk/tickets", {
        headers: { Authorization: "Bearer e2e-cp08-resident-token" },
        data: {
          category_id: "cat-electric",
          title: "Basement corridor flickering light #B2!",
          description: "Tube light near Pillar-4 sparks intermittently.",
          priority: "HIGH",
          wing_name: "Wing A",
          flat_number: "A-101",
          attachments: [SAMPLE_ATTACHMENT_DATA_URL],
        },
      });
      expect(createRes.status()).toBe(201);
      const createdTicket = (await createRes.json()).ticket as HelpdeskTicketRecord;

      // 2. Web Admin refreshes & sees OPEN ticket and KPI count
      await page.reload();
      await expect(helpdeskPage.getTicketRow(createdTicket.ticket_id)).toBeVisible();
      await expect(helpdeskPage.kpiOpenCard).toContainText("1");

      // 3. Quick Assign dropdown maps electrician & transitions status to ASSIGNED
      await helpdeskPage.getQuickAssignTrigger(createdTicket.ticket_id).click();
      await expect(
        helpdeskPage.getQuickAssignMenu(createdTicket.ticket_id)
      ).toBeVisible();
      await helpdeskPage
        .getQuickAssignOption(createdTicket.ticket_id, "staff-101")
        .click();
      await expect(helpdeskPage.kpiAssignedCard).toContainText("1");
      await expect(
        helpdeskPage.getTicketStatusSelect(createdTicket.ticket_id)
      ).toHaveValue("ASSIGNED");

      // 4. Open Ticket Detail Modal, inspect photo lightbox, post internal note, move to IN_PROGRESS then RESOLVED
      await helpdeskPage.getViewTicketButton(createdTicket.ticket_id).click();
      await expect(helpdeskPage.detailModal).toBeVisible();

      await helpdeskPage.getDetailAttachment(0).click();
      await expect(helpdeskPage.detailLightbox).toBeVisible();
      await helpdeskPage.detailLightboxCloseButton.click();
      await expect(helpdeskPage.detailLightbox).toBeHidden();

      await expect(helpdeskPage.detailNoteSubmitButton).toBeDisabled();
      await helpdeskPage.detailNoteInput.fill("Ordered LED ballast replacement.");
      await helpdeskPage.detailNoteSubmitButton.click();
      await expect(helpdeskPage.detailModal).toContainText(
        "Ordered LED ballast replacement."
      );

      await helpdeskPage.getDetailStatusButton("in_progress").click();
      await expect(helpdeskPage.kpiInProgressCard).toContainText("1");

      await helpdeskPage.getDetailStatusButton("resolved").click();
      await expect(helpdeskPage.kpiResolvedCard).toContainText("1");
      await helpdeskPage.detailCloseButton.click();

      // 5. Internal note privacy: Resident GET does NOT expose admin internal note
      const residentDetailRes = await page.request.get(
        `/api/admin/helpdesk/tickets/${createdTicket.ticket_id}`,
        { headers: { Authorization: "Bearer e2e-cp08-resident-token" } }
      );
      expect(residentDetailRes.status()).toBe(200);
      const residentTicketView = (await residentDetailRes.json())
        .ticket as HelpdeskTicketRecord;
      expect(residentTicketView.status).toBe("RESOLVED");
      expect(residentTicketView.notes).toHaveLength(0);

      // 6. Resident submits feedback note & closes ticket
      const feedbackNoteRes = await page.request.post(
        `/api/admin/helpdesk/tickets/${createdTicket.ticket_id}/notes`,
        {
          headers: { Authorization: "Bearer e2e-cp08-resident-token" },
          data: { note_text: "Rating: 4/5 — Fixed quickly." },
        }
      );
      expect(feedbackNoteRes.status()).toBe(201);

      const closeRes = await page.request.put(
        `/api/admin/helpdesk/tickets/${createdTicket.ticket_id}/status`,
        {
          headers: { Authorization: "Bearer e2e-cp08-resident-token" },
          data: { status: "CLOSED" },
        }
      );
      expect(closeRes.status()).toBe(200);
      expect((await closeRes.json()).ticket.status).toBe("CLOSED");

      // 7. Web Admin reloads and confirms resident feedback note is visible
      await page.reload();
      await helpdeskPage.getViewTicketButton(createdTicket.ticket_id).click();
      await expect(helpdeskPage.detailModal).toContainText(
        "Rating: 4/5 — Fixed quickly."
      );
    });

    test("supports Web search, status pills, category/wing filters, and Create Complaint modal controls", async ({
      page,
    }) => {
      const state = createInitialHelpdeskState();
      await seedMockWebAdminSession(page);
      await setupHelpdeskLifecycleApiRoutes(page, state);

      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      // Open and cancel Create Modal via header and footer cancel buttons
      await helpdeskPage.logComplaintButton.click();
      await expect(helpdeskPage.createModal).toBeVisible();
      await helpdeskPage.createHeaderCancelButton.click();
      await expect(helpdeskPage.createModal).toBeHidden();

      await helpdeskPage.logComplaintButton.click();
      await helpdeskPage.createCancelButton.click();
      await expect(helpdeskPage.createModal).toBeHidden();

      // Create complaint via Web modal
      await helpdeskPage.logComplaintButton.click();
      await helpdeskPage.createWingSelect.selectOption("Wing B");
      await helpdeskPage.createFlatInput.fill("B-202");
      await helpdeskPage.createResidentNameInput.fill("Ramesh Shah");
      await helpdeskPage.createPhoneInput.fill("9825100000");
      await helpdeskPage.createCategorySelect.selectOption("cat-plumbing");
      await helpdeskPage.createPrioritySelect.selectOption("CRITICAL");
      await helpdeskPage.createTitleInput.fill("Kitchen pipe leakage");
      await helpdeskPage.createDescriptionTextarea.fill(
        "Steady drip under sink since morning."
      );
      await helpdeskPage.createSubmitButton.click();
      await expect(helpdeskPage.createModal).toBeHidden();
      await expect(helpdeskPage.ticketsTable).toContainText(
        "Kitchen pipe leakage"
      );

      // Filter by Wing, Category, Search, and Status pills
      await helpdeskPage.wingFilterSelect.selectOption("Wing B");
      await helpdeskPage.categoryFilterSelect.selectOption("cat-plumbing");
      await helpdeskPage.searchInput.fill("Kitchen pipe");
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(1);

      await helpdeskPage.statusPillResolved.click();
      await expect(helpdeskPage.emptyStateRow).toBeVisible();

      await helpdeskPage.statusPillOpen.click();
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(1);
    });

    test("prevents duplicate internal note submission on rapid double-click", async ({
      page,
    }) => {
      const state = createInitialHelpdeskState();
      await seedMockWebAdminSession(page);
      let notePostCount = 0;
      await setupHelpdeskLifecycleApiRoutes(page, state, {
        noteDelayMs: 350,
        onNoteRequest: () => {
          notePostCount += 1;
        },
      });

      const createRes = await page.request.post("/api/admin/helpdesk/tickets", {
        headers: { Authorization: "Bearer e2e-cp08-resident-token" },
        data: {
          category_id: "cat-plumbing",
          title: "Bathroom tap loose",
          description: "Handle spins freely.",
        },
      });
      const ticket = (await createRes.json()).ticket as HelpdeskTicketRecord;

      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();
      await helpdeskPage.getViewTicketButton(ticket.ticket_id).click();
      await helpdeskPage.detailNoteInput.fill("Checking spare cartridge.");
      await helpdeskPage.detailNoteSubmitButton.dblclick();

      await expect(helpdeskPage.detailModal).toContainText(
        "Checking spare cartridge."
      );
      expect(notePostCount).toBe(1);
    });
  });

  test.describe("3. Parameterized API Field Validations", () => {
    const validationCases: Array<{
      label: string;
      method: "POST" | "PUT";
      url: string;
      token: string;
      payload: Record<string, unknown>;
    }> = [
      {
        label: "create ticket missing category_id",
        method: "POST",
        url: "/api/admin/helpdesk/tickets",
        token: "e2e-cp08-resident-token",
        payload: { title: "Leak", description: "Water leak in hall" },
      },
      {
        label: "create ticket empty title",
        method: "POST",
        url: "/api/admin/helpdesk/tickets",
        token: "e2e-cp08-resident-token",
        payload: {
          category_id: "cat-plumbing",
          title: "",
          description: "Water leak in hall",
        },
      },
      {
        label: "create ticket whitespace-only title",
        method: "POST",
        url: "/api/admin/helpdesk/tickets",
        token: "e2e-cp08-resident-token",
        payload: {
          category_id: "cat-plumbing",
          title: "   ",
          description: "Water leak in hall",
        },
      },
      {
        label: "create ticket missing description",
        method: "POST",
        url: "/api/admin/helpdesk/tickets",
        token: "e2e-cp08-resident-token",
        payload: { category_id: "cat-plumbing", title: "Leak" },
      },
      {
        label: "create ticket whitespace-only description",
        method: "POST",
        url: "/api/admin/helpdesk/tickets",
        token: "e2e-cp08-resident-token",
        payload: {
          category_id: "cat-plumbing",
          title: "Leak",
          description: "   ",
        },
      },
      {
        label: "update status missing status",
        method: "PUT",
        url: "/api/admin/helpdesk/tickets/tkt-1001/status",
        token: "e2e-cp08-society-admin-token",
        payload: {},
      },
      {
        label: "assign ticket missing assigned_to_id",
        method: "PUT",
        url: "/api/admin/helpdesk/tickets/tkt-1001/assign",
        token: "e2e-cp08-society-admin-token",
        payload: { assigned_to_name: "Ramesh" },
      },
      {
        label: "assign ticket missing assigned_to_name",
        method: "PUT",
        url: "/api/admin/helpdesk/tickets/tkt-1001/assign",
        token: "e2e-cp08-society-admin-token",
        payload: { assigned_to_id: "staff-101" },
      },
      {
        label: "add note whitespace-only note_text",
        method: "POST",
        url: "/api/admin/helpdesk/tickets/tkt-1001/notes",
        token: "e2e-cp08-society-admin-token",
        payload: { note_text: "   " },
      },
    ];

    for (const testCase of validationCases) {
      test(`rejects ${testCase.label} with 400`, async ({ page }) => {
        const state = createInitialHelpdeskState();
        await setupHelpdeskLifecycleApiRoutes(page, state);

        await page.request.post("/api/admin/helpdesk/tickets", {
          headers: { Authorization: "Bearer e2e-cp08-resident-token" },
          data: {
            category_id: "cat-plumbing",
            title: "Seeded ticket",
            description: "Seeded description",
          },
        });

        const response =
          testCase.method === "POST"
            ? await page.request.post(testCase.url, {
                headers: { Authorization: `Bearer ${testCase.token}` },
                data: testCase.payload,
              })
            : await page.request.put(testCase.url, {
                headers: { Authorization: `Bearer ${testCase.token}` },
                data: testCase.payload,
              });

        expect(response.status()).toBe(400);
      });
    }
  });

  test.describe("4. Negative Paths, RBAC & Error States", () => {
    test("enforces 401 unauthenticated, 403 resident RBAC restrictions, and 404 missing ticket", async ({
      page,
    }) => {
      const state = createInitialHelpdeskState();
      await setupHelpdeskLifecycleApiRoutes(page, state);

      const unauthRes = await page.request.get("/api/admin/helpdesk/tickets");
      expect(unauthRes.status()).toBe(401);

      const createRes = await page.request.post("/api/admin/helpdesk/tickets", {
        headers: { Authorization: "Bearer e2e-cp08-resident-token" },
        data: {
          category_id: "cat-electric",
          title: "Intercom dead",
          description: "No dial tone in flat.",
        },
      });
      const ticket = (await createRes.json()).ticket as HelpdeskTicketRecord;

      // Resident cannot assign ticket
      const residentAssign = await page.request.put(
        `/api/admin/helpdesk/tickets/${ticket.ticket_id}/assign`,
        {
          headers: { Authorization: "Bearer e2e-cp08-resident-token" },
          data: { assigned_to_id: "staff-101", assigned_to_name: "Ramesh" },
        }
      );
      expect(residentAssign.status()).toBe(403);

      // Resident cannot transition ticket to IN_PROGRESS
      const residentStatus = await page.request.put(
        `/api/admin/helpdesk/tickets/${ticket.ticket_id}/status`,
        {
          headers: { Authorization: "Bearer e2e-cp08-resident-token" },
          data: { status: "IN_PROGRESS" },
        }
      );
      expect(residentStatus.status()).toBe(403);

      // Other resident cannot view, comment on, or close another flat's ticket
      const otherView = await page.request.get(
        `/api/admin/helpdesk/tickets/${ticket.ticket_id}`,
        { headers: { Authorization: "Bearer e2e-cp08-other-resident-token" } }
      );
      expect(otherView.status()).toBe(403);

      const otherNote = await page.request.post(
        `/api/admin/helpdesk/tickets/${ticket.ticket_id}/notes`,
        {
          headers: { Authorization: "Bearer e2e-cp08-other-resident-token" },
          data: { note_text: "Unauthorized comment" },
        }
      );
      expect(otherNote.status()).toBe(403);

      const otherClose = await page.request.put(
        `/api/admin/helpdesk/tickets/${ticket.ticket_id}/status`,
        {
          headers: { Authorization: "Bearer e2e-cp08-other-resident-token" },
          data: { status: "CLOSED" },
        }
      );
      expect(otherClose.status()).toBe(403);

      // 404 missing ticket
      const missingRes = await page.request.get(
        "/api/admin/helpdesk/tickets/tkt-does-not-exist",
        { headers: { Authorization: "Bearer e2e-cp08-society-admin-token" } }
      );
      expect(missingRes.status()).toBe(404);
    });

    test("displays error banner on Web Tickets API 500 failure", async ({
      page,
    }) => {
      const state = createInitialHelpdeskState();
      await seedMockWebAdminSession(page);
      await setupHelpdeskLifecycleApiRoutes(page, state, {
        listErrorStatus: 500,
        listErrorMessage: "Helpdesk database unavailable",
      });

      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();
      await expect(helpdeskPage.errorBanner).toBeVisible();
      await expect(helpdeskPage.errorBanner).toContainText(
        "Helpdesk database unavailable"
      );
    });

    test("displays network error banner when Web Tickets API request fails offline", async ({
      page,
    }) => {
      const state = createInitialHelpdeskState();
      await seedMockWebAdminSession(page);
      await setupHelpdeskLifecycleApiRoutes(page, state, {
        abortListRequest: true,
      });

      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();
      await expect(helpdeskPage.errorBanner).toBeVisible();
      await expect(helpdeskPage.errorBanner).toContainText(
        "Network error while connecting to Helpdesk API"
      );
    });
  });
});
