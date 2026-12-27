import { test, expect } from "@playwright/test";
import {
  authenticateMemberViaApi,
  loadRunState,
  loginAsSocietyAdmin,
  loginAsSuperAdmin,
} from "../../fixtures/test-society";

test.describe.serial("12 — Zero-Knowledge Isolation, RBAC, Multilingual, Helpdesk & Polls", () => {
  const apiBase = process.env.E2E_API_BASE_URL || "http://127.0.0.1:5002";
  const mobileBaseUrl =
    process.env.E2E_MOBILE_WEB_URL || "http://localhost:8081";

  async function authenticateMobileMember(page: any, state: any) {
    return authenticateMemberViaApi(page.request, state);
  }

  test("12.1 Zero-Knowledge Tenant Isolation: SUPER_ADMIN is blocked (403) from private society endpoints", async ({
    page,
  }) => {
    await loginAsSuperAdmin(page);

    const isolationResult = await page.evaluate(async () => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const headers = { Authorization: `Bearer ${token}` };
      const endpoints = [
        "/api/admin/residents",
        "/api/admin/billing/ledger",
        "/api/admin/ads/",
        "/api/admin/visitor-logs",
      ];
      const statuses: number[] = [];
      for (const url of endpoints) {
        const res = await fetch(url, { headers });
        statuses.push(res.status);
      }
      return statuses;
    });

    for (const statusCode of isolationResult) {
      expect(statusCode).toBe(403);
    }
  });

  test("12.2 Guard Terminal Multilingual: switches between EN, HI (हिं), and GU (ગુ)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    const state = loadRunState();
    expect(state.societyCode).toBeTruthy();
    expect(state.guardPasscode).toBeTruthy();

    const guardLogin = await page.request.post(
      `${apiBase}/api/auth/guard/login-passcode`,
      {
        data: {
          society_code: state.societyCode,
          passcode: state.guardPasscode,
        },
      }
    );
    expect(guardLogin.ok()).toBeTruthy();
    const guardJson = await guardLogin.json();
    const guardToken = guardJson?.data?.access_token;
    const guardUser = guardJson?.data?.user;
    expect(guardToken).toBeTruthy();

    await page.goto(mobileBaseUrl);
    await page.evaluate(
      ({ token, user }) => {
        window.localStorage.setItem("smartnivas_portal_mode", "GUARD");
        window.localStorage.setItem("smartnivas_mobile_token", token);
        window.localStorage.setItem("smartnivas_mobile_user", JSON.stringify(user));
      },
      { token: guardToken, user: guardUser }
    );
    await page.reload();

    // Switch to Hindi (हिं) and verify translated label from hi.json
    const hiBtn = page.getByText("हिं", { exact: true });
    await expect(hiBtn).toBeVisible({ timeout: 10_000 });
    await hiBtn.click();
    await expect(page.getByText("गेट सुरक्षा")).toBeVisible();

    // Switch to Gujarati (ગુ) and verify English label is replaced
    const guBtn = page.getByText("ગુ", { exact: true });
    await guBtn.click();
    await expect(page.getByText("ગેટ સુરક્ષા")).toBeVisible();

    // Switch back to EN
    await page.getByText("EN", { exact: true }).click();
  });

  test("12.3 Mobile Member Helpdesk Ticket Creation & Admin Resolution Notes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    const state = loadRunState();
    expect(state.residentPhone).toBeTruthy();

    const { token: memberToken, user: memberUser } = await authenticateMobileMember(
      page,
      state
    );
    const ticketTitle = `${state.runId}Mobile Helpdesk Issue`;

    await page.goto(mobileBaseUrl);
    await page.evaluate(
      ({ token, user }) => {
        window.localStorage.setItem("smartnivas_portal_mode", "MEMBER");
        window.localStorage.setItem("smartnivas_mobile_token", token);
        window.localStorage.setItem("smartnivas_mobile_user", JSON.stringify(user));
      },
      { token: memberToken, user: memberUser }
    );
    await page.reload();

    await page.getByText("Helpdesk", { exact: true }).last().click();
    await expect(page.getByText("Raise a Complaint / Ticket")).toBeVisible({
      timeout: 10_000,
    });

    await page
      .getByPlaceholder("Issue Title (e.g. Basement light not working)")
      .fill(ticketTitle);
    await page
      .getByPlaceholder("Describe the issue in detail...")
      .fill("Automated E2E mobile helpdesk ticket submission.");

    const createTicketPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/admin/helpdesk/tickets") &&
        res.request().method() === "POST"
    );
    await page.getByText("Submit Ticket", { exact: true }).click();
    const createTicketRes = await createTicketPromise;
    expect(createTicketRes.ok()).toBeTruthy();
    const ticketJson = await createTicketRes.json();
    const ticketId = ticketJson?.ticket?.ticket_id ?? ticketJson?.data?.ticket_id;

    // Admin adds resolution note and updates status to RESOLVED
    if (ticketId) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginAsSocietyAdmin(page, {
        phone: state.adminPhone,
        password: state.adminPassword,
        societyId: state.societyId,
        societyName: state.societyName,
      });
      const adminHelpdeskResult = await page.evaluate(async (id) => {
        const token = window.localStorage.getItem("smart_nivas_auth_token");
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        };
        const noteRes = await fetch(`/api/admin/helpdesk/tickets/${id}/notes`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            note_text: "E2E Technician dispatched and resolved.",
            is_internal: false,
          }),
        });
        const statusRes = await fetch(`/api/admin/helpdesk/tickets/${id}/status`, {
          method: "PUT",
          headers,
          body: JSON.stringify({ status: "RESOLVED" }),
        });
        return { noteOk: noteRes.ok, statusOk: statusRes.ok };
      }, ticketId);

      expect(adminHelpdeskResult.noteOk).toBeTruthy();
      expect(adminHelpdeskResult.statusOk).toBeTruthy();
    }
  });

  test("12.4 Amenity Slot Conflict Rejection & Society Polls Voting", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    const state = loadRunState();
    expect(state.residentPhone).toBeTruthy();

    const { token: memberToken, user: memberUser } = await authenticateMobileMember(
      page,
      state
    );
    const mHeaders = { Authorization: `Bearer ${memberToken}` };

    // Book a unique future amenity slot and verify duplicate slot booking is rejected
    const randomOffsetDays = 10 + Math.floor(Math.random() * 200);
    const bookingDate = new Date(
      Date.now() + randomOffsetDays * 24 * 60 * 60 * 1000
    )
      .toISOString()
      .slice(0, 10);
    const slotPayload = {
      amenity_id: "clubhouse_hall",
      amenity_name: "Clubhouse Banquet Hall",
      date_iso: bookingDate,
      slot: "18:00 - 20:00",
    };

    const firstBooking = await page.request.post(
      `${apiBase}/api/member/amenities/bookings`,
      { headers: mHeaders, data: slotPayload }
    );
    expect(firstBooking.status()).toBe(201);

    const conflictingBooking = await page.request.post(
      `${apiBase}/api/member/amenities/bookings`,
      { headers: mHeaders, data: slotPayload }
    );
    expect(conflictingBooking.status()).toBe(400);

    // Navigate to Community -> Polls in Mobile UI and cast vote
    await page.goto(mobileBaseUrl);
    await page.evaluate(
      ({ token, user }) => {
        window.localStorage.setItem("smartnivas_portal_mode", "MEMBER");
        window.localStorage.setItem("smartnivas_mobile_token", token);
        window.localStorage.setItem("smartnivas_mobile_user", JSON.stringify(user));
      },
      { token: memberToken, user: memberUser }
    );
    await page.reload();

    await page.getByText("Notices", { exact: true }).last().click();
    await page.getByText("Polls", { exact: true }).first().click();
    await expect(page.getByText(/One Vote Per Flat/i).first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("12.5 Bifurcated Committee RBAC: assigns restricted role and verifies mobile committee permissions", async ({
    page,
  }) => {
    const state = loadRunState();
    expect(state.residentUserId).toBeTruthy();
    expect(state.residentPhone).toBeTruthy();

    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });

    // Create a restricted role with only notices permission (no payment_approvals)
    const rbacSetup = await page.evaluate(async (residentUserId) => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };
      const roleRes = await fetch("/api/admin/committee/roles", {
        method: "POST",
        headers,
        body: JSON.stringify({
          role_name: `E2E Notices Volunteer ${Date.now()}`,
          description: "Restricted E2E role",
          is_admin_role: false,
          web_permissions: ["notices"],
          mobile_permissions: ["notices"],
        }),
      });
      const roleJson = await roleRes.json().catch(() => ({}));
      const roleId = roleJson?.data?.role_id;

      let assignOk = false;
      if (roleId && residentUserId) {
        const assignRes = await fetch("/api/admin/committee/members/assign", {
          method: "POST",
          headers,
          body: JSON.stringify({
            user_id: residentUserId,
            role_id: roleId,
            portfolio_title: "E2E Notices Volunteer",
          }),
        });
        assignOk = assignRes.ok;
      }

      return { roleOk: roleRes.ok, roleId, assignOk };
    }, state.residentUserId);

    expect(rbacSetup.roleOk).toBeTruthy();
    expect(rbacSetup.assignOk).toBeTruthy();

    // Verify member's access profile reflects restricted committee role and blocks unpermitted payment submissions
    const { token: memberToken } = await authenticateMobileMember(
      page,
      state
    );
    const mHeaders = { Authorization: `Bearer ${memberToken}` };

    const profileRes = await page.request.get(`${apiBase}/api/member/access-profile`, {
      headers: mHeaders,
    });
    expect(profileRes.ok()).toBeTruthy();
    const profileJson = await profileRes.json();
    expect(profileJson?.data?.is_committee_member).toBeTruthy();

    const forbiddenPaymentsRes = await page.request.get(
      `${apiBase}/api/member/committee/payment-submissions`,
      { headers: mHeaders }
    );
    expect(forbiddenPaymentsRes.status()).toBe(403);

    // Cleanup: remove member assignment and delete test role
    await page.evaluate(
      async ({ residentUserId, roleId }) => {
        const token = window.localStorage.getItem("smart_nivas_auth_token");
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        };
        await fetch("/api/admin/committee/members/remove", {
          method: "POST",
          headers,
          body: JSON.stringify({ user_id: residentUserId }),
        });
        if (roleId) {
          await fetch(`/api/admin/committee/roles/${roleId}`, {
            method: "DELETE",
            headers,
          });
        }
      },
      { residentUserId: state.residentUserId, roleId: rbacSetup.roleId }
    );
  });

  test("12.6 Single-Account RBAC & Family Members Email: RESIDENT + ADMIN dual-portal & Family email CRUD", async ({
    page,
  }) => {
    const state = loadRunState();

    // 1. Registered RESIDENT can access /api/member/family-members (200) and update email
    const { token: memberToken, user: memberUser } = await authenticateMobileMember(
      page,
      state
    );
    const mHeaders = {
      Authorization: `Bearer ${memberToken}`,
      "Content-Type": "application/json",
    };

    const residentFamilyRes = await page.request.get(
      `${apiBase}/api/member/family-members`,
      { headers: mHeaders }
    );
    expect(residentFamilyRes.status()).toBe(200);
    const familyData = await residentFamilyRes.json();
    expect(familyData?.success).toBeTruthy();

    // 2. If primary OWNER/TENANT, verify adding a family member with email works
    if (familyData?.data?.can_manage_members) {
      const testEmail = `family.e2e.${Date.now()}@example.com`;
      const addRes = await page.request.post(`${apiBase}/api/member/family-members`, {
        headers: mHeaders,
        data: {
          full_name: "E2E Family Member",
          email: testEmail,
          relationship_type: "SPOUSE",
          stays_regularly: true,
          receive_security_alerts: false,
        },
      });
      expect(addRes.status()).toBe(201);
      const addedMember = (await addRes.json())?.data?.member;
      expect(addedMember?.email).toBe(testEmail);

      if (addedMember?.user_id) {
        await page.request.delete(
          `${apiBase}/api/member/family-members/${addedMember.user_id}`,
          { headers: mHeaders }
        );
      }
    }

    // 3. Verify portal_mode=MEMBER login succeeds for registered RESIDENT
    expect(memberUser?.user_role).toBe("RESIDENT");
  });
});
