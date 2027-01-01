import {
  APIRequestContext,
  expect,
} from "../e2e/node_modules/@playwright/test";
import {
  resolveApiBaseUrl,
  authenticateSuperAdminViaApi,
  authenticateSocietyAdminViaApi,
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  AuthenticatedSession,
} from "../e2e/shared/api-fixtures/apiClient";
import {
  seedAdvertisementViaApi,
  deleteAdvertisementViaApi,
  seedCommitteeRoleViaApi,
  deleteCommitteeRoleViaApi,
  SeededAdvertisement,
} from "../e2e/shared/api-fixtures/societySeedFactory";

export {
  resolveApiBaseUrl,
  authenticateSuperAdminViaApi,
  authenticateSocietyAdminViaApi,
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  seedAdvertisementViaApi,
  deleteAdvertisementViaApi,
  seedCommitteeRoleViaApi,
  deleteCommitteeRoleViaApi,
};
export type { AuthenticatedSession, SeededAdvertisement };

export interface SeededSociety {
  societyId: number;
  societyLegalName: string;
  societyUniqueCode: string;
  bootstrapAdminUserId: number;
  bootstrapActivationToken: string;
  activationLink: string;
  adminPhone: string;
}

export interface SeededFlat {
  flatId: number;
  wingName: string;
  flatNumber: string;
  floorNumber: number;
}

export interface SeededGate {
  gateId: number;
  gateName: string;
}

export interface SeededGuard {
  userId: number;
  fullName: string;
  phoneNumber: string;
  pin: string;
}

export interface SeededResident {
  userId: number;
  fullName: string;
  phoneNumber: string;
  wingName: string;
  flatNumber: string;
  approvalStatus: "APPROVED" | "PENDING" | "REJECTED";
}

export interface SeededPoll {
  pollId: number;
  title: string;
}

export interface SeededHelpdeskTicket {
  ticketId: number;
  ticketNumber: string;
  title: string;
}

export interface SeededGuestPasscode {
  passcode: string;
  visitorName: string;
}

export interface CleanupRegistry {
  advertisementIds: number[];
  committeeRoleIds: number[];
  pollIds: number[];
  ticketIds: number[];
  flatIds: number[];
  guardUserIds: number[];
  residentUserIds: number[];
}

export function createCleanupRegistry(): CleanupRegistry {
  return {
    advertisementIds: [],
    committeeRoleIds: [],
    pollIds: [],
    ticketIds: [],
    flatIds: [],
    guardUserIds: [],
    residentUserIds: [],
  };
}

export async function seedSocietyViaApi(
  request: APIRequestContext,
  superAdminToken: string,
  overrides?: Partial<{
    society_legal_name: string;
    society_unique_code: string;
    city_name: string;
    state_name: string;
    rwa_contact_person_name: string;
    rwa_contact_phone_number: string;
    subscribed_plan_id: number;
    billable_flats_count: number;
  }>
): Promise<SeededSociety> {
  const apiBaseUrl = resolveApiBaseUrl();
  const uniqueSuffix = `${Date.now()}${Math.floor(Math.random() * 100)}`.slice(-8);
  let planId = overrides?.subscribed_plan_id;
  if (!planId) {
    const plansResponse = await request.get(`${apiBaseUrl}/api/central/plans`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    expect(plansResponse.ok()).toBeTruthy();
    const plansBody = await plansResponse.json();
    const activePlan = (plansBody?.data || []).find(
      (p: { is_active?: boolean }) => p.is_active !== false
    );
    planId = activePlan?.plan_id || 1;
  }

  const adminPhone =
    overrides?.rwa_contact_phone_number || `91${uniqueSuffix}`;
  const societyLegalName =
    overrides?.society_legal_name || `QA Society ${uniqueSuffix}`;

  const response = await request.post(`${apiBaseUrl}/api/central/clients`, {
    headers: { Authorization: `Bearer ${superAdminToken}` },
    data: {
      society_legal_name: societyLegalName,
      society_unique_code: overrides?.society_unique_code,
      city_name: overrides?.city_name || "Ahmedabad",
      state_name: overrides?.state_name || "Gujarat",
      rwa_contact_person_name:
        overrides?.rwa_contact_person_name || `QA Admin ${uniqueSuffix}`,
      rwa_contact_phone_number: adminPhone,
      subscribed_plan_id: planId,
      billable_flats_count: overrides?.billable_flats_count ?? 50,
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return {
    societyId: body.data.society_id,
    societyLegalName: body.data.society_legal_name,
    societyUniqueCode: body.data.society_unique_code,
    bootstrapAdminUserId: body.data.bootstrap_admin_user_id,
    bootstrapActivationToken: body.data.bootstrap_activation_token,
    activationLink: body.data.activation_link,
    adminPhone,
  };
}

export async function activateSocietyAdminViaApi(
  request: APIRequestContext,
  activationToken: string,
  newPassword: string,
  fullName?: string
): Promise<Record<string, unknown>> {
  const apiBaseUrl = resolveApiBaseUrl();
  const response = await request.post(
    `${apiBaseUrl}/api/auth/activate-society-admin`,
    {
      data: {
        token: activationToken,
        new_password: newPassword,
        ...(fullName ? { full_name: fullName } : {}),
      },
    }
  );
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  return body.data;
}

export async function seedWingsAndFlatsViaApi(
  request: APIRequestContext,
  adminToken: string,
  config?: Partial<{
    wing_names: string[];
    start_floor_number: number;
    end_floor_number: number;
    flats_per_floor_count: number;
    numbering_pattern: "FLOOR_PREFIX" | "CONTINUOUS";
  }>
): Promise<Record<string, unknown>> {
  const apiBaseUrl = resolveApiBaseUrl();
  const response = await request.post(
    `${apiBaseUrl}/api/admin/topology/bulk-generate`,
    {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {
        wing_names: config?.wing_names || ["A", "B"],
        start_floor_number: config?.start_floor_number ?? 1,
        end_floor_number: config?.end_floor_number ?? 2,
        flats_per_floor_count: config?.flats_per_floor_count ?? 2,
        numbering_pattern: config?.numbering_pattern || "FLOOR_PREFIX",
      },
    }
  );
  expect(response.status()).toBe(201);
  const body = await response.json();
  return body.data;
}

export async function seedSingleFlatViaApi(
  request: APIRequestContext,
  adminToken: string,
  payload: {
    wing_name: string;
    floor_number: number;
    flat_number: string;
    occupancy_status?: "VACANT" | "OWNER_OCCUPIED" | "TENANT_OCCUPIED";
  }
): Promise<SeededFlat> {
  const apiBaseUrl = resolveApiBaseUrl();
  const response = await request.post(`${apiBaseUrl}/api/admin/topology/flats`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: {
      wing_name: payload.wing_name,
      floor_number: payload.floor_number,
      flat_number: payload.flat_number,
      occupancy_status: payload.occupancy_status || "VACANT",
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return {
    flatId: body.data.flat_id,
    wingName: payload.wing_name,
    flatNumber: payload.flat_number,
    floorNumber: payload.floor_number,
  };
}

export async function deleteFlatViaApi(
  request: APIRequestContext,
  adminToken: string,
  flatId: number
): Promise<void> {
  const apiBaseUrl = resolveApiBaseUrl();
  await request.delete(`${apiBaseUrl}/api/admin/topology/flats/${flatId}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
}

export async function seedGateViaApi(
  request: APIRequestContext,
  adminToken: string,
  gateName = `QA Gate ${Date.now()}`
): Promise<SeededGate> {
  const apiBaseUrl = resolveApiBaseUrl();
  const response = await request.post(`${apiBaseUrl}/api/admin/gates`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { gate_name: gateName },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return {
    gateId: body.data.gate_id,
    gateName,
  };
}

export async function seedGuardViaApi(
  request: APIRequestContext,
  adminToken: string,
  overrides?: Partial<{
    full_name: string;
    phone_number: string;
    pin: string;
  }>
): Promise<SeededGuard> {
  const apiBaseUrl = resolveApiBaseUrl();
  const uniqueSuffix = `${Date.now()}${Math.floor(Math.random() * 100)}`.slice(-8);
  const fullName = overrides?.full_name || `QA Guard ${uniqueSuffix}`;
  const phoneNumber = overrides?.phone_number || `92${uniqueSuffix}`;
  const pin = overrides?.pin || String(1000 + (Date.now() % 9000));

  const response = await request.post(`${apiBaseUrl}/api/admin/guards`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: {
      full_name: fullName,
      phone_number: phoneNumber,
      pin,
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return {
    userId: body.data.user_id,
    fullName,
    phoneNumber,
    pin,
  };
}

export async function deactivateGuardViaApi(
  request: APIRequestContext,
  adminToken: string,
  guardUserId: number
): Promise<void> {
  const apiBaseUrl = resolveApiBaseUrl();
  await request.patch(
    `${apiBaseUrl}/api/admin/guards/${guardUserId}/status`,
    {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { is_active: false },
    }
  );
}

export async function seedResidentViaApi(
  request: APIRequestContext,
  adminToken: string,
  payload: {
    wing_name: string;
    flat_number: string;
    full_name?: string;
    phone_number?: string;
    resident_type?: "OWNER" | "TENANT" | "FAMILY_MEMBER";
    approval_status?: "APPROVED" | "PENDING" | "REJECTED";
  }
): Promise<SeededResident> {
  const apiBaseUrl = resolveApiBaseUrl();
  const uniqueSuffix = `${Date.now()}${Math.floor(Math.random() * 100)}`.slice(-8);
  const fullName = payload.full_name || `QA Resident ${uniqueSuffix}`;
  const phoneNumber = payload.phone_number || `93${uniqueSuffix}`;
  const approvalStatus = payload.approval_status || "APPROVED";

  const response = await request.post(`${apiBaseUrl}/api/admin/residents`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: {
      full_name: fullName,
      phone_number: phoneNumber,
      wing_name: payload.wing_name,
      flat_number: payload.flat_number,
      resident_type: payload.resident_type || "OWNER",
      approval_status: approvalStatus,
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return {
    userId: body.data.user_id,
    fullName,
    phoneNumber,
    wingName: payload.wing_name,
    flatNumber: payload.flat_number,
    approvalStatus,
  };
}

export async function updateResidentApprovalViaApi(
  request: APIRequestContext,
  adminToken: string,
  residentUserId: number,
  approvalStatus: "APPROVED" | "PENDING" | "REJECTED"
): Promise<void> {
  const apiBaseUrl = resolveApiBaseUrl();
  const response = await request.patch(
    `${apiBaseUrl}/api/admin/residents/${residentUserId}/approval`,
    {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { approval_status: approvalStatus },
    }
  );
  expect(response.ok()).toBeTruthy();
}

export async function deleteResidentViaApi(
  request: APIRequestContext,
  adminToken: string,
  residentUserId: number
): Promise<void> {
  const apiBaseUrl = resolveApiBaseUrl();
  await request.delete(
    `${apiBaseUrl}/api/admin/residents/${residentUserId}`,
    {
      headers: { Authorization: `Bearer ${adminToken}` },
    }
  );
}

export async function seedNoticeViaApi(
  request: APIRequestContext,
  adminToken: string,
  overrides?: Partial<{ notice_title: string; notice_body_content: string }>
): Promise<{ noticeTitle: string }> {
  const apiBaseUrl = resolveApiBaseUrl();
  const uniqueSuffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const noticeTitle = overrides?.notice_title || `QA Seeded Notice ${uniqueSuffix}`;
  const noticeBody =
    overrides?.notice_body_content ||
    "Automated QA notice seeded via API for isolated cross-platform verification.";

  const response = await request.post(`${apiBaseUrl}/api/admin/notices`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: {
      notice_title: noticeTitle,
      notice_body_content: noticeBody,
      attachments: [],
    },
  });
  expect(response.status()).toBe(201);
  return { noticeTitle };
}

export async function seedPollViaApi(
  request: APIRequestContext,
  adminToken: string,
  overrides?: Partial<{
    title: string;
    description: string;
    poll_type: "SINGLE" | "MULTIPLE";
    options: string[];
  }>
): Promise<SeededPoll> {
  const apiBaseUrl = resolveApiBaseUrl();
  const uniqueSuffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const title = overrides?.title || `QA Seeded Poll ${uniqueSuffix}`;

  const response = await request.post(`${apiBaseUrl}/api/community/polls`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: {
      title,
      description: overrides?.description || "API-seeded poll for QA automation.",
      poll_type: overrides?.poll_type || "SINGLE",
      options: overrides?.options || ["Approve Proposal", "Defer Proposal"],
    },
  });
  expect(response.status()).toBe(201);
  const body = await response.json();
  return {
    pollId: body.data.poll_id,
    title,
  };
}

export async function closePollViaApi(
  request: APIRequestContext,
  adminToken: string,
  pollId: number
): Promise<void> {
  const apiBaseUrl = resolveApiBaseUrl();
  await request.patch(`${apiBaseUrl}/api/community/polls/${pollId}/status`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: { poll_status: "CLOSED" },
  });
}

export async function seedHelpdeskTicketViaApi(
  request: APIRequestContext,
  memberOrAdminToken: string,
  overrides?: Partial<{
    category_id: number | string;
    title: string;
    description: string;
    priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  }>
): Promise<SeededHelpdeskTicket> {
  const apiBaseUrl = resolveApiBaseUrl();
  let categoryId = overrides?.category_id;
  if (!categoryId) {
    const categoriesResponse = await request.get(
      `${apiBaseUrl}/api/admin/helpdesk/categories`,
      { headers: { Authorization: `Bearer ${memberOrAdminToken}` } }
    );
    const categoriesBody = await categoriesResponse.json();
    const categoriesList = categoriesBody?.data || [];
    categoryId = categoriesList[0]?.category_id || 1;
  }

  const uniqueSuffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const title = overrides?.title || `QA Seeded Ticket ${uniqueSuffix}`;

  const response = await request.post(
    `${apiBaseUrl}/api/admin/helpdesk/tickets`,
    {
      headers: { Authorization: `Bearer ${memberOrAdminToken}` },
      data: {
        category_id: categoryId,
        title,
        description:
          overrides?.description ||
          "API-seeded helpdesk ticket for isolated QA verification.",
        priority: overrides?.priority || "MEDIUM",
      },
    }
  );
  expect(response.status()).toBe(201);
  const body = await response.json();
  return {
    ticketId: body.data.ticket_id,
    ticketNumber: body.data.ticket_number || "",
    title,
  };
}

export async function closeHelpdeskTicketViaApi(
  request: APIRequestContext,
  token: string,
  ticketId: number
): Promise<void> {
  const apiBaseUrl = resolveApiBaseUrl();
  await request.put(
    `${apiBaseUrl}/api/admin/helpdesk/tickets/${ticketId}/status`,
    {
      headers: { Authorization: `Bearer ${token}` },
      data: { status: "CLOSED" },
    }
  );
}

export async function seedPreApprovalPasscodeViaApi(
  request: APIRequestContext,
  memberToken: string,
  visitorName = `QA Guest ${Date.now()}`,
  validHours = 12
): Promise<SeededGuestPasscode> {
  const apiBaseUrl = resolveApiBaseUrl();
  const response = await request.post(
    `${apiBaseUrl}/api/member/pre-approve-guest`,
    {
      headers: { Authorization: `Bearer ${memberToken}` },
      data: {
        expected_visitor_name: visitorName,
        visitor_category: "GUEST",
        valid_hours: validHours,
      },
    }
  );
  expect(response.status()).toBe(201);
  const body = await response.json();
  return {
    passcode: String(body.data.passcode),
    visitorName,
  };
}

export async function seedGeofenceConfigViaApi(
  request: APIRequestContext,
  adminToken: string,
  config: {
    tracking_enabled: boolean;
    center_latitude: number;
    center_longitude: number;
    radius_meters: number;
  }
): Promise<void> {
  const apiBaseUrl = resolveApiBaseUrl();
  const response = await request.put(`${apiBaseUrl}/api/admin/geofence`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: config,
  });
  expect(response.ok()).toBeTruthy();
}

export async function cleanupSeededArtifacts(
  request: APIRequestContext,
  adminToken: string,
  registry: CleanupRegistry
): Promise<void> {
  for (const residentUserId of registry.residentUserIds) {
    await deleteResidentViaApi(request, adminToken, residentUserId).catch(() => {});
  }
  for (const guardUserId of registry.guardUserIds) {
    await deactivateGuardViaApi(request, adminToken, guardUserId).catch(() => {});
  }
  for (const flatId of registry.flatIds) {
    await deleteFlatViaApi(request, adminToken, flatId).catch(() => {});
  }
  for (const adId of registry.advertisementIds) {
    await deleteAdvertisementViaApi(request, adminToken, adId).catch(() => {});
  }
  for (const roleId of registry.committeeRoleIds) {
    await deleteCommitteeRoleViaApi(request, adminToken, roleId).catch(() => {});
  }
  for (const pollId of registry.pollIds) {
    await closePollViaApi(request, adminToken, pollId).catch(() => {});
  }
  for (const ticketId of registry.ticketIds) {
    await closeHelpdeskTicketViaApi(request, adminToken, ticketId).catch(() => {});
  }
}
