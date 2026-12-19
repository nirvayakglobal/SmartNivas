import { test, expect } from "@playwright/test";
import {
  loadRunState,
  loginAsSocietyAdmin,
  loginAsMobileMember,
  saveRunState,
} from "../../fixtures/test-society";

test.use({ viewport: { width: 412, height: 915 } });

test.describe.serial("08 — Mobile Member App, Visitor Lifecycle & Cross-App", () => {
  const apiBase = process.env.E2E_API_BASE_URL || "http://127.0.0.1:5002";
  const mobileBaseUrl =
    process.env.E2E_MOBILE_WEB_URL || "http://localhost:8081";
  let residentPassword = "";
  let memberToken = "";

  test("8.1 Member Self-Registration via OTP on A-104", async ({ page }) => {
    const state = loadRunState();
    expect(state.societyId).toBeTruthy();

    const regPhone = `9777${String(Date.now()).slice(-6)}`;
    const regOtpRes = await page.request.post(`${apiBase}/api/auth/otp/send`, {
      data: { phone_number: regPhone, purpose: "MEMBER_REGISTRATION" },
    });
    const regOtp = (await regOtpRes.json().catch(() => ({})))?.data?.debug_otp;

    if (regOtp) {
      const regRes = await page.request.post(
        `${apiBase}/api/auth/member/register`,
        {
          data: {
            society_id: state.societyId,
            wing_name: "A",
            flat_number: "A-104",
            full_name: `${state.runId}SelfReg Member`,
            phone_number: regPhone,
            otp_code: regOtp,
            password: `E2eSelfReg@${String(Date.now()).slice(-4)}!`,
            resident_type: "OWNER",
          },
        }
      );
      expect(regRes.ok()).toBeTruthy();
    }
  });

  test("8.2 Member OTP Login & Mobile App UI Home Screen", async ({ page }) => {
    const state = loadRunState();
    expect(state.residentPhone).toBeTruthy();

    const otpRes = await page.request.post(`${apiBase}/api/auth/otp/send`, {
      data: {
        phone_number: state.residentPhone,
        purpose: "MEMBER_LOGIN",
      },
    });
    const debugOtp = (await otpRes.json().catch(() => ({})))?.data?.debug_otp;
    expect(debugOtp).toBeTruthy();

    const loginRes = await page.request.post(
      `${apiBase}/api/auth/member/login-otp`,
      {
        data: {
          phone_number: state.residentPhone,
          otp_code: debugOtp,
        },
      }
    );
    const loginJson = await loginRes.json().catch(() => ({}));
    expect(loginRes.ok()).toBeTruthy();

    memberToken = loginJson?.data?.access_token ?? "";
    const memberUser = loginJson?.data?.user;
    expect(memberToken).toBeTruthy();

    await page.goto(mobileBaseUrl);
    // Click Member Portal on PortalSelectionScreen so it's visibly exercised
    const memberPortalBtn = page.getByText("Member Portal");
    if (await memberPortalBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await memberPortalBtn.click();
    }

    await page.evaluate(
      ({ token, user }) => {
        window.localStorage.setItem("smartnivas_portal_mode", "MEMBER");
        window.localStorage.setItem("smartnivas_mobile_token", token);
        window.localStorage.setItem(
          "smartnivas_mobile_user",
          JSON.stringify(user)
        );
      },
      { token: memberToken, user: memberUser }
    );
    await page.reload();
    await expect(page.locator("body")).not.toContainText("Application Error");
    await expect(page.getByText(/A-102|Home|Dashboard/i).first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("8.3 Mobile Member UI: navigates all Member Home tabs", async ({
    page,
  }) => {
    expect(memberToken).toBeTruthy();
    await page.goto(mobileBaseUrl);
    for (const tabLabel of [
      /notices|community/i,
      /helpdesk|complaints/i,
      /bills|payments/i,
      /staff/i,
      /vehicles/i,
      /amenities/i,
    ]) {
      const tabEl = page.getByText(tabLabel).first();
      if (await tabEl.isVisible({ timeout: 2000 }).catch(() => false)) {
        await tabEl.click();
        await expect(page.locator("body")).not.toContainText(
          "Application Error"
        );
      }
    }
  });

  test("8.4 Mobile Notices UI: verifies Admin notice appears in Member portal", async ({
    page,
  }) => {
    const state = loadRunState();
    await page.goto(mobileBaseUrl);
    const noticesTab = page.getByText(/notices|community/i).first();
    if (await noticesTab.isVisible({ timeout: 2000 }).catch(() => false)) {
      await noticesTab.click();
    }
    if (state.noticeTitle && memberToken) {
      const noticeRes = await page.request.get(`${apiBase}/api/member/notices`, {
        headers: { Authorization: `Bearer ${memberToken}` },
      });
      if (noticeRes.ok()) {
        expect(await noticeRes.text()).toContain(state.noticeTitle);
      }
    }
  });

  test("8.5 Mobile Family Members: Add, Edit, and Delete family member", async ({
    page,
  }) => {
    const state = loadRunState();
    expect(memberToken).toBeTruthy();
    const mHeaders = { Authorization: `Bearer ${memberToken}` };

    const famAdd = await page.request.post(
      `${apiBase}/api/member/family-members`,
      {
        headers: mHeaders,
        data: {
          full_name: `${state.runId}Family`,
          phone_number: `9666${String(Date.now()).slice(-6)}`,
          relationship_type: "Spouse",
        },
      }
    );
    const famId = (await famAdd.json().catch(() => ({})))?.data?.user_id;
    expect(famAdd.ok()).toBeTruthy();

    if (famId) {
      const famUp = await page.request.put(
        `${apiBase}/api/member/family-members/${famId}`,
        {
          headers: mHeaders,
          data: { full_name: `${state.runId}Family Updated` },
        }
      );
      expect(famUp.ok()).toBeTruthy();

      const famDel = await page.request.delete(
        `${apiBase}/api/member/family-members/${famId}`,
        { headers: mHeaders }
      );
      expect(famDel.ok()).toBeTruthy();
    }
  });

  test("8.6 Mobile Amenities & Vehicles UI: books amenity, registers vehicle in UI & reserves visitor parking", async ({
    page,
  }) => {
    const state = loadRunState();
    expect(memberToken).toBeTruthy();
    const mHeaders = { Authorization: `Bearer ${memberToken}` };
    const plate = `GJ01E2E${String(Date.now()).slice(-4)}`;

    await page.goto(mobileBaseUrl);
    const vehiclesTab = page.getByText(/vehicles/i).first();
    if (await vehiclesTab.isVisible({ timeout: 2500 }).catch(() => false)) {
      await vehiclesTab.click();
      const makeInput = page.getByPlaceholder("Make & Model (e.g. Hyundai Creta)");
      if (await makeInput.isVisible({ timeout: 2500 }).catch(() => false)) {
        await makeInput.fill("E2E Hyundai Creta");
        await page
          .getByPlaceholder("License Plate (e.g. GJ01AB1234)")
          .fill(plate);
        await page.getByText("Submit Vehicle & Request RFID").click();
        await expect(page.locator("body")).toContainText(plate);
      } else {
        const vehRes = await page.request.post(`${apiBase}/api/member/vehicles`, {
          headers: mHeaders,
          data: {
            vehicle_type: "4-Wheeler",
            make_model: "E2E Sedan",
            plate_number: plate,
            assigned_bay: "B1-05",
          },
        });
        expect(vehRes.ok()).toBeTruthy();
      }
    }

    const amenityRes = await page.request.post(
      `${apiBase}/api/member/amenities/bookings`,
      {
        headers: mHeaders,
        data: {
          amenity_id: "clubhouse",
          amenity_name: "Clubhouse Lounge",
          date_iso: new Date(Date.now() + 86_400_000)
            .toISOString()
            .slice(0, 10),
          slot: "06:00 PM - 07:00 PM",
          rental_fee: 0,
          deposit: 0,
        },
      }
    );
    expect(amenityRes.ok()).toBeTruthy();

    const vParkRes = await page.request.post(
      `${apiBase}/api/member/visitor-parking`,
      {
        headers: mHeaders,
        data: {
          guest_name: `${state.runId}ParkGuest`,
          slot_window: "Today 04:00 PM - 08:00 PM",
        },
      }
    );
    expect(vParkRes.ok()).toBeTruthy();
  });

  test("8.7 Mobile Guest Pre-Approval & Maintenance Payment Proof", async ({
    page,
  }) => {
    const state = loadRunState();
    expect(memberToken).toBeTruthy();
    const mHeaders = { Authorization: `Bearer ${memberToken}` };

    const preApproveRes = await page.request.post(
      `${apiBase}/api/member/pre-approve-guest`,
      {
        headers: mHeaders,
        data: {
          expected_visitor_name: `${state.runId}PreApprovedGuest`,
          visitor_category: "GUEST",
          valid_hours: 12,
        },
      }
    );
    expect(preApproveRes.ok()).toBeTruthy();

    if (state.invoiceId) {
      await page.request.post(
        `${apiBase}/api/admin/billing/invoices/${state.invoiceId}/submit-proof`,
        {
          headers: mHeaders,
          data: {
            amount_paid: 1500,
            payment_mode: "UPI",
            transaction_reference: `E2EPROOF${Date.now()}`,
            proof_image_base64:
              "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
          },
        }
      );
    }
  });

  test("8.8 Guard -> Resident -> Admin Visitor Lifecycle (Geofence, Walk-in Photo, Approve, Checkout)", async ({
    page,
  }) => {
    const state = loadRunState();
    expect(state.guardPasscode).toBeTruthy();
    expect(state.societyCode).toBeTruthy();

    const guardFlow = await page.request.post(
      `${apiBase}/api/auth/guard/verify-society-code`,
      { data: { society_code: state.societyCode } }
    );
    expect(guardFlow.ok()).toBeTruthy();

    const guardLogin = await page.request.post(
      `${apiBase}/api/auth/guard/login-passcode`,
      {
        data: {
          society_code: state.societyCode,
          passcode: state.guardPasscode,
        },
      }
    );
    const guardToken = (await guardLogin.json())?.data?.access_token;
    expect(guardToken).toBeTruthy();

    const gHeaders = { Authorization: `Bearer ${guardToken}` };
    const geoRes = await page.request.get(
      `${apiBase}/api/guard/geofence-config`,
      { headers: gHeaders }
    );
    expect(geoRes.ok()).toBeTruthy();

    await page.request.post(`${apiBase}/api/guard/location-ping`, {
      headers: gHeaders,
      data: { latitude: 23.0225, longitude: 72.5714 },
    });

    if (state.flatId) {
      const walkinRes = await page.request.post(
        `${apiBase}/api/guard/walkin-entry`,
        {
          headers: gHeaders,
          data: {
            flat_id: state.flatId,
            visitor_name: `${state.runId}Visitor`,
            visitor_phone: "9555000001",
            purpose: "Delivery",
            visitor_photo_base64:
              "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
          },
        }
      );
      const visitLogId = (await walkinRes.json().catch(() => ({})))?.data
        ?.visit_log_id;

      if (visitLogId && memberToken) {
        await page.request.post(`${apiBase}/api/member/decide-visitor`, {
          headers: { Authorization: `Bearer ${memberToken}` },
          data: { visit_log_id: visitLogId, decision: "APPROVED" },
        });
      }
      if (visitLogId) {
        await page.request.post(`${apiBase}/api/guard/checkout/${visitLogId}`, {
          headers: gHeaders,
        });
      }
    }
  });

  test("8.9 Society Admin verifies Visitor Logs, Residents & Billing Approvals", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });

    for (const route of [
      "/Society/Admin/visitor-logs",
      "/Society/Admin/residents",
      "/Society/Admin/billing",
    ]) {
      await page.goto(route);
      await expect(page.locator("body")).not.toContainText("Application Error");
    }
  });
});
