import { test, expect } from "@playwright/test";
import {
  authenticateMemberViaApi,
  loadRunState,
  loginAsSocietyAdmin,
} from "../../fixtures/test-society";

test.describe.serial("11 — Gate Passcodes, Visitor Decisions, Staff Attendance & Blacklist", () => {
  const apiBase = process.env.E2E_API_BASE_URL || "http://127.0.0.1:5002";

  async function getGuardHeaders(page: any, societyCode: string, guardPasscode: string) {
    const loginRes = await page.request.post(`${apiBase}/api/auth/guard/login-passcode`, {
      data: {
        society_code: societyCode,
        passcode: guardPasscode,
      },
    });
    expect(loginRes.ok()).toBeTruthy();
    const token = (await loginRes.json())?.data?.access_token;
    expect(token).toBeTruthy();
    return { Authorization: `Bearer ${token}` };
  }

  async function getMemberHeaders(page: any, state: any) {
    const { token } = await authenticateMemberViaApi(page.request, state);
    expect(token).toBeTruthy();
    return { Authorization: `Bearer ${token}` };
  }

  test("11.1 Guest 6-Digit Passcode: Member generates, Guard verifies & single-use enforced", async ({
    page,
  }) => {
    const state = loadRunState();
    expect(state.societyCode).toBeTruthy();
    expect(state.guardPasscode).toBeTruthy();
    expect(state.residentPhone).toBeTruthy();

    const mHeaders = await getMemberHeaders(page, state);
    const gHeaders = await getGuardHeaders(page, state.societyCode!, state.guardPasscode!);

    // Member generates 6-digit guest pre-approval passcode
    const preApproveRes = await page.request.post(`${apiBase}/api/member/pre-approve-guest`, {
      headers: mHeaders,
      data: {
        expected_visitor_name: `${state.runId}Passcode Guest`,
        visitor_category: "GUEST",
        valid_hours: 12,
      },
    });
    expect(preApproveRes.ok()).toBeTruthy();
    const preApproveJson = await preApproveRes.json();
    const passcode = preApproveJson?.data?.passcode;
    expect(passcode).toBeTruthy();

    // Guard verifies passcode -> succeeds
    const verifyRes = await page.request.post(`${apiBase}/api/guard/verify-passcode`, {
      headers: gHeaders,
      data: {
        passcode: String(passcode),
        entry_gate_id: state.gateId || undefined,
      },
    });
    expect(verifyRes.ok()).toBeTruthy();
    const verifyJson = await verifyRes.json();
    const visitLogId = verifyJson?.data?.visit_log_id;

    // Single-use enforcement: reusing the same passcode must fail with 400
    const reuseRes = await page.request.post(`${apiBase}/api/guard/verify-passcode`, {
      headers: gHeaders,
      data: {
        passcode: String(passcode),
        entry_gate_id: state.gateId || undefined,
      },
    });
    expect(reuseRes.status()).toBe(400);

    // Checkout if visit_log_id returned
    if (visitLogId) {
      await page.request.post(`${apiBase}/api/guard/checkout/${visitLogId}`, {
        headers: gHeaders,
      });
    }
  });

  test("11.2 Visitor Decisions: DENIED and LEAVE_AT_GATE workflows", async ({
    page,
  }) => {
    const state = loadRunState();
    expect(state.societyCode).toBeTruthy();
    expect(state.guardPasscode).toBeTruthy();
    expect(state.residentPhone).toBeTruthy();
    expect(state.flatId).toBeTruthy();

    const mHeaders = await getMemberHeaders(page, state);
    const gHeaders = await getGuardHeaders(page, state.societyCode!, state.guardPasscode!);

    const samplePhotoDataUrl =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

    // 1. Walk-in -> DENIED
    const denyWalkin = await page.request.post(`${apiBase}/api/guard/walkin-entry`, {
      headers: gHeaders,
      data: {
        flat_id: state.flatId,
        visitor_full_name: `${state.runId}Denied Visitor`,
        visitor_phone_number: "9111111111",
        visitor_category: "SERVICE",
        visitor_photo_url: samplePhotoDataUrl,
        entry_gate_id: state.gateId || undefined,
      },
    });
    expect(denyWalkin.ok()).toBeTruthy();
    const denyVisitId = (await denyWalkin.json())?.data?.visit_log_id;
    expect(denyVisitId).toBeTruthy();

    const denyDecision = await page.request.post(`${apiBase}/api/member/decide-visitor`, {
      headers: mHeaders,
      data: { visit_log_id: denyVisitId, decision: "DENIED" },
    });
    expect(denyDecision.ok()).toBeTruthy();

    // Verify duplicate decision is rejected (atomic first-responder lock)
    const duplicateDecision = await page.request.post(`${apiBase}/api/member/decide-visitor`, {
      headers: mHeaders,
      data: { visit_log_id: denyVisitId, decision: "APPROVED" },
    });
    expect(duplicateDecision.ok()).toBeFalsy();

    // 2. Delivery Walk-in -> LEAVE_AT_GATE
    const deliveryWalkin = await page.request.post(`${apiBase}/api/guard/walkin-entry`, {
      headers: gHeaders,
      data: {
        flat_id: state.flatId,
        visitor_full_name: `${state.runId}Parcel Delivery`,
        visitor_phone_number: "9222222222",
        visitor_category: "DELIVERY",
        visitor_photo_url: samplePhotoDataUrl,
        entry_gate_id: state.gateId || undefined,
      },
    });
    expect(deliveryWalkin.ok()).toBeTruthy();
    const deliveryVisitId = (await deliveryWalkin.json())?.data?.visit_log_id;
    expect(deliveryVisitId).toBeTruthy();

    const leaveAtGateDecision = await page.request.post(
      `${apiBase}/api/member/decide-visitor`,
      {
        headers: mHeaders,
        data: { visit_log_id: deliveryVisitId, decision: "LEAVE_AT_GATE" },
      }
    );
    expect(leaveAtGateDecision.ok()).toBeTruthy();

    const statusRes = await page.request.get(
      `${apiBase}/api/guard/visit-status/${deliveryVisitId}`,
      { headers: gHeaders }
    );
    expect(statusRes.ok()).toBeTruthy();
    const statusJson = await statusRes.json();
    expect(statusJson?.data?.approval_status).toBe("LEAVE_AT_GATE");
  });

  test("11.3 Daily Staff: Flat Assignment, Gate Check-In/Out, Blacklist & Audit Report", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });

    const gHeaders = await getGuardHeaders(page, state.societyCode!, state.guardPasscode!);

    const staffSetup = await page.evaluate(async (flatId) => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };

      const listRes = await fetch("/api/admin/staff", { headers });
      const listJson = await listRes.json().catch(() => ({}));
      let staffId = listJson?.data?.[0]?.staff_id;

      if (!staffId) {
        const createRes = await fetch("/api/admin/staff", {
          method: "POST",
          headers,
          body: JSON.stringify({
            full_name: `E2E Helper ${Date.now()}`,
            phone_number: `9555${String(Date.now()).slice(-6)}`,
            role_category: "MAID",
          }),
        });
        const createJson = await createRes.json().catch(() => ({}));
        staffId = createJson?.data?.staff_id;
      }

      if (staffId) {
        await fetch(`/api/admin/staff/${staffId}/approve`, {
          method: "POST",
          headers,
        });
      }

      if (staffId && flatId) {
        await fetch(`/api/admin/staff/${staffId}/link-flat`, {
          method: "POST",
          headers,
          body: JSON.stringify({ flat_id: flatId }),
        });
      }

      return { staffId };
    }, state.flatId);

    expect(staffSetup.staffId).toBeTruthy();
    const staffId = staffSetup.staffId;

    // Ensure staff is not already checked in from an earlier run
    await page.request.post(`${apiBase}/api/admin/staff/gate-checkout`, {
      headers: gHeaders,
      data: { staff_id: staffId, exit_gate: "Main Gate" },
    });

    // Guard logs gate check-in and check-out
    const checkinRes = await page.request.post(`${apiBase}/api/admin/staff/gate-checkin`, {
      headers: gHeaders,
      data: {
        staff_id: staffId,
        flat_id: state.flatId,
        entry_gate: "Main Gate",
        override_timing: true,
      },
    });
    expect(checkinRes.ok()).toBeTruthy();

    const checkoutRes = await page.request.post(`${apiBase}/api/admin/staff/gate-checkout`, {
      headers: gHeaders,
      data: { staff_id: staffId, exit_gate: "Main Gate" },
    });
    expect(checkoutRes.ok()).toBeTruthy();

    // Admin blacklists staff -> guard check-in must be blocked
    const blacklistOk = await page.evaluate(async (id) => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };
      const blRes = await fetch(`/api/admin/staff/${id}/blacklist`, {
        method: "POST",
        headers,
        body: JSON.stringify({ reason: "E2E Security Blacklist Verification" }),
      });
      const auditRes = await fetch("/api/admin/staff/reports/blacklist-audit", {
        headers,
      });
      return { blOk: blRes.ok, auditOk: auditRes.ok };
    }, staffId);

    expect(blacklistOk.blOk).toBeTruthy();
    expect(blacklistOk.auditOk).toBeTruthy();

    const blockedCheckin = await page.request.post(`${apiBase}/api/admin/staff/gate-checkin`, {
      headers: gHeaders,
      data: { staff_id: staffId, entry_gate: "Main Gate", override_timing: true },
    });
    expect(blockedCheckin.ok()).toBeFalsy();

    // Unblacklist to restore clean state
    await page.evaluate(async (id) => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      await fetch(`/api/admin/staff/${id}/unblacklist`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason: "E2E Cleanup" }),
      });
    }, staffId);
  });

  test("11.4 Guard Geofence: records out-of-perimeter location ping and loads admin geofence dashboard", async ({
    page,
  }) => {
    const state = loadRunState();
    const gHeaders = await getGuardHeaders(page, state.societyCode!, state.guardPasscode!);

    // Send an out-of-perimeter coordinate ping (approx +0.05 deg away from society center)
    const pingRes = await page.request.post(`${apiBase}/api/guard/location-ping`, {
      headers: gHeaders,
      data: {
        latitude: 23.08,
        longitude: 72.62,
        accuracy_meters: 15,
      },
    });
    expect(pingRes.ok()).toBeTruthy();

    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    const geofenceOk = await page.evaluate(async () => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const res = await fetch("/api/admin/geofence", {
        headers: { Authorization: `Bearer ${token}` },
      });
      return res.ok;
    });
    expect(geofenceOk).toBeTruthy();
  });
});
