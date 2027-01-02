import { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import { HelpdeskAndComplaintManagementPageObject } from "../pages/HelpdeskAndComplaintManagementPage";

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
  author_name: string;
  author_role: string;
  note_text: string;
  created_at: string;
}

interface HelpdeskTicketRecord {
  ticket_id: string;
  ticket_number: string;
  category_id: string;
  category_name: string;
  wing_name: string;
  flat_number: string;
  resident_name: string;
  resident_phone: string;
  title: string;
  description: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "ASSIGNED" | "IN_PROGRESS" | "RESOLVED";
  sla_resolution_hours: number;
  turnaround_minutes?: number;
  is_overdue: boolean;
  hours_delta?: number;
  assigned_to_type: string;
  assigned_to_id: string | null;
  assigned_to_name: string | null;
  attachments: string[];
  notes?: HelpdeskNoteRecord[];
  created_at: string;
}

interface AssigneeItem {
  id: string;
  name: string;
  type: "STAFF" | "VENDOR";
  category: string;
}

const SAMPLE_CATEGORIES: HelpdeskCategoryRecord[] = [
  {
    category_id: "cat-plumbing-01",
    category_name: "Plumbing & Water",
    description: "Tap leaks, flush valves, common pipelines",
    sla_resolution_hours: 24,
    icon_name: "Droplet",
    badge_color: "blue",
    is_active: true,
  },
  {
    category_id: "cat-electrical-02",
    category_name: "Electrical",
    description: "Common corridor lighting, MCB tripping",
    sla_resolution_hours: 12,
    icon_name: "Zap",
    badge_color: "amber",
    is_active: true,
  },
  {
    category_id: "cat-elevator-03",
    category_name: "Elevator & Lift",
    description: "Lift malfunction and intercom issues",
    sla_resolution_hours: 4,
    icon_name: "ArrowUpDown",
    badge_color: "rose",
    is_active: false,
  },
];

const SAMPLE_ASSIGNEES: { staff: AssigneeItem[]; vendors: AssigneeItem[] } = {
  staff: [
    {
      id: "staff-101",
      name: "Mahesh Plumber",
      type: "STAFF",
      category: "Plumbing",
    },
    {
      id: "staff-102",
      name: "Suresh Electrician",
      type: "STAFF",
      category: "Electrical",
    },
  ],
  vendors: [
    {
      id: "vendor-201",
      name: "Kone Elevators AMC",
      type: "VENDOR",
      category: "Lift Maintenance",
    },
  ],
};

const SAMPLE_TICKETS: HelpdeskTicketRecord[] = [
  {
    ticket_id: "tkt-1001",
    ticket_number: "HD-2026-001",
    category_id: "cat-plumbing-01",
    category_name: "Plumbing & Water",
    wing_name: "Wing A",
    flat_number: "A-101",
    resident_name: "Ramesh Patel",
    resident_phone: "9876500001",
    title: "Kitchen sink pipe leakage",
    description: "Continuous dripping under the kitchen sink cabinet.",
    priority: "HIGH",
    status: "OPEN",
    sla_resolution_hours: 24,
    is_overdue: true,
    hours_delta: 6,
    assigned_to_type: "UNASSIGNED",
    assigned_to_id: null,
    assigned_to_name: null,
    attachments: [
      "https://example.com/evidence-1.png",
      "https://example.com/evidence-2.png",
    ],
    notes: [
      {
        note_id: "note-1",
        author_name: "Society Admin",
        author_role: "ADMIN",
        note_text: "Inspection scheduled for 4 PM.",
        created_at: "2026-05-10T09:30:00.000Z",
      },
    ],
    created_at: "2026-05-10T08:00:00.000Z",
  },
  {
    ticket_id: "tkt-1002",
    ticket_number: "HD-2026-002",
    category_id: "cat-electrical-02",
    category_name: "Electrical",
    wing_name: "Wing B",
    flat_number: "B-204",
    resident_name: "Priya Mehta",
    resident_phone: "9876500002",
    title: "Corridor tube light flickering",
    description: "2nd floor lobby light flickers continuously.",
    priority: "MEDIUM",
    status: "ASSIGNED",
    sla_resolution_hours: 12,
    is_overdue: false,
    assigned_to_type: "STAFF",
    assigned_to_id: "staff-102",
    assigned_to_name: "Suresh Electrician",
    attachments: [],
    notes: [],
    created_at: "2026-05-10T10:00:00.000Z",
  },
  {
    ticket_id: "tkt-1003",
    ticket_number: "HD-2026-003",
    category_id: "cat-elevator-03",
    category_name: "Elevator & Lift",
    wing_name: "Wing B",
    flat_number: "B-302",
    resident_name: "Anil Desai",
    resident_phone: "9876500003",
    title: "Passenger lift door sensor delay",
    description: "Door takes 8 seconds to close on 3rd floor.",
    priority: "CRITICAL",
    status: "IN_PROGRESS",
    sla_resolution_hours: 4,
    is_overdue: false,
    assigned_to_type: "VENDOR",
    assigned_to_id: "vendor-201",
    assigned_to_name: "Kone Elevators AMC",
    attachments: [],
    notes: [],
    created_at: "2026-05-10T11:00:00.000Z",
  },
  {
    ticket_id: "tkt-1004",
    ticket_number: "HD-2026-004",
    category_id: "cat-plumbing-01",
    category_name: "Plumbing & Water",
    wing_name: "Wing C",
    flat_number: "C-401",
    resident_name: "Kavita Joshi",
    resident_phone: "9876500004",
    title: "Main valve pressure adjustment",
    description: "Low water pressure in master bathroom.",
    priority: "LOW",
    status: "RESOLVED",
    sla_resolution_hours: 24,
    turnaround_minutes: 185,
    is_overdue: false,
    assigned_to_type: "STAFF",
    assigned_to_id: "staff-101",
    assigned_to_name: "Mahesh Plumber",
    attachments: [],
    notes: [],
    created_at: "2026-05-09T14:00:00.000Z",
  },
];

const SAMPLE_TAT_REPORT = [
  {
    category_id: "cat-plumbing-01",
    category_name: "Plumbing & Water",
    sla_resolution_hours: 24,
    total_resolved_tickets: 5,
    avg_turnaround_hours: "18.5",
  },
  {
    category_id: "cat-electrical-02",
    category_name: "Electrical",
    sla_resolution_hours: 12,
    total_resolved_tickets: 3,
    avg_turnaround_hours: "15.2",
  },
  {
    category_id: "cat-elevator-03",
    category_name: "Elevator & Lift",
    sla_resolution_hours: 4,
    total_resolved_tickets: 0,
    avg_turnaround_hours: "0",
  },
];

interface TrendReportData {
  status_summary: Record<string, number>;
  overdue_tickets_count: number;
  wing_breakdown: Array<{
    wing_name: string;
    category_name: string;
    ticket_count: number;
  }>;
}

const SAMPLE_TREND_REPORT: TrendReportData = {
  status_summary: {
    OPEN: 1,
    ASSIGNED: 1,
    IN_PROGRESS: 1,
    RESOLVED: 1,
  },
  overdue_tickets_count: 1,
  wing_breakdown: [
    {
      wing_name: "Wing B",
      category_name: "Plumbing & Water",
      ticket_count: 4,
    },
    {
      wing_name: "Wing A",
      category_name: "Electrical",
      ticket_count: 1,
    },
  ],
};

async function seedAdminSession(
  page: Page,
  options?: {
    token?: string | null;
    userProfile?: Record<string, unknown> | string | null;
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
          permissions: ["helpdesk"],
        }
      : options.userProfile;

  await page.addInitScript(
    ({ tokenValue, userValue }) => {
      if (tokenValue !== null) {
        window.localStorage.setItem("smart_nivas_auth_token", tokenValue);
      } else {
        window.localStorage.removeItem("smart_nivas_auth_token");
      }

      if (userValue === null) {
        window.localStorage.removeItem("smart_nivas_user_profile");
      } else if (typeof userValue === "string") {
        window.localStorage.setItem("smart_nivas_user_profile", userValue);
      } else {
        window.localStorage.setItem(
          "smart_nivas_user_profile",
          JSON.stringify(userValue)
        );
      }
    },
    { tokenValue: authToken, userValue: userProfile }
  );
}

async function setupDefaultHelpdeskMocks(
  page: Page,
  options?: {
    tickets?: HelpdeskTicketRecord[];
    categories?: HelpdeskCategoryRecord[];
    assignees?: { staff: AssigneeItem[]; vendors: AssigneeItem[] };
    tatReport?: typeof SAMPLE_TAT_REPORT;
    trendReport?: typeof SAMPLE_TREND_REPORT;
  }
): Promise<{
  ticketsState: HelpdeskTicketRecord[];
  categoriesState: HelpdeskCategoryRecord[];
}> {
  const ticketsState: HelpdeskTicketRecord[] = structuredClone(
    options?.tickets ?? SAMPLE_TICKETS
  );
  const categoriesState: HelpdeskCategoryRecord[] = structuredClone(
    options?.categories ?? SAMPLE_CATEGORIES
  );
  const assigneesState = structuredClone(options?.assignees ?? SAMPLE_ASSIGNEES);

  await page.route("**/api/admin/helpdesk/categories", async (route) => {
    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, categories: categoriesState }),
      });
      return;
    }
    if (method === "POST") {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      const created: HelpdeskCategoryRecord = {
        category_id: `cat-custom-${categoriesState.length + 1}`,
        category_name: String(payload.category_name || ""),
        description: String(payload.description || ""),
        sla_resolution_hours: Number(payload.sla_resolution_hours || 24),
        icon_name: String(payload.icon_name || "Wrench"),
        badge_color: String(payload.badge_color || "blue"),
        is_active: true,
      };
      categoriesState.push(created);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ success: true, category: created }),
      });
      return;
    }
    await route.continue();
  });

  await page.route("**/api/admin/helpdesk/categories/*", async (route) => {
    if (route.request().method() === "PUT") {
      const urlParts = route.request().url().split("/");
      const categoryId = urlParts[urlParts.length - 1];
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      const target = categoriesState.find((c) => c.category_id === categoryId);
      if (!target) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error_message: "Category not found",
          }),
        });
        return;
      }
      target.category_name = String(
        payload.category_name ?? target.category_name
      );
      target.description = String(payload.description ?? target.description);
      target.sla_resolution_hours = Number(
        payload.sla_resolution_hours ?? target.sla_resolution_hours
      );
      target.badge_color = String(payload.badge_color ?? target.badge_color);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, category: target }),
      });
      return;
    }
    await route.continue();
  });

  await page.route("**/api/admin/helpdesk/assignees", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, assignees: assigneesState }),
    });
  });

  await page.route("**/api/admin/helpdesk/reports/tat", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        tat_analytics: options?.tatReport ?? SAMPLE_TAT_REPORT,
      }),
    });
  });

  await page.route("**/api/admin/helpdesk/reports/trends", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        trend_analytics: options?.trendReport ?? SAMPLE_TREND_REPORT,
      }),
    });
  });

  await page.route("**/api/admin/helpdesk/tickets/*/status", async (route) => {
    const parts = route.request().url().split("/");
    const ticketId = parts[parts.length - 2];
    const payload = route.request().postDataJSON() as {
      status: HelpdeskTicketRecord["status"];
    };
    const ticket = ticketsState.find((t) => t.ticket_id === ticketId);
    if (!ticket) {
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
    ticket.status = payload.status;
    if (payload.status === "RESOLVED") {
      ticket.turnaround_minutes = ticket.turnaround_minutes ?? 120;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, ticket }),
    });
  });

  await page.route("**/api/admin/helpdesk/tickets/*/assign", async (route) => {
    const parts = route.request().url().split("/");
    const ticketId = parts[parts.length - 2];
    const payload = route.request().postDataJSON() as {
      assigned_to_type: string;
      assigned_to_id: string;
      assigned_to_name: string;
    };
    const ticket = ticketsState.find((t) => t.ticket_id === ticketId);
    if (!ticket) {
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
    ticket.assigned_to_type = payload.assigned_to_type;
    ticket.assigned_to_id = payload.assigned_to_id;
    ticket.assigned_to_name = payload.assigned_to_name;
    if (ticket.status === "OPEN") {
      ticket.status = "ASSIGNED";
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, ticket }),
    });
  });

  await page.route("**/api/admin/helpdesk/tickets/*/notes", async (route) => {
    const parts = route.request().url().split("/");
    const ticketId = parts[parts.length - 2];
    const payload = route.request().postDataJSON() as {
      note_text: string;
      author_name: string;
      author_role: string;
    };
    const ticket = ticketsState.find((t) => t.ticket_id === ticketId);
    if (!ticket) {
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
    const newNote: HelpdeskNoteRecord = {
      note_id: `note-${Date.now()}`,
      author_name: payload.author_name || "Society Admin",
      author_role: payload.author_role || "ADMIN",
      note_text: payload.note_text,
      created_at: new Date().toISOString(),
    };
    ticket.notes = [...(ticket.notes || []), newNote];
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ success: true, note: newNote }),
    });
  });

  await page.route("**/api/admin/helpdesk/tickets/*", async (route) => {
    const url = route.request().url();
    if (
      url.endsWith("/status") ||
      url.endsWith("/assign") ||
      url.endsWith("/notes")
    ) {
      await route.continue();
      return;
    }
    const parts = url.split("/");
    const ticketId = parts[parts.length - 1].split("?")[0];
    const ticket = ticketsState.find((t) => t.ticket_id === ticketId);
    if (!ticket) {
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
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, ticket }),
    });
  });

  await page.route("**/api/admin/helpdesk/tickets**", async (route) => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.pathname !== "/api/admin/helpdesk/tickets") {
      await route.continue();
      return;
    }
    if (route.request().method() === "GET") {
      const categoryFilter = requestUrl.searchParams.get("category_id");
      const wingFilter = requestUrl.searchParams.get("wing");
      const searchFilter = requestUrl.searchParams.get("search")?.toLowerCase();

      const filtered = ticketsState.filter((ticket) => {
        if (categoryFilter && ticket.category_id !== categoryFilter) {
          return false;
        }
        if (wingFilter && ticket.wing_name !== wingFilter) {
          return false;
        }
        if (searchFilter) {
          const haystack = [
            ticket.ticket_number,
            ticket.title,
            ticket.flat_number,
            ticket.resident_name,
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(searchFilter)) {
            return false;
          }
        }
        return true;
      });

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
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      const matchedCat = categoriesState.find(
        (c) => c.category_id === payload.category_id
      );
      const created: HelpdeskTicketRecord = {
        ticket_id: `tkt-${ticketsState.length + 1001}`,
        ticket_number: `HD-2026-00${ticketsState.length + 1}`,
        category_id: String(payload.category_id || "cat-plumbing-01"),
        category_name: matchedCat?.category_name || "Plumbing & Water",
        wing_name: String(payload.wing_name || "Wing A"),
        flat_number: String(payload.flat_number || "A-101"),
        resident_name: String(payload.resident_name || "Resident"),
        resident_phone: String(payload.resident_phone || ""),
        title: String(payload.title || ""),
        description: String(payload.description || ""),
        priority: (payload.priority as HelpdeskTicketRecord["priority"]) || "MEDIUM",
        status: "OPEN",
        sla_resolution_hours: matchedCat?.sla_resolution_hours || 24,
        is_overdue: false,
        assigned_to_type: "UNASSIGNED",
        assigned_to_id: null,
        assigned_to_name: null,
        attachments: [],
        notes: [],
        created_at: new Date().toISOString(),
      };
      ticketsState.unshift(created);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ success: true, ticket: created }),
      });
      return;
    }
    await route.continue();
  });

  return { ticketsState, categoriesState };
}

test.describe("W-21: Society Admin — Helpdesk & Complaint Management", () => {
  test.describe("Authentication & RBAC Guards", () => {
    test("redirects unauthenticated user away from helpdesk route", async ({
      page,
    }) => {
      await seedAdminSession(page, { token: null, userProfile: null });
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await expect(page).not.toHaveURL(/\/Society\/Admin\/helpdesk$/);
      await expect(helpdeskPage.rootContainer).not.toBeVisible();
    });

    test("blocks non-admin resident role from accessing admin helpdesk page", async ({
      page,
    }) => {
      await seedAdminSession(page, {
        userProfile: {
          user_id: 501,
          full_name: "Ramesh Resident",
          user_role: "RESIDENT",
          is_admin_role: false,
          society_id: 101,
          permissions: [],
        },
      });
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await expect(helpdeskPage.rootContainer).not.toBeVisible();
    });
  });

  test.describe("Initial Render, KPI Cards & Tab Navigation", () => {
    test("renders KPI summary cards, 3 tabs, and initial tickets grid", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);

      await helpdeskPage.goto();

      await expect(helpdeskPage.rootContainer).toBeVisible();
      await expect(helpdeskPage.kpiOpenCard).toContainText("1");
      await expect(helpdeskPage.kpiAssignedCard).toContainText("1");
      await expect(helpdeskPage.kpiInProgressCard).toContainText("1");
      await expect(helpdeskPage.kpiResolvedCard).toContainText("1");

      await expect(helpdeskPage.tabKanban).toContainText("4");
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(4);

      const overdueRow = helpdeskPage.getTicketRow("tkt-1001");
      await expect(overdueRow).toContainText("HD-2026-001");
      await expect(overdueRow).toContainText("Overdue 6h");
      await expect(overdueRow).toContainText("24h SLA");

      const resolvedRow = helpdeskPage.getTicketRow("tkt-1004");
      await expect(resolvedRow).toContainText("185m TAT");
    });

    test("clicking each KPI card switches to Complaints Grid and filters by that status", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.tabConfig.click();
      await expect(helpdeskPage.configSection).toBeVisible();

      await helpdeskPage.kpiOpenCard.click();
      await expect(helpdeskPage.ticketsTable).toBeVisible();
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(1);
      await expect(helpdeskPage.getTicketRow("tkt-1001")).toBeVisible();

      await helpdeskPage.kpiAssignedCard.click();
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(1);
      await expect(helpdeskPage.getTicketRow("tkt-1002")).toBeVisible();

      await helpdeskPage.kpiInProgressCard.click();
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(1);
      await expect(helpdeskPage.getTicketRow("tkt-1003")).toBeVisible();

      await helpdeskPage.kpiResolvedCard.click();
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(1);
      await expect(helpdeskPage.getTicketRow("tkt-1004")).toBeVisible();
    });

    test("switches between Complaints Grid, Categories & SLA, and TAT & Volume Analytics tabs", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.tabConfig.click();
      await expect(helpdeskPage.configSection).toBeVisible();

      await helpdeskPage.tabReports.click();
      await expect(helpdeskPage.reportsSection).toBeVisible();

      await helpdeskPage.tabKanban.click();
      await expect(helpdeskPage.ticketsTable).toBeVisible();
    });
  });

  test.describe("Search, Filters, Loading & Empty States", () => {
    test("displays loading state while tickets request is pending and empty state when zero rows return", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page, { tickets: [] });

      let releaseTickets!: () => void;
      const ticketsGate = new Promise<void>((resolve) => {
        releaseTickets = resolve;
      });
      await page.route("**/api/admin/helpdesk/tickets**", async (route) => {
        await ticketsGate;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, tickets: [], count: 0 }),
        });
      });

      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await expect(helpdeskPage.loadingStateRow).toBeVisible();
      releaseTickets();
      await expect(helpdeskPage.emptyStateRow).toBeVisible();
    });

    test("filters tickets by status pills, search query, category dropdown, and wing dropdown", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      // Status pill filtering
      await helpdeskPage.statusPillOpen.click();
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(1);
      await helpdeskPage.statusPillAll.click();
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(4);

      // Search query with whitespace trimming
      const searchResponsePromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/admin/helpdesk/tickets") &&
          res.url().includes("search=Kitchen")
      );
      await helpdeskPage.searchInput.fill("  Kitchen  ");
      await searchResponsePromise;
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(1);
      await expect(helpdeskPage.getTicketRow("tkt-1001")).toBeVisible();

      await helpdeskPage.searchInput.fill("");
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(4);

      // Category filter
      const categoryResponsePromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/admin/helpdesk/tickets") &&
          res.url().includes("category_id=cat-electrical-02")
      );
      await helpdeskPage.categoryFilterSelect.selectOption("cat-electrical-02");
      await categoryResponsePromise;
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(1);
      await expect(helpdeskPage.getTicketRow("tkt-1002")).toBeVisible();

      await helpdeskPage.categoryFilterSelect.selectOption("ALL");
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(4);

      // Wing filter
      const wingResponsePromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/admin/helpdesk/tickets") &&
          res.url().includes("wing=Wing+B")
      );
      await helpdeskPage.wingFilterSelect.selectOption("Wing B");
      await wingResponsePromise;
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(2);

      // Empty state when combined filters match nothing
      await helpdeskPage.searchInput.fill("NonExistentTicket999");
      await expect(helpdeskPage.emptyStateRow).toBeVisible();
    });
  });

  test.describe("Create Ticket Modal & Parameterized Field Validations", () => {
    const createTicketValidationCases = [
      {
        label: "empty flat_number",
        field: "flat_number",
        value: "",
        expectedInvalidField: "flat_number",
      },
      {
        label: "empty resident_name",
        field: "resident_name",
        value: "",
        expectedInvalidField: "resident_name",
      },
      {
        label: "empty title",
        field: "title",
        value: "",
        expectedInvalidField: "title",
      },
      {
        label: "empty description",
        field: "description",
        value: "",
        expectedInvalidField: "description",
      },
    ] as const;

    for (const testCase of createTicketValidationCases) {
      test(`blocks create ticket submission on ${testCase.label}`, async ({
        page,
      }) => {
        await seedAdminSession(page);
        await setupDefaultHelpdeskMocks(page);
        let postCalled = false;
        await page.route("**/api/admin/helpdesk/tickets", async (route) => {
          if (route.request().method() === "POST") {
            postCalled = true;
          }
          await route.continue();
        });

        const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
        await helpdeskPage.goto();
        await helpdeskPage.logComplaintButton.click();
        await expect(helpdeskPage.createModal).toBeVisible();

        await helpdeskPage.createFlatInput.fill(
          testCase.field === "flat_number" ? testCase.value : "A-202"
        );
        await helpdeskPage.createResidentNameInput.fill(
          testCase.field === "resident_name" ? testCase.value : "Neha Sharma"
        );
        await helpdeskPage.createTitleInput.fill(
          testCase.field === "title" ? testCase.value : "Water pressure issue"
        );
        await helpdeskPage.createDescriptionTextarea.fill(
          testCase.field === "description"
            ? testCase.value
            : "Low pressure in morning hours"
        );

        await helpdeskPage.createSubmitButton.click();

        await expect(helpdeskPage.createModal).toBeVisible();
        expect(postCalled).toBe(false);
      });
    }

    test("closes create ticket modal via header and footer cancel buttons", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.logComplaintButton.click();
      await expect(helpdeskPage.createModal).toBeVisible();
      await helpdeskPage.createHeaderCancelButton.click();
      await expect(helpdeskPage.createModal).not.toBeVisible();

      await helpdeskPage.logComplaintButton.click();
      await expect(helpdeskPage.createModal).toBeVisible();
      await helpdeskPage.createCancelButton.click();
      await expect(helpdeskPage.createModal).not.toBeVisible();
    });

    test("creates a new complaint ticket and persists it in the grid", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.logComplaintButton.click();
      await helpdeskPage.createWingSelect.selectOption("Wing C");
      await helpdeskPage.createFlatInput.fill("C-505");
      await helpdeskPage.createResidentNameInput.fill("  Sanjay Kulkarni  ");
      await helpdeskPage.createPhoneInput.fill("98251-00000");
      await helpdeskPage.createCategorySelect.selectOption("cat-electrical-02");
      await helpdeskPage.createPrioritySelect.selectOption("CRITICAL");
      await helpdeskPage.createTitleInput.fill("Main MCB tripping repeatedly");
      await helpdeskPage.createDescriptionTextarea.fill(
        "Power trips whenever AC turns on."
      );

      const postPromise = page.waitForResponse(
        (res) =>
          res.url().endsWith("/api/admin/helpdesk/tickets") &&
          res.request().method() === "POST"
      );
      await helpdeskPage.createSubmitButton.click();
      const postRes = await postPromise;
      expect(postRes.status()).toBe(201);

      await expect(helpdeskPage.createModal).not.toBeVisible();
      await expect(helpdeskPage.getAllTicketRows()).toHaveCount(5);
      await expect(helpdeskPage.ticketsTable).toContainText(
        "Main MCB tripping repeatedly"
      );
    });

    test("handles 400 validation error from server when creating a ticket", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      await page.route("**/api/admin/helpdesk/tickets", async (route) => {
        if (route.request().method() === "POST") {
          await route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              error_message: "Missing required fields: ['title']",
            }),
          });
          return;
        }
        await route.continue();
      });

      const dialogMessages: string[] = [];
      page.on("dialog", async (dialog) => {
        dialogMessages.push(dialog.message());
        await dialog.accept();
      });

      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.logComplaintButton.click();
      await helpdeskPage.createFlatInput.fill("A-101");
      await helpdeskPage.createResidentNameInput.fill("Test Resident");
      await helpdeskPage.createTitleInput.fill("Valid Title");
      await helpdeskPage.createDescriptionTextarea.fill("Valid Description");
      await helpdeskPage.createSubmitButton.click();

      await expect
        .poll(() => dialogMessages.length)
        .toBeGreaterThanOrEqual(1);
      expect(dialogMessages[0]).toContain("Missing required fields");
      await expect(helpdeskPage.createModal).toBeVisible();
    });
  });

  test.describe("Inline Table Actions & QuickAssignDropdown", () => {
    test("updates ticket status via inline table select and updates KPI counts", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      const statusPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/admin/helpdesk/tickets/tkt-1001/status") &&
          res.request().method() === "PUT"
      );
      await helpdeskPage
        .getTicketStatusSelect("tkt-1001")
        .selectOption("RESOLVED");
      const statusRes = await statusPromise;
      expect(statusRes.status()).toBe(200);

      await expect(helpdeskPage.kpiOpenCard).toContainText("0");
      await expect(helpdeskPage.kpiResolvedCard).toContainText("2");
      await expect(helpdeskPage.getTicketRow("tkt-1001")).toContainText(
        "120m TAT"
      );
    });

    test("opens QuickAssignDropdown, closes on backdrop click, and assigns staff/vendor", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.getQuickAssignTrigger("tkt-1001").click();
      await expect(helpdeskPage.getQuickAssignMenu("tkt-1001")).toBeVisible();
      await expect(helpdeskPage.getQuickAssignMenu("tkt-1001")).toContainText(
        "Internal Society Staff"
      );
      await expect(helpdeskPage.getQuickAssignMenu("tkt-1001")).toContainText(
        "External Vendors"
      );

      // Backdrop dismiss
      await helpdeskPage
        .getQuickAssignBackdrop("tkt-1001")
        .click({ force: true });
      await expect(
        helpdeskPage.getQuickAssignMenu("tkt-1001")
      ).not.toBeVisible();

      // Re-open and assign to vendor
      await helpdeskPage.getQuickAssignTrigger("tkt-1001").click();
      const assignPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/admin/helpdesk/tickets/tkt-1001/assign") &&
          res.request().method() === "PUT"
      );
      await helpdeskPage
        .getQuickAssignOption("tkt-1001", "vendor-201")
        .click();
      const assignRes = await assignPromise;
      expect(assignRes.status()).toBe(200);

      await expect(helpdeskPage.getQuickAssignTrigger("tkt-1001")).toContainText(
        "Kone"
      );
    });

    test("shows empty vendors fallback when no external vendors are registered", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page, {
        assignees: { staff: SAMPLE_ASSIGNEES.staff, vendors: [] },
      });
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.getQuickAssignTrigger("tkt-1001").click();
      await expect(helpdeskPage.getQuickAssignMenu("tkt-1001")).toContainText(
        "No external vendors registered in AP Directory."
      );
    });
  });

  test.describe("Ticket Detail Modal, Attachments & Internal Notes", () => {
    test("opens detail modal via row View button, previews attachment lightbox, updates status, reassigns, and posts note", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.getViewTicketButton("tkt-1001").click();
      await expect(helpdeskPage.detailModal).toBeVisible();
      await expect(helpdeskPage.detailModal).toContainText("HD-2026-001");
      await expect(helpdeskPage.detailModal).toContainText("Overdue by 6h");
      await expect(helpdeskPage.detailModal).toContainText(
        "Inspection scheduled for 4 PM."
      );

      // Attachment lightbox open & close
      await helpdeskPage.getDetailAttachment(0).click();
      await expect(helpdeskPage.detailLightbox).toBeVisible();
      await helpdeskPage.detailLightboxCloseButton.click();
      await expect(helpdeskPage.detailLightbox).not.toBeVisible();

      // Update status from modal
      await helpdeskPage.getDetailStatusButton("in_progress").click();
      await expect(helpdeskPage.detailModal).toContainText("IN PROGRESS");

      // Reassign from modal
      await helpdeskPage.detailAssigneeSelect.selectOption("staff-101");
      await expect(helpdeskPage.detailModal).toContainText("Mahesh Plumber");

      // Submit button disabled when note is empty/whitespace
      await expect(helpdeskPage.detailNoteSubmitButton).toBeDisabled();
      await helpdeskPage.detailNoteInput.fill("   ");
      await expect(helpdeskPage.detailNoteSubmitButton).toBeDisabled();

      // Post valid internal note
      await helpdeskPage.detailNoteInput.fill("Replaced damaged P-trap elbow.");
      await expect(helpdeskPage.detailNoteSubmitButton).toBeEnabled();
      const notePromise = page.waitForResponse(
        (res) =>
          res.url().includes("/api/admin/helpdesk/tickets/tkt-1001/notes") &&
          res.request().method() === "POST"
      );
      await helpdeskPage.detailNoteSubmitButton.click();
      expect((await notePromise).status()).toBe(201);
      await expect(helpdeskPage.detailModal).toContainText(
        "Replaced damaged P-trap elbow."
      );
      await expect(helpdeskPage.detailNoteInput).toHaveValue("");

      // Close modal
      await helpdeskPage.detailCloseButton.click();
      await expect(helpdeskPage.detailModal).not.toBeVisible();
    });

    test("shows empty attachments and empty notes placeholders on ticket without media or notes", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.getTicketRow("tkt-1002").click();
      await expect(helpdeskPage.detailModal).toBeVisible();
      await expect(helpdeskPage.detailModal).toContainText(
        "No photo attachments uploaded by resident."
      );
      await expect(helpdeskPage.detailModal).toContainText(
        "No internal notes yet."
      );
    });
  });

  test.describe("Categories & SLA Configuration Tab", () => {
    const categoryValidationCases = [
      {
        label: "empty category_name",
        name: "",
        sla: "24",
      },
      {
        label: "SLA below minimum (min - 1 = 0)",
        name: "Pest Control",
        sla: "0",
      },
      {
        label: "SLA above maximum (max + 1 = 721)",
        name: "Pest Control",
        sla: "721",
      },
    ];

    for (const testCase of categoryValidationCases) {
      test(`blocks category submission on ${testCase.label}`, async ({
        page,
      }) => {
        await seedAdminSession(page);
        await setupDefaultHelpdeskMocks(page);
        let postCalled = false;
        await page.route("**/api/admin/helpdesk/categories", async (route) => {
          if (route.request().method() === "POST") {
            postCalled = true;
          }
          await route.continue();
        });

        const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
        await helpdeskPage.goto();
        await helpdeskPage.tabConfig.click();
        await helpdeskPage.addCategoryButton.click();

        await helpdeskPage.categoryNameInput.fill(testCase.name);
        await helpdeskPage.categorySlaInput.fill(testCase.sla);
        await helpdeskPage.categoryFormSubmitButton.click();

        await expect(helpdeskPage.categoryForm).toBeVisible();
        expect(postCalled).toBe(false);
      });
    }

    test("creates and edits a complaint category with SLA timer", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.tabConfig.click();
      await expect(helpdeskPage.getCategoryRow("cat-elevator-03")).toContainText(
        "Disabled"
      );

      // Cancel create form via header & footer
      await helpdeskPage.addCategoryButton.click();
      await expect(helpdeskPage.categoryForm).toBeVisible();
      await helpdeskPage.categoryFormHeaderCancelButton.click();
      await expect(helpdeskPage.categoryForm).not.toBeVisible();

      // Create category
      await helpdeskPage.addCategoryButton.click();
      await helpdeskPage.categoryNameInput.fill("Carpentry & Doors");
      await helpdeskPage.categorySlaInput.fill("48");
      await helpdeskPage.categoryColorSelect.selectOption("emerald");
      await helpdeskPage.categoryDescriptionInput.fill(
        "Main door hinges and common area woodwork"
      );
      await helpdeskPage.categoryFormSubmitButton.click();

      await expect(helpdeskPage.categoryForm).not.toBeVisible();
      await expect(helpdeskPage.configSection).toContainText(
        "Carpentry & Doors"
      );
      await expect(helpdeskPage.configSection).toContainText("48 Hours");

      // Edit existing category
      await helpdeskPage.getEditCategoryButton("cat-plumbing-01").click();
      await expect(helpdeskPage.categoryForm).toBeVisible();
      await helpdeskPage.categorySlaInput.fill("18");
      await helpdeskPage.categoryFormSubmitButton.click();

      await expect(helpdeskPage.categoryForm).not.toBeVisible();
      await expect(helpdeskPage.getCategoryRow("cat-plumbing-01")).toContainText(
        "18 Hours"
      );
    });
  });

  test.describe("TAT & Volume Analytics Tab", () => {
    test("renders TAT performance states (Within SLA, Exceeded, No samples) and wing breakdown", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.tabReports.click();
      await expect(helpdeskPage.reportsSection).toBeVisible();
      await expect(helpdeskPage.reportOpenInProgressCard).toContainText("3");
      await expect(helpdeskPage.reportOverdueCard).toContainText("1");
      await expect(helpdeskPage.reportResolvedCard).toContainText("1");
      await expect(helpdeskPage.reportTopWingCard).toContainText("Wing B");

      await expect(helpdeskPage.reportTatTable).toContainText("Within SLA");
      await expect(helpdeskPage.reportTatTable).toContainText("Exceeded");
      await expect(helpdeskPage.reportTatTable).toContainText("No samples");

      await expect(helpdeskPage.reportWingBreakdown).toContainText(
        "Recurring Trend"
      );
    });

    test("renders empty wing breakdown state when no tickets are recorded in analytics", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page, {
        tatReport: [],
        trendReport: {
          status_summary: {},
          overdue_tickets_count: 0,
          wing_breakdown: [],
        },
      });
      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.tabReports.click();
      await expect(helpdeskPage.reportTopWingCard).toContainText("N/A");
      await expect(helpdeskPage.reportWingBreakdown).toContainText(
        "No tickets recorded yet."
      );
    });
  });

  test.describe("Negative API Responses & Network Failures", () => {
    const errorStatusCases = [
      { status: 400, message: "Invalid filter parameter" },
      { status: 401, message: "Unauthorized token" },
      { status: 403, message: "Forbidden: missing helpdesk permission" },
      { status: 404, message: "Helpdesk endpoint not found" },
      { status: 500, message: "Internal Server Error" },
    ];

    for (const errCase of errorStatusCases) {
      test(`displays error banner on HTTP ${errCase.status} from GET /api/admin/helpdesk/tickets`, async ({
        page,
      }) => {
        await seedAdminSession(page);
        await setupDefaultHelpdeskMocks(page);
        await page.route("**/api/admin/helpdesk/tickets**", async (route) => {
          await route.fulfill({
            status: errCase.status,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              error_message: errCase.message,
            }),
          });
        });

        const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
        await helpdeskPage.goto();

        await expect(helpdeskPage.errorBanner).toBeVisible();
        await expect(helpdeskPage.errorBanner).toContainText(errCase.message);
      });
    }

    test("displays network error banner when GET /api/admin/helpdesk/tickets aborts", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      await page.route("**/api/admin/helpdesk/tickets**", async (route) => {
        await route.abort("failed");
      });

      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await expect(helpdeskPage.errorBanner).toBeVisible();
      await expect(helpdeskPage.errorBanner).toContainText(
        "Network error while connecting to Helpdesk API"
      );
    });

    test("handles 404 on ticket detail without opening broken modal", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupDefaultHelpdeskMocks(page);
      await page.route("**/api/admin/helpdesk/tickets/tkt-1001", async (route) => {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error_message: "Ticket not found",
          }),
        });
      });

      const helpdeskPage = new HelpdeskAndComplaintManagementPageObject(page);
      await helpdeskPage.goto();

      await helpdeskPage.getViewTicketButton("tkt-1001").click();
      await expect(helpdeskPage.detailModal).not.toBeVisible();
    });
  });
});
