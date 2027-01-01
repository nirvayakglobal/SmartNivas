import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  authenticateSuperAdminViaApi,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";
import {
  deleteCommitteeRoleViaApi,
  seedCommitteeRoleViaApi,
} from "../../shared/api-fixtures/societySeedFactory";

test.describe("API Contracts — Zero-Knowledge Isolation, Guard Privacy & RBAC", () => {
  test("blocks SUPER_ADMIN from all private society endpoints (403)", async ({
    request,
  }) => {
    const superAdminSession = await authenticateSuperAdminViaApi(request);
    const apiBaseUrl = resolveApiBaseUrl();
    const privateEndpoints = [
      "/api/admin/residents",
      "/api/admin/billing/ledger",
      "/api/admin/ads/",
      "/api/admin/visitor-logs",
      "/api/admin/accounts-payable/vouchers",
    ];

    for (const endpointPath of privateEndpoints) {
      const endpointResponse = await request.get(
        `${apiBaseUrl}${endpointPath}`,
        {
          headers: { Authorization: `Bearer ${superAdminSession.accessToken}` },
        }
      );
      expect(endpointResponse.status()).toBe(403);
    }
  });

  test("enforces Zero Resident Phone Exposure in Guard flats-lookup", async ({
    request,
  }) => {
    const guardSession = await authenticateGuardViaApi(request);
    const apiBaseUrl = resolveApiBaseUrl();

    const flatsResponse = await request.get(
      `${apiBaseUrl}/api/guard/flats-lookup`,
      {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
      }
    );
    expect(flatsResponse.ok()).toBeTruthy();
    const flatsBody = await flatsResponse.json();
    const serializedPayload = JSON.stringify(flatsBody);
    expect(serializedPayload).not.toContain("phone_number");
    expect(serializedPayload).not.toContain("resident_phone");
  });

  test("enforces bifurcated Committee RBAC permissions on mobile endpoints", async ({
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
      const assignResponse = await request.post(
        `${apiBaseUrl}/api/admin/committee/members/assign`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            user_id: residentUserId,
            role_id: restrictedRole.roleId,
            portfolio_title: "E2E Notices Volunteer",
          },
        }
      );
      expect(assignResponse.ok()).toBeTruthy();

      const freshMemberSession = await authenticateMemberViaOtpApi(request);
      const paymentListResponse = await request.get(
        `${apiBaseUrl}/api/member/committee/payment-submissions`,
        {
          headers: { Authorization: `Bearer ${freshMemberSession.accessToken}` },
        }
      );
      expect(paymentListResponse.status()).toBe(403);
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

  test("rejects unauthenticated requests with 401 and serves OpenAPI docs", async ({
    request,
  }) => {
    const apiBaseUrl = resolveApiBaseUrl();

    const unauthResponse = await request.get(
      `${apiBaseUrl}/api/admin/residents`
    );
    expect(unauthResponse.status()).toBe(401);

    const openapiResponse = await request.get(`${apiBaseUrl}/api/openapi.json`);
    expect(openapiResponse.ok()).toBeTruthy();
  });
});
