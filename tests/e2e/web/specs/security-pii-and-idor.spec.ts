import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  authenticateSuperAdminViaApi,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";

test.describe("Security, PII/KYC Protection & Cross-Tenant IDOR Suite", () => {
  test("blocks unauthenticated /uploads/* access (401) and rejects SVG uploads (400)", async ({
    request,
  }) => {
    const apiBaseUrl = resolveApiBaseUrl();
    const adminSession = await authenticateSocietyAdminViaApi(request);

    const unauthUploadRes = await request.get(
      `${apiBaseUrl}/uploads/Society_1/kyc/nonexistent.pdf`
    );
    expect(unauthUploadRes.status()).toBe(401);

    const svgRes = await request.post(`${apiBaseUrl}/api/admin/notices`, {
      headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      data: {
        notice_title: "SVG XSS Check",
        notice_body_content: "Testing SVG block",
        attachments: [
          {
            file_name: "xss.svg",
            file_path_or_url:
              "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+",
          },
        ],
      },
    });
    expect(svgRes.status()).toBe(400);
  });

  test("blocks SUPER_ADMIN from Guard and Member portals (403 Privacy Wall)", async ({
    request,
  }) => {
    const apiBaseUrl = resolveApiBaseUrl();
    const superAdmin = await authenticateSuperAdminViaApi(request);

    for (const path of [
      "/api/guard/flats-lookup",
      "/api/guard/active-visitors",
      "/api/member/pending-visitors",
      "/api/member/vehicles",
      "/api/community/polls",
    ]) {
      const res = await request.get(`${apiBaseUrl}${path}`, {
        headers: { Authorization: `Bearer ${superAdmin.accessToken}` },
      });
      expect(res.status()).toBe(403);
    }
  });

  test("strips resident_phone from Guard APIs and redacts Aadhaar/PINs for Residents in Staff API", async ({
    request,
  }) => {
    const apiBaseUrl = resolveApiBaseUrl();
    const guardSession = await authenticateGuardViaApi(request);
    const memberSession = await authenticateMemberViaOtpApi(request);

    const guardFlatsRes = await request.get(`${apiBaseUrl}/api/guard/flats-lookup`, {
      headers: { Authorization: `Bearer ${guardSession.accessToken}` },
    });
    expect(guardFlatsRes.ok()).toBeTruthy();
    const guardFlatsJson = JSON.stringify(await guardFlatsRes.json());
    expect(guardFlatsJson).not.toContain("phone_number");
    expect(guardFlatsJson).not.toContain("resident_phone");

    const memberStaffRes = await request.get(`${apiBaseUrl}/api/admin/staff`, {
      headers: { Authorization: `Bearer ${memberSession.accessToken}` },
    });
    expect(memberStaffRes.ok()).toBeTruthy();
    const memberStaffBody = JSON.stringify(await memberStaffRes.json());
    expect(memberStaffBody).not.toContain("id_proof_number");
    expect(memberStaffBody).not.toContain("id_proof_document_url");
    expect(memberStaffBody).not.toContain("pass_code");
    expect(memberStaffBody).not.toContain("resident_phone");

    const memberCsvRes = await request.get(
      `${apiBaseUrl}/api/admin/staff/reports/attendance-log?format=csv`,
      { headers: { Authorization: `Bearer ${memberSession.accessToken}` } }
    );
    expect(memberCsvRes.status()).toBe(403);
  });

  test("blocks Guard from Billing ledger and blocks Resident from accessing another flat's ledger (403)", async ({
    request,
  }) => {
    const apiBaseUrl = resolveApiBaseUrl();
    const guardSession = await authenticateGuardViaApi(request);
    const memberSession = await authenticateMemberViaOtpApi(request);
    const ownFlatId = Number(memberSession.userRecord.flat_id || 1);
    const otherFlatId = ownFlatId + 999;

    const guardLedgerRes = await request.get(
      `${apiBaseUrl}/api/admin/billing/ledger/${ownFlatId}`,
      { headers: { Authorization: `Bearer ${guardSession.accessToken}` } }
    );
    expect(guardLedgerRes.status()).toBe(403);

    const otherFlatLedgerRes = await request.get(
      `${apiBaseUrl}/api/admin/billing/ledger/${otherFlatId}`,
      { headers: { Authorization: `Bearer ${memberSession.accessToken}` } }
    );
    expect(otherFlatLedgerRes.status()).toBe(403);
  });
});
