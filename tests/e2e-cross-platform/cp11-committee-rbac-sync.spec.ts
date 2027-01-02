import type { Page } from "../e2e/node_modules/@playwright/test";
import { test, expect } from "../fixtures/baseFixtures";

interface RoleCatalogItem {
  key: string;
  label: string;
  description: string;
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

interface SocietyMemberRecord {
  user_id: number;
  user_role: string;
  full_name: string;
  phone_number: string;
  flat_id: number;
  wing_name: string;
  flat_number: string;
  resident_type: string;
  is_committee_member: boolean;
  portfolio_title: string | null;
  role_id: number | null;
  role_name: string | null;
  role_code: string | null;
  is_admin_role: boolean;
  web_permissions: string[];
  mobile_permissions: string[];
}

interface CrossPlatformCommitteeRbacState {
  society_id: number;
  roles: SocietyRoleRecord[];
  committeeMembers: SocietyMemberRecord[];
  nonCommitteeMembers: SocietyMemberRecord[];
  nextRoleId: number;
  pendingSubmissions: Array<{
    submission_id: number;
    wing_name: string;
    flat_number: string;
    resident_name: string;
    invoice_number: string;
    billing_period_label: string;
    amount_paid_inr: number;
    payment_mode: string;
    transaction_reference: string;
    payment_date: string;
    approval_status: string;
  }>;
}

const WEB_PERMISSION_CATALOG: RoleCatalogItem[] = [
  { key: "dashboard", label: "Dashboard Overview", description: "Society overview metrics and KPI telemetry" },
  { key: "residents", label: "Wings, Flats & Residents", description: "Flat directory, resident profiles, CSV import, approvals" },
  { key: "gates", label: "Gates & Guards Setup", description: "Manage society gates and security guard accounts" },
  { key: "visitor_logs", label: "Visitor Entry Register", description: "View society-wide gate visitor entries and exits" },
  { key: "billing", label: "Maintenance & Income", description: "Society maintenance billing, invoices, and collections" },
  { key: "accounts_payable", label: "Expense & Accounting", description: "Vendors, expense vouchers, and AMC tracking" },
  { key: "reports", label: "Financial Reports", description: "Income, expense, and balance summary reports" },
  { key: "helpdesk", label: "Helpdesk & Complaints", description: "Manage resident tickets, SLAs, and assignments" },
  { key: "staff", label: "Daily Staff & Helpers", description: "Domestic help, staff attendance, and gate passes" },
  { key: "notices", label: "Digital Notice Board", description: "Publish and manage official society circulars" },
  { key: "advertisements", label: "Advertisements & Revenue", description: "Manage society sponsor ads and track ad earnings" },
  { key: "committee_roles", label: "Committee & Role Access", description: "Manage committee portfolios, roles, and user permissions" },
];

const MOBILE_PERMISSION_CATALOG: RoleCatalogItem[] = [
  { key: "society_overview", label: "Committee Overview", description: "View society-wide summary stats on the mobile app" },
  { key: "society_visitors", label: "Society Visitor Log", description: "View all society gate visitor logs on the mobile app" },
  { key: "society_notices", label: "Society Notice Board", description: "View and publish society notices from the mobile app" },
  { key: "helpdesk_manage", label: "Helpdesk Summary", description: "View society-wide helpdesk tickets on the mobile app" },
  { key: "maintenance_approvals", label: "Maintenance Payment Approvals", description: "Review, approve, or reject resident maintenance payment proofs from the mobile app" },
];

const ALL_WEB_KEYS = WEB_PERMISSION_CATALOG.map((item) => item.key);
const ALL_MOBILE_KEYS = MOBILE_PERMISSION_CATALOG.map((item) => item.key);

const TARGET_RESIDENT_PHONE = process.env.E2E_RESIDENT_PHONE || "9876500102";
const TARGET_RESIDENT_PASSWORD = process.env.E2E_RESIDENT_PASSWORD || "Pass@123";

function createInitialRbacState(): CrossPlatformCommitteeRbacState {
  return {
    society_id: 101,
    nextRoleId: 13,
    roles: [
      {
        role_id: 10,
        society_id: 101,
        role_name: "Admin",
        role_code: "ADMIN",
        description: "Full unrestricted society administrator access",
        is_admin_role: true,
        is_system_default: true,
        web_permissions: [...ALL_WEB_KEYS],
        mobile_permissions: [...ALL_MOBILE_KEYS],
      },
      {
        role_id: 11,
        society_id: 101,
        role_name: "Treasurer",
        role_code: "TREASURER",
        description: "Manages billing and approves resident maintenance proofs",
        is_admin_role: false,
        is_system_default: false,
        web_permissions: ["dashboard", "billing", "reports"],
        mobile_permissions: ["society_overview", "maintenance_approvals"],
      },
      {
        role_id: 12,
        society_id: 101,
        role_name: "Visitor Viewer",
        role_code: "VISITOR_VIEWER",
        description: "Read-only gate visitor log access",
        is_admin_role: false,
        is_system_default: false,
        web_permissions: ["visitor_logs"],
        mobile_permissions: ["society_visitors"],
      },
    ],
    committeeMembers: [
      {
        user_id: 501,
        user_role: "SOCIETY_ADMIN",
        full_name: "Ketanbhai Shah",
        phone_number: "9825000101",
        flat_id: 101,
        wing_name: "A",
        flat_number: "101",
        resident_type: "OWNER",
        is_committee_member: true,
        portfolio_title: "President",
        role_id: 10,
        role_name: "Admin",
        role_code: "ADMIN",
        is_admin_role: true,
        web_permissions: [...ALL_WEB_KEYS],
        mobile_permissions: [...ALL_MOBILE_KEYS],
      },
    ],
    nonCommitteeMembers: [
      {
        user_id: 602,
        user_role: "RESIDENT",
        full_name: "Neha Desai",
        phone_number: TARGET_RESIDENT_PHONE,
        flat_id: 102,
        wing_name: "A",
        flat_number: "102",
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
        user_id: 603,
        user_role: "RESIDENT",
        full_name: "Rohan Mehta",
        phone_number: "9876500103",
        flat_id: 103,
        wing_name: "B",
        flat_number: "201",
        resident_type: "TENANT",
        is_committee_member: false,
        portfolio_title: null,
        role_id: null,
        role_name: null,
        role_code: null,
        is_admin_role: false,
        web_permissions: [],
        mobile_permissions: [],
      },
    ],
    pendingSubmissions: [
      {
        submission_id: 9501,
        wing_name: "B",
        flat_number: "201",
        resident_name: "Rohan Mehta",
        invoice_number: "INV-2026-Q4-201",
        billing_period_label: "Q4 2026",
        amount_paid_inr: 7500,
        payment_mode: "UPI",
        transaction_reference: "UTRCP110001",
        payment_date: "2026-10-05",
        approval_status: "PENDING",
      },
    ],
  };
}

function buildEffectiveAccessProfile(
  state: CrossPlatformCommitteeRbacState,
  targetUserId: number
) {
  const committeeRecord = state.committeeMembers.find(
    (memberItem) => memberItem.user_id === targetUserId
  );
  if (!committeeRecord) {
    return {
      is_committee_member: false,
      is_admin_role: false,
      portfolio_title: null,
      role_id: null,
      role_name: null,
      role_code: null,
      web_permissions: [],
      mobile_permissions: [],
    };
  }
  const latestRole = state.roles.find(
    (roleItem) => roleItem.role_id === committeeRecord.role_id
  );
  const effectiveIsAdmin = latestRole
    ? latestRole.is_admin_role
    : committeeRecord.is_admin_role;
  const effectiveWebPermissions = effectiveIsAdmin
    ? [...ALL_WEB_KEYS]
    : [...(latestRole?.web_permissions || committeeRecord.web_permissions)];
  const effectiveMobilePermissions = effectiveIsAdmin
    ? [...ALL_MOBILE_KEYS]
    : [...(latestRole?.mobile_permissions || committeeRecord.mobile_permissions)];

  return {
    is_committee_member: true,
    is_admin_role: effectiveIsAdmin,
    portfolio_title: committeeRecord.portfolio_title,
    role_id: committeeRecord.role_id,
    role_name: latestRole?.role_name || committeeRecord.role_name,
    role_code: latestRole?.role_code || committeeRecord.role_code,
    web_permissions: effectiveWebPermissions,
    mobile_permissions: effectiveMobilePermissions,
  };
}

async function seedSocietyAdminSession(
  page: Page,
  overrides?: { user_role?: string; web_permissions?: string[] }
): Promise<void> {
  await page.addInitScript((sessionOverrides) => {
    window.localStorage.setItem("smart_nivas_auth_token", "cp11-admin-jwt-101");
    window.localStorage.setItem(
      "smart_nivas_user",
      JSON.stringify({
        user_id: 501,
        full_name: "Ketanbhai Shah",
        phone_number: "9825000101",
        user_role: sessionOverrides?.user_role ?? "SOCIETY_ADMIN",
        is_admin_role: sessionOverrides?.user_role ? false : true,
        society_id: 101,
        society_name: "Shaligram Prime RWA",
        web_permissions: sessionOverrides?.web_permissions ?? [
          "dashboard",
          "committee_roles",
          "billing",
        ],
      })
    );
  }, overrides);
}

async function setupCommitteeRbacSyncRoutes(
  page: Page,
  state: CrossPlatformCommitteeRbacState,
  options?: {
    overrideError?: { pathFragment: string; method?: string; status: number; message: string };
    assignDelayMs?: number;
  }
): Promise<void> {
  await page.route("**/api/admin/committee/**", async (route) => {
    const request = route.request();
    const requestUrl = request.url();
    const method = request.method();
    const authHeader = request.headers()["authorization"] || "";

    if (!authHeader.includes("Bearer ") || authHeader.endsWith("Bearer ")) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Authentication token required.",
        }),
      });
      return;
    }

    if (authHeader.includes("resident-no-rbac-jwt")) {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Society Admin permission 'committee_roles' required.",
        }),
      });
      return;
    }

    if (
      options?.overrideError &&
      requestUrl.includes(options.overrideError.pathFragment) &&
      (!options.overrideError.method || options.overrideError.method === method)
    ) {
      await route.fulfill({
        status: options.overrideError.status,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: options.overrideError.message,
        }),
      });
      return;
    }

    // GET /api/admin/committee/roles
    if (requestUrl.endsWith("/roles") && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            roles: state.roles,
            web_permission_catalog: WEB_PERMISSION_CATALOG,
            mobile_permission_catalog: MOBILE_PERMISSION_CATALOG,
            portfolio_suggestions: ["President", "Secretary", "Treasurer"],
          },
        }),
      });
      return;
    }

    // POST /api/admin/committee/roles
    if (requestUrl.endsWith("/roles") && method === "POST") {
      const payload = request.postDataJSON() as {
        role_name?: string;
        description?: string;
        is_admin_role?: boolean;
        web_permissions?: string[];
        mobile_permissions?: string[];
      } | null;
      const trimmedName = String(payload?.role_name || "").trim();
      if (trimmedName.length < 2) {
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
      const isAdminRole = Boolean(payload?.is_admin_role);
      const newRole: SocietyRoleRecord = {
        role_id: state.nextRoleId++,
        society_id: state.society_id,
        role_name: trimmedName,
        role_code: trimmedName.toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 35),
        description: String(payload?.description || "").trim(),
        is_admin_role: isAdminRole,
        is_system_default: false,
        web_permissions: isAdminRole
          ? [...ALL_WEB_KEYS]
          : (payload?.web_permissions || []).filter((key) => ALL_WEB_KEYS.includes(key)),
        mobile_permissions: isAdminRole
          ? [...ALL_MOBILE_KEYS]
          : (payload?.mobile_permissions || []).filter((key) => ALL_MOBILE_KEYS.includes(key)),
      };
      state.roles.push(newRole);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Role '${trimmedName}' created successfully.`,
          data: newRole,
        }),
      });
      return;
    }

    // PUT /api/admin/committee/roles/:role_id
    const roleIdMatch = requestUrl.match(/\/roles\/(\d+)$/);
    if (roleIdMatch && method === "PUT") {
      const targetRoleId = Number(roleIdMatch[1]);
      const existingRole = state.roles.find((role) => role.role_id === targetRoleId);
      if (!existingRole) {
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
      const payload = request.postDataJSON() as {
        role_name?: string;
        description?: string;
        is_admin_role?: boolean;
        web_permissions?: string[];
        mobile_permissions?: string[];
      } | null;
      const trimmedName = String(payload?.role_name || "").trim();
      if (trimmedName.length < 2) {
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
      const effectiveIsAdmin =
        existingRole.role_code === "ADMIN" ? true : Boolean(payload?.is_admin_role);
      existingRole.role_name = trimmedName;
      existingRole.description = String(payload?.description || "").trim();
      existingRole.is_admin_role = effectiveIsAdmin;
      existingRole.web_permissions = effectiveIsAdmin
        ? [...ALL_WEB_KEYS]
        : (payload?.web_permissions || []).filter((key) => ALL_WEB_KEYS.includes(key));
      existingRole.mobile_permissions = effectiveIsAdmin
        ? [...ALL_MOBILE_KEYS]
        : (payload?.mobile_permissions || []).filter((key) => ALL_MOBILE_KEYS.includes(key));

      // Propagate updated role permissions to assigned committee members
      for (const member of state.committeeMembers) {
        if (member.role_id === targetRoleId) {
          member.role_name = existingRole.role_name;
          member.is_admin_role = existingRole.is_admin_role;
          member.web_permissions = [...existingRole.web_permissions];
          member.mobile_permissions = [...existingRole.mobile_permissions];
        }
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Role '${trimmedName}' updated successfully.`,
        }),
      });
      return;
    }

    // DELETE /api/admin/committee/roles/:role_id
    if (roleIdMatch && method === "DELETE") {
      const targetRoleId = Number(roleIdMatch[1]);
      const roleIndex = state.roles.findIndex((role) => role.role_id === targetRoleId);
      if (roleIndex === -1) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Role not found." }),
        });
        return;
      }
      const roleToDelete = state.roles[roleIndex];
      if (roleToDelete.is_system_default) {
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
      const assignedCount = state.committeeMembers.filter(
        (member) => member.role_id === targetRoleId
      ).length;
      if (assignedCount > 0) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: `Cannot delete role while ${assignedCount} committee member(s) are assigned to it.`,
          }),
        });
        return;
      }
      state.roles.splice(roleIndex, 1);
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

    // GET /api/admin/committee/members
    if (requestUrl.endsWith("/members") && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            committee_members: state.committeeMembers,
            non_committee_members: state.nonCommitteeMembers,
            summary: {
              committee_count: state.committeeMembers.length,
              non_committee_count: state.nonCommitteeMembers.length,
              admin_count: state.committeeMembers.filter((m) => m.is_admin_role).length,
              total_members: state.committeeMembers.length + state.nonCommitteeMembers.length,
            },
          },
        }),
      });
      return;
    }

    // POST /api/admin/committee/members/assign
    if (requestUrl.endsWith("/members/assign") && method === "POST") {
      if (options?.assignDelayMs) {
        await new Promise((resolve) => setTimeout(resolve, options.assignDelayMs));
      }
      const payload = request.postDataJSON() as {
        user_id?: number;
        role_id?: number;
        portfolio_title?: string;
      } | null;
      const targetUserId = Number(payload?.user_id || 0);
      const targetRoleId = Number(payload?.role_id || 0);
      const trimmedPortfolio = String(payload?.portfolio_title || "").trim();

      if (!targetUserId || !targetRoleId || trimmedPortfolio.length < 2) {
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

      const selectedRole = state.roles.find((role) => role.role_id === targetRoleId);
      if (!selectedRole) {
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

      const existingCommitteeIndex = state.committeeMembers.findIndex(
        (member) => member.user_id === targetUserId
      );
      if (existingCommitteeIndex !== -1) {
        const existingMember = state.committeeMembers[existingCommitteeIndex];
        if (existingMember.is_admin_role && !selectedRole.is_admin_role) {
          const adminCount = state.committeeMembers.filter((m) => m.is_admin_role).length;
          if (adminCount <= 1) {
            await route.fulfill({
              status: 400,
              contentType: "application/json",
              body: JSON.stringify({
                success: false,
                message:
                  "Assign another member as Admin before changing the last Admin's role.",
              }),
            });
            return;
          }
        }
        existingMember.portfolio_title = trimmedPortfolio;
        existingMember.role_id = selectedRole.role_id;
        existingMember.role_name = selectedRole.role_name;
        existingMember.role_code = selectedRole.role_code;
        existingMember.is_admin_role = selectedRole.is_admin_role;
        existingMember.web_permissions = [...selectedRole.web_permissions];
        existingMember.mobile_permissions = [...selectedRole.mobile_permissions];
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: `${existingMember.full_name} assigned as ${trimmedPortfolio} (${selectedRole.role_name}).`,
          }),
        });
        return;
      }

      const nonCommitteeIndex = state.nonCommitteeMembers.findIndex(
        (member) => member.user_id === targetUserId
      );
      if (nonCommitteeIndex === -1) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Resident member not found or is inactive in this society.",
          }),
        });
        return;
      }

      const [promotedMember] = state.nonCommitteeMembers.splice(nonCommitteeIndex, 1);
      promotedMember.is_committee_member = true;
      promotedMember.portfolio_title = trimmedPortfolio;
      promotedMember.role_id = selectedRole.role_id;
      promotedMember.role_name = selectedRole.role_name;
      promotedMember.role_code = selectedRole.role_code;
      promotedMember.is_admin_role = selectedRole.is_admin_role;
      promotedMember.web_permissions = [...selectedRole.web_permissions];
      promotedMember.mobile_permissions = [...selectedRole.mobile_permissions];
      state.committeeMembers.push(promotedMember);

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `${promotedMember.full_name} assigned as ${trimmedPortfolio} (${selectedRole.role_name}).`,
        }),
      });
      return;
    }

    // POST /api/admin/committee/members/remove
    if (requestUrl.endsWith("/members/remove") && method === "POST") {
      const payload = request.postDataJSON() as { user_id?: number } | null;
      const targetUserId = Number(payload?.user_id || 0);
      if (!targetUserId) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "user_id is required." }),
        });
        return;
      }

      const memberIndex = state.committeeMembers.findIndex(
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

      const targetMember = state.committeeMembers[memberIndex];
      if (targetMember.is_admin_role) {
        const adminCount = state.committeeMembers.filter((m) => m.is_admin_role).length;
        if (adminCount <= 1) {
          await route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: "Assign another member as Admin before removing the last Admin.",
            }),
          });
          return;
        }
      }

      const [demotedMember] = state.committeeMembers.splice(memberIndex, 1);
      demotedMember.is_committee_member = false;
      demotedMember.portfolio_title = null;
      demotedMember.role_id = null;
      demotedMember.role_name = null;
      demotedMember.role_code = null;
      demotedMember.is_admin_role = false;
      demotedMember.web_permissions = [];
      demotedMember.mobile_permissions = [];
      state.nonCommitteeMembers.push(demotedMember);

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Member removed from committee and reverted to basic member access.",
        }),
      });
      return;
    }

    await route.continue();
  });

  // Mobile M-10 / M-13 endpoints for cross-platform contract sync
  await page.route("**/api/member/access-profile", async (route) => {
    const userIdHeader = route.request().headers()["x-test-user-id"] || "602";
    const profile = buildEffectiveAccessProfile(state, Number(userIdHeader));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: profile }),
    });
  });

  await page.route("**/api/member/committee/payment-submissions*", async (route) => {
    const userIdHeader = route.request().headers()["x-test-user-id"] || "602";
    const profile = buildEffectiveAccessProfile(state, Number(userIdHeader));
    const hasApprovalAccess =
      profile.is_committee_member &&
      (profile.is_admin_role ||
        profile.mobile_permissions.includes("maintenance_approvals"));
    if (!hasApprovalAccess) {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Mobile permission 'maintenance_approvals' required.",
        }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: state.pendingSubmissions }),
    });
  });
}

test.describe("CP-11: Committee RBAC Sync (W-25, W-26 <-> Mobile M-10, M-13)", () => {
  test.describe("Round-Trip Cross-Platform Journey (Playwright -> Maestro)", () => {
    test("Admin grants Treasurer role with maintenance_approvals on W-25/W-26 -> Mobile M-13 appears -> Admin revokes -> Mobile M-13 hides", async ({
      page,
      runMaestro,
    }) => {
      const state = createInitialRbacState();
      await seedSocietyAdminSession(page);
      await setupCommitteeRbacSyncRoutes(page, state);

      // 1. Grant Treasurer role (with maintenance_approvals) to Resident 602 on W-25
      await page.goto("/Society/Admin/committee", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("committee-members-table")).toBeVisible();

      await page.getByTestId("committee-create-portfolio-btn").click();
      await expect(page.getByTestId("committee-portfolio-modal")).toBeVisible();
      await page.getByTestId("committee-portfolio-name-input").fill("Joint Treasurer");
      await page.getByTestId("committee-portfolio-submit-btn").click();
      await expect(page.getByTestId("committee-feedback-banner")).toContainText("Joint Treasurer");

      await page.getByTestId("committee-add-member-btn").click();
      await expect(page.getByTestId("committee-assign-modal")).toBeVisible();
      await page.getByTestId("committee-assign-member-search-input").fill("Neha Desai");
      await page.getByTestId("committee-assign-member-select").selectOption("602");
      await page.getByTestId("committee-assign-portfolio-select").selectOption("Joint Treasurer");
      await page.getByTestId("committee-assign-role-select").selectOption("11");
      await page.getByTestId("committee-assign-submit-btn").click();

      await expect(page.getByTestId("committee-member-row-602")).toContainText("Treasurer");
      await expect(page.getByTestId("committee-member-row-602")).toContainText("Maintenance Payment Approvals");

      // 2. Verify granted state on Mobile via Maestro
      runMaestro("tests/e2e-cross-platform/flows/cp11_committee_rbac_verify_granted_e2e.yaml", {
        E2E_RESIDENT_PHONE: TARGET_RESIDENT_PHONE,
        E2E_RESIDENT_PASSWORD: TARGET_RESIDENT_PASSWORD,
      });

      // 3. Revoke resident from committee on W-25
      await page.getByTestId("committee-remove-member-602").click();
      await expect(page.getByTestId("committee-feedback-banner")).toContainText(
        "reverted to basic member access"
      );
      await expect(page.getByTestId("committee-member-row-602")).toHaveCount(0);

      // 4. Verify revoked state on Mobile via Maestro
      runMaestro("tests/e2e-cross-platform/flows/cp11_committee_rbac_verify_revoked_e2e.yaml", {
        E2E_RESIDENT_PHONE: TARGET_RESIDENT_PHONE,
        E2E_RESIDENT_PASSWORD: TARGET_RESIDENT_PASSWORD,
      });
    });

    test("API sync: Assigning role grants /api/member/access-profile & M-13 submissions; revoking permission checkbox on W-26 returns 403", async ({
      page,
    }) => {
      const state = createInitialRbacState();
      await seedSocietyAdminSession(page);
      await setupCommitteeRbacSyncRoutes(page, state);

      // Step A: Resident 602 initially lacks committee access
      await page.goto("/Society/Admin/roles-access", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("roles-page")).toBeVisible();

      const beforeGrant = await page.evaluate(async () => {
        const profileRes = await fetch("/api/member/access-profile", {
          headers: { "x-test-user-id": "602" },
        });
        const approvalsRes = await fetch(
          "/api/member/committee/payment-submissions?status=PENDING",
          { headers: { "x-test-user-id": "602" } }
        );
        return {
          profile: (await profileRes.json()).data,
          approvalsStatus: approvalsRes.status,
        };
      });
      expect(beforeGrant.profile.is_committee_member).toBe(false);
      expect(beforeGrant.profile.mobile_permissions).toEqual([]);
      expect(beforeGrant.approvalsStatus).toBe(403);

      // Step B: Create custom role on W-26 with ONLY maintenance_approvals mobile permission
      await page.getByTestId("role-create-btn").click();
      await expect(page.getByTestId("role-form-modal")).toBeVisible();
      await page.getByTestId("role-name-input").fill("Finance Reviewer");
      await page.getByTestId("role-description-input").fill("Approves maintenance proofs on mobile");
      await page.getByTestId("role-mobile-perm-maintenance_approvals").check();
      await page.getByTestId("role-modal-submit-btn").click();
      await expect(page.getByTestId("role-card-13")).toContainText("Finance Reviewer");

      // Step C: Assign Resident 602 to Finance Reviewer on W-25 & persist across reload
      await page.goto("/Society/Admin/committee", { waitUntil: "domcontentloaded" });
      await page.getByTestId("committee-create-portfolio-btn").click();
      await page.getByTestId("committee-portfolio-name-input").fill("Audit Lead");
      await page.getByTestId("committee-portfolio-submit-btn").click();

      await page.getByTestId("committee-add-member-btn").click();
      await page.getByTestId("committee-assign-member-select").selectOption("602");
      await page.getByTestId("committee-assign-portfolio-select").selectOption("Audit Lead");
      await page.getByTestId("committee-assign-role-select").selectOption("13");
      await page.getByTestId("committee-assign-submit-btn").click();
      await expect(page.getByTestId("committee-member-row-602")).toBeVisible();

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("committee-member-row-602")).toContainText("Finance Reviewer");

      const afterGrant = await page.evaluate(async () => {
        const profileRes = await fetch("/api/member/access-profile", {
          headers: { "x-test-user-id": "602" },
        });
        const approvalsRes = await fetch(
          "/api/member/committee/payment-submissions?status=PENDING",
          { headers: { "x-test-user-id": "602" } }
        );
        return {
          profile: (await profileRes.json()).data,
          approvalsStatus: approvalsRes.status,
          approvalsCount: ((await approvalsRes.json()).data || []).length,
        };
      });
      expect(afterGrant.profile.is_committee_member).toBe(true);
      expect(afterGrant.profile.mobile_permissions).toContain("maintenance_approvals");
      expect(afterGrant.approvalsStatus).toBe(200);
      expect(afterGrant.approvalsCount).toBe(1);

      // Step D: Edit role on W-26 to UNCHECK maintenance_approvals -> M-13 must immediately return 403
      await page.goto("/Society/Admin/roles-access", { waitUntil: "domcontentloaded" });
      await page.getByTestId("role-edit-btn-13").click();
      await expect(page.getByTestId("role-form-modal")).toBeVisible();
      await page.getByTestId("role-mobile-perm-maintenance_approvals").uncheck();
      await page.getByTestId("role-modal-submit-btn").click();
      await expect(page.getByTestId("role-feedback-banner")).toContainText("updated successfully");

      const afterRevokePerm = await page.evaluate(async () => {
        const profileRes = await fetch("/api/member/access-profile", {
          headers: { "x-test-user-id": "602" },
        });
        const approvalsRes = await fetch(
          "/api/member/committee/payment-submissions?status=PENDING",
          { headers: { "x-test-user-id": "602" } }
        );
        return {
          profile: (await profileRes.json()).data,
          approvalsStatus: approvalsRes.status,
        };
      });
      expect(afterRevokePerm.profile.mobile_permissions).not.toContain("maintenance_approvals");
      expect(afterRevokePerm.approvalsStatus).toBe(403);
    });
  });

  test.describe("Parameterized Field Validations (W-26 Roles & W-25 Committee Forms)", () => {
    const roleValidationCases = [
      {
        caseName: "empty/whitespace role name returns 400",
        roleName: "   ",
        expectedStatus: 400,
        expectedMessage: "Role name must be at least 2 characters.",
      },
      {
        caseName: "role name min-1 boundary (1 char) returns 400",
        roleName: "A",
        expectedStatus: 400,
        expectedMessage: "Role name must be at least 2 characters.",
      },
      {
        caseName: "role name with special chars only sanitizes and succeeds",
        roleName: "@@@###",
        expectedStatus: 201,
        expectedMessage: "created successfully",
      },
      {
        caseName: "role name with leading/trailing spaces is trimmed and accepted",
        roleName: "  Accounts Checker  ",
        expectedStatus: 201,
        expectedMessage: "Accounts Checker",
      },
    ];

    for (const testCase of roleValidationCases) {
      test(`role API validation: ${testCase.caseName}`, async ({ page }) => {
        const state = createInitialRbacState();
        await seedSocietyAdminSession(page);
        await setupCommitteeRbacSyncRoutes(page, state);
        await page.goto("/Society/Admin/roles-access", { waitUntil: "domcontentloaded" });

        const result = await page.evaluate(async (nameValue) => {
          const response = await fetch("/api/admin/committee/roles", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${localStorage.getItem("smart_nivas_auth_token")}`,
            },
            body: JSON.stringify({
              role_name: nameValue,
              description: "Validation test role",
              is_admin_role: false,
              web_permissions: ["billing"],
              mobile_permissions: ["maintenance_approvals"],
            }),
          });
          return { status: response.status, body: await response.json() };
        }, testCase.roleName);

        expect(result.status).toBe(testCase.expectedStatus);
        expect(String(result.body.message)).toContain(testCase.expectedMessage);
      });
    }

    const assignValidationCases = [
      {
        caseName: "missing user_id returns 400",
        payload: { role_id: 11, portfolio_title: "Treasurer" },
        expectedStatus: 400,
      },
      {
        caseName: "missing role_id returns 400",
        payload: { user_id: 602, portfolio_title: "Treasurer" },
        expectedStatus: 400,
      },
      {
        caseName: "portfolio title min-1 boundary (1 char) returns 400",
        payload: { user_id: 602, role_id: 11, portfolio_title: "X" },
        expectedStatus: 400,
      },
      {
        caseName: "unknown resident user_id returns 404",
        payload: { user_id: 99999, role_id: 11, portfolio_title: "Treasurer" },
        expectedStatus: 404,
      },
    ];

    for (const testCase of assignValidationCases) {
      test(`committee assign validation: ${testCase.caseName}`, async ({ page }) => {
        const state = createInitialRbacState();
        await seedSocietyAdminSession(page);
        await setupCommitteeRbacSyncRoutes(page, state);
        await page.goto("/Society/Admin/committee", { waitUntil: "domcontentloaded" });

        const result = await page.evaluate(async (bodyPayload) => {
          const response = await fetch("/api/admin/committee/members/assign", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${localStorage.getItem("smart_nivas_auth_token")}`,
            },
            body: JSON.stringify(bodyPayload),
          });
          return { status: response.status, body: await response.json() };
        }, testCase.payload);

        expect(result.status).toBe(testCase.expectedStatus);
      });
    }
  });

  test.describe("Controls, Modals, Full CRUD & Double-Click Prevention", () => {
    test("W-25 search filters committee members, portfolio modal cancels, and assign button disables while saving", async ({
      page,
    }) => {
      const state = createInitialRbacState();
      await seedSocietyAdminSession(page);
      await setupCommitteeRbacSyncRoutes(page, state, { assignDelayMs: 600 });

      await page.goto("/Society/Admin/committee", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("committee-member-row-501")).toBeVisible();

      // Search non-matching query shows empty message
      await page.getByTestId("committee-search-input").fill("NonExistentMember");
      await expect(page.getByTestId("committee-member-row-501")).toHaveCount(0);
      await page.getByTestId("committee-search-input").fill("");
      await expect(page.getByTestId("committee-member-row-501")).toBeVisible();

      // Portfolio modal open & cancel
      await page.getByTestId("committee-create-portfolio-btn").click();
      await expect(page.getByTestId("committee-portfolio-modal")).toBeVisible();
      await page.getByTestId("committee-portfolio-cancel-btn").click();
      await expect(page.getByTestId("committee-portfolio-modal")).toHaveCount(0);

      // Add portfolio & assign with submit disabled during in-flight request
      await page.getByTestId("committee-create-portfolio-btn").click();
      await page.getByTestId("committee-portfolio-name-input").fill("Deputy Treasurer");
      await page.getByTestId("committee-portfolio-submit-btn").click();

      await page.getByTestId("committee-add-member-btn").click();
      await page.getByTestId("committee-assign-member-select").selectOption("603");
      await page.getByTestId("committee-assign-portfolio-select").selectOption("Deputy Treasurer");
      await page.getByTestId("committee-assign-role-select").selectOption("11");
      const submitButton = page.getByTestId("committee-assign-submit-btn");
      await submitButton.click();
      await expect(submitButton).toBeDisabled();
      await expect(page.getByTestId("committee-member-row-603")).toBeVisible();
    });

    test("W-25 protects last Admin from being removed or downgraded to non-Admin role", async ({
      page,
    }) => {
      const state = createInitialRbacState();
      await seedSocietyAdminSession(page);
      await setupCommitteeRbacSyncRoutes(page, state);

      await page.goto("/Society/Admin/committee", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("committee-member-row-501")).toBeVisible();

      // Attempt remove last Admin
      await page.getByTestId("committee-remove-member-501").click();
      await expect(page.getByTestId("committee-feedback-banner")).toContainText(
        "Assign another member as Admin before removing the last Admin."
      );
      await page.getByTestId("committee-feedback-dismiss-btn").click();

      // Attempt downgrade last Admin to Treasurer
      await page.getByTestId("committee-edit-member-501").click();
      await page.getByTestId("committee-assign-role-select").selectOption("11");
      await page.getByTestId("committee-assign-submit-btn").click();
      await expect(page.getByTestId("committee-feedback-banner")).toContainText(
        "Assign another member as Admin before changing the last Admin's role."
      );
    });

    test("W-26 full role CRUD: create -> reload -> edit -> delete unassigned custom role", async ({
      page,
    }) => {
      const state = createInitialRbacState();
      await seedSocietyAdminSession(page);
      await setupCommitteeRbacSyncRoutes(page, state);

      await page.goto("/Society/Admin/roles-access", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("roles-count-label")).toContainText("3");

      // Create
      await page.getByTestId("role-create-btn").click();
      await page.getByTestId("role-name-input").fill("Night Auditor");
      await page.getByTestId("role-mobile-perm-maintenance_approvals").check();
      await page.getByTestId("role-modal-submit-btn").click();
      await expect(page.getByTestId("role-card-13")).toBeVisible();

      // Reload persistence
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("role-card-13")).toContainText("Night Auditor");

      // Edit
      await page.getByTestId("role-edit-btn-13").click();
      await page.getByTestId("role-name-input").fill("Senior Night Auditor");
      await page.getByTestId("role-modal-submit-btn").click();
      await expect(page.getByTestId("role-card-13")).toContainText("Senior Night Auditor");

      // Delete
      await page.getByTestId("role-delete-btn-13").click();
      await expect(page.getByTestId("role-card-13")).toHaveCount(0);
      await expect(page.getByTestId("roles-count-label")).toContainText("3");
    });

    test("W-26 system default Admin role hides delete button and locks Full Admin checkbox", async ({
      page,
    }) => {
      const state = createInitialRbacState();
      await seedSocietyAdminSession(page);
      await setupCommitteeRbacSyncRoutes(page, state);

      await page.goto("/Society/Admin/roles-access", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("role-delete-btn-10")).toHaveCount(0);

      await page.getByTestId("role-edit-btn-10").click();
      await expect(page.getByTestId("role-is-admin-checkbox")).toBeDisabled();
      await page.getByTestId("role-modal-cancel-btn").click();
      await expect(page.getByTestId("role-form-modal")).toHaveCount(0);
    });
  });

  test.describe("Negative Paths, Error States & RBAC", () => {
    test("API returns 401 when Authorization token is missing", async ({ page }) => {
      const state = createInitialRbacState();
      await setupCommitteeRbacSyncRoutes(page, state);
      await page.goto("/", { waitUntil: "domcontentloaded" });

      const status = await page.evaluate(async () => {
        const res = await fetch("/api/admin/committee/roles");
        return res.status;
      });
      expect(status).toBe(401);
    });

    test("API returns 403 for resident token without committee_roles permission", async ({
      page,
    }) => {
      const state = createInitialRbacState();
      await setupCommitteeRbacSyncRoutes(page, state);
      await page.goto("/", { waitUntil: "domcontentloaded" });

      const status = await page.evaluate(async () => {
        const res = await fetch("/api/admin/committee/members", {
          headers: { Authorization: "Bearer resident-no-rbac-jwt" },
        });
        return res.status;
      });
      expect(status).toBe(403);
    });

    test("W-26 surfaces error banner on 500 failure when deleting role", async ({
      page,
    }) => {
      const state = createInitialRbacState();
      await seedSocietyAdminSession(page);
      await setupCommitteeRbacSyncRoutes(page, state, {
        overrideError: {
          pathFragment: "/roles/12",
          method: "DELETE",
          status: 500,
          message: "Database error while deleting role.",
        },
      });

      await page.goto("/Society/Admin/roles-access", { waitUntil: "domcontentloaded" });
      await page.getByTestId("role-delete-btn-12").click();
      await expect(page.getByTestId("role-feedback-banner")).toContainText(
        "Database error while deleting role."
      );
    });

    test("W-25 surfaces network error banner when committee API is offline", async ({
      page,
    }) => {
      await seedSocietyAdminSession(page);
      await page.route("**/api/admin/committee/**", async (route) => {
        await route.abort("failed");
      });

      await page.goto("/Society/Admin/committee", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("committee-feedback-banner")).toContainText(
        "Failed to load committee members and portfolios."
      );
    });
  });
});
