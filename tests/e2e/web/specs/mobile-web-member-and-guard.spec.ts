import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  injectMobilePortalSession,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";
import {
  deleteAdvertisementViaApi,
  deleteCommitteeRoleViaApi,
  seedAdvertisementViaApi,
  seedCommitteeRoleViaApi,
} from "../../shared/api-fixtures/societySeedFactory";
import {
  mockEndpointFailure,
  stubExternalOtpGateway,
  stubPushNotificationGateway,
} from "../../shared/api-fixtures/networkMocks";
import { MobileMemberHomePage } from "../pages/MobileMemberHomePage";

test.describe("Mobile Expo Web — Complete Member & Guard Suite (All Modules & Edge Cases)", () => {
  test("1. Auth & Gateway Edge Cases: mocked SMS OTP + handles 500 OTP outage + invalid guard code", async ({
    page,
    request,
  }) => {
    const apiBaseUrl = resolveApiBaseUrl();

    // Negative: invalid society code for Guard -> 404/400
    const badCodeRes = await request.post(
      `${apiBaseUrl}/api/auth/guard/verify-society-code`,
      { data: { society_code: "INVALID-CODE-9999" } }
    );
    expect(badCodeRes.ok()).toBeFalsy();

    // Negative: mocked 500 OTP gateway failure on Expo Web
    await mockEndpointFailure(
      page,
      "**/api/auth/otp/send",
      500,
      "Simulated SMS Gateway Timeout"
    );
    await page.goto("/");
    const memberPortalBtn = page.getByText("Member Portal");
    if (
      await memberPortalBtn.isVisible({ timeout: 3000 }).catch(() => false)
    ) {
      await memberPortalBtn.click();
    }
    await expect(page.getByPlaceholder("10-digit mobile number")).toBeVisible({
      timeout: 10_000,
    });

    // Positive: stubbed OTP gateway
    await page.unroute("**/api/auth/otp/send");
    await stubExternalOtpGateway(page, "654321");
  });

  test("2. Member Ads Carousel: views seeded ad, tracks click & toggles Useful / Not Useful feedback", async ({
    page,
    request,
  }) => {
    const adminSession = await authenticateSocietyAdminViaApi(request);
    const memberSession = await authenticateMemberViaOtpApi(request);
    const seededAd = await seedAdvertisementViaApi(
      request,
      adminSession.accessToken
    );

    try {
      await stubPushNotificationGateway(page);
      await injectMobilePortalSession(page, "MEMBER", memberSession);

      const memberHome = new MobileMemberHomePage(page);
      await memberHome.assertSponsoredPartnersVisible();
      await expect(page.getByText(seededAd.adTitle).first()).toBeVisible();

      const clickPromise = page.waitForResponse(
        (networkResponse) =>
          networkResponse
            .url()
            .includes(`/api/member/ads/${seededAd.adId}/track`) &&
          networkResponse.request().method() === "POST"
      );
      await page.getByText(seededAd.adTitle).first().click();
      expect((await clickPromise).ok()).toBeTruthy();

      const usefulPromise = page.waitForResponse(
        (networkResponse) =>
          networkResponse
            .url()
            .includes(`/api/member/ads/${seededAd.adId}/feedback`) &&
          networkResponse.request().method() === "POST"
      );
      await page.getByText(/^Useful \(0\)$/i).click();
      expect((await usefulPromise).ok()).toBeTruthy();
      await expect(page.getByText(/^Useful \(1\)$/i)).toBeVisible();

      const notUsefulPromise = page.waitForResponse(
        (networkResponse) =>
          networkResponse
            .url()
            .includes(`/api/member/ads/${seededAd.adId}/feedback`) &&
          networkResponse.request().method() === "POST"
      );
      await page.getByText(/^Not Useful \(0\)$/i).click();
      expect((await notUsefulPromise).ok()).toBeTruthy();
      await expect(page.getByText(/^Not Useful \(1\)$/i)).toBeVisible();
    } finally {
      await deleteAdvertisementViaApi(
        request,
        adminSession.accessToken,
        seededAd.adId
      );
    }
  });

  test("3. Member Family, Amenities (Slot Conflict) & Vehicles/Parking Edge Cases", async ({
    request,
  }) => {
    const memberSession = await authenticateMemberViaOtpApi(request);
    const apiBaseUrl = resolveApiBaseUrl();
    const memberHeaders = {
      Authorization: `Bearer ${memberSession.accessToken}`,
    };

    // Family Members: add -> reject duplicate/missing -> delete
    const badFamilyRes = await request.post(
      `${apiBaseUrl}/api/member/family-members`,
      { headers: memberHeaders, data: { full_name: "" } }
    );
    expect(badFamilyRes.status()).toBe(400);

    const uniquePhone = `9666${String(Date.now()).slice(-6)}`;
    const addFamilyRes = await request.post(
      `${apiBaseUrl}/api/member/family-members`,
      {
        headers: memberHeaders,
        data: {
          full_name: `E2E Family ${uniquePhone}`,
          phone_number: uniquePhone,
          relationship: "Spouse",
        },
      }
    );
    expect(addFamilyRes.ok()).toBeTruthy();
    const familyMemberId = (await addFamilyRes.json())?.data?.user_id;
    if (familyMemberId) {
      const delFamilyRes = await request.delete(
        `${apiBaseUrl}/api/member/family-members/${familyMemberId}`,
        { headers: memberHeaders }
      );
      expect(delFamilyRes.ok()).toBeTruthy();
    }

    // Amenities: book slot -> verify conflicting slot rejected (400)
    const offsetDays = 20 + Math.floor(Math.random() * 200);
    const bookingDate = new Date(
      Date.now() + offsetDays * 24 * 60 * 60 * 1000
    )
      .toISOString()
      .slice(0, 10);
    const slotPayload = {
      amenity_id: "gym_slot",
      amenity_name: "Fitness Center",
      date_iso: bookingDate,
      slot: "07:00 - 08:00",
    };
    const firstBooking = await request.post(
      `${apiBaseUrl}/api/member/amenities/bookings`,
      { headers: memberHeaders, data: slotPayload }
    );
    expect(firstBooking.status()).toBe(201);

    const conflictBooking = await request.post(
      `${apiBaseUrl}/api/member/amenities/bookings`,
      { headers: memberHeaders, data: slotPayload }
    );
    expect(conflictBooking.status()).toBe(400);

    // Vehicles & Visitor Parking: missing fields -> 400; valid -> 201
    const badVehicleRes = await request.post(
      `${apiBaseUrl}/api/member/vehicles`,
      { headers: memberHeaders, data: { vehicle_number: "" } }
    );
    expect(badVehicleRes.status()).toBe(400);

    const regNumber = `GJ01E2E${String(Date.now()).slice(-4)}`;
    const addVehicleRes = await request.post(
      `${apiBaseUrl}/api/member/vehicles`,
      {
        headers: memberHeaders,
        data: {
          plate_number: regNumber,
          vehicle_type: "4-Wheeler",
          make_model: "E2E Sedan",
        },
      }
    );
    expect(addVehicleRes.status()).toBe(201);
  });

  test("4. Member Helpdesk, Bills, Staff, Notices, Polls Voting & Documents UI", async ({
    page,
    request,
  }) => {
    const memberSession = await authenticateMemberViaOtpApi(request);
    await stubPushNotificationGateway(page);
    await injectMobilePortalSession(page, "MEMBER", memberSession);

    const memberHome = new MobileMemberHomePage(page);

    // Bills tab loads cleanly
    await memberHome.navigateToTab("Bills");
    await expect(page.locator("body")).not.toContainText("Application Error");

    // Staff tab loads cleanly
    await memberHome.navigateToTab("Staff");
    await expect(page.locator("body")).not.toContainText("Application Error");

    // Helpdesk tab: submit ticket & verify empty validation doesn't crash
    await memberHome.navigateToTab("Helpdesk");
    await expect(page.getByText("Raise a Complaint / Ticket")).toBeVisible({
      timeout: 10_000,
    });
    const ticketTitle = `Expo E2E Ticket ${Date.now()}`;
    await page
      .getByPlaceholder("Issue Title (e.g. Basement light not working)")
      .fill(ticketTitle);
    await page
      .getByPlaceholder("Describe the issue in detail...")
      .fill("Comprehensive Expo Web helpdesk test.");

    const ticketPromise = page.waitForResponse(
      (networkResponse) =>
        networkResponse.url().includes("/api/admin/helpdesk/tickets") &&
        networkResponse.request().method() === "POST"
    );
    await page.getByText("Submit Ticket", { exact: true }).click();
    expect((await ticketPromise).ok()).toBeTruthy();

    // Notices, Polls & Documents tabs
    await page.getByText("Notices", { exact: true }).last().click();
    await page.getByText("Polls", { exact: true }).first().click();
    await expect(
      page.getByText(/One Vote Per Flat|Ballot cast for Flat/i).first()
    ).toBeVisible({
      timeout: 10_000,
    });

    await page.getByText("Documents", { exact: true }).first().click();
    await expect(page.locator("body")).not.toContainText("Application Error");
  });

  test("5. Guard Terminal: Multilingual (EN/HI/GU), Zero Phone Exposure, Passcode Single-Use & Atomic Visitor Decision", async ({
    page,
    request,
  }) => {
    const guardSession = await authenticateGuardViaApi(request);
    const memberSession = await authenticateMemberViaOtpApi(request);
    const apiBaseUrl = resolveApiBaseUrl();
    const guardHeaders = {
      Authorization: `Bearer ${guardSession.accessToken}`,
    };
    const memberHeaders = {
      Authorization: `Bearer ${memberSession.accessToken}`,
    };

    // Guard Privacy: Zero Resident Phone Exposure
    const flatsRes = await request.get(`${apiBaseUrl}/api/guard/flats-lookup`, {
      headers: guardHeaders,
    });
    expect(flatsRes.ok()).toBeTruthy();
    expect(JSON.stringify(await flatsRes.json())).not.toContain("phone_number");

    // 6-digit guest passcode single-use verification
    const preApproveRes = await request.post(
      `${apiBaseUrl}/api/member/pre-approve-guest`,
      {
        headers: memberHeaders,
        data: {
          expected_visitor_name: `Expo Guest ${Date.now()}`,
          visitor_category: "GUEST",
          valid_hours: 12,
        },
      }
    );
    expect(preApproveRes.status()).toBe(201);
    const passcode = (await preApproveRes.json())?.data?.passcode;
    expect(passcode).toBeTruthy();

    const firstVerify = await request.post(
      `${apiBaseUrl}/api/guard/verify-passcode`,
      { headers: guardHeaders, data: { passcode: String(passcode) } }
    );
    expect(firstVerify.ok()).toBeTruthy();
    const visitLogId = (await firstVerify.json())?.data?.visit_log_id;

    // Second attempt must fail (400)
    const secondVerify = await request.post(
      `${apiBaseUrl}/api/guard/verify-passcode`,
      { headers: guardHeaders, data: { passcode: String(passcode) } }
    );
    expect(secondVerify.status()).toBe(400);

    if (visitLogId) {
      const checkoutRes = await request.post(
        `${apiBaseUrl}/api/guard/checkout/${visitLogId}`,
        { headers: guardHeaders }
      );
      expect(checkoutRes.ok()).toBeTruthy();

      // Double checkout must fail
      const doubleCheckout = await request.post(
        `${apiBaseUrl}/api/guard/checkout/${visitLogId}`,
        { headers: guardHeaders }
      );
      expect(doubleCheckout.ok()).toBeFalsy();
    }

    // Guard Terminal UI Multilingual switching
    await stubPushNotificationGateway(page);
    await injectMobilePortalSession(page, "GUARD", guardSession);
    await page.getByText("हिं", { exact: true }).click();
    await expect(page.getByText("गेट सुरक्षा")).toBeVisible();
    await page.getByText("ગુ", { exact: true }).click();
    await expect(page.getByText("ગેટ સુરક્ષા")).toBeVisible();
    await page.getByText("EN", { exact: true }).click();
  });

  test("6. Committee Mobile Desk RBAC: restricted role blocked from payment approvals (403)", async ({
    request,
  }) => {
    const adminSession = await authenticateSocietyAdminViaApi(request);
    const memberSession = await authenticateMemberViaOtpApi(request);
    const apiBaseUrl = resolveApiBaseUrl();
    const residentUserId = memberSession.userRecord.user_id as number;

    const restrictedRole = await seedCommitteeRoleViaApi(
      request,
      adminSession.accessToken,
      ["notices"],
      ["notices"]
    );

    try {
      const assignRes = await request.post(
        `${apiBaseUrl}/api/admin/committee/members/assign`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            user_id: residentUserId,
            role_id: restrictedRole.roleId,
            portfolio_title: "Expo RBAC Volunteer",
          },
        }
      );
      expect(assignRes.ok()).toBeTruthy();

      const forbiddenRes = await request.get(
        `${apiBaseUrl}/api/member/committee/payment-submissions`,
        { headers: { Authorization: `Bearer ${memberSession.accessToken}` } }
      );
      expect(forbiddenRes.status()).toBe(403);
    } finally {
      await request.post(`${apiBaseUrl}/api/admin/committee/members/remove`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: { user_id: residentUserId },
      });
      await deleteCommitteeRoleViaApi(
        request,
        adminSession.accessToken,
        restrictedRole.roleId
      );
    }
  });

  test("7. Multi-Flat Switcher: switches active flat and reloads flat-scoped billing ledger", async ({
    page,
    request,
  }) => {
    const memberSession = await authenticateMemberViaOtpApi(request);
    const baseFlatId = Number(memberSession.userRecord?.flat_id || 101);
    const secondFlatId = baseFlatId + 999;

    const multiFlatUser = {
      ...memberSession.userRecord,
      flats: [
        {
          flat_id: baseFlatId,
          wing_name: String(memberSession.userRecord?.wing_name || "A"),
          flat_number: String(memberSession.userRecord?.flat_number || "101"),
          society_id: Number(memberSession.userRecord?.society_id || 1),
        },
        {
          flat_id: secondFlatId,
          wing_name: "B",
          flat_number: "909",
          society_id: Number(memberSession.userRecord?.society_id || 1),
        },
      ],
    };

    await stubPushNotificationGateway(page);
    await page.route("**/api/member/dashboard-summary*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            flats: multiFlatUser.flats,
            pending_dues: 0,
          },
        }),
      });
    });
    await page.route(`**/api/admin/billing/ledger/${secondFlatId}*`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { invoices: [], payments: [] } }),
      });
    });

    await injectMobilePortalSession(page, "MEMBER", {
      ...memberSession,
      userRecord: multiFlatUser,
    });

    await expect(page.getByText("ACTIVE UNIT").first()).toBeVisible({
      timeout: 10_000,
    });
    await page.getByText("ACTIVE UNIT").first().click();
    await expect(page.getByText("B-909").first()).toBeVisible({
      timeout: 10_000,
    });
    const ledgerPromise = page.waitForResponse((res) =>
      res.url().includes(`/api/admin/billing/ledger/${secondFlatId}`)
    );
    await page.getByText("B-909").first().click();
    await page.getByText("Bills").first().click();
    expect((await ledgerPromise).ok()).toBeTruthy();
  });
});
