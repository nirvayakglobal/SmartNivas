import { APIRequestContext, expect } from "@playwright/test";
import { resolveApiBaseUrl } from "./apiClient";

export interface SeededAdvertisement {
  adId: number;
  advertiserName: string;
  adTitle: string;
}

export async function seedAdvertisementViaApi(
  request: APIRequestContext,
  adminToken: string,
  overrides?: Partial<{
    advertiser_name: string;
    ad_title: string;
    earning_amount_inr: number;
    payment_status: "PENDING" | "RECEIVED" | "PARTIAL";
    received_amount_inr: number;
    is_active: boolean;
  }>
): Promise<SeededAdvertisement> {
  const apiBaseUrl = resolveApiBaseUrl();
  const uniqueSuffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const todayIso = new Date().toISOString().slice(0, 10);
  const yesterdayIso = new Date(Date.now() - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const endIso = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const advertiserName =
    overrides?.advertiser_name || `Seeded Sponsor ${uniqueSuffix}`;
  const adTitle = overrides?.ad_title || `Seeded Offer ${uniqueSuffix}`;

  const createResponse = await request.post(`${apiBaseUrl}/api/admin/ads/`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: {
      advertiser_name: advertiserName,
      ad_title: adTitle,
      ad_description: "API-seeded advertisement for isolated E2E test.",
      contact_email: "seeded@example.com",
      contact_phone: "9876543210",
      cta_label: "Claim Offer",
      target_url: "https://example.com/offer",
      earning_amount_inr: overrides?.earning_amount_inr ?? 5000,
      received_amount_inr: overrides?.received_amount_inr ?? 5000,
      payment_status: overrides?.payment_status ?? "RECEIVED",
      payment_reference: `UTR-SEED-${uniqueSuffix}`,
      payment_received_date: todayIso,
      start_date: yesterdayIso,
      end_date: endIso,
      is_active: overrides?.is_active ?? true,
    },
  });
  expect(createResponse.status()).toBe(201);
  const createBody = await createResponse.json();
  return {
    adId: createBody.data.ad_id,
    advertiserName,
    adTitle,
  };
}

export async function deleteAdvertisementViaApi(
  request: APIRequestContext,
  adminToken: string,
  adId: number
): Promise<void> {
  const apiBaseUrl = resolveApiBaseUrl();
  await request.delete(`${apiBaseUrl}/api/admin/ads/${adId}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
}

export async function seedCommitteeRoleViaApi(
  request: APIRequestContext,
  adminToken: string,
  webPermissions: string[],
  mobilePermissions: string[]
): Promise<{ roleId: number; roleName: string }> {
  const apiBaseUrl = resolveApiBaseUrl();
  const roleName = `E2E Role ${Date.now()}`;
  const createResponse = await request.post(
    `${apiBaseUrl}/api/admin/committee/roles`,
    {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {
        role_name: roleName,
        description: "API-seeded RBAC test role",
        is_admin_role: false,
        web_permissions: webPermissions,
        mobile_permissions: mobilePermissions,
      },
    }
  );
  expect(createResponse.status()).toBe(201);
  const createBody = await createResponse.json();
  return {
    roleId: createBody.data.role_id,
    roleName,
  };
}

export async function deleteCommitteeRoleViaApi(
  request: APIRequestContext,
  adminToken: string,
  roleId: number
): Promise<void> {
  const apiBaseUrl = resolveApiBaseUrl();
  await request.delete(`${apiBaseUrl}/api/admin/committee/roles/${roleId}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
}
