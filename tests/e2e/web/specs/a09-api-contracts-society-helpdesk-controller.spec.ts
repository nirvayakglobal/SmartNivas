import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  authenticateSuperAdminViaApi,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface EndpointRouteSpec {
  routeName: string;
  method: HttpMethod;
  path: string;
  adminOnly: boolean;
}

const ALL_HELPDESK_ROUTES: EndpointRouteSpec[] = [
  {
    routeName: "GET /api/admin/helpdesk/categories",
    method: "GET",
    path: "/api/admin/helpdesk/categories",
    adminOnly: false,
  },
  {
    routeName: "POST /api/admin/helpdesk/categories",
    method: "POST",
    path: "/api/admin/helpdesk/categories",
    adminOnly: true,
  },
  {
    routeName: "PUT /api/admin/helpdesk/categories/:id",
    method: "PUT",
    path: "/api/admin/helpdesk/categories/non-existent-category-id",
    adminOnly: true,
  },
  {
    routeName: "GET /api/admin/helpdesk/tickets",
    method: "GET",
    path: "/api/admin/helpdesk/tickets",
    adminOnly: false,
  },
  {
    routeName: "POST /api/admin/helpdesk/tickets",
    method: "POST",
    path: "/api/admin/helpdesk/tickets",
    adminOnly: false,
  },
  {
    routeName: "GET /api/admin/helpdesk/tickets/:id",
    method: "GET",
    path: "/api/admin/helpdesk/tickets/non-existent-ticket-id",
    adminOnly: false,
  },
  {
    routeName: "PUT /api/admin/helpdesk/tickets/:id/status",
    method: "PUT",
    path: "/api/admin/helpdesk/tickets/non-existent-ticket-id/status",
    adminOnly: false,
  },
  {
    routeName: "PUT /api/admin/helpdesk/tickets/:id/assign",
    method: "PUT",
    path: "/api/admin/helpdesk/tickets/non-existent-ticket-id/assign",
    adminOnly: true,
  },
  {
    routeName: "POST /api/admin/helpdesk/tickets/:id/notes",
    method: "POST",
    path: "/api/admin/helpdesk/tickets/non-existent-ticket-id/notes",
    adminOnly: false,
  },
  {
    routeName: "GET /api/admin/helpdesk/assignees",
    method: "GET",
    path: "/api/admin/helpdesk/assignees",
    adminOnly: true,
  },
  {
    routeName: "GET /api/admin/helpdesk/reports/tat",
    method: "GET",
    path: "/api/admin/helpdesk/reports/tat",
    adminOnly: true,
  },
  {
    routeName: "GET /api/admin/helpdesk/reports/trends",
    method: "GET",
    path: "/api/admin/helpdesk/reports/trends",
    adminOnly: true,
  },
];

const ADMIN_ONLY_HELPDESK_ROUTES = ALL_HELPDESK_ROUTES.filter((route) => route.adminOnly);

interface HelpdeskValidationCase {
  caseName: string;
  method: HttpMethod;
  endpointPath: string;
  payload?: Record<string, unknown>;
  expectedStatus: number;
  expectedErrorSubstring: string;
}

const VALIDATION_AND_NOT_FOUND_CASES: HelpdeskValidationCase[] = [
  // Category validation & 404
  {
    caseName: "POST /categories rejects missing category_name with 400",
    method: "POST",
    endpointPath: "/api/admin/helpdesk/categories",
    payload: { sla_resolution_hours: 24 },
    expectedStatus: 400,
    expectedErrorSubstring: "Missing required fields",
  },
  {
    caseName: "POST /categories rejects missing sla_resolution_hours with 400",
    method: "POST",
    endpointPath: "/api/admin/helpdesk/categories",
    payload: { category_name: "Plumbing" },
    expectedStatus: 400,
    expectedErrorSubstring: "Missing required fields",
  },
  {
    caseName: "POST /categories rejects empty payload with 400",
    method: "POST",
    endpointPath: "/api/admin/helpdesk/categories",
    payload: {},
    expectedStatus: 400,
    expectedErrorSubstring: "Missing required fields",
  },
  {
    caseName: "PUT /categories/:id returns 404 for non-existent category_id",
    method: "PUT",
    endpointPath: "/api/admin/helpdesk/categories/00000000-0000-0000-0000-000000000000",
    payload: { category_name: "Non-Existent", sla_resolution_hours: 12 },
    expectedStatus: 404,
    expectedErrorSubstring: "Category not found",
  },

  // Ticket creation validation
  {
    caseName: "POST /tickets rejects missing category_id with 400",
    method: "POST",
    endpointPath: "/api/admin/helpdesk/tickets",
    payload: { title: "Leaking pipe", description: "Water dripping in kitchen" },
    expectedStatus: 400,
    expectedErrorSubstring: "Missing required fields",
  },
  {
    caseName: "POST /tickets rejects missing title with 400",
    method: "POST",
    endpointPath: "/api/admin/helpdesk/tickets",
    payload: { category_id: "cat-1", description: "Water dripping in kitchen" },
    expectedStatus: 400,
    expectedErrorSubstring: "Missing required fields",
  },
  {
    caseName: "POST /tickets rejects missing description with 400",
    method: "POST",
    endpointPath: "/api/admin/helpdesk/tickets",
    payload: { category_id: "cat-1", title: "Leaking pipe" },
    expectedStatus: 400,
    expectedErrorSubstring: "Missing required fields",
  },
  {
    caseName: "POST /tickets rejects empty title and description with 400",
    method: "POST",
    endpointPath: "/api/admin/helpdesk/tickets",
    payload: { category_id: "cat-1", title: "", description: "" },
    expectedStatus: 400,
    expectedErrorSubstring: "Missing required fields",
  },

  // Ticket detail, status, assign, notes 400 & 404
  {
    caseName: "GET /tickets/:id returns 404 for non-existent ticket_id",
    method: "GET",
    endpointPath: "/api/admin/helpdesk/tickets/00000000-0000-0000-0000-000000000000",
    expectedStatus: 404,
    expectedErrorSubstring: "Ticket not found",
  },
  {
    caseName: "PUT /tickets/:id/status rejects missing status with 400",
    method: "PUT",
    endpointPath: "/api/admin/helpdesk/tickets/00000000-0000-0000-0000-000000000000/status",
    payload: {},
    expectedStatus: 400,
    expectedErrorSubstring: "New status is required",
  },
  {
    caseName: "PUT /tickets/:id/status rejects empty status string with 400",
    method: "PUT",
    endpointPath: "/api/admin/helpdesk/tickets/00000000-0000-0000-0000-000000000000/status",
    payload: { status: "" },
    expectedStatus: 400,
    expectedErrorSubstring: "New status is required",
  },
  {
    caseName: "PUT /tickets/:id/status returns 404 for non-existent ticket_id",
    method: "PUT",
    endpointPath: "/api/admin/helpdesk/tickets/00000000-0000-0000-0000-000000000000/status",
    payload: { status: "IN_PROGRESS" },
    expectedStatus: 404,
    expectedErrorSubstring: "Ticket not found",
  },
  {
    caseName: "PUT /tickets/:id/assign rejects missing assigned_to_name with 400",
    method: "PUT",
    endpointPath: "/api/admin/helpdesk/tickets/00000000-0000-0000-0000-000000000000/assign",
    payload: { assigned_to_type: "STAFF", assigned_to_id: "STAFF-01" },
    expectedStatus: 400,
    expectedErrorSubstring: "Assignee name and ID are required",
  },
  {
    caseName: "PUT /tickets/:id/assign rejects missing assigned_to_id with 400",
    method: "PUT",
    endpointPath: "/api/admin/helpdesk/tickets/00000000-0000-0000-0000-000000000000/assign",
    payload: { assigned_to_type: "STAFF", assigned_to_name: "Ramesh Patel" },
    expectedStatus: 400,
    expectedErrorSubstring: "Assignee name and ID are required",
  },
  {
    caseName: "PUT /tickets/:id/assign rejects empty assignee fields with 400",
    method: "PUT",
    endpointPath: "/api/admin/helpdesk/tickets/00000000-0000-0000-0000-000000000000/assign",
    payload: { assigned_to_type: "STAFF", assigned_to_id: "", assigned_to_name: "" },
    expectedStatus: 400,
    expectedErrorSubstring: "Assignee name and ID are required",
  },
  {
    caseName: "PUT /tickets/:id/assign returns 404 for non-existent ticket_id",
    method: "PUT",
    endpointPath: "/api/admin/helpdesk/tickets/00000000-0000-0000-0000-000000000000/assign",
    payload: {
      assigned_to_type: "STAFF",
      assigned_to_id: "STAFF-01",
      assigned_to_name: "Ramesh Patel (Facility Supervisor)",
    },
    expectedStatus: 404,
    expectedErrorSubstring: "Ticket not found",
  },
  {
    caseName: "POST /tickets/:id/notes returns 404 for non-existent ticket_id",
    method: "POST",
    endpointPath: "/api/admin/helpdesk/tickets/00000000-0000-0000-0000-000000000000/notes",
    payload: { note_text: "Checking status" },
    expectedStatus: 404,
    expectedErrorSubstring: "Ticket not found",
  },
];

test.describe("A-09: Society Helpdesk Controller API Contracts", () => {
  test.describe("Authentication & Privacy-Wall RBAC Guards", () => {
    for (const routeSpec of ALL_HELPDESK_ROUTES) {
      test(`${routeSpec.routeName} rejects unauthenticated request with 401 MISSING_AUTH_TOKEN`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
        });
        expect(response.status()).toBe(401);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("MISSING_AUTH_TOKEN");
      });
    }

    test("rejects malformed/invalid JWT token with 401 INVALID_OR_EXPIRED_TOKEN", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const response = await request.get(`${apiBaseUrl}/api/admin/helpdesk/tickets`, {
        headers: { Authorization: "Bearer malformed.jwt.token" },
      });
      expect(response.status()).toBe(401);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error_code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    test("enforces strict privacy wall (403 PRIVACY_WALL_RESTRICTION) for SUPER_ADMIN across all helpdesk endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdminSession = await authenticateSuperAdminViaApi(request);

      for (const routeSpec of ALL_HELPDESK_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${superAdminSession.accessToken}` },
          data: routeSpec.method === "GET" ? undefined : {},
        });
        expect(response.status(), `${routeSpec.routeName} must block SUPER_ADMIN`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("PRIVACY_WALL_RESTRICTION");
      }
    });

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for SECURITY_GUARD across all helpdesk endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);

      for (const routeSpec of ALL_HELPDESK_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${guardSession.accessToken}` },
          data: routeSpec.method === "GET" ? undefined : {},
        });
        expect(response.status(), `${routeSpec.routeName} must block SECURITY_GUARD`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for RESIDENT across admin-only helpdesk endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);

      for (const routeSpec of ADMIN_ONLY_HELPDESK_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: routeSpec.method === "GET" ? undefined : {},
        });
        expect(response.status(), `${routeSpec.routeName} must block RESIDENT`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });
  });

  test.describe("Input Validation (400) & Not-Found (404) Contracts", () => {
    for (const validationCase of VALIDATION_AND_NOT_FOUND_CASES) {
      test(validationCase.caseName, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const adminSession = await authenticateSocietyAdminViaApi(request);

        const response = await request.fetch(`${apiBaseUrl}${validationCase.endpointPath}`, {
          method: validationCase.method,
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: validationCase.payload,
        });
        expect(response.status()).toBe(validationCase.expectedStatus);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(String(body.error_message || body.message || "")).toContain(
          validationCase.expectedErrorSubstring
        );
      });
    }

    test("POST /tickets/:id/notes rejects empty or whitespace-only note_text with 400", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const uniqueSuffix = Date.now();

      const ticketResponse = await request.post(`${apiBaseUrl}/api/admin/helpdesk/tickets`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          category_id: "non-existent-slug",
          category_name: `Note Validation ${uniqueSuffix}`,
          wing_name: "A",
          flat_number: "101",
          resident_name: "Validation Tester",
          title: `Note validation ticket ${uniqueSuffix}`,
          description: "Testing empty note validation",
        },
      });
      expect(ticketResponse.status()).toBe(201);
      const ticketId = (await ticketResponse.json()).ticket.ticket_id as string;

      for (const badPayload of [{}, { note_text: "" }, { note_text: "   \t\n  " }]) {
        const noteResponse = await request.post(
          `${apiBaseUrl}/api/admin/helpdesk/tickets/${ticketId}/notes`,
          {
            headers: { Authorization: `Bearer ${adminSession.accessToken}` },
            data: badPayload,
          }
        );
        expect(noteResponse.status()).toBe(400);
        const noteBody = await noteResponse.json();
        expect(noteBody.success).toBe(false);
        expect(String(noteBody.error_message)).toContain("Note text is required");
      }
    });
  });

  test.describe("Resident Scoping, Internal Note Privacy & Ticket Closure Rules", () => {
    test("resident can create own ticket, view only non-internal notes, and close own ticket while blocked from non-CLOSED statuses and other flats' tickets", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const residentSession = await authenticateMemberViaOtpApi(request);
      const uniqueSuffix = Date.now();

      // 1. Resident fetches categories
      const categoriesResponse = await request.get(`${apiBaseUrl}/api/admin/helpdesk/categories`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
      });
      expect(categoriesResponse.status()).toBe(200);
      const categoriesBody = await categoriesResponse.json();
      expect(categoriesBody.success).toBe(true);
      expect(Array.isArray(categoriesBody.categories)).toBe(true);

      // 2. Resident creates a ticket using auto-populated resident context
      const residentTicketRes = await request.post(`${apiBaseUrl}/api/admin/helpdesk/tickets`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
        data: {
          category_id: "resident-electrical-fallback",
          category_name: `Electrical ${uniqueSuffix}`,
          title: `Hallway light flickering ${uniqueSuffix}`,
          description: "Corridor LED tube flickers continuously",
          priority: "HIGH",
        },
      });
      expect(residentTicketRes.status()).toBe(201);
      const residentTicket = (await residentTicketRes.json()).ticket;
      const residentTicketId = residentTicket.ticket_id as string;

      // 3. Admin adds both an internal note and a public note
      const internalNoteRes = await request.post(
        `${apiBaseUrl}/api/admin/helpdesk/tickets/${residentTicketId}/notes`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            note_text: `Internal vendor cost estimate ${uniqueSuffix}`,
            is_internal: true,
          },
        }
      );
      expect(internalNoteRes.status()).toBe(201);

      const publicNoteRes = await request.post(
        `${apiBaseUrl}/api/admin/helpdesk/tickets/${residentTicketId}/notes`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            note_text: `Electrician scheduled for tomorrow ${uniqueSuffix}`,
            is_internal: false,
          },
        }
      );
      expect(publicNoteRes.status()).toBe(201);

      // 4. Resident adds a reply note (forced is_internal = false)
      const residentNoteRes = await request.post(
        `${apiBaseUrl}/api/admin/helpdesk/tickets/${residentTicketId}/notes`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: {
            note_text: `Please call before visiting ${uniqueSuffix}`,
            is_internal: true,
          },
        }
      );
      expect(residentNoteRes.status()).toBe(201);
      expect((await residentNoteRes.json()).note.is_internal).toBe(false);

      // 5. Resident GET /tickets/:id must exclude internal notes
      const residentDetailRes = await request.get(
        `${apiBaseUrl}/api/admin/helpdesk/tickets/${residentTicketId}`,
        { headers: { Authorization: `Bearer ${residentSession.accessToken}` } }
      );
      expect(residentDetailRes.status()).toBe(200);
      const residentNotes = (await residentDetailRes.json()).ticket.notes as Array<
        Record<string, unknown>
      >;
      expect(
        residentNotes.some((note) =>
          String(note.note_text).includes(`Internal vendor cost estimate ${uniqueSuffix}`)
        )
      ).toBe(false);
      expect(
        residentNotes.some((note) =>
          String(note.note_text).includes(`Electrician scheduled for tomorrow ${uniqueSuffix}`)
        )
      ).toBe(true);

      // 6. Resident cannot set status to anything other than CLOSED
      for (const disallowedStatus of ["OPEN", "ASSIGNED", "IN_PROGRESS", "RESOLVED"]) {
        const statusRes = await request.put(
          `${apiBaseUrl}/api/admin/helpdesk/tickets/${residentTicketId}/status`,
          {
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
            data: { status: disallowedStatus },
          }
        );
        expect(statusRes.status()).toBe(403);
        const statusBody = await statusRes.json();
        expect(String(statusBody.error_message)).toContain(
          "Residents can only close resolved tickets."
        );
      }

      // 7. Resident CAN close their own ticket
      const closeRes = await request.put(
        `${apiBaseUrl}/api/admin/helpdesk/tickets/${residentTicketId}/status`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: { status: "CLOSED" },
        }
      );
      expect(closeRes.status()).toBe(200);
      expect((await closeRes.json()).ticket.status).toBe("CLOSED");

      // 8. Admin creates a ticket for a different flat/resident -> Resident is blocked with 403
      const otherTicketRes = await request.post(`${apiBaseUrl}/api/admin/helpdesk/tickets`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          category_id: "resident-electrical-fallback",
          category_name: `Electrical ${uniqueSuffix}`,
          wing_name: "Z",
          flat_number: "9999",
          flat_id: 999999,
          resident_id: 999999,
          resident_name: "Other Flat Resident",
          title: `Other flat issue ${uniqueSuffix}`,
          description: "Belongs to another flat",
        },
      });
      expect(otherTicketRes.status()).toBe(201);
      const otherTicketId = (await otherTicketRes.json()).ticket.ticket_id as string;

      const otherGetRes = await request.get(
        `${apiBaseUrl}/api/admin/helpdesk/tickets/${otherTicketId}`,
        { headers: { Authorization: `Bearer ${residentSession.accessToken}` } }
      );
      expect(otherGetRes.status()).toBe(403);

      const otherCloseRes = await request.put(
        `${apiBaseUrl}/api/admin/helpdesk/tickets/${otherTicketId}/status`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: { status: "CLOSED" },
        }
      );
      expect(otherCloseRes.status()).toBe(403);

      const otherNoteRes = await request.post(
        `${apiBaseUrl}/api/admin/helpdesk/tickets/${otherTicketId}/notes`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: { note_text: "Unauthorized comment" },
        }
      );
      expect(otherNoteRes.status()).toBe(403);
    });
  });

  test.describe("Admin End-to-End CRUD, Assignment, Filtering & Analytics Contracts", () => {
    test("supports full helpdesk lifecycle: categories, assignees, ticket creation, filtering, assignment, notes, status transitions, and TAT/trends reports", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const uniqueSuffix = Date.now();

      // 1. Create & Update Category
      const createCategoryRes = await request.post(`${apiBaseUrl}/api/admin/helpdesk/categories`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          category_name: `Plumbing ${uniqueSuffix}`,
          description: "Water supply and drainage issues",
          sla_resolution_hours: 12,
          icon_name: "Droplets",
          badge_color: "cyan",
        },
      });
      expect(createCategoryRes.status()).toBe(201);
      const createdCategory = (await createCategoryRes.json()).category;
      const categoryId = createdCategory.category_id as string;
      expect(createdCategory.sla_resolution_hours).toBe(12);

      const updateCategoryRes = await request.put(
        `${apiBaseUrl}/api/admin/helpdesk/categories/${categoryId}`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            category_name: `Plumbing Updated ${uniqueSuffix}`,
            description: "Updated SLA for plumbing",
            sla_resolution_hours: 8,
            icon_name: "Wrench",
            badge_color: "blue",
            is_active: true,
          },
        }
      );
      expect(updateCategoryRes.status()).toBe(200);
      expect((await updateCategoryRes.json()).category.sla_resolution_hours).toBe(8);

      // 2. Fetch Assignees Directory
      const assigneesRes = await request.get(`${apiBaseUrl}/api/admin/helpdesk/assignees`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(assigneesRes.status()).toBe(200);
      const assigneesBody = await assigneesRes.json();
      expect(assigneesBody.success).toBe(true);
      expect(Array.isArray(assigneesBody.assignees.staff)).toBe(true);
      expect(assigneesBody.assignees.staff.length).toBeGreaterThanOrEqual(5);
      expect(Array.isArray(assigneesBody.assignees.vendors)).toBe(true);

      // 3. Create Ticket
      const createTicketRes = await request.post(`${apiBaseUrl}/api/admin/helpdesk/tickets`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          category_id: categoryId,
          wing_name: "B",
          flat_number: "402",
          resident_name: "Ananya Sharma",
          resident_phone: "9876543210",
          title: `Bathroom pipe leak ${uniqueSuffix}`,
          description: "Main inlet valve dripping",
          priority: "critical",
        },
      });
      expect(createTicketRes.status()).toBe(201);
      const createdTicket = (await createTicketRes.json()).ticket;
      const ticketId = createdTicket.ticket_id as string;
      expect(String(createdTicket.ticket_number)).toMatch(/^TKT-\d{6}-[A-F0-9]{4}$/);
      expect(createdTicket.status).toBe("OPEN");
      expect(createdTicket.priority).toBe("CRITICAL");
      expect(typeof createdTicket.is_overdue).toBe("boolean");
      expect(typeof createdTicket.hours_delta).toBe("number");

      // 4. Filter Tickets by status, category, wing, search
      const filteredListRes = await request.get(
        `${apiBaseUrl}/api/admin/helpdesk/tickets?status=OPEN&category_id=${categoryId}&wing=B&search=${uniqueSuffix}`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(filteredListRes.status()).toBe(200);
      const filteredListBody = await filteredListRes.json();
      expect(filteredListBody.success).toBe(true);
      expect(filteredListBody.count).toBeGreaterThanOrEqual(1);
      const matchedTicket = (filteredListBody.tickets as Array<Record<string, unknown>>).find(
        (ticket) => ticket.ticket_id === ticketId
      );
      expect(matchedTicket).toBeDefined();

      // 5. Assign Ticket (OPEN -> ASSIGNED)
      const assignRes = await request.put(
        `${apiBaseUrl}/api/admin/helpdesk/tickets/${ticketId}/assign`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            assigned_to_type: "STAFF",
            assigned_to_id: "STAFF-03",
            assigned_to_name: "Kishan Solanki (Resident Plumber)",
          },
        }
      );
      expect(assignRes.status()).toBe(200);
      const assignedTicket = (await assignRes.json()).ticket;
      expect(assignedTicket.status).toBe("ASSIGNED");
      expect(assignedTicket.assigned_to_id).toBe("STAFF-03");

      // 6. Add Internal Note & Verify in Detail View
      const noteRes = await request.post(
        `${apiBaseUrl}/api/admin/helpdesk/tickets/${ticketId}/notes`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            note_text: `Replaced washer and tested pressure ${uniqueSuffix}`,
            is_internal: true,
          },
        }
      );
      expect(noteRes.status()).toBe(201);

      const detailRes = await request.get(
        `${apiBaseUrl}/api/admin/helpdesk/tickets/${ticketId}`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(detailRes.status()).toBe(200);
      const detailTicket = (await detailRes.json()).ticket;
      expect(Array.isArray(detailTicket.notes)).toBe(true);
      expect(
        (detailTicket.notes as Array<Record<string, unknown>>).some((note) =>
          String(note.note_text).includes(`Replaced washer and tested pressure ${uniqueSuffix}`)
        )
      ).toBe(true);

      // 7. Status Transitions: ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED
      for (const nextStatus of ["IN_PROGRESS", "RESOLVED", "CLOSED"]) {
        const statusRes = await request.put(
          `${apiBaseUrl}/api/admin/helpdesk/tickets/${ticketId}/status`,
          {
            headers: { Authorization: `Bearer ${adminSession.accessToken}` },
            data: { status: nextStatus },
          }
        );
        expect(statusRes.status()).toBe(200);
        const updatedTicket = (await statusRes.json()).ticket;
        expect(updatedTicket.status).toBe(nextStatus);
        if (nextStatus === "RESOLVED" || nextStatus === "CLOSED") {
          expect(updatedTicket.resolved_at).toBeTruthy();
          expect(typeof updatedTicket.turnaround_minutes).toBe("number");
        }
      }

      // 8. Reports: TAT & Volume Trends
      const tatRes = await request.get(`${apiBaseUrl}/api/admin/helpdesk/reports/tat`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(tatRes.status()).toBe(200);
      const tatBody = await tatRes.json();
      expect(tatBody.success).toBe(true);
      expect(Array.isArray(tatBody.tat_analytics)).toBe(true);

      const trendsRes = await request.get(`${apiBaseUrl}/api/admin/helpdesk/reports/trends`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(trendsRes.status()).toBe(200);
      const trendsBody = await trendsRes.json();
      expect(trendsBody.success).toBe(true);
      expect(Array.isArray(trendsBody.trend_analytics.wing_breakdown)).toBe(true);
      expect(typeof trendsBody.trend_analytics.status_summary).toBe("object");
      expect(typeof trendsBody.trend_analytics.overdue_tickets_count).toBe("number");
    });
  });
});
