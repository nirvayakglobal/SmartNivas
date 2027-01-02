import { Page, Route } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";

interface SocietyRoleRecord {
  role_id: number;
  society_id: number;
  role_name: string;
  role_code: string;
  description: string;
  is_admin_role: boolean;
  is_system_default: boolean;
  web_permissions: string[];
  mobile_permissions: string[];
}

interface PermissionCatalogItem {
  key: string;
  label: string;
  description: string;
}

const WEB_PERMISSION_CATALOG: PermissionCatalogItem[] = [
  {
    key: "dashboard",
    label: "Dashboard Overview",
    description: "Society overview metrics and KPI telemetry",
  },
  {
    key: "residents",
    label: "Wings, Flats & Residents",
    description: "Flat directory, resident profiles, CSV import, approvals",
  },
  {
    key: "gates",
    label: "Gates & Guards Setup",
    description: "Manage society gates and security guard accounts",
  },
  {
    key: "visitor_logs",
    label: "Visitor Entry Register",
    description: "View society-wide gate visitor entries and exits",
  },
  {
    key: "billing",
    label: "Maintenance & Income",
    description: "Society maintenance billing, invoices, and collections",
  },
  {
    key: "accounts_payable",
    label: "Expense & Accounting",
    description: "Vendors, expense vouchers, and AMC tracking",
  },
  {
    key: "reports",
    label: "Financial Reports",
    description: "Income, expense, and balance summary reports",
  },
  {
    key: "helpdesk",
    label: "Helpdesk & Complaints",
    description: "Manage resident tickets, SLAs, and assignments",
  },
  {
    key: "staff",
    label: "Daily Staff & Helpers",
    description: "Domestic help, staff attendance, and gate passes",
  },
  {
    key: "notices",
    label: "Digital Notice Board",
    description: "Publish and manage official society circulars",
  },
  {
    key: "advertisements",
    label: "Advertisements & Revenue",
    description: "Manage society sponsor ads and track ad earnings",
  },
  {
    key: "committee_roles",
    label: "Committee & Role Access",
    description: "Manage committee portfolios, roles, and user permissions",
  },
];

const MOBILE_PERMISSION_CATALOG: PermissionCatalogItem[] = [
  {
    key: "society_overview",
    label: "Committee Overview",
    description: "View society-wide summary stats on the mobile app",
  },
  {
    key: "society_visitors",
    label: "Society Visitor Log",
    description: "View all society gate visitor logs on the mobile app",
  },
  {
    key: "society_notices",
    label: "Society Notice Board",
    description: "View and publish society notices from the mobile app",
  },
  {
    key: "helpdesk_manage",
    label: "Helpdesk Summary",
    description: "View society-wide helpdesk tickets on the mobile app",
  },
  {
    key: "maintenance_approvals",
    label: "Maintenance Payment Approvals",
    description:
      "Review, approve, or reject resident maintenance payment proofs from the mobile app",
  },
];

const DEFAULT_ROLES_FIXTURE: SocietyRoleRecord[] = [
  {
    role_id: 1,
    society_id: 101,
    role_name: "Admin",
    role_code: "ADMIN",
    description: "Full administrative access across web portal and mobile app",
    is_admin_role: true,
    is_system_default: true,
    web_permissions: WEB_PERMISSION_CATALOG.map((item) => item.key),
    mobile_permissions: MOBILE_PERMISSION_CATALOG.map((item) => item.key),
  },
  {
    role_id: 2,
    society_id: 101,
    role_name: "Treasurer",
    role_code: "TREASURER",
    description: "Finance, billing, expense vouchers, and payment approvals",
    is_admin_role: false,
    is_system_default: true,
    web_permissions: ["dashboard", "billing", "accounts_payable", "reports"],
    mobile_permissions: ["society_overview", "maintenance_approvals"],
  },
  {
    role_id: 3,
    society_id: 101,
    role_name: "Gate Observer",
    role_code: "GATE_OBSERVER",
    description: "",
    is_admin_role: false,
    is_system_default: false,
    web_permissions: [],
    mobile_permissions: [],
  },
];

async function seedAuthenticatedAdminSession(
  page: Page,
  overrides: {
    tokenValue?: string | null;
    userProfile?: Record<string, unknown> | null;
  } = {}
): Promise<void> {
  const tokenValue =
    overrides.tokenValue !== undefined
      ? overrides.tokenValue
      : "mock-society-admin-jwt-token";

  const userProfile =
    overrides.userProfile !== undefined
      ? overrides.userProfile
      : {
          user_id: 1001,
          society_id: 101,
          full_name: "Society Admin User",
          user_role: "SOCIETY_ADMIN",
          is_admin_role: true,
          web_permissions: WEB_PERMISSION_CATALOG.map((item) => item.key),
        };

  await page.addInitScript(
    ({ token, profile }) => {
      if (token !== null) {
        window.localStorage.setItem("smart_nivas_auth_token", token);
      } else {
        window.localStorage.removeItem("smart_nivas_auth_token");
      }

      if (profile !== null) {
        window.localStorage.setItem(
          "smart_nivas_user_profile",
          JSON.stringify(profile)
        );
      } else {
        window.localStorage.removeItem("smart_nivas_user_profile");
      }
    },
    { token: tokenValue, profile: userProfile }
  );
}

async function setupRolesApiMock(
  page: Page,
  initialRoles: SocietyRoleRecord[] = DEFAULT_ROLES_FIXTURE
): Promise<{
  getCurrentRoles: () => SocietyRoleRecord[];
  getPostCount: () => number;
  getLastPostBody: () => Record<string, unknown> | null;
  getLastPutBody: () => Record<string, unknown> | null;
  getDeletedIds: () => number[];
}> {
  let rolesState: SocietyRoleRecord[] = initialRoles.map((roleItem) => ({
    ...roleItem,
    web_permissions: [...roleItem.web_permissions],
    mobile_permissions: [...roleItem.mobile_permissions],
  }));
  let nextRoleId = 500;
  let postCallCount = 0;
  let lastPostBody: Record<string, unknown> | null = null;
  let lastPutBody: Record<string, unknown> | null = null;
  const deletedRoleIds: number[] = [];

  await page.route("**/api/admin/committee/roles", async (route: Route) => {
    const method = route.request().method();

    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            roles: rolesState,
            web_permission_catalog: WEB_PERMISSION_CATALOG,
            mobile_permission_catalog: MOBILE_PERMISSION_CATALOG,
            portfolio_suggestions: ["President", "Secretary", "Treasurer"],
          },
        }),
      });
      return;
    }

    if (method === "POST") {
      postCallCount += 1;
      const body = JSON.parse(route.request().postData() || "{}") as Record<
        string,
        unknown
      >;
      lastPostBody = body;

      const cleanedName = String(body.role_name || "").trim();
      if (cleanedName.length < 2) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Role name must be at least 2 characters.",
          }),
        });
        return;
      }

      const isAdminRole = Boolean(body.is_admin_role);
      const newRole: SocietyRoleRecord = {
        role_id: nextRoleId++,
        society_id: 101,
        role_name: cleanedName,
        role_code: cleanedName
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "") || "CUSTOM_ROLE",
        description: String(body.description || "").trim(),
        is_admin_role: isAdminRole,
        is_system_default: false,
        web_permissions: isAdminRole
          ? WEB_PERMISSION_CATALOG.map((item) => item.key)
          : Array.isArray(body.web_permissions)
            ? (body.web_permissions as string[])
            : [],
        mobile_permissions: isAdminRole
          ? MOBILE_PERMISSION_CATALOG.map((item) => item.key)
          : Array.isArray(body.mobile_permissions)
            ? (body.mobile_permissions as string[])
            : [],
      };
      rolesState = [...rolesState, newRole];

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Role '${cleanedName}' created successfully.`,
          data: newRole,
        }),
      });
      return;
    }

    await route.continue();
  });

  await page.route("**/api/admin/committee/roles/*", async (route: Route) => {
    const method = route.request().method();
    const urlParts = route.request().url().split("/");
    const roleId = Number(urlParts[urlParts.length - 1]);

    if (method === "PUT") {
      const body = JSON.parse(route.request().postData() || "{}") as Record<
        string,
        unknown
      >;
      lastPutBody = body;

      const cleanedName = String(body.role_name || "").trim();
      if (cleanedName.length < 2) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Role name must be at least 2 characters.",
          }),
        });
        return;
      }

      const existing = rolesState.find((item) => item.role_id === roleId);
      if (!existing) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Role not found for this society.",
          }),
        });
        return;
      }

      const effectiveIsAdmin =
        existing.role_code === "ADMIN" ? true : Boolean(body.is_admin_role);

      rolesState = rolesState.map((item) =>
        item.role_id === roleId
          ? {
              ...item,
              role_name: cleanedName,
              description: String(body.description || "").trim(),
              is_admin_role: effectiveIsAdmin,
              web_permissions: effectiveIsAdmin
                ? WEB_PERMISSION_CATALOG.map((catalog) => catalog.key)
                : Array.isArray(body.web_permissions)
                  ? (body.web_permissions as string[])
                  : [],
              mobile_permissions: effectiveIsAdmin
                ? MOBILE_PERMISSION_CATALOG.map((catalog) => catalog.key)
                : Array.isArray(body.mobile_permissions)
                  ? (body.mobile_permissions as string[])
                  : [],
            }
          : item
      );

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Role '${cleanedName}' updated successfully.`,
        }),
      });
      return;
    }

    if (method === "DELETE") {
      const existing = rolesState.find((item) => item.role_id === roleId);
      if (!existing) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Role not found.",
          }),
        });
        return;
      }
      if (existing.is_system_default) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "System default roles cannot be deleted.",
          }),
        });
        return;
      }

      deletedRoleIds.push(roleId);
      rolesState = rolesState.filter((item) => item.role_id !== roleId);

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Role deleted successfully.",
        }),
      });
      return;
    }

    await route.continue();
  });

  return {
    getCurrentRoles: () => rolesState,
    getPostCount: () => postCallCount,
    getLastPostBody: () => lastPostBody,
    getLastPutBody: () => lastPutBody,
    getDeletedIds: () => deletedRoleIds,
  };
}

test.describe("W-26: Society Admin — Roles & Access Matrix", () => {
  test.describe("RBAC & Route Access Guards", () => {
    test("redirects unauthenticated user to Society Admin login", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page, {
        tokenValue: null,
        userProfile: null,
      });

      await page.goto("/Society/Admin/roles-access");
      await expect(page).toHaveURL(/\/Society\/Admin\/login/i);
    });

    test("redirects resident without committee_roles permission away from roles matrix", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page, {
        userProfile: {
          user_id: 2001,
          society_id: 101,
          full_name: "Regular Resident",
          user_role: "RESIDENT",
          is_admin_role: false,
          web_permissions: ["visitor_logs"],
        },
      });

      await page.goto("/Society/Admin/roles-access");
      await expect(page).not.toHaveURL(/\/Society\/Admin\/roles-access/);
    });

    test("allows partial-admin user with committee_roles permission to access roles matrix", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page, {
        userProfile: {
          user_id: 2002,
          society_id: 101,
          full_name: "Committee Secretary",
          user_role: "RESIDENT",
          is_admin_role: false,
          web_permissions: ["committee_roles"],
        },
      });
      await setupRolesApiMock(page);

      await page.goto("/Society/Admin/roles-access");
      await expect(page.getByTestId("roles-page")).toBeVisible();
      await expect(page.getByTestId("roles-count-label")).toContainText(
        "Configured Society Roles (3)"
      );
    });
  });

  test.describe("Initial Render, Loading State & Role Cards", () => {
    test("displays loading indicator while fetching roles and then renders role grid", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);

      let releaseResponse!: () => void;
      const responseGate = new Promise<void>((resolve) => {
        releaseResponse = resolve;
      });

      await page.route("**/api/admin/committee/roles", async (route: Route) => {
        await responseGate;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              roles: DEFAULT_ROLES_FIXTURE,
              web_permission_catalog: WEB_PERMISSION_CATALOG,
              mobile_permission_catalog: MOBILE_PERMISSION_CATALOG,
              portfolio_suggestions: [],
            },
          }),
        });
      });

      await page.goto("/Society/Admin/roles-access");
      await expect(page.getByTestId("roles-loading-state")).toBeVisible();
      await expect(page.getByTestId("roles-loading-state")).toContainText(
        "Loading roles and permissions..."
      );

      releaseResponse();
      await expect(page.getByTestId("roles-grid")).toBeVisible();
      await expect(page.getByTestId("roles-loading-state")).toBeHidden();
    });

    test("renders Full Admin, Default, and Custom role cards with accurate badges and action buttons", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      await setupRolesApiMock(page);

      await page.goto("/Society/Admin/roles-access");

      const adminCard = page.getByTestId("role-card-1");
      await expect(adminCard).toBeVisible();
      await expect(adminCard).toContainText("Admin");
      await expect(adminCard).toContainText("Full Admin");
      await expect(adminCard).toContainText("Default");
      await expect(adminCard).toContainText("All Web Portal Modules Enabled");
      await expect(adminCard).toContainText("All Mobile Admin Features Enabled");
      await expect(page.getByTestId("role-edit-btn-1")).toBeVisible();
      await expect(page.getByTestId("role-delete-btn-1")).toHaveCount(0);

      const treasurerCard = page.getByTestId("role-card-2");
      await expect(treasurerCard).toContainText("Treasurer");
      await expect(treasurerCard).toContainText("Default");
      await expect(treasurerCard).toContainText("Dashboard Overview");
      await expect(treasurerCard).toContainText("Maintenance & Income");
      await expect(treasurerCard).toContainText("Maintenance Payment Approvals");
      await expect(page.getByTestId("role-edit-btn-2")).toBeVisible();
      await expect(page.getByTestId("role-delete-btn-2")).toHaveCount(0);

      const customEmptyCard = page.getByTestId("role-card-3");
      await expect(customEmptyCard).toContainText("Gate Observer");
      await expect(customEmptyCard).toContainText("Custom society role");
      await expect(customEmptyCard).toContainText("No web portal pages");
      await expect(customEmptyCard).toContainText("Basic Member Features Only");
      await expect(page.getByTestId("role-edit-btn-3")).toBeVisible();
      await expect(page.getByTestId("role-delete-btn-3")).toBeVisible();
    });

    test("renders empty roles count when society has zero configured roles", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      await setupRolesApiMock(page, []);

      await page.goto("/Society/Admin/roles-access");
      await expect(page.getByTestId("roles-count-label")).toContainText(
        "Configured Society Roles (0)"
      );
      await expect(page.getByTestId("roles-grid")).toBeVisible();
    });
  });

  test.describe("Modal Controls & Permission Checkboxes", () => {
    test("opens Create Role modal with default state and closes via Cancel and X buttons", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      await setupRolesApiMock(page);

      await page.goto("/Society/Admin/roles-access");
      await page.getByTestId("role-create-btn").click();

      const modal = page.getByTestId("role-form-modal");
      await expect(modal).toBeVisible();
      await expect(modal).toContainText("Create Society Role");
      await expect(page.getByTestId("role-name-input")).toHaveValue("");
      await expect(page.getByTestId("role-description-input")).toHaveValue("");
      await expect(page.getByTestId("role-is-admin-checkbox")).not.toBeChecked();
      await expect(page.getByTestId("role-web-perm-visitor_logs")).toBeChecked();
      await expect(page.getByTestId("role-web-perm-billing")).not.toBeChecked();
      await expect(
        page.getByTestId("role-mobile-perm-society_overview")
      ).not.toBeChecked();

      await page.getByTestId("role-modal-cancel-btn").click();
      await expect(modal).toBeHidden();

      await page.getByTestId("role-create-btn").click();
      await expect(modal).toBeVisible();
      await page.getByTestId("role-modal-close-btn").click();
      await expect(modal).toBeHidden();
    });

    test("toggling Full Admin checkbox hides and restores web and mobile permission grids", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      await setupRolesApiMock(page);

      await page.goto("/Society/Admin/roles-access");
      await page.getByTestId("role-create-btn").click();

      const adminCheckbox = page.getByTestId("role-is-admin-checkbox");
      await expect(page.getByTestId("role-web-perm-dashboard")).toBeVisible();
      await expect(
        page.getByTestId("role-mobile-perm-society_overview")
      ).toBeVisible();

      await adminCheckbox.check();
      await expect(page.getByTestId("role-web-perm-dashboard")).toHaveCount(0);
      await expect(
        page.getByTestId("role-mobile-perm-society_overview")
      ).toHaveCount(0);

      await adminCheckbox.uncheck();
      await expect(page.getByTestId("role-web-perm-dashboard")).toBeVisible();
      await expect(
        page.getByTestId("role-mobile-perm-society_overview")
      ).toBeVisible();
    });

    test("locks Full Admin checkbox when editing system ADMIN role", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      await setupRolesApiMock(page);

      await page.goto("/Society/Admin/roles-access");
      await page.getByTestId("role-edit-btn-1").click();

      await expect(page.getByTestId("role-form-modal")).toContainText(
        "Edit Role: Admin"
      );
      await expect(page.getByTestId("role-name-input")).toHaveValue("Admin");
      await expect(page.getByTestId("role-is-admin-checkbox")).toBeChecked();
      await expect(page.getByTestId("role-is-admin-checkbox")).toBeDisabled();
    });

    test("pre-populates existing permissions when editing a non-admin role", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      await setupRolesApiMock(page);

      await page.goto("/Society/Admin/roles-access");
      await page.getByTestId("role-edit-btn-2").click();

      await expect(page.getByTestId("role-name-input")).toHaveValue(
        "Treasurer"
      );
      await expect(page.getByTestId("role-description-input")).toHaveValue(
        "Finance, billing, expense vouchers, and payment approvals"
      );
      await expect(page.getByTestId("role-is-admin-checkbox")).not.toBeChecked();
      await expect(page.getByTestId("role-web-perm-billing")).toBeChecked();
      await expect(page.getByTestId("role-web-perm-gates")).not.toBeChecked();
      await expect(
        page.getByTestId("role-mobile-perm-maintenance_approvals")
      ).toBeChecked();
      await expect(
        page.getByTestId("role-mobile-perm-helpdesk_manage")
      ).not.toBeChecked();
    });
  });

  test.describe("Parameterized Field Validations", () => {
    interface ValidationCase {
      caseName: string;
      roleName: string;
      description: string;
      expectRequestSent: boolean;
      expectSuccess: boolean;
      expectedErrorText?: string;
      expectedTrimmedName?: string;
    }

    const validationCases: ValidationCase[] = [
      {
        caseName: "empty role name blocked by required constraint",
        roleName: "",
        description: "Missing name",
        expectRequestSent: false,
        expectSuccess: false,
      },
      {
        caseName: "whitespace-only role name blocked client-side",
        roleName: "   ",
        description: "Only spaces",
        expectRequestSent: false,
        expectSuccess: false,
      },
      {
        caseName: "single-character role name (min - 1) rejected with 400",
        roleName: "A",
        description: "Too short",
        expectRequestSent: true,
        expectSuccess: false,
        expectedErrorText: "Role name must be at least 2 characters.",
      },
      {
        caseName: "minimum 2-character role name accepted",
        roleName: "QA",
        description: "Minimum length valid role",
        expectRequestSent: true,
        expectSuccess: true,
        expectedTrimmedName: "QA",
      },
      {
        caseName: "leading and trailing spaces trimmed on save",
        roleName: "  Gate Supervisor  ",
        description: "  Oversees gate entries  ",
        expectRequestSent: true,
        expectSuccess: true,
        expectedTrimmedName: "Gate Supervisor",
      },
      {
        caseName: "special characters in role name accepted",
        roleName: "Security & Gate #1!",
        description: "Special symbols test",
        expectRequestSent: true,
        expectSuccess: true,
        expectedTrimmedName: "Security & Gate #1!",
      },
      {
        caseName: "long role name (80 chars) accepted",
        roleName: "A".repeat(80),
        description: "Long role name check",
        expectRequestSent: true,
        expectSuccess: true,
        expectedTrimmedName: "A".repeat(80),
      },
    ];

    for (const testCase of validationCases) {
      test(`validates role form: ${testCase.caseName}`, async ({ page }) => {
        await seedAuthenticatedAdminSession(page);
        const mockApi = await setupRolesApiMock(page);

        await page.goto("/Society/Admin/roles-access");
        await page.getByTestId("role-create-btn").click();

        await page.getByTestId("role-name-input").fill(testCase.roleName);
        await page
          .getByTestId("role-description-input")
          .fill(testCase.description);
        await page.getByTestId("role-modal-submit-btn").click();

        if (!testCase.expectRequestSent) {
          expect(mockApi.getPostCount()).toBe(0);
          await expect(page.getByTestId("role-form-modal")).toBeVisible();
          return;
        }

        expect(mockApi.getPostCount()).toBe(1);

        if (!testCase.expectSuccess) {
          await expect(page.getByTestId("role-feedback-banner")).toBeVisible();
          await expect(page.getByTestId("role-feedback-banner")).toContainText(
            testCase.expectedErrorText || ""
          );
          await expect(page.getByTestId("role-form-modal")).toBeVisible();
        } else {
          await expect(page.getByTestId("role-form-modal")).toBeHidden();
          await expect(page.getByTestId("role-feedback-banner")).toContainText(
            `Role '${testCase.expectedTrimmedName}' created successfully.`
          );
          expect(mockApi.getLastPostBody()?.role_name).toBe(
            testCase.expectedTrimmedName
          );
        }
      });
    }
  });

  test.describe("CRUD Persistence, Double-Submit Guard & Banner Dismiss", () => {
    test("creates, persists across reload, updates, and deletes a custom role", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      const mockApi = await setupRolesApiMock(page);

      await page.goto("/Society/Admin/roles-access");
      await page.getByTestId("role-create-btn").click();

      await page.getByTestId("role-name-input").fill("Helpdesk Lead");
      await page
        .getByTestId("role-description-input")
        .fill("Handles complaints and notices");
      await page.getByTestId("role-web-perm-visitor_logs").uncheck();
      await page.getByTestId("role-web-perm-helpdesk").check();
      await page.getByTestId("role-web-perm-notices").check();
      await page.getByTestId("role-mobile-perm-helpdesk_manage").check();
      await page.getByTestId("role-modal-submit-btn").click();

      await expect(page.getByTestId("role-form-modal")).toBeHidden();
      await expect(page.getByTestId("role-feedback-banner")).toContainText(
        "Role 'Helpdesk Lead' created successfully."
      );
      await expect(page.getByTestId("roles-count-label")).toContainText(
        "Configured Society Roles (4)"
      );

      const createdCard = page.getByTestId("role-card-500");
      await expect(createdCard).toContainText("Helpdesk Lead");
      await expect(createdCard).toContainText("Helpdesk & Complaints");
      await expect(createdCard).toContainText("Digital Notice Board");
      await expect(createdCard).toContainText("Helpdesk Summary");

      // Reload and confirm persistence
      await page.reload();
      await expect(page.getByTestId("role-card-500")).toBeVisible();

      // Update the newly created role
      await page.getByTestId("role-edit-btn-500").click();
      await page.getByTestId("role-name-input").fill("Senior Helpdesk Lead");
      await page.getByTestId("role-web-perm-notices").uncheck();
      await page.getByTestId("role-web-perm-staff").check();
      await page.getByTestId("role-modal-submit-btn").click();

      await expect(page.getByTestId("role-form-modal")).toBeHidden();
      await expect(page.getByTestId("role-feedback-banner")).toContainText(
        "Role 'Senior Helpdesk Lead' updated successfully."
      );
      await expect(page.getByTestId("role-card-500")).toContainText(
        "Senior Helpdesk Lead"
      );
      await expect(page.getByTestId("role-card-500")).toContainText(
        "Daily Staff & Helpers"
      );
      expect(mockApi.getLastPutBody()?.role_name).toBe("Senior Helpdesk Lead");

      // Delete the custom role
      await page.getByTestId("role-delete-btn-500").click();
      await expect(page.getByTestId("role-feedback-banner")).toContainText(
        "Role deleted successfully."
      );
      await expect(page.getByTestId("role-card-500")).toHaveCount(0);
      await expect(page.getByTestId("roles-count-label")).toContainText(
        "Configured Society Roles (3)"
      );
      expect(mockApi.getDeletedIds()).toContain(500);
    });

    test("creates a Full Admin role with all permissions enabled", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      const mockApi = await setupRolesApiMock(page);

      await page.goto("/Society/Admin/roles-access");
      await page.getByTestId("role-create-btn").click();

      await page.getByTestId("role-name-input").fill("Joint President");
      await page.getByTestId("role-is-admin-checkbox").check();
      await page.getByTestId("role-modal-submit-btn").click();

      await expect(page.getByTestId("role-form-modal")).toBeHidden();
      expect(mockApi.getLastPostBody()?.is_admin_role).toBe(true);

      const newAdminCard = page.getByTestId("role-card-500");
      await expect(newAdminCard).toContainText("Joint President");
      await expect(newAdminCard).toContainText("Full Admin");
      await expect(newAdminCard).toContainText("All Web Portal Modules Enabled");
      await expect(newAdminCard).toContainText(
        "All Mobile Admin Features Enabled"
      );
    });

    test("prevents double submission while role save request is in flight", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);

      let postCount = 0;
      let releasePost!: () => void;
      const postGate = new Promise<void>((resolve) => {
        releasePost = resolve;
      });

      await page.route("**/api/admin/committee/roles", async (route: Route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              data: {
                roles: DEFAULT_ROLES_FIXTURE,
                web_permission_catalog: WEB_PERMISSION_CATALOG,
                mobile_permission_catalog: MOBILE_PERMISSION_CATALOG,
                portfolio_suggestions: [],
              },
            }),
          });
          return;
        }

        postCount += 1;
        await postGate;
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Role 'Guard Lead' created successfully.",
          }),
        });
      });

      await page.goto("/Society/Admin/roles-access");
      await page.getByTestId("role-create-btn").click();
      await page.getByTestId("role-name-input").fill("Guard Lead");

      const submitBtn = page.getByTestId("role-modal-submit-btn");
      await submitBtn.click();

      await expect(submitBtn).toBeDisabled();
      await expect(submitBtn).toContainText("Saving...");

      releasePost();
      await expect(page.getByTestId("role-form-modal")).toBeHidden();
      expect(postCount).toBe(1);
    });

    test("dismisses feedback banner when close button is clicked", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      await setupRolesApiMock(page);

      await page.goto("/Society/Admin/roles-access");
      await page.getByTestId("role-delete-btn-3").click();

      const banner = page.getByTestId("role-feedback-banner");
      await expect(banner).toBeVisible();
      await page.getByTestId("role-feedback-dismiss-btn").click();
      await expect(banner).toBeHidden();
    });
  });

  test.describe("Negative Paths & API Error Handling", () => {
    test("displays error banner when initial roles fetch fails with network error", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      await page.route("**/api/admin/committee/roles", async (route: Route) => {
        await route.abort("failed");
      });

      await page.goto("/Society/Admin/roles-access");
      await expect(page.getByTestId("role-feedback-banner")).toBeVisible();
      await expect(page.getByTestId("role-feedback-banner")).toContainText(
        "Failed to load society roles and permissions."
      );
    });

    for (const statusCode of [400, 401, 403, 500]) {
      test(`displays server error banner on POST /roles ${statusCode} response`, async ({
        page,
      }) => {
        await seedAuthenticatedAdminSession(page);
        await page.route(
          "**/api/admin/committee/roles",
          async (route: Route) => {
            if (route.request().method() === "GET") {
              await route.fulfill({
                status: 200,
                contentType: "application/json",
                body: JSON.stringify({
                  success: true,
                  data: {
                    roles: DEFAULT_ROLES_FIXTURE,
                    web_permission_catalog: WEB_PERMISSION_CATALOG,
                    mobile_permission_catalog: MOBILE_PERMISSION_CATALOG,
                    portfolio_suggestions: [],
                  },
                }),
              });
              return;
            }

            await route.fulfill({
              status: statusCode,
              contentType: "application/json",
              body: JSON.stringify({
                success: false,
                message: `Create role failed with HTTP ${statusCode}`,
              }),
            });
          }
        );

        await page.goto("/Society/Admin/roles-access");
        await page.getByTestId("role-create-btn").click();
        await page.getByTestId("role-name-input").fill("Auditor");
        await page.getByTestId("role-modal-submit-btn").click();

        await expect(page.getByTestId("role-feedback-banner")).toBeVisible();
        await expect(page.getByTestId("role-feedback-banner")).toContainText(
          `Create role failed with HTTP ${statusCode}`
        );
        await expect(page.getByTestId("role-form-modal")).toBeVisible();
      });
    }

    test("displays network error banner when saving role fails offline", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      await page.route("**/api/admin/committee/roles", async (route: Route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              data: {
                roles: DEFAULT_ROLES_FIXTURE,
                web_permission_catalog: WEB_PERMISSION_CATALOG,
                mobile_permission_catalog: MOBILE_PERMISSION_CATALOG,
                portfolio_suggestions: [],
              },
            }),
          });
          return;
        }
        await route.abort("internetdisconnected");
      });

      await page.goto("/Society/Admin/roles-access");
      await page.getByTestId("role-create-btn").click();
      await page.getByTestId("role-name-input").fill("Offline Role");
      await page.getByTestId("role-modal-submit-btn").click();

      await expect(page.getByTestId("role-feedback-banner")).toContainText(
        "Network error while saving role."
      );
    });

    test("displays error banner when PUT /roles/:id returns 404", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      await setupRolesApiMock(page);

      await page.route("**/api/admin/committee/roles/3", async (route: Route) => {
        if (route.request().method() === "PUT") {
          await route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: "Role not found for this society.",
            }),
          });
          return;
        }
        await route.continue();
      });

      await page.goto("/Society/Admin/roles-access");
      await page.getByTestId("role-edit-btn-3").click();
      await page.getByTestId("role-name-input").fill("Missing Role");
      await page.getByTestId("role-modal-submit-btn").click();

      await expect(page.getByTestId("role-feedback-banner")).toContainText(
        "Role not found for this society."
      );
    });

    test("displays error banner when DELETE /roles/:id is blocked because members are assigned", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      await setupRolesApiMock(page);

      await page.route("**/api/admin/committee/roles/3", async (route: Route) => {
        if (route.request().method() === "DELETE") {
          await route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message:
                "Cannot delete role while 2 committee member(s) are assigned to it.",
            }),
          });
          return;
        }
        await route.continue();
      });

      await page.goto("/Society/Admin/roles-access");
      await page.getByTestId("role-delete-btn-3").click();

      await expect(page.getByTestId("role-feedback-banner")).toContainText(
        "Cannot delete role while 2 committee member(s) are assigned to it."
      );
      await expect(page.getByTestId("role-card-3")).toBeVisible();
    });

    test("displays network error banner when DELETE /roles/:id fails offline", async ({
      page,
    }) => {
      await seedAuthenticatedAdminSession(page);
      await setupRolesApiMock(page);

      await page.route("**/api/admin/committee/roles/3", async (route: Route) => {
        if (route.request().method() === "DELETE") {
          await route.abort("internetdisconnected");
          return;
        }
        await route.continue();
      });

      await page.goto("/Society/Admin/roles-access");
      await page.getByTestId("role-delete-btn-3").click();

      await expect(page.getByTestId("role-feedback-banner")).toContainText(
        "Network error while deleting role."
      );
    });
  });
});
