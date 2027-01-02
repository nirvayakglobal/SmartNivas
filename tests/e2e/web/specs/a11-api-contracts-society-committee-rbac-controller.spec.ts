import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  authenticateSuperAdminViaApi,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";

type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

interface EndpointRouteSpec {
  routeName: string;
  method: HttpMethod;
  path: string;
}

const ALL_COMMITTEE_RBAC_ROUTES: EndpointRouteSpec[] = [
  {
    routeName: "GET /api/admin/committee/roles",
    method: "GET",
    path: "/api/admin/committee/roles",
  },
  {
    routeName: "POST /api/admin/committee/roles",
    method: "POST",
    path: "/api/admin/committee/roles",
  },
  {
    routeName: "PUT /api/admin/committee/roles/:role_id",
    method: "PUT",
    path: "/api/admin/committee/roles/999999",
  },
  {
    routeName: "DELETE /api/admin/committee/roles/:role_id",
    method: "DELETE",
    path: "/api/admin/committee/roles/999999",
  },
  {
    routeName: "GET /api/admin/committee/members",
    method: "GET",
    path: "/api/admin/committee/members",
  },
  {
    routeName: "POST /api/admin/committee/members/assign",
    method: "POST",
    path: "/api/admin/committee/members/assign",
  },
  {
    routeName: "POST /api/admin/committee/members/remove",
    method: "POST",
    path: "/api/admin/committee/members/remove",
  },
];

interface CommitteeRbacValidationCase {
  caseName: string;
  method: HttpMethod;
  endpointPath: string;
  payload?: Record<string, unknown>;
  expectedStatus: number;
  expectedMessageSubstring: string;
}

const VALIDATION_CASES: CommitteeRbacValidationCase[] = [
  // POST /roles
  {
    caseName: "POST /roles rejects missing role_name with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/roles",
    payload: {
      description: "Role without name",
      web_permissions: ["dashboard"],
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Role name must be at least 2 characters",
  },
  {
    caseName: "POST /roles rejects empty role_name with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/roles",
    payload: {
      role_name: "",
      web_permissions: ["dashboard"],
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Role name must be at least 2 characters",
  },
  {
    caseName: "POST /roles rejects whitespace-only role_name with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/roles",
    payload: {
      role_name: "   ",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Role name must be at least 2 characters",
  },
  {
    caseName: "POST /roles rejects single-character role_name (min - 1) with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/roles",
    payload: {
      role_name: "A",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Role name must be at least 2 characters",
  },

  // PUT /roles/:role_id
  {
    caseName: "PUT /roles/:id rejects missing role_name with 400",
    method: "PUT",
    endpointPath: "/api/admin/committee/roles/999999",
    payload: {
      description: "Missing name",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Role name must be at least 2 characters",
  },
  {
    caseName: "PUT /roles/:id rejects single-character role_name with 400",
    method: "PUT",
    endpointPath: "/api/admin/committee/roles/999999",
    payload: {
      role_name: " X ",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Role name must be at least 2 characters",
  },
  {
    caseName: "PUT /roles/:id rejects non-existent role_id with 400",
    method: "PUT",
    endpointPath: "/api/admin/committee/roles/99999999",
    payload: {
      role_name: "Non Existent Role",
      web_permissions: ["dashboard"],
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Role not found for this society",
  },

  // DELETE /roles/:role_id
  {
    caseName: "DELETE /roles/:id rejects non-existent role_id with 400",
    method: "DELETE",
    endpointPath: "/api/admin/committee/roles/99999999",
    expectedStatus: 400,
    expectedMessageSubstring: "Role not found",
  },

  // POST /members/assign
  {
    caseName: "POST /members/assign rejects empty payload with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/members/assign",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "user_id, role_id, and portfolio_title are required",
  },
  {
    caseName: "POST /members/assign rejects missing user_id with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/members/assign",
    payload: {
      role_id: 1,
      portfolio_title: "Secretary",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "user_id, role_id, and portfolio_title are required",
  },
  {
    caseName: "POST /members/assign rejects missing role_id with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/members/assign",
    payload: {
      user_id: 1,
      portfolio_title: "Secretary",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "user_id, role_id, and portfolio_title are required",
  },
  {
    caseName: "POST /members/assign rejects missing portfolio_title with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/members/assign",
    payload: {
      user_id: 1,
      role_id: 1,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "user_id, role_id, and portfolio_title are required",
  },
  {
    caseName: "POST /members/assign rejects whitespace-only portfolio_title with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/members/assign",
    payload: {
      user_id: 1,
      role_id: 1,
      portfolio_title: "   ",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "user_id, role_id, and portfolio_title are required",
  },
  {
    caseName: "POST /members/assign rejects 1-char portfolio_title with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/members/assign",
    payload: {
      user_id: 1,
      role_id: 1,
      portfolio_title: "P",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Portfolio title is required",
  },
  {
    caseName: "POST /members/assign rejects non-existent user_id with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/members/assign",
    payload: {
      user_id: 99999999,
      role_id: 1,
      portfolio_title: "Treasurer",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Resident member not found or is inactive in this society",
  },

  // POST /members/remove
  {
    caseName: "POST /members/remove rejects missing user_id with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/members/remove",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "user_id is required",
  },
  {
    caseName: "POST /members/remove rejects non-committee user_id with 400",
    method: "POST",
    endpointPath: "/api/admin/committee/members/remove",
    payload: {
      user_id: 99999999,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "User is not currently an active committee member",
  },
];

test.describe("A-11: Society Committee RBAC Controller API Contracts", () => {
  test.describe("Authentication & Privacy-Wall RBAC Guards", () => {
    for (const routeSpec of ALL_COMMITTEE_RBAC_ROUTES) {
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
      const response = await request.get(`${apiBaseUrl}/api/admin/committee/roles`, {
        headers: { Authorization: "Bearer malformed.jwt.token" },
      });
      expect(response.status()).toBe(401);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error_code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    test("enforces strict privacy wall (403 PRIVACY_WALL_RESTRICTION) for SUPER_ADMIN across committee RBAC endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdminSession = await authenticateSuperAdminViaApi(request);

      for (const routeSpec of ALL_COMMITTEE_RBAC_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${superAdminSession.accessToken}` },
          data: routeSpec.method === "GET" ? undefined : {},
        });
        expect(
          response.status(),
          `${routeSpec.routeName} must block SUPER_ADMIN`
        ).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("PRIVACY_WALL_RESTRICTION");
      }
    });

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for SECURITY_GUARD across committee RBAC endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);

      for (const routeSpec of ALL_COMMITTEE_RBAC_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${guardSession.accessToken}` },
          data: routeSpec.method === "GET" ? undefined : {},
        });
        expect(
          response.status(),
          `${routeSpec.routeName} must block SECURITY_GUARD`
        ).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for non-committee RESIDENT across committee RBAC endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);

      for (const routeSpec of ALL_COMMITTEE_RBAC_ROUTES) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: routeSpec.method === "GET" ? undefined : {},
        });
        expect(
          response.status(),
          `${routeSpec.routeName} must block non-committee RESIDENT`
        ).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });
  });

  test.describe("Route Parameter & 404 Contracts", () => {
    test("PUT /roles/:role_id returns 404 for non-integer role_id", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const response = await request.put(
        `${apiBaseUrl}/api/admin/committee/roles/not-an-int`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: { role_name: "Test Role" },
        }
      );
      expect(response.status()).toBe(404);
    });

    test("DELETE /roles/:role_id returns 404 for non-integer role_id", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const response = await request.delete(
        `${apiBaseUrl}/api/admin/committee/roles/not-an-int`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        }
      );
      expect(response.status()).toBe(404);
    });
  });

  test.describe("Parameterized Input & Payload Validations", () => {
    for (const validationCase of VALIDATION_CASES) {
      test(validationCase.caseName, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const adminSession = await authenticateSocietyAdminViaApi(request);

        const response = await request.fetch(
          `${apiBaseUrl}${validationCase.endpointPath}`,
          {
            method: validationCase.method,
            headers: { Authorization: `Bearer ${adminSession.accessToken}` },
            data: validationCase.payload,
          }
        );

        expect(response.status()).toBe(validationCase.expectedStatus);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(String(body.message || "")).toContain(
          validationCase.expectedMessageSubstring
        );
      });
    }
  });

  test.describe("Roles Catalog, CRUD Lifecycle & System-Default Protection", () => {
    test("GET /roles returns seeded roles, web/mobile permission catalogs, and portfolio suggestions", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      const response = await request.get(`${apiBaseUrl}/api/admin/committee/roles`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data.roles)).toBe(true);
      expect(body.data.roles.length).toBeGreaterThanOrEqual(1);
      expect(Array.isArray(body.data.web_permission_catalog)).toBe(true);
      expect(body.data.web_permission_catalog.length).toBe(12);
      expect(Array.isArray(body.data.mobile_permission_catalog)).toBe(true);
      expect(body.data.mobile_permission_catalog.length).toBe(5);
      expect(Array.isArray(body.data.portfolio_suggestions)).toBe(true);
      expect(body.data.portfolio_suggestions).toContain("President");
      expect(body.data.portfolio_suggestions).toContain("Secretary");
    });

    test("Role CRUD lifecycle: POST (filters unknown permissions & deduplicates code) -> GET -> PUT -> DELETE", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const uniqueSuffix = Date.now();
      const roleName = `E2E Security Lead ${uniqueSuffix}`;

      // 1. Create custom role with valid + invalid permission keys and leading/trailing spaces
      const createResponse = await request.post(
        `${apiBaseUrl}/api/admin/committee/roles`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            role_name: `  ${roleName}  `,
            description: "  Oversees gate security  ",
            is_admin_role: false,
            web_permissions: ["dashboard", "gates", "invalid_web_perm"],
            mobile_permissions: ["society_overview", "invalid_mobile_perm"],
          },
        }
      );
      expect(createResponse.status()).toBe(201);
      const createBody = await createResponse.json();
      expect(createBody.success).toBe(true);
      expect(createBody.data.role_name).toBe(roleName);
      expect(createBody.data.web_permissions).toEqual(["dashboard", "gates"]);
      expect(createBody.data.mobile_permissions).toEqual(["society_overview"]);
      const firstRoleId = createBody.data.role_id as number;
      const firstRoleCode = createBody.data.role_code as string;

      // 2. Creating a second role with the same name auto-suffixes role_code (_2)
      const duplicateNameCreate = await request.post(
        `${apiBaseUrl}/api/admin/committee/roles`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            role_name: roleName,
            is_admin_role: true,
          },
        }
      );
      expect(duplicateNameCreate.status()).toBe(201);
      const duplicateBody = await duplicateNameCreate.json();
      expect(duplicateBody.data.role_code).not.toBe(firstRoleCode);
      expect(duplicateBody.data.web_permissions.length).toBe(12);
      expect(duplicateBody.data.mobile_permissions.length).toBe(5);
      const secondRoleId = duplicateBody.data.role_id as number;

      // 3. Verify GET /roles includes the created role
      const listResponse = await request.get(
        `${apiBaseUrl}/api/admin/committee/roles`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(listResponse.status()).toBe(200);
      const listBody = await listResponse.json();
      const persistedRole = (
        listBody.data.roles as Array<Record<string, unknown>>
      ).find((roleItem) => roleItem.role_id === firstRoleId);
      expect(persistedRole).toBeDefined();
      expect(persistedRole?.description).toBe("Oversees gate security");

      // 4. Update custom role
      const updatedRoleName = `${roleName} Updated`;
      const updateResponse = await request.put(
        `${apiBaseUrl}/api/admin/committee/roles/${firstRoleId}`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            role_name: updatedRoleName,
            description: "Updated gate & visitor role",
            is_admin_role: false,
            web_permissions: ["visitor_logs"],
            mobile_permissions: ["society_visitors"],
          },
        }
      );
      expect(updateResponse.status()).toBe(200);
      const updateBody = await updateResponse.json();
      expect(updateBody.success).toBe(true);
      expect(updateBody.message).toContain(updatedRoleName);

      // 5. Delete both custom roles
      const deleteFirstRes = await request.delete(
        `${apiBaseUrl}/api/admin/committee/roles/${firstRoleId}`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(deleteFirstRes.status()).toBe(200);

      const deleteSecondRes = await request.delete(
        `${apiBaseUrl}/api/admin/committee/roles/${secondRoleId}`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(deleteSecondRes.status()).toBe(200);
    });

    test("DELETE /roles/:role_id rejects deleting a system default role with 400", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      const rolesResponse = await request.get(
        `${apiBaseUrl}/api/admin/committee/roles`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(rolesResponse.status()).toBe(200);
      const rolesBody = await rolesResponse.json();
      const systemDefaultRole = (
        rolesBody.data.roles as Array<Record<string, unknown>>
      ).find((roleItem) => roleItem.is_system_default === true);
      expect(systemDefaultRole).toBeDefined();

      const deleteResponse = await request.delete(
        `${apiBaseUrl}/api/admin/committee/roles/${systemDefaultRole?.role_id}`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(deleteResponse.status()).toBe(400);
      const deleteBody = await deleteResponse.json();
      expect(deleteBody.success).toBe(false);
      expect(deleteBody.message).toContain("System default roles cannot be deleted");
    });

    test("POST /roles with special-character-only name falls back to CUSTOM_ROLE code", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      const createResponse = await request.post(
        `${apiBaseUrl}/api/admin/committee/roles`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            role_name: "@@@###",
            web_permissions: ["dashboard"],
          },
        }
      );
      expect(createResponse.status()).toBe(201);
      const createBody = await createResponse.json();
      expect(String(createBody.data.role_code)).toMatch(/^CUSTOM_ROLE(_\d+)?$/);

      // Cleanup
      const deleteResponse = await request.delete(
        `${apiBaseUrl}/api/admin/committee/roles/${createBody.data.role_id}`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(deleteResponse.status()).toBe(200);
    });
  });

  test.describe("Committee Members Bifurcation, Assignment, Role-Delete Guard & Removal", () => {
    test("GET /members returns bifurcated committee_members, non_committee_members, and summary counts", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      const response = await request.get(
        `${apiBaseUrl}/api/admin/committee/members`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data.committee_members)).toBe(true);
      expect(Array.isArray(body.data.non_committee_members)).toBe(true);
      expect(body.data.summary).toHaveProperty("committee_count");
      expect(body.data.summary).toHaveProperty("non_committee_count");
      expect(body.data.summary).toHaveProperty("admin_count");
      expect(body.data.summary).toHaveProperty("total_members");
      expect(body.data.summary.total_members).toBe(
        body.data.summary.committee_count + body.data.summary.non_committee_count
      );
    });

    test("POST /members/assign rejects non-existent role_id for a valid society member with 400", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const adminUserId = adminSession.userRecord.user_id as number;

      const assignResponse = await request.post(
        `${apiBaseUrl}/api/admin/committee/members/assign`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            user_id: adminUserId,
            role_id: 99999999,
            portfolio_title: "Treasurer",
          },
        }
      );
      expect(assignResponse.status()).toBe(400);
      const assignBody = await assignResponse.json();
      expect(assignBody.success).toBe(false);
      expect(assignBody.message).toContain(
        "Selected role does not exist for this society"
      );
    });

    test("Full assignment lifecycle: assign resident -> block deleting assigned role -> remove resident -> delete role", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);

      // 1. Find a non-committee resident to assign temporarily
      const membersRes = await request.get(
        `${apiBaseUrl}/api/admin/committee/members`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(membersRes.status()).toBe(200);
      const membersBody = await membersRes.json();
      const nonCommitteeMembers = membersBody.data
        .non_committee_members as Array<Record<string, unknown>>;
      expect(nonCommitteeMembers.length).toBeGreaterThan(0);
      const targetUserId = nonCommitteeMembers[0].user_id as number;

      // 2. Create a custom role for this lifecycle test
      const createRoleRes = await request.post(
        `${apiBaseUrl}/api/admin/committee/roles`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            role_name: `E2E Temp Role ${Date.now()}`,
            is_admin_role: false,
            web_permissions: ["notices"],
            mobile_permissions: ["society_notices"],
          },
        }
      );
      expect(createRoleRes.status()).toBe(201);
      const tempRoleId = (await createRoleRes.json()).data.role_id as number;

      // 3. Assign the resident to the custom role
      const assignRes = await request.post(
        `${apiBaseUrl}/api/admin/committee/members/assign`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            user_id: targetUserId,
            role_id: tempRoleId,
            portfolio_title: "Cultural Convener",
          },
        }
      );
      expect(assignRes.status()).toBe(200);
      const assignBody = await assignRes.json();
      expect(assignBody.success).toBe(true);
      expect(assignBody.message).toContain("assigned as Cultural Convener");

      // 4. Deleting the role while assigned must fail with 400
      const blockedDeleteRes = await request.delete(
        `${apiBaseUrl}/api/admin/committee/roles/${tempRoleId}`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(blockedDeleteRes.status()).toBe(400);
      const blockedDeleteBody = await blockedDeleteRes.json();
      expect(blockedDeleteBody.success).toBe(false);
      expect(blockedDeleteBody.message).toContain(
        "Cannot delete role while 1 committee member(s) are assigned to it"
      );

      // 5. Remove the resident from the committee
      const removeRes = await request.post(
        `${apiBaseUrl}/api/admin/committee/members/remove`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: { user_id: targetUserId },
        }
      );
      expect(removeRes.status()).toBe(200);
      const removeBody = await removeRes.json();
      expect(removeBody.success).toBe(true);
      expect(removeBody.message).toContain("Member removed from committee");

      // 6. Now deleting the custom role succeeds
      const deleteRes = await request.delete(
        `${apiBaseUrl}/api/admin/committee/roles/${tempRoleId}`,
        { headers: { Authorization: `Bearer ${adminSession.accessToken}` } }
      );
      expect(deleteRes.status()).toBe(200);
    });
  });
});
