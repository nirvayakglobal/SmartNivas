import { Page, Route } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";

interface CommitteeMemberRecord {
  user_id: number;
  user_role: "SOCIETY_ADMIN" | "RESIDENT";
  full_name: string;
  phone_number: string;
  flat_id: number | null;
  wing_name: string;
  flat_number: string;
  resident_type: "OWNER" | "OWNER_FAMILY" | "TENANT" | "TENANT_FAMILY";
  is_committee_member: boolean;
  portfolio_title: string | null;
  role_id: number | null;
  role_name: string | null;
  role_code: string | null;
  is_admin_role: boolean;
  web_permissions: string[];
  mobile_permissions: string[];
}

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
  { key: "dashboard", label: "Dashboard Overview", description: "Society overview metrics" },
  { key: "residents", label: "Wings, Flats & Residents", description: "Flat directory" },
  { key: "billing", label: "Maintenance & Income", description: "Maintenance billing" },
  { key: "helpdesk", label: "Helpdesk & Complaints", description: "Manage tickets" },
  { key: "notices", label: "Digital Notice Board", description: "Publish circulars" },
  { key: "committee_roles", label: "Committee & Role Access", description: "Manage committee" },
];

const MOBILE_PERMISSION_CATALOG: PermissionCatalogItem[] = [
  { key: "society_overview", label: "Committee Overview", description: "Summary stats" },
  { key: "maintenance_approvals", label: "Maintenance Payment Approvals", description: "Approve proofs" },
  { key: "helpdesk_manage", label: "Helpdesk Summary", description: "View tickets" },
];

const SAMPLE_ROLES: SocietyRoleRecord[] = [
  {
    role_id: 1,
    society_id: 101,
    role_name: "Admin",
    role_code: "ADMIN",
    description: "Full society administration access",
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
    description: "Billing and maintenance approvals",
    is_admin_role: false,
    is_system_default: true,
    web_permissions: ["billing", "dashboard"],
    mobile_permissions: ["maintenance_approvals"],
  },
  {
    role_id: 3,
    society_id: 101,
    role_name: "Helpdesk Lead",
    role_code: "HELPDESK_LEAD",
    description: "Manage complaints and notices",
    is_admin_role: false,
    is_system_default: false,
    web_permissions: ["helpdesk", "notices"],
    mobile_permissions: ["helpdesk_manage"],
  },
];

const INITIAL_COMMITTEE_MEMBERS: CommitteeMemberRecord[] = [
  {
    user_id: 11,
    user_role: "SOCIETY_ADMIN",
    full_name: "Rajesh Kulkarni",
    phone_number: "9820011111",
    flat_id: 1001,
    wing_name: "A",
    flat_number: "101",
    resident_type: "OWNER",
    is_committee_member: true,
    portfolio_title: "President",
    role_id: 1,
    role_name: "Admin",
    role_code: "ADMIN",
    is_admin_role: true,
    web_permissions: WEB_PERMISSION_CATALOG.map((item) => item.key),
    mobile_permissions: MOBILE_PERMISSION_CATALOG.map((item) => item.key),
  },
  {
    user_id: 12,
    user_role: "RESIDENT",
    full_name: "Meera Deshmukh",
    phone_number: "9820022222",
    flat_id: 1002,
    wing_name: "B",
    flat_number: "402",
    resident_type: "TENANT",
    is_committee_member: true,
    portfolio_title: "Treasurer",
    role_id: 2,
    role_name: "Treasurer",
    role_code: "TREASURER",
    is_admin_role: false,
    web_permissions: ["billing", "custom_audit_key"],
    mobile_permissions: ["maintenance_approvals"],
  },
];

const INITIAL_NON_COMMITTEE_MEMBERS: CommitteeMemberRecord[] = [
  {
    user_id: 21,
    user_role: "RESIDENT",
    full_name: "Vikram Joshi",
    phone_number: "9820033333",
    flat_id: 1003,
    wing_name: "C",
    flat_number: "205",
    resident_type: "OWNER",
    is_committee_member: false,
    portfolio_title: null,
    role_id: null,
    role_name: null,
    role_code: null,
    is_admin_role: false,
    web_permissions: [],
    mobile_permissions: [],
  },
  {
    user_id: 22,
    user_role: "RESIDENT",
    full_name: "Ananya Nair",
    phone_number: "9820044444",
    flat_id: null,
    wing_name: "",
    flat_number: "",
    resident_type: "TENANT_FAMILY",
    is_committee_member: false,
    portfolio_title: null,
    role_id: null,
    role_name: null,
    role_code: null,
    is_admin_role: false,
    web_permissions: [],
    mobile_permissions: [],
  },
];

async function seedAdminSession(
  page: Page,
  options: {
    token?: string | null;
    userProfile?: Record<string, unknown> | null;
  } = {}
): Promise<void> {
  const authToken =
    options.token === undefined ? "mock-society-admin-jwt-token" : options.token;
  const userProfile =
    options.userProfile === undefined
      ? {
          user_id: 11,
          full_name: "Rajesh Kulkarni",
          user_role: "SOCIETY_ADMIN",
          is_admin_role: true,
          society_id: 101,
          permissions: ["committee_roles", "dashboard"],
          web_permissions: ["committee_roles", "dashboard"],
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

async function setupStatefulCommitteeMock(
  page: Page,
  options: {
    committeeMembers?: CommitteeMemberRecord[];
    nonCommitteeMembers?: CommitteeMemberRecord[];
    roles?: SocietyRoleRecord[];
  } = {}
): Promise<{
  getCommitteeMembers: () => CommitteeMemberRecord[];
  getNonCommitteeMembers: () => CommitteeMemberRecord[];
  capturedRequests: Array<{ method: string; pathname: string; body?: unknown }>;
}> {
  let committeeStore = (options.committeeMembers ?? INITIAL_COMMITTEE_MEMBERS).map(
    (member) => ({ ...member })
  );
  let nonCommitteeStore = (
    options.nonCommitteeMembers ?? INITIAL_NON_COMMITTEE_MEMBERS
  ).map((member) => ({ ...member }));
  const rolesStore = (options.roles ?? SAMPLE_ROLES).map((role) => ({ ...role }));
  const capturedRequests: Array<{
    method: string;
    pathname: string;
    body?: unknown;
  }> = [];

  await page.route("**/api/admin/committee/**", async (route: Route) => {
    const request = route.request();
    const requestMethod = request.method();
    const requestUrl = new URL(request.url());
    const pathname = requestUrl.pathname;

    let parsedBody: Record<string, unknown> | undefined;
    if (requestMethod === "POST" || requestMethod === "PUT") {
      try {
        parsedBody = request.postDataJSON() as Record<string, unknown>;
      } catch {
        parsedBody = undefined;
      }
    }
    capturedRequests.push({ method: requestMethod, pathname, body: parsedBody });

    if (requestMethod === "GET" && pathname === "/api/admin/committee/members") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            committee_members: committeeStore,
            non_committee_members: nonCommitteeStore,
            summary: {
              committee_count: committeeStore.length,
              non_committee_count: nonCommitteeStore.length,
              admin_count: committeeStore.filter((item) => item.is_admin_role).length,
              total_members: committeeStore.length + nonCommitteeStore.length,
            },
          },
        }),
      });
      return;
    }

    if (requestMethod === "GET" && pathname === "/api/admin/committee/roles") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            roles: rolesStore,
            web_permission_catalog: WEB_PERMISSION_CATALOG,
            mobile_permission_catalog: MOBILE_PERMISSION_CATALOG,
            portfolio_suggestions: ["President", "Secretary", "Treasurer"],
          },
        }),
      });
      return;
    }

    if (
      requestMethod === "POST" &&
      pathname === "/api/admin/committee/members/assign"
    ) {
      const targetUserId = Number(parsedBody?.user_id);
      const roleId = Number(parsedBody?.role_id);
      const portfolioTitle = String(parsedBody?.portfolio_title || "").trim();

      if (!targetUserId || !roleId || portfolioTitle.length < 2) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Portfolio title is required (e.g., President, Secretary).",
          }),
        });
        return;
      }

      const matchedRole = rolesStore.find((role) => role.role_id === roleId);
      if (!matchedRole) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Selected role does not exist for this society.",
          }),
        });
        return;
      }

      const existingCommitteeIndex = committeeStore.findIndex(
        (member) => member.user_id === targetUserId
      );
      let targetMember: CommitteeMemberRecord | undefined;

      if (existingCommitteeIndex >= 0) {
        targetMember = committeeStore[existingCommitteeIndex];
      } else {
        const nonCommitteeIndex = nonCommitteeStore.findIndex(
          (member) => member.user_id === targetUserId
        );
        if (nonCommitteeIndex >= 0) {
          targetMember = nonCommitteeStore.splice(nonCommitteeIndex, 1)[0];
          committeeStore.push(targetMember);
        }
      }

      if (!targetMember) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Resident member not found or is inactive in this society.",
          }),
        });
        return;
      }

      targetMember.is_committee_member = true;
      targetMember.portfolio_title = portfolioTitle;
      targetMember.role_id = matchedRole.role_id;
      targetMember.role_name = matchedRole.role_name;
      targetMember.role_code = matchedRole.role_code;
      targetMember.is_admin_role = matchedRole.is_admin_role;
      targetMember.web_permissions = matchedRole.web_permissions;
      targetMember.mobile_permissions = matchedRole.mobile_permissions;

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `${targetMember.full_name} assigned as ${portfolioTitle} (${matchedRole.role_name}).`,
        }),
      });
      return;
    }

    if (
      requestMethod === "POST" &&
      pathname === "/api/admin/committee/members/remove"
    ) {
      const targetUserId = Number(parsedBody?.user_id);
      const memberIndex = committeeStore.findIndex(
        (member) => member.user_id === targetUserId
      );

      if (memberIndex === -1) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "User is not currently an active committee member.",
          }),
        });
        return;
      }

      const [removedMember] = committeeStore.splice(memberIndex, 1);
      nonCommitteeStore.push({
        ...removedMember,
        is_committee_member: false,
        portfolio_title: null,
        role_id: null,
        role_name: null,
        role_code: null,
        is_admin_role: false,
        web_permissions: [],
        mobile_permissions: [],
      });

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message:
            "Member removed from committee and reverted to basic member access.",
        }),
      });
      return;
    }

    await route.continue();
  });

  return {
    getCommitteeMembers: () => committeeStore,
    getNonCommitteeMembers: () => nonCommitteeStore,
    capturedRequests,
  };
}

test.describe("W-25: Society Admin — Committee Management", () => {
  test.describe("Initial Load, Empty & Loading States, and Table Rendering", () => {
    test("displays loading indicator while fetching committee data then renders members and portfolios", async ({
      page,
    }) => {
      await seedAdminSession(page);

      let releaseMembersRequest!: () => void;
      const membersGate = new Promise<void>((resolve) => {
        releaseMembersRequest = resolve;
      });

      await page.route("**/api/admin/committee/members", async (route) => {
        await membersGate;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              committee_members: INITIAL_COMMITTEE_MEMBERS,
              non_committee_members: INITIAL_NON_COMMITTEE_MEMBERS,
            },
          }),
        });
      });

      await page.route("**/api/admin/committee/roles", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              roles: SAMPLE_ROLES,
              web_permission_catalog: WEB_PERMISSION_CATALOG,
              mobile_permission_catalog: MOBILE_PERMISSION_CATALOG,
            },
          }),
        });
      });

      await page.goto("/Society/Admin/committee");
      await expect(page.getByText("Loading committee members...")).toBeVisible();

      releaseMembersRequest();

      await expect(page.getByTestId("committee-members-table")).toBeVisible();
      await expect(page.getByText("Finalized Committee Members (2)")).toBeVisible();
      await expect(page.getByText("Active Committee Portfolios (2)")).toBeVisible();

      // Verify row 11 (Admin role & ONBOARDED ADMIN badge)
      const adminRow = page.getByTestId("committee-member-row-11");
      await expect(adminRow).toContainText("Rajesh Kulkarni");
      await expect(adminRow).toContainText("ONBOARDED ADMIN");
      await expect(adminRow).toContainText("Wing A · 101 · 9820011111");
      await expect(adminRow).toContainText("President");
      await expect(adminRow).toContainText(
        "Full Admin (All Web Modules + Mobile Admin)"
      );

      // Verify row 12 (Tenant badge & granular web/mobile chips including fallback key)
      const treasurerRow = page.getByTestId("committee-member-row-12");
      await expect(treasurerRow).toContainText("Meera Deshmukh");
      await expect(treasurerRow).toContainText("TENANT");
      await expect(treasurerRow).toContainText("Wing B · 402 · 9820022222");
      await expect(treasurerRow).toContainText("Web: Maintenance & Income");
      await expect(treasurerRow).toContainText("Web: custom_audit_key");
      await expect(treasurerRow).toContainText("App: Maintenance Payment Approvals");
    });

    test("renders empty state when no committee members are finalized", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommitteeMock(page, { committeeMembers: [] });

      await page.goto("/Society/Admin/committee");
      await expect(page.getByText("Active Committee Portfolios (0)")).toBeVisible();
      await expect(page.getByText("Finalized Committee Members (0)")).toBeVisible();
      await expect(
        page.getByText(/No committee members finalized yet\./)
      ).toBeVisible();
    });

    test("redirects legacy /Society/Admin/committee-roles route to /Society/Admin/committee", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommitteeMock(page);

      await page.goto("/Society/Admin/committee-roles");
      await expect(page).toHaveURL(/\/Society\/Admin\/committee$/);
      await expect(page.getByTestId("committee-members-table")).toBeVisible();
    });
  });

  test.describe("Committee Search Filtering", () => {
    const searchCases = [
      {
        label: "by member name (case-insensitive)",
        query: "meera",
        expectedVisibleIds: [12],
        expectedHiddenIds: [11],
      },
      {
        label: "by wing and flat number with surrounding whitespace",
        query: "  101  ",
        expectedVisibleIds: [11],
        expectedHiddenIds: [12],
      },
      {
        label: "by phone number",
        query: "9820022222",
        expectedVisibleIds: [12],
        expectedHiddenIds: [11],
      },
      {
        label: "by portfolio title",
        query: "President",
        expectedVisibleIds: [11],
        expectedHiddenIds: [12],
      },
      {
        label: "by role name",
        query: "Treasurer",
        expectedVisibleIds: [12],
        expectedHiddenIds: [11],
      },
      {
        label: "with non-matching special characters",
        query: "@@@###NO_MATCH",
        expectedVisibleIds: [],
        expectedHiddenIds: [11, 12],
      },
    ];

    for (const searchCase of searchCases) {
      test(`filters committee table ${searchCase.label}`, async ({ page }) => {
        await seedAdminSession(page);
        await setupStatefulCommitteeMock(page);

        await page.goto("/Society/Admin/committee");
        await expect(page.getByTestId("committee-members-table")).toBeVisible();

        const searchInput = page.getByTestId("committee-search-input");
        await searchInput.fill(searchCase.query);

        for (const visibleId of searchCase.expectedVisibleIds) {
          await expect(
            page.getByTestId(`committee-member-row-${visibleId}`)
          ).toBeVisible();
        }
        for (const hiddenId of searchCase.expectedHiddenIds) {
          await expect(
            page.getByTestId(`committee-member-row-${hiddenId}`)
          ).toBeHidden();
        }

        if (searchCase.expectedVisibleIds.length === 0) {
          await expect(
            page.getByText(/No committee members finalized yet\./)
          ).toBeVisible();
        }

        await searchInput.fill("");
        await expect(page.getByTestId("committee-member-row-11")).toBeVisible();
        await expect(page.getByTestId("committee-member-row-12")).toBeVisible();
      });
    }
  });

  test.describe("Create Portfolio Modal & Validation", () => {
    test("opens and closes Create Portfolio modal via Cancel and X buttons", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommitteeMock(page);

      await page.goto("/Society/Admin/committee");
      await page.getByTestId("committee-create-portfolio-btn").click();
      await expect(page.getByTestId("committee-portfolio-modal")).toBeVisible();

      await page.getByTestId("committee-portfolio-cancel-btn").click();
      await expect(page.getByTestId("committee-portfolio-modal")).toBeHidden();

      await page.getByTestId("committee-create-portfolio-btn").click();
      await expect(page.getByTestId("committee-portfolio-modal")).toBeVisible();
      await page.getByTestId("committee-portfolio-close-btn").click();
      await expect(page.getByTestId("committee-portfolio-modal")).toBeHidden();
    });

    const portfolioValidationCases = [
      {
        label: "rejects empty portfolio name",
        input: "",
        shouldSucceed: false,
        expectedTrimmed: "",
        expectedPortfolioCount: 2,
      },
      {
        label: "rejects whitespace-only portfolio name",
        input: "     ",
        shouldSucceed: false,
        expectedTrimmed: "",
        expectedPortfolioCount: 2,
      },
      {
        label: "trims leading/trailing spaces and adds new portfolio",
        input: "  Cultural Head  ",
        shouldSucceed: true,
        expectedTrimmed: "Cultural Head",
        expectedPortfolioCount: 3,
      },
      {
        label: "accepts special characters in portfolio name",
        input: "Water & Waste / Ops-Lead",
        shouldSucceed: true,
        expectedTrimmed: "Water & Waste / Ops-Lead",
        expectedPortfolioCount: 3,
      },
      {
        label: "does not duplicate existing portfolio name",
        input: "President",
        shouldSucceed: true,
        expectedTrimmed: "President",
        expectedPortfolioCount: 2,
      },
    ];

    for (const testCase of portfolioValidationCases) {
      test(`portfolio validation: ${testCase.label}`, async ({ page }) => {
        await seedAdminSession(page);
        await setupStatefulCommitteeMock(page);

        await page.goto("/Society/Admin/committee");
        await page.getByTestId("committee-create-portfolio-btn").click();

        await page.getByTestId("committee-portfolio-name-input").fill(testCase.input);
        await page.getByTestId("committee-portfolio-submit-btn").click();

        if (testCase.shouldSucceed) {
          await expect(page.getByTestId("committee-portfolio-modal")).toBeHidden();
          await expect(page.getByTestId("committee-feedback-banner")).toContainText(
            `Portfolio '${testCase.expectedTrimmed}' added and ready for assignment.`
          );
          await expect(
            page.getByText(
              `Active Committee Portfolios (${testCase.expectedPortfolioCount})`
            )
          ).toBeVisible();
          await expect(
            page.getByTestId("committee-portfolios-strip")
          ).toContainText(testCase.expectedTrimmed);
        } else {
          await expect(page.getByTestId("committee-portfolio-modal")).toBeVisible();
          await expect(page.getByTestId("committee-feedback-banner")).toBeHidden();
        }
      });
    }
  });

  test.describe("Assign Committee Member Modal, Validations & CRUD Persistence", () => {
    const assignRequiredValidationCases = [
      {
        label: "disabled when all fields are empty",
        selectUser: false,
        selectPortfolio: false,
        selectRole: false,
        expectedDisabled: true,
      },
      {
        label: "disabled when only resident is selected",
        selectUser: true,
        selectPortfolio: false,
        selectRole: false,
        expectedDisabled: true,
      },
      {
        label: "disabled when resident and portfolio selected but role is missing",
        selectUser: true,
        selectPortfolio: true,
        selectRole: false,
        expectedDisabled: true,
      },
      {
        label: "disabled when portfolio is missing",
        selectUser: true,
        selectPortfolio: false,
        selectRole: true,
        expectedDisabled: true,
      },
      {
        label: "enabled when resident, portfolio, and role are all selected",
        selectUser: true,
        selectPortfolio: true,
        selectRole: true,
        expectedDisabled: false,
      },
    ];

    for (const testCase of assignRequiredValidationCases) {
      test(`assign submit button state: ${testCase.label}`, async ({ page }) => {
        await seedAdminSession(page);
        await setupStatefulCommitteeMock(page);

        await page.goto("/Society/Admin/committee");
        await page.getByTestId("committee-add-member-btn").click();
        await expect(page.getByTestId("committee-assign-modal")).toBeVisible();

        if (testCase.selectUser) {
          await page.getByTestId("committee-assign-member-select").selectOption("21");
        }
        if (testCase.selectPortfolio) {
          await page
            .getByTestId("committee-assign-portfolio-select")
            .selectOption("President");
        }
        if (testCase.selectRole) {
          await page.getByTestId("committee-assign-role-select").selectOption("3");
        }

        const submitButton = page.getByTestId("committee-assign-submit-btn");
        if (testCase.expectedDisabled) {
          await expect(submitButton).toBeDisabled();
        } else {
          await expect(submitButton).toBeEnabled();
        }
      });
    }

    test("filters non-committee residents inside Add modal search and shows empty option on no match", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommitteeMock(page);

      await page.goto("/Society/Admin/committee");
      await page.getByTestId("committee-add-member-btn").click();

      const memberSearchInput = page.getByTestId(
        "committee-assign-member-search-input"
      );
      const memberSelect = page.getByTestId("committee-assign-member-select");

      await expect(memberSelect).toContainText("C-205 | Vikram Joshi | OWNER");
      await expect(memberSelect).toContainText("No Flat | Ananya Nair | TENANT_FAMILY");

      await memberSearchInput.fill("Ananya");
      await expect(memberSelect).toContainText("Ananya Nair");
      await expect(memberSelect).not.toContainText("Vikram Joshi");

      await memberSearchInput.fill("ZZZ_NON_EXISTENT");
      await expect(memberSelect).toContainText("No matching residents found");

      await page.getByTestId("committee-assign-close-btn").click();
      await expect(page.getByTestId("committee-assign-modal")).toBeHidden();
    });

    test("prevents double-submit while assignment POST is in flight", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommitteeMock(page);

      let releaseAssignRequest!: () => void;
      const assignGate = new Promise<void>((resolve) => {
        releaseAssignRequest = resolve;
      });
      let assignRequestCount = 0;

      await page.route("**/api/admin/committee/members/assign", async (route) => {
        assignRequestCount += 1;
        await assignGate;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Vikram Joshi assigned as President (Helpdesk Lead).",
          }),
        });
      });

      await page.goto("/Society/Admin/committee");
      await page.getByTestId("committee-add-member-btn").click();
      await page.getByTestId("committee-assign-member-select").selectOption("21");
      await page
        .getByTestId("committee-assign-portfolio-select")
        .selectOption("President");
      await page.getByTestId("committee-assign-role-select").selectOption("3");

      const submitButton = page.getByTestId("committee-assign-submit-btn");
      await submitButton.click();

      await expect(submitButton).toBeDisabled();
      await expect(submitButton).toHaveText("Saving...");
      expect(assignRequestCount).toBe(1);

      releaseAssignRequest();
      await expect(page.getByTestId("committee-assign-modal")).toBeHidden();
    });

    test("full persistence lifecycle: Create Portfolio -> Assign Resident -> Reload -> Edit -> Remove", async ({
      page,
    }) => {
      await seedAdminSession(page);
      const mockState = await setupStatefulCommitteeMock(page);

      await page.goto("/Society/Admin/committee");
      await expect(page.getByTestId("committee-members-table")).toBeVisible();

      // 1. Create a new portfolio
      await page.getByTestId("committee-create-portfolio-btn").click();
      await page
        .getByTestId("committee-portfolio-name-input")
        .fill("Security Convener");
      await page.getByTestId("committee-portfolio-submit-btn").click();
      await expect(
        page.getByTestId("committee-portfolios-strip")
      ).toContainText("Security Convener");

      // 2. Assign Vikram Joshi (user_id: 21) to Security Convener + Helpdesk Lead (role_id: 3)
      await page.getByTestId("committee-add-member-btn").click();
      await page.getByTestId("committee-assign-member-select").selectOption("21");
      await page
        .getByTestId("committee-assign-portfolio-select")
        .selectOption("Security Convener");
      await page.getByTestId("committee-assign-role-select").selectOption("3");
      await page.getByTestId("committee-assign-submit-btn").click();

      await expect(page.getByTestId("committee-assign-modal")).toBeHidden();
      await expect(page.getByTestId("committee-feedback-banner")).toContainText(
        "Vikram Joshi assigned as Security Convener (Helpdesk Lead)."
      );

      // Verify row appears in table
      const vikramRow = page.getByTestId("committee-member-row-21");
      await expect(vikramRow).toBeVisible();
      await expect(vikramRow).toContainText("Security Convener");
      await expect(vikramRow).toContainText("Helpdesk Lead");
      await expect(vikramRow).toContainText("Web: Helpdesk & Complaints");
      await expect(vikramRow).toContainText("App: Helpdesk Summary");

      // 3. Reload page and verify stateful mock persistence
      await page.reload();
      await expect(page.getByTestId("committee-member-row-21")).toBeVisible();
      await expect(page.getByText("Finalized Committee Members (3)")).toBeVisible();

      // 4. Edit Vikram Joshi's portfolio & role
      await page.getByTestId("committee-edit-member-21").click();
      await expect(page.getByTestId("committee-assign-modal")).toContainText(
        "Edit Committee Member: Vikram Joshi"
      );
      await expect(
        page.getByTestId("committee-assign-member-select")
      ).toBeHidden();
      await page
        .getByTestId("committee-assign-portfolio-select")
        .selectOption("Treasurer");
      await page.getByTestId("committee-assign-role-select").selectOption("2");
      await page.getByTestId("committee-assign-submit-btn").click();

      await expect(page.getByTestId("committee-assign-modal")).toBeHidden();
      await expect(page.getByTestId("committee-member-row-21")).toContainText(
        "Treasurer"
      );
      await expect(page.getByTestId("committee-member-row-21")).toContainText(
        "Web: Maintenance & Income"
      );

      // 5. Remove Vikram Joshi from committee
      await page.getByTestId("committee-remove-member-21").click();
      await expect(page.getByTestId("committee-feedback-banner")).toContainText(
        "Member removed from committee and reverted to basic member access."
      );
      await expect(page.getByTestId("committee-member-row-21")).toBeHidden();
      expect(
        mockState.getNonCommitteeMembers().some((member) => member.user_id === 21)
      ).toBe(true);

      // 6. Dismiss feedback banner
      await page.getByTestId("committee-feedback-dismiss-btn").click();
      await expect(page.getByTestId("committee-feedback-banner")).toBeHidden();
    });
  });

  test.describe("Negative Paths, API Errors & RBAC", () => {
    test("shows error banner when initial GET /members or /roles fails or aborts", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await page.route("**/api/admin/committee/**", async (route) => {
        await route.abort("failed");
      });

      await page.goto("/Society/Admin/committee");
      await expect(page.getByTestId("committee-feedback-banner")).toBeVisible();
      await expect(page.getByTestId("committee-feedback-banner")).toContainText(
        "Failed to load committee members and portfolios."
      );
    });

    const assignErrorCases = [
      {
        status: 400,
        message:
          "Assign another member as Admin before changing the last Admin's role.",
      },
      { status: 401, message: "Authentication token expired." },
      { status: 403, message: "Forbidden: committee_roles permission required." },
      { status: 404, message: "Target resident not found." },
      { status: 500, message: "Internal server error while assigning member." },
    ];

    for (const errorCase of assignErrorCases) {
      test(`displays error banner on POST /members/assign HTTP ${errorCase.status}`, async ({
        page,
      }) => {
        await seedAdminSession(page);
        await setupStatefulCommitteeMock(page);

        await page.route("**/api/admin/committee/members/assign", async (route) => {
          await route.fulfill({
            status: errorCase.status,
            contentType: "application/json",
            body: JSON.stringify({ success: false, message: errorCase.message }),
          });
        });

        await page.goto("/Society/Admin/committee");
        await page.getByTestId("committee-add-member-btn").click();
        await page.getByTestId("committee-assign-member-select").selectOption("21");
        await page
          .getByTestId("committee-assign-portfolio-select")
          .selectOption("President");
        await page.getByTestId("committee-assign-role-select").selectOption("3");
        await page.getByTestId("committee-assign-submit-btn").click();

        await expect(page.getByTestId("committee-feedback-banner")).toContainText(
          errorCase.message
        );
      });
    }

    test("displays network error banner when POST /members/assign aborts", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommitteeMock(page);

      await page.route("**/api/admin/committee/members/assign", async (route) => {
        await route.abort("failed");
      });

      await page.goto("/Society/Admin/committee");
      await page.getByTestId("committee-add-member-btn").click();
      await page.getByTestId("committee-assign-member-select").selectOption("21");
      await page
        .getByTestId("committee-assign-portfolio-select")
        .selectOption("President");
      await page.getByTestId("committee-assign-role-select").selectOption("3");
      await page.getByTestId("committee-assign-submit-btn").click();

      await expect(page.getByTestId("committee-feedback-banner")).toContainText(
        "Network error while saving committee assignment."
      );
    });

    const removeErrorCases = [
      {
        status: 400,
        message: "Assign another member as Admin before removing the last Admin.",
      },
      { status: 401, message: "Unauthorized session." },
      { status: 403, message: "Forbidden: cannot remove committee member." },
      { status: 404, message: "Committee assignment not found." },
      { status: 500, message: "Database error during member removal." },
    ];

    for (const errorCase of removeErrorCases) {
      test(`displays error banner on POST /members/remove HTTP ${errorCase.status}`, async ({
        page,
      }) => {
        await seedAdminSession(page);
        await setupStatefulCommitteeMock(page);

        await page.route("**/api/admin/committee/members/remove", async (route) => {
          await route.fulfill({
            status: errorCase.status,
            contentType: "application/json",
            body: JSON.stringify({ success: false, message: errorCase.message }),
          });
        });

        await page.goto("/Society/Admin/committee");
        await page.getByTestId("committee-remove-member-11").click();

        await expect(page.getByTestId("committee-feedback-banner")).toContainText(
          errorCase.message
        );
      });
    }

    test("displays network error banner when POST /members/remove aborts", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulCommitteeMock(page);

      await page.route("**/api/admin/committee/members/remove", async (route) => {
        await route.abort("failed");
      });

      await page.goto("/Society/Admin/committee");
      await page.getByTestId("committee-remove-member-12").click();

      await expect(page.getByTestId("committee-feedback-banner")).toContainText(
        "Network error while removing committee member."
      );
    });

    test("redirects unauthenticated user away from /Society/Admin/committee", async ({
      page,
    }) => {
      await seedAdminSession(page, { token: null, userProfile: null });
      await page.goto("/Society/Admin/committee");
      await expect(page).not.toHaveURL(/\/Society\/Admin\/committee$/);
    });

    test("blocks user without committee_roles permission from accessing /Society/Admin/committee", async ({
      page,
    }) => {
      await seedAdminSession(page, {
        userProfile: {
          user_id: 55,
          full_name: "Limited Committee Member",
          user_role: "RESIDENT",
          is_committee_member: true,
          is_admin_role: false,
          society_id: 101,
          permissions: ["billing"],
          web_permissions: ["billing"],
        },
      });

      await page.goto("/Society/Admin/committee");
      await expect(page.getByTestId("committee-add-member-btn")).toBeHidden();
    });
  });
});
