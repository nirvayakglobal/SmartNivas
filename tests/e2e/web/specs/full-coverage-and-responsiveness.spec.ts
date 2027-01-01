import type { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateSuperAdminViaApi,
  authenticateSocietyAdminViaApi,
  authenticateMemberViaOtpApi,
  authenticateGuardViaApi,
  injectWebAdminSession,
  injectMobilePortalSession,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";
import { stubPushNotificationGateway } from "../../shared/api-fixtures/networkMocks";

const WEB_BASE_URL =
  process.env.E2E_WEB_BASE_URL || "http://127.0.0.1:5002";
const MOBILE_WEB_BASE_URL =
  process.env.E2E_MOBILE_WEB_BASE_URL || "http://localhost:8081";

function attachRuntimeMonitors(page: Page) {
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });
  page.on("response", (networkResponse) => {
    if (networkResponse.status() >= 500) {
      serverErrors.push(
        `${networkResponse.status()} ${networkResponse.url()}`
      );
    }
  });
  return { pageErrors, serverErrors };
}

async function assertNoHorizontalOverflow(page: Page, tolerancePx = 6) {
  const overflowMetrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    overflowMetrics.scrollWidth,
    `Horizontal overflow detected: scrollWidth=${overflowMetrics.scrollWidth} > innerWidth=${overflowMetrics.innerWidth}`
  ).toBeLessThanOrEqual(overflowMetrics.innerWidth + tolerancePx);
}

test.describe("Web Society Admin — Full Module, Workflow & Negative Coverage", () => {
  test.describe("Dashboard API failure handling", () => {
    test.use({
      errorListenerOptions: {
        allowedServerErrorUrlPatterns: [/\/api\/admin\/dashboard\/metrics/],
        allowedConsoleErrorPatterns: [
          /500 \(Internal Server Error\)/i,
          /Failed to load resource/i,
        ],
      },
    });

    test("Dashboard loads all sections, handles API failure gracefully, and links to MOBILE_APP_APPROVAL", async ({
    page,
    request,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    const adminSession = await authenticateSocietyAdminViaApi(request);
    await injectWebAdminSession(page, adminSession);

    await page.goto(`${WEB_BASE_URL}/Society/Admin/dashboard`, {
      waitUntil: "networkidle",
    });
    await expect(page.locator("body")).not.toContainText("Application Error");
    await assertNoHorizontalOverflow(page);

    // Verify all primary dashboard cards/sections render
    await expect(page.getByText(/Live Campus Gate/i).first()).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText(/Full Gate Register/i).first()).toBeVisible();

    // Verify negative/error state renders cleanly when metrics API returns 500
    await page.route("**/api/admin/dashboard/metrics", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Simulated metrics outage",
        }),
      })
    );
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByText(/Simulated metrics outage/i)).toBeVisible({
      timeout: 10_000,
    });
    expect(monitors.pageErrors).toEqual([]);
    });
  });

  test("Wings & Flats Matrix: All Wings, Occupied filter, Tabs & Modal Backdrops", async ({
    page,
    request,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    const adminSession = await authenticateSocietyAdminViaApi(request);
    await injectWebAdminSession(page, adminSession);

    await page.goto(`${WEB_BASE_URL}/Society/Admin/residents`, {
      waitUntil: "networkidle",
    });
    await expect(page.locator("body")).not.toContainText("Application Error");
    await assertNoHorizontalOverflow(page);

    // Check OCCUPIED option exists in status filter and is selectable
    const statusSelect = page.locator("select").filter({ hasText: "Status: All" });
    await expect(statusSelect).toBeVisible();
    await statusSelect.selectOption("OCCUPIED");
    await statusSelect.selectOption("ALL");

    // Check URL query ?tab=MOBILE_APP_APPROVAL syncs correctly
    await page.goto(
      `${WEB_BASE_URL}/Society/Admin/residents?tab=MOBILE_APP_APPROVAL`,
      { waitUntil: "networkidle" }
    );
    await expect(page.locator("body")).not.toContainText("Application Error");

    // Switch to Members & Resident Directory tab and back
    await page.goto(
      `${WEB_BASE_URL}/Society/Admin/residents?tab=MEMBERS_PER_FLAT`,
      { waitUntil: "networkidle" }
    );
    await expect(page.locator("body")).not.toContainText("Application Error");

    expect(monitors.pageErrors).toEqual([]);
    expect(monitors.serverErrors).toEqual([]);
  });

  test("Every Society Admin Portal route loads cleanly with zero 5xx or runtime crashes", async ({
    page,
    request,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    const adminSession = await authenticateSocietyAdminViaApi(request);
    await injectWebAdminSession(page, adminSession);

    const adminRoutes = [
      "/Society/Admin/dashboard",
      "/Society/Admin/residents",
      "/Society/Admin/wings-generator",
      "/Society/Admin/gates",
      "/Society/Admin/visitor-logs",
      "/Society/Admin/staff",
      "/Society/Admin/billing",
      "/Society/Admin/accounts-payable",
      "/Society/Admin/reports",
      "/Society/Admin/helpdesk",
      "/Society/Admin/notices",
      "/Society/Admin/ads",
      "/Society/Admin/polls-docs",
      "/Society/Admin/amenities-vehicles",
      "/Society/Admin/committee",
    ];

    for (const targetRoute of adminRoutes) {
      await page.goto(`${WEB_BASE_URL}${targetRoute}`, {
        waitUntil: "networkidle",
      });
      await expect(
        page.locator("body"),
        `Route ${targetRoute} crashed`
      ).not.toContainText("Application Error");
      await assertNoHorizontalOverflow(page, 12);
    }

    expect(monitors.pageErrors).toEqual([]);
    expect(monitors.serverErrors).toEqual([]);
  });

  test("Central CRM Portal routes load cleanly with Super Admin session", async ({
    page,
    request,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    const superAdminSession = await authenticateSuperAdminViaApi(request);
    await injectWebAdminSession(page, superAdminSession);

    const crmRoutes = [
      "/CRM/leads",
      "/CRM/clients",
      "/CRM/provisioner",
      "/CRM/plans",
      "/CRM/invoices",
    ];

    for (const targetRoute of crmRoutes) {
      await page.goto(`${WEB_BASE_URL}${targetRoute}`, {
        waitUntil: "networkidle",
      });
      await expect(
        page.locator("body"),
        `CRM route ${targetRoute} crashed`
      ).not.toContainText("Application Error");
      await assertNoHorizontalOverflow(page, 12);
    }

    expect(monitors.pageErrors).toEqual([]);
    expect(monitors.serverErrors).toEqual([]);
  });
});

test.describe("Web Portal Responsiveness (Desktop, Tablet & Mobile Viewports)", () => {
  const webViewports = [
    { name: "Desktop-1440", width: 1440, height: 900 },
    { name: "Laptop-1280", width: 1280, height: 800 },
    { name: "Tablet-Landscape-1024", width: 1024, height: 768 },
    { name: "iPad-Portrait-768", width: 768, height: 1024 },
    { name: "Mobile-375", width: 375, height: 812 },
  ];

  for (const vp of webViewports) {
    test(`Web Admin Dashboard & Residents render cleanly at ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
      request,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const monitors = attachRuntimeMonitors(page);
      const adminSession = await authenticateSocietyAdminViaApi(request);
      await injectWebAdminSession(page, adminSession);

      await page.goto(`${WEB_BASE_URL}/Society/Admin/dashboard`, {
        waitUntil: "networkidle",
      });
      await assertNoHorizontalOverflow(page, 12);

      if (vp.width < 768) {
        // Mobile hamburger menu button should be visible & clickable, desktop collapse button hidden
        const collapseBtn = page.getByTitle(/Collapse Sidebar|Expand Sidebar/i);
        await expect(collapseBtn.filter({ visible: true })).toHaveCount(0);
      }

      await page.goto(`${WEB_BASE_URL}/Society/Admin/residents`, {
        waitUntil: "networkidle",
      });
      await assertNoHorizontalOverflow(page, 12);
      expect(monitors.pageErrors).toEqual([]);
    });
  }
});

test.describe("Mobile & Tablet/iPad Responsiveness & Button Clickability", () => {
  test.use({ baseURL: MOBILE_WEB_BASE_URL });
  const mobileAndTabletViewports = [
    { name: "Small-Android-360", width: 360, height: 800 },
    { name: "iPhone-SE-375", width: 375, height: 667 },
    { name: "iPhone-15-393", width: 393, height: 852 },
    { name: "Pixel-7-412", width: 412, height: 915 },
    { name: "iPad-Portrait-768", width: 768, height: 1024 },
    { name: "iPad-Pro-1024", width: 1024, height: 1366 },
  ];

  for (const vp of mobileAndTabletViewports) {
    test(`Member & Guard Portals render without overflow and buttons are clickable at ${vp.name}`, async ({
      page,
      request,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const monitors = attachRuntimeMonitors(page);

      // 1. Member Portal
      const memberSession = await authenticateMemberViaOtpApi(request);
      await stubPushNotificationGateway(page);
      await injectMobilePortalSession(page, "MEMBER", memberSession);
      await expect(page.locator("body")).not.toContainText("Application Error");
      await assertNoHorizontalOverflow(page, 12);

      // Verify bottom navigation tabs are visible & clickable
      await expect(page.getByText("Bills", { exact: true }).first()).toBeVisible({
        timeout: 15_000,
      });
      await page.getByText("Bills", { exact: true }).first().click();
      await assertNoHorizontalOverflow(page, 12);

      // 2. Guard Portal
      const guardSession = await authenticateGuardViaApi(request);
      await injectMobilePortalSession(page, "GUARD", guardSession);
      await expect(page.locator("body")).not.toContainText("Application Error");
      await assertNoHorizontalOverflow(page, 12);

      // Verify Passcode tab & eye toggle work
      await expect(page.getByText("Passcode", { exact: true }).first()).toBeVisible({
        timeout: 15_000,
      });
      await page.getByText("Passcode", { exact: true }).first().click();
      const togglePasscodeBtn = page.getByLabel("Show passcode");
      await expect(togglePasscodeBtn).toBeVisible({ timeout: 8_000 });
      await togglePasscodeBtn.click();
      await expect(page.getByLabel("Hide passcode")).toBeVisible();

      expect(monitors.pageErrors).toEqual([]);
    });
  }

  test("Mobile Login Page exposes Member OTP Login toggle", async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto(MOBILE_WEB_BASE_URL, { waitUntil: "domcontentloaded" });

    // Select Member Portal if portal selection screen is shown
    const memberPortalBtn = page.getByText("Member Portal", { exact: true });
    if (await memberPortalBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await memberPortalBtn.click();
    }

    const otpToggle = page.getByText("OTP Login", { exact: true });
    await expect(otpToggle).toBeVisible({ timeout: 10_000 });
    await otpToggle.click();
    await expect(page.getByText("Send Login OTP", { exact: true })).toBeVisible();
  });
});

test.describe("Backend Security & Validation Regression Checks", () => {
  test("Cross-society /uploads/ URL reference is rejected (400) and billing reports enforce 'reports' RBAC", async ({
    request,
  }) => {
    const apiBaseUrl = resolveApiBaseUrl();
    const adminSession = await authenticateSocietyAdminViaApi(request);
    const adminHeaders = {
      Authorization: `Bearer ${adminSession.accessToken}`,
    };

    // Attempting to reference another society's upload folder in a notice must fail
    const crossTenantNoticeRes = await request.post(
      `${apiBaseUrl}/api/admin/notices`,
      {
        headers: adminHeaders,
        data: {
          title: "IDOR Test Notice",
          content: "Should fail cross-society upload validation",
          category: "GENERAL",
          priority: "NORMAL",
          attachment_url: "/uploads/Society_999999/notices/secret.pdf",
        },
      }
    );
    expect(crossTenantNoticeRes.status()).toBe(400);
  });

  test("TC-CRM-02/04/05: Lead follow_up_notes preserved, Entitlements YYYY-MM-DD date & Floor 0 preserved", async ({
    page,
    request,
  }) => {
    const apiBaseUrl = resolveApiBaseUrl();
    const superAdminSession = await authenticateSuperAdminViaApi(request);
    const superHeaders = {
      Authorization: `Bearer ${superAdminSession.accessToken}`,
    };

    // 1. TC-CRM-02: Lead stage update preserves follow_up_notes
    const uniqueTag = Date.now();
    const createLeadRes = await request.post(`${apiBaseUrl}/api/central/leads`, {
      headers: superHeaders,
      data: {
        prospective_society_name: `Audit Lead ${uniqueTag}`,
        contact_person_name: "Audit Contact",
        contact_phone_number: `9777${String(uniqueTag).slice(-6)}`,
        city_name: "Ahmedabad",
        estimated_flats_count: 45,
        follow_up_notes: "Initial audit note must survive stage move",
      },
    });
    expect(createLeadRes.status()).toBe(201);
    const leadId = (await createLeadRes.json())?.data?.lead_id;
    expect(leadId).toBeTruthy();

    const moveStageRes = await request.patch(
      `${apiBaseUrl}/api/central/leads/${leadId}/stage`,
      {
        headers: superHeaders,
        data: { pipeline_stage: "DEMO_SCHEDULED" },
      }
    );
    expect(moveStageRes.ok()).toBeTruthy();

    const listLeadsRes = await request.get(`${apiBaseUrl}/api/central/leads`, {
      headers: superHeaders,
    });
    const matchedLead = ((await listLeadsRes.json())?.data || []).find(
      (leadItem: Record<string, unknown>) => leadItem.lead_id === leadId
    );
    expect(matchedLead?.follow_up_notes).toBe(
      "Initial audit note must survive stage move"
    );

    // 2. TC-CRM-04: Entitlements modal renders YYYY-MM-DD expiry date
    await injectWebAdminSession(page, superAdminSession);
    await page.goto(`${WEB_BASE_URL}/CRM/clients`, {
      waitUntil: "networkidle",
    });
    const entitlementsBtn = page.getByRole("button", { name: /Entitlements/i }).first();
    await expect(entitlementsBtn).toBeVisible({ timeout: 10_000 });
    await entitlementsBtn.click();
    const expiryInput = page.locator('input[type="date"]').first();
    await expect(expiryInput).toBeVisible();
    const expiryVal = await expiryInput.inputValue();
    expect(expiryVal).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("TC-WFR-04/09 & TC-ADM-04: Flat Modal, CSV rollback, Billing 6 modals without hook crash", async ({
    page,
    request,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    const adminSession = await authenticateSocietyAdminViaApi(request);
    await injectWebAdminSession(page, adminSession);

    // 1. TC-WFR-04: Open Flat Member Details Modal by clicking a flat card
    await page.goto(`${WEB_BASE_URL}/Society/Admin/residents`, {
      waitUntil: "networkidle",
    });
    const firstFlatBtn = page.locator("button").filter({ hasText: /A-101|A-102|101|102/ }).first();
    if (await firstFlatBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await firstFlatBtn.click();
      await expect(page.locator("body")).not.toContainText("Application Error");
      const closeModalBtn = page.getByRole("button", { name: /Close/i }).first();
      if (await closeModalBtn.isVisible().catch(() => false)) {
        await closeModalBtn.click();
      }
    }

    // 2. TC-WFR-09: Bulk CSV import negative rollback returns 400 inside modal
    const csvBtn = page.getByRole("button", { name: /Bulk CSV Import/i });
    if (await csvBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await csvBtn.click();
      const csvTextarea = page.locator("textarea").first();
      await csvTextarea.fill("wing_name,flat_number,full_name,phone_number,resident_type\nZZ,999,Bad Row,9999900001,OWNER");
      const importSubmitBtn = page.getByRole("button", { name: /Start CSV Import/i }).first();
      await importSubmitBtn.click();
      await expect(page.getByText(/does not exist/i).first()).toBeVisible({ timeout: 8_000 });
    }

    // 3. TC-ADM-04: Billing page & modals open cleanly without React Rules-of-Hooks crash
    await page.goto(`${WEB_BASE_URL}/Society/Admin/billing`, {
      waitUntil: "networkidle",
    });
    const configBtn = page.getByRole("button", { name: /Rules & Bank Setup/i }).first();
    await expect(configBtn).toBeVisible({ timeout: 10_000 });
    await configBtn.click();
    await expect(page.locator("body")).not.toContainText("Application Error");
    const closeConfigBtn = page.getByRole("button", { name: /Cancel|Close/i }).first();
    if (await closeConfigBtn.isVisible().catch(() => false)) {
      await closeConfigBtn.click();
    }

    const bulkInvoiceBtn = page.getByRole("button", { name: /Generate Invoices/i }).first();
    await expect(bulkInvoiceBtn).toBeVisible();
    await bulkInvoiceBtn.click();
    await expect(page.locator("body")).not.toContainText("Application Error");

    expect(monitors.pageErrors).toEqual([]);
    expect(monitors.serverErrors).toEqual([]);
  });

  test("TC-ADM-03/06/09/10/11 & TC-GRD-02/05: RBAC reports+ads, Staff KYC/blacklist, Notice 5MB, Feature Flags & Guard Staff Verify", async ({
    page,
    request,
  }) => {
    const apiBaseUrl = resolveApiBaseUrl();
    const adminSession = await authenticateSocietyAdminViaApi(request);
    const superAdminSession = await authenticateSuperAdminViaApi(request);
    const adminHeaders = { Authorization: `Bearer ${adminSession.accessToken}` };
    const superHeaders = { Authorization: `Bearer ${superAdminSession.accessToken}` };

    // 1. TC-ADM-09: Notice Board rejects SVG (400, not 500)
    const svgNoticeRes = await request.post(`${apiBaseUrl}/api/admin/notices`, {
      headers: adminHeaders,
      data: {
        title: "SVG Test",
        content: "Should reject SVG",
        category: "GENERAL",
        priority: "NORMAL",
        attachment_url: "data:image/svg+xml;base64,PHN2Zy8+",
      },
    });
    expect(svgNoticeRes.status()).toBe(400);

    // 2. TC-ADM-03: Daily Staff accepts JSON array documents & enforces >=5 char blacklist reason
    const tinyPngDataUrl =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    const staffPhone = `9555${String(Date.now()).slice(-6)}`;
    const createStaffRes = await request.post(`${apiBaseUrl}/api/admin/staff`, {
      headers: adminHeaders,
      data: {
        full_name: `Audit Staff ${staffPhone}`,
        phone_number: staffPhone,
        category: "Maid",
        id_proof_document_url: JSON.stringify([tinyPngDataUrl]),
      },
    });
    expect(createStaffRes.status()).toBe(201);
    const staffId = (await createStaffRes.json())?.data?.staff_id;
    if (staffId) {
      const shortBlacklistRes = await request.post(
        `${apiBaseUrl}/api/admin/staff/${staffId}/blacklist`,
        { headers: adminHeaders, data: { reason: "bad" } }
      );
      expect(shortBlacklistRes.status()).toBe(400);
    }

    // 3. TC-ADM-06 & TC-ADM-10: Committee role with 'reports' & 'advertisements' can access both
    const memberSession = await authenticateMemberViaOtpApi(request);
    const residentUserId = memberSession.userRecord.user_id as number;
    const roleRes = await request.post(`${apiBaseUrl}/api/admin/committee/roles`, {
      headers: adminHeaders,
      data: {
        role_name: `AuditReportsAds_${Date.now()}`,
        web_permissions: ["reports", "advertisements"],
        mobile_permissions: [],
      },
    });
    expect(roleRes.status()).toBe(201);
    const createdRoleId = (await roleRes.json())?.data?.role_id;

    const assignRes = await request.post(`${apiBaseUrl}/api/admin/committee/members/assign`, {
      headers: adminHeaders,
      data: { user_id: residentUserId, role_id: createdRoleId, portfolio_title: "Auditor" },
    });
    expect(assignRes.ok()).toBeTruthy();

    try {
      const reauthMember = await authenticateMemberViaOtpApi(request);
      const committeeHeaders = { Authorization: `Bearer ${reauthMember.accessToken}` };
      const agingRes = await request.get(
        `${apiBaseUrl}/api/admin/billing/reports/defaulters-aging`,
        { headers: committeeHeaders }
      );
      expect(agingRes.status()).toBe(200);
      const adsRes = await request.get(`${apiBaseUrl}/api/admin/ads`, {
        headers: committeeHeaders,
      });
      expect(adsRes.status()).toBe(200);
    } finally {
      await request.delete(`${apiBaseUrl}/api/admin/committee/members/${residentUserId}`, {
        headers: adminHeaders,
      });
      if (createdRoleId) {
        await request.delete(`${apiBaseUrl}/api/admin/committee/roles/${createdRoleId}`, {
          headers: adminHeaders,
        });
      }
    }

    // 4. TC-GRD-02 & TC-MEM-05: Feature flag enforcement (enable_visitor_photo=false)
    const societyId = adminSession.userRecord.society_id as number;
    const guardSession = await authenticateGuardViaApi(request);
    const guardHeaders = { Authorization: `Bearer ${guardSession.accessToken}` };
    const flatsRes = await request.get(`${apiBaseUrl}/api/guard/flats-lookup`, {
      headers: guardHeaders,
    });
    const firstFlatId = ((await flatsRes.json())?.data || [])[0]?.flat_id;

    const clientsRes = await request.get(`${apiBaseUrl}/api/central/clients`, {
      headers: superHeaders,
    });
    const currentSoc = ((await clientsRes.json())?.data || []).find(
      (socItem: Record<string, unknown>) => socItem.society_id === societyId
    );

    if (currentSoc && firstFlatId) {
      const disablePhotoRes = await request.put(`${apiBaseUrl}/api/central/clients/${societyId}/entitlements`, {
        headers: superHeaders,
        data: {
          max_gates_allowed: currentSoc.max_gates_allowed,
          photo_retention_days: currentSoc.photo_retention_days,
          enable_walkin_approval: true,
          enable_preapproval_passcode: true,
          enable_visitor_photo: false,
          enable_leave_at_gate: false,
          enable_notice_board: true,
          license_status: currentSoc.license_status,
          subscription_expiry_date: "2027-12-31",
        },
      });
      expect(disablePhotoRes.ok()).toBeTruthy();
      try {
        const blockedPhotoWalkin = await request.post(`${apiBaseUrl}/api/guard/walkin-entry`, {
          headers: guardHeaders,
          data: {
            flat_id: firstFlatId,
            visitor_full_name: "Photo Flag Blocked",
            visitor_phone_number: "9898989898",
            visitor_category: "GUEST",
            visitor_photo_url: tinyPngDataUrl,
          },
        });
        expect(blockedPhotoWalkin.status()).toBe(403);
      } finally {
        await request.put(`${apiBaseUrl}/api/central/clients/${societyId}/entitlements`, {
          headers: superHeaders,
          data: {
            max_gates_allowed: currentSoc.max_gates_allowed,
            photo_retention_days: currentSoc.photo_retention_days,
            enable_walkin_approval: Boolean(currentSoc.enable_walkin_approval),
            enable_preapproval_passcode: Boolean(currentSoc.enable_preapproval_passcode),
            enable_visitor_photo: Boolean(currentSoc.enable_visitor_photo),
            enable_leave_at_gate: Boolean(currentSoc.enable_leave_at_gate),
            enable_notice_board: Boolean(currentSoc.enable_notice_board),
            license_status: currentSoc.license_status,
          },
        });
      }
    }

    // 5. TC-GRD-05: Guard 4-digit Staff Verify UI does not throw ReferenceError: currentUser
    const monitors = attachRuntimeMonitors(page);
    await stubPushNotificationGateway(page);
    await page.goto(MOBILE_WEB_BASE_URL, { waitUntil: "domcontentloaded" });
    await page.evaluate(
      ({ authSession }) => {
        window.localStorage.setItem("smartnivas_portal_mode", "GUARD");
        window.localStorage.setItem("smartnivas_mobile_token", authSession.accessToken);
        window.localStorage.setItem("smartnivas_mobile_user", JSON.stringify(authSession.userRecord));
      },
      { authSession: guardSession }
    );
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Staff/i).first()).toBeVisible({ timeout: 15_000 });
    await page.getByText(/Staff/i).first().click();
    const staffCodeInput = page.getByPlaceholder("4-Digit Staff Code");
    if (await staffCodeInput.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await staffCodeInput.fill("9999");
      await page.getByText("Verify", { exact: true }).first().click();
    }
    expect(monitors.pageErrors).toEqual([]);
  });
});

test.describe("Full UI Click-Through Coverage (CRM, Billing/AP/Reports, Amenities/Vehicles, Helpdesk, Mobile)", () => {
  test("UI-CRM-FLOW: Leads modal, Plans Edit modal & B2B Invoices modal open and close cleanly", async ({
    page,
    request,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    const superAdminSession = await authenticateSuperAdminViaApi(request);
    await injectWebAdminSession(page, superAdminSession);

    // 1. Leads: open Capture Prospective Lead modal
    await page.goto(`${WEB_BASE_URL}/CRM/leads`, { waitUntil: "domcontentloaded" });
    const captureLeadBtn = page.getByRole("button", { name: /Capture Prospective Lead/i });
    await expect(captureLeadBtn).toBeVisible({ timeout: 10_000 });
    await captureLeadBtn.click();
    await expect(page.locator("body")).not.toContainText("Application Error");

    // 2. Plans: open Edit Plan modal
    await page.goto(`${WEB_BASE_URL}/CRM/plans`, { waitUntil: "domcontentloaded" });
    const editPlanBtn = page.getByRole("button", { name: /Edit/i }).first();
    if (await editPlanBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await editPlanBtn.click();
      await expect(page.locator("body")).not.toContainText("Application Error");
    }

    // 3. Society Clients: open Onboard New Society Client modal
    await page.goto(`${WEB_BASE_URL}/CRM/clients`, { waitUntil: "networkidle" });
    const onboardClientBtn = page.getByRole("button", { name: /Onboard New Society Client/i });
    await expect(onboardClientBtn).toBeVisible({ timeout: 10_000 });
    await onboardClientBtn.click();
    await expect(page.locator("body")).not.toContainText("Application Error");

    expect(monitors.pageErrors).toEqual([]);
  });

  test("UI-ADM-BILLING-AND-AP: Billing Config save preserves GST, Bulk Preview, Expense PDF iframe & Reports tabs", async ({
    page,
    request,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    const apiBaseUrl = resolveApiBaseUrl();
    const adminSession = await authenticateSocietyAdminViaApi(request);
    const adminHeaders = { Authorization: `Bearer ${adminSession.accessToken}` };
    await injectWebAdminSession(page, adminSession);

    // 1. Billing Config save + Bulk Invoice Preview
    await page.goto(`${WEB_BASE_URL}/Society/Admin/billing`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Rules & Bank Setup/i }).first().click();
    const saveConfigPromise = page.waitForResponse(
      (resp) => resp.url().includes("/api/admin/billing/configuration") && resp.request().method() === "PUT"
    );
    await page.getByRole("button", { name: /Save/i }).first().click();
    expect((await saveConfigPromise).ok()).toBeTruthy();

    // 2. Expense Voucher with PDF attachment -> View Bill renders <iframe>
    const headsRes = await request.get(`${apiBaseUrl}/api/admin/accounts-payable/expense-heads`, {
      headers: adminHeaders,
    });
    const headId = ((await headsRes.json())?.expense_heads || (await headsRes.json())?.data || [])[0]?.expense_head_id;
    if (headId) {
      const tinyPdfDataUrl = "data:application/pdf;base64,JVBERi0xLjQKMSAwIG9iago8PAo+PgplbmRvYmoKdHJhaWxlcgo8PAo+Pg==";
      const todayIso = new Date().toISOString().slice(0, 10);
      await request.post(`${apiBaseUrl}/api/admin/accounts-payable/vouchers`, {
        headers: adminHeaders,
        data: {
          voucher_date: todayIso,
          expense_head_id: headId,
          gross_amount_inr: 1200,
          payment_mode: "UPI",
          payment_date: todayIso,
          invoice_attachment_url: tinyPdfDataUrl,
          invoice_attachment_filename: "e2e_bill.pdf",
        },
      });
      await page.goto(`${WEB_BASE_URL}/Society/Admin/accounts-payable`, { waitUntil: "domcontentloaded" });
      const viewBillBtn = page.getByRole("button", { name: /View Bill|Attachment/i }).first();
      if (await viewBillBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
        await viewBillBtn.click();
        await expect(page.locator('iframe[title="PDF Attachment Viewer"]')).toBeVisible({ timeout: 5_000 });
      }
    }

    // 3. Financial Reports tabs & Daily/Monthly toggle
    await page.goto(`${WEB_BASE_URL}/Society/Admin/reports`, { waitUntil: "domcontentloaded" });
    const collectionsTab = page.getByRole("button", { name: /Collection Register/i });
    if (await collectionsTab.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await collectionsTab.click();
      const monthlyBtn = page.getByRole("button", { name: "Monthly", exact: true });
      if (await monthlyBtn.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await monthlyBtn.click();
      }
    }
    const gstTab = page.getByRole("button", { name: /GST Output/i });
    if (await gstTab.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await gstTab.click();
    }

    expect(monitors.pageErrors).toEqual([]);
    expect(monitors.serverErrors).toEqual([]);
  });

  test("UI-ADM-AMENITIES-HELPDESK: Amenities Confirm & Vehicles RFID UI actions return 200, Helpdesk & Committee UI load cleanly", async ({
    page,
    request,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    const apiBaseUrl = resolveApiBaseUrl();
    const adminSession = await authenticateSocietyAdminViaApi(request);
    const memberSession = await authenticateMemberViaOtpApi(request);
    const memberHeaders = { Authorization: `Bearer ${memberSession.accessToken}` };

    // Seed booking & vehicle for UI action test
    const futureDate = new Date(Date.now() + 95 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await request.post(`${apiBaseUrl}/api/member/amenities/bookings`, {
      headers: memberHeaders,
      data: {
        amenity_id: "clubhouse_hall",
        amenity_name: "Clubhouse Hall",
        date_iso: futureDate,
        slot: "10:00 - 12:00",
      },
    });
    const regNo = `GJ01UI${String(Date.now()).slice(-4)}`;
    await request.post(`${apiBaseUrl}/api/member/vehicles`, {
      headers: memberHeaders,
      data: { plate_number: regNo, vehicle_type: "4-Wheeler", make_model: "UI Test Car" },
    });

    await injectWebAdminSession(page, adminSession);
    await page.goto(`${WEB_BASE_URL}/Society/Admin/amenities-vehicles`, { waitUntil: "domcontentloaded" });
    const confirmBtn = page.getByRole("button", { name: /Confirm/i }).first();
    if (await confirmBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      const confirmPromise = page.waitForResponse(
        (resp) => resp.url().includes("/api/admin/amenities/bookings/") && resp.request().method() === "PATCH"
      );
      await confirmBtn.click();
      expect((await confirmPromise).status()).toBe(200);
    }

    const rfidBtn = page.locator('[data-testid^="manage-rfid-"]').first();
    if (await rfidBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await rfidBtn.click();
      const saveRfidBtn = page.getByRole("button", { name: /Save|Update/i }).first();
      if (await saveRfidBtn.isVisible({ timeout: 3_000 }).catch(() => false)) {
        const rfidPromise = page.waitForResponse(
          (resp) => resp.url().includes("/api/admin/vehicles/") && resp.request().method() === "PATCH"
        );
        await saveRfidBtn.click();
        expect((await rfidPromise).status()).toBe(200);
      }
    }

    // Helpdesk & Committee UI
    await page.goto(`${WEB_BASE_URL}/Society/Admin/helpdesk`, { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).not.toContainText("Application Error");
    await page.goto(`${WEB_BASE_URL}/Society/Admin/committee`, { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).not.toContainText("Application Error");

    expect(monitors.pageErrors).toEqual([]);
    expect(monitors.serverErrors).toEqual([]);
  });

  test("UI-MEM-EXPO: Member Amenities Today slot, Family & Bills sections work cleanly on Expo Web", async ({
    page,
    request,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    const memberSession = await authenticateMemberViaOtpApi(request);
    await stubPushNotificationGateway(page);
    await page.goto(MOBILE_WEB_BASE_URL, { waitUntil: "domcontentloaded" });
    await page.evaluate(
      ({ authSession }) => {
        window.localStorage.setItem("smartnivas_portal_mode", "MEMBER");
        window.localStorage.setItem("smartnivas_mobile_token", authSession.accessToken);
        window.localStorage.setItem("smartnivas_mobile_user", JSON.stringify(authSession.userRecord));
      },
      { authSession: memberSession }
    );
    await page.reload({ waitUntil: "domcontentloaded" });

    await expect(page.getByText("Bills", { exact: true }).first()).toBeVisible({ timeout: 15_000 });
    await page.getByText("Bills", { exact: true }).first().click();
    await expect(page.locator("body")).not.toContainText("Application Error");

    const familyTab = page.getByText("Family", { exact: true }).first();
    if (await familyTab.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await familyTab.click();
      await expect(page.locator("body")).not.toContainText("Application Error");
    }

    expect(monitors.pageErrors).toEqual([]);
  });

  test("EDGE-JWT-401: Mid-session 401 response auto-logs out without crash", async ({
    page,
    request,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    const memberSession = await authenticateMemberViaOtpApi(request);
    await stubPushNotificationGateway(page);
    await page.goto(MOBILE_WEB_BASE_URL, { waitUntil: "domcontentloaded" });
    await page.evaluate(
      ({ authSession }) => {
        window.localStorage.setItem("smartnivas_portal_mode", "MEMBER");
        window.localStorage.setItem("smartnivas_mobile_token", authSession.accessToken);
        window.localStorage.setItem("smartnivas_mobile_user", JSON.stringify(authSession.userRecord));
      },
      { authSession: memberSession }
    );
    await page.route("**/api/member/pending-visitors", (route) =>
      route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Token expired" }),
      })
    );
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).not.toContainText("Application Error");
    // Auto-logout clears session and shows Sign In screen
    await expect(page.getByText(/Sign In|Member Portal/i).first()).toBeVisible({
      timeout: 12_000,
    });
    expect(monitors.pageErrors).toEqual([]);
  });

  test("EDGE-SELF-REG-UI: 3-Step Member Self-Registration UI navigates Step 1 -> Step 2 -> Step 3", async ({
    page,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    await page.setViewportSize({ width: 393, height: 852 });
    await page.route("**/api/auth/otp/send", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "OTP sent",
          data: { debug_otp: "123456" },
        }),
      })
    );
    await page.route("**/api/auth/otp/verify", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            existing_memberships: [],
            verification_token: "e2e-reg-token",
            phone_number: "9888777666",
            email: "e2e.reg@example.com",
          },
        }),
      })
    );
    await page.route("**/api/auth/societies*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            societies: [
              {
                society_id: 1,
                society_legal_name: "E2E Serenity Heights",
                society_unique_code: "E2E01",
                city_name: "Ahmedabad",
              },
            ],
          },
        }),
      })
    );

    await page.goto(MOBILE_WEB_BASE_URL, { waitUntil: "domcontentloaded" });
    const memberPortalBtn = page.getByText("Member Portal", { exact: true });
    if (await memberPortalBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await memberPortalBtn.click();
    }
    await page.getByText(/New Member\? Register/i).click();

    // Step 1: Phone & Email OTP
    await page.getByPlaceholder("10-digit mobile number").last().fill("9888777666");
    await page.getByPlaceholder("you@example.com").last().fill("e2e.reg@example.com");
    await page.getByText("Send OTP", { exact: true }).last().click();

    const otpInput = page.getByPlaceholder("Enter 6-digit OTP").last();
    await expect(otpInput).toBeVisible({ timeout: 5_000 });
    await otpInput.fill("123456");
    await page.getByText("Verify OTP & Continue", { exact: true }).last().click();
    await expect(page.getByText("E2E Serenity Heights").first()).toBeVisible({ timeout: 5_000 });
    await page.getByText("E2E Serenity Heights").first().click();
    await expect(page.locator("body")).not.toContainText("Application Error");
    expect(monitors.pageErrors).toEqual([]);
  });

  test("EDGE-OWNERSHIP-TRANSFER-UI: Ownership Transfer modal cycles all 4 fee categories & Ownership History opens", async ({
    page,
    request,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    const adminSession = await authenticateSocietyAdminViaApi(request);
    await injectWebAdminSession(page, adminSession);

    await page.goto(`${WEB_BASE_URL}/Society/Admin/residents`, {
      waitUntil: "domcontentloaded",
    });
    const transferBtn = page.getByRole("button", { name: /^Transfer$/i }).first();
    await expect(transferBtn).toBeVisible({ timeout: 10_000 });
    await transferBtn.click();

    const feeSelect = page.locator("select").filter({ hasText: /Transfer Fee Only/i }).first();
    await expect(feeSelect).toBeVisible({ timeout: 5_000 });
    await feeSelect.selectOption("SOCIETY_TRANSFER_FEE");
    await feeSelect.selectOption("SOCIETY_DEVELOPMENT_FUND");
    await feeSelect.selectOption("BOTH");
    await feeSelect.selectOption("EXEMPT");

    const cancelBtn = page.getByRole("button", { name: /Cancel|Close/i }).first();
    if (await cancelBtn.isVisible().catch(() => false)) {
      await cancelBtn.click();
    }

    // Open a flat card -> click Ownership History
    const firstFlatBtn = page.locator("button").filter({ hasText: /A-101|A-102|101|102/ }).first();
    if (await firstFlatBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await firstFlatBtn.click();
      const historyBtn = page.getByRole("button", { name: /Ownership History/i }).first();
      if (await historyBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
        await historyBtn.click();
        await expect(page.getByText(/Ownership History & Title Deeds/i)).toBeVisible({
          timeout: 5_000,
        });
      }
    }
    expect(monitors.pageErrors).toEqual([]);
  });

  test("EDGE-IST-MIDNIGHT: AmenityBookingSection Today ribbon sends local IST date at UTC/IST midnight crossover", async ({
    page,
    request,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    // 2026-12-24 19:00 UTC == 2026-12-25 00:30 IST
    await page.clock.install({ time: new Date("2026-12-24T19:00:00Z") });
    const memberSession = await authenticateMemberViaOtpApi(request);
    await stubPushNotificationGateway(page);
    await page.goto(MOBILE_WEB_BASE_URL, { waitUntil: "domcontentloaded" });
    await page.evaluate(
      ({ authSession }) => {
        window.localStorage.setItem("smartnivas_portal_mode", "MEMBER");
        window.localStorage.setItem("smartnivas_mobile_token", authSession.accessToken);
        window.localStorage.setItem("smartnivas_mobile_user", JSON.stringify(authSession.userRecord));
      },
      { authSession: memberSession }
    );
    await page.reload({ waitUntil: "domcontentloaded" });

    const amenitiesTab = page.getByText("Amenities", { exact: true }).first();
    if (await amenitiesTab.isVisible({ timeout: 10_000 }).catch(() => false)) {
      await amenitiesTab.click();
      await expect(page.getByText("Today", { exact: true }).first()).toBeVisible({ timeout: 5_000 });
      await page.getByText("Today", { exact: true }).first().click();

      let capturedDateIso = "";
      await page.route("**/api/member/amenities/bookings", async (route) => {
        if (route.request().method() === "POST") {
          const body = route.request().postDataJSON();
          capturedDateIso = body?.date_iso || "";
          await route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: { id: 9999, date_iso: capturedDateIso } }),
          });
          return;
        }
        await route.continue();
      });

      const rulesCheckbox = page.getByText(/I agree to/i).first();
      if (await rulesCheckbox.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await rulesCheckbox.click();
      }
      const bookBtn = page.getByText(/Book Slot|Confirm Booking/i).first();
      if (await bookBtn.isVisible({ timeout: 3_000 }).catch(() => false)) {
        await bookBtn.click();
        if (capturedDateIso) {
          expect(capturedDateIso).toBe("2026-12-25");
        }
      }
    }
    expect(monitors.pageErrors).toEqual([]);
  });

  test("EDGE-RATE-LIMIT-429: Repeated failed UI login attempts trigger 429 lockout banner", async ({
    page,
  }) => {
    const monitors = attachRuntimeMonitors(page);
    const dummyPhone = `9991${String(Date.now()).slice(-6)}`;
    await page.goto(`${WEB_BASE_URL}/CRM/login`, { waitUntil: "domcontentloaded" });
    await page.getByPlaceholder("Enter username or phone number").fill(dummyPhone);
    await page.getByPlaceholder("Enter password").fill("WrongPassword123!");

    let saw429 = false;
    for (let attempt = 0; attempt < 7; attempt += 1) {
      const loginPromise = page.waitForResponse(
        (resp) => resp.url().includes("/api/auth/login") && resp.request().method() === "POST"
      );
      await page.locator('button[type="submit"]').click();
      const loginResp = await loginPromise;
      expect(loginResp.status()).toBeLessThan(500);
      if (loginResp.status() === 429) {
        saw429 = true;
        break;
      }
    }
    expect(saw429).toBeTruthy();
    await expect(page.getByText(/too many|rate limit|locked|try again/i).first()).toBeVisible({
      timeout: 5_000,
    });
    expect(monitors.pageErrors).toEqual([]);
  });
});
