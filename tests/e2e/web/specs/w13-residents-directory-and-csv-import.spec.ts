import { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import { ResidentDirectoryPage } from "../pages/ResidentDirectoryPage";

interface MockDocumentRecord {
  document_id: number;
  document_type: string;
  document_title: string;
  file_name: string;
  file_path_or_url: string;
  file_size_bytes: number;
  created_at?: string;
}

interface MockResidentRecord {
  user_id: number;
  full_name: string;
  phone_number: string;
  wing_name: string;
  flat_number: string;
  flat_id: number;
  resident_type: "OWNER" | "OWNER_FAMILY" | "TENANT" | "TENANT_FAMILY" | "FAMILY_MEMBER" | "PAST_OWNER";
  approval_status: "APPROVED" | "PENDING" | "REJECTED";
  relationship_type?: string | null;
  stays_regularly?: boolean;
  receive_security_alerts?: boolean;
  is_active?: boolean;
  created_at?: string;
  documents: MockDocumentRecord[];
}

interface MockFlatRecord {
  flat_id: number;
  wing_name: string;
  floor_number: number;
  flat_number: string;
  occupancy_status: "VACANT" | "OWNER_OCCUPIED" | "TENANT_OCCUPIED";
  flat_type?: string;
  members?: MockResidentRecord[];
}

interface MockWingRecord {
  wing_id: number;
  wing_name: string;
}

interface MockOwnershipHistoryRecord {
  history_id: number;
  flat_id: number;
  previous_owner_name: string;
  previous_owner_phone: string | null;
  new_owner_name: string;
  new_owner_phone: string;
  transfer_sale_date: string;
  transfer_fee_inr: number;
  society_development_fund_inr: number;
  payment_mode: string;
  payment_reference_number: string | null;
  transfer_remarks: string | null;
  sale_deed_document_url: string | null;
  sale_deed_document_filename: string | null;
  admin_recorder_name?: string;
}

const INITIAL_WINGS: MockWingRecord[] = [
  { wing_id: 1, wing_name: "A" },
  { wing_id: 2, wing_name: "B" },
];

const INITIAL_RESIDENTS: MockResidentRecord[] = [
  {
    user_id: 101,
    full_name: "Rameshbhai Patel",
    phone_number: "9825111111",
    wing_name: "A",
    flat_number: "101",
    flat_id: 11,
    resident_type: "OWNER",
    approval_status: "APPROVED",
    stays_regularly: true,
    receive_security_alerts: true,
    is_active: true,
    created_at: "2026-01-10T09:00:00Z",
    documents: [
      {
        document_id: 501,
        document_type: "AADHAAR_CARD",
        document_title: "Aadhaar Card",
        file_name: "ramesh_aadhaar.png",
        file_path_or_url:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        file_size_bytes: 24576,
        created_at: "2026-01-10T09:00:00Z",
      },
    ],
  },
  {
    user_id: 102,
    full_name: "Kavita Patel",
    phone_number: "9825111112",
    wing_name: "A",
    flat_number: "101",
    flat_id: 11,
    resident_type: "OWNER_FAMILY",
    approval_status: "APPROVED",
    relationship_type: "SPOUSE",
    stays_regularly: true,
    receive_security_alerts: false,
    is_active: true,
    created_at: "2026-01-11T09:00:00Z",
    documents: [],
  },
  {
    user_id: 103,
    full_name: "Priya Sharma",
    phone_number: "9825333333",
    wing_name: "B",
    flat_number: "201",
    flat_id: 21,
    resident_type: "TENANT",
    approval_status: "PENDING",
    stays_regularly: true,
    receive_security_alerts: true,
    is_active: true,
    created_at: "2026-02-01T10:30:00Z",
    documents: [
      {
        document_id: 502,
        document_type: "RENT_AGREEMENT",
        document_title: "Rent Agreement",
        file_name: "rent_agreement.pdf",
        file_path_or_url: "data:application/pdf;base64,JVBERi0xLjQK",
        file_size_bytes: 102400,
        created_at: "2026-02-01T10:30:00Z",
      },
    ],
  },
  {
    user_id: 104,
    full_name: "Sureshbhai Shah",
    phone_number: "9825222222",
    wing_name: "A",
    flat_number: "102",
    flat_id: 12,
    resident_type: "OWNER",
    approval_status: "PENDING",
    stays_regularly: false,
    receive_security_alerts: true,
    is_active: true,
    created_at: "2026-02-05T11:00:00Z",
    documents: [],
  },
];

const INITIAL_FLATS: MockFlatRecord[] = [
  {
    flat_id: 11,
    wing_name: "A",
    floor_number: 1,
    flat_number: "101",
    occupancy_status: "OWNER_OCCUPIED",
    flat_type: "3BHK",
  },
  {
    flat_id: 12,
    wing_name: "A",
    floor_number: 1,
    flat_number: "102",
    occupancy_status: "OWNER_OCCUPIED",
    flat_type: "REGULAR",
  },
  {
    flat_id: 13,
    wing_name: "A",
    floor_number: 2,
    flat_number: "201",
    occupancy_status: "VACANT",
    flat_type: "REGULAR",
  },
  {
    flat_id: 21,
    wing_name: "B",
    floor_number: 2,
    flat_number: "201",
    occupancy_status: "TENANT_OCCUPIED",
    flat_type: "2BHK",
  },
];

const INITIAL_OWNERSHIP_HISTORY: Record<number, MockOwnershipHistoryRecord[]> = {
  11: [
    {
      history_id: 901,
      flat_id: 11,
      previous_owner_name: "Maheshbhai Desai",
      previous_owner_phone: "9825999999",
      new_owner_name: "Rameshbhai Patel",
      new_owner_phone: "9825111111",
      transfer_sale_date: "2025-11-15",
      transfer_fee_inr: 15000,
      society_development_fund_inr: 10000,
      payment_mode: "NEFT_RTGS",
      payment_reference_number: "UTR11223344",
      transfer_remarks: "Society NOC issued after clearance.",
      sale_deed_document_url:
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      sale_deed_document_filename: "sale_deed_101.png",
      admin_recorder_name: "Society Secretary",
    },
  ],
};

async function seedSocietyAdminSession(
  page: Page,
  overrides?: {
    web_permissions?: string[];
    is_admin_role?: boolean;
  }
): Promise<void> {
  await page.addInitScript((sessionOverrides) => {
    localStorage.setItem("smart_nivas_auth_token", "mock-society-admin-jwt");
    localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify({
        user_id: 10,
        full_name: "Ketanbhai Shah",
        user_role: "SOCIETY_ADMIN",
        is_admin_role: sessionOverrides?.is_admin_role ?? true,
        web_permissions: sessionOverrides?.web_permissions,
      })
    );
    localStorage.setItem(
      "smart_nivas_society_profile",
      JSON.stringify({
        society_id: 101,
        society_legal_name: "Shaligram Prime RWA",
        enable_notice_board: true,
      })
    );
  }, overrides);
}

async function mockResidentDirectoryApis(
  page: Page,
  options?: {
    wings?: MockWingRecord[];
    flats?: MockFlatRecord[];
    residents?: MockResidentRecord[];
    ownershipHistory?: Record<number, MockOwnershipHistoryRecord[]>;
    maxFlatsAllowed?: number;
  }
) {
  let wingsStore: MockWingRecord[] = (options?.wings ?? INITIAL_WINGS).map((w) => ({ ...w }));
  let flatsStore: MockFlatRecord[] = (options?.flats ?? INITIAL_FLATS).map((f) => ({ ...f }));
  let residentsStore: MockResidentRecord[] = (options?.residents ?? INITIAL_RESIDENTS).map((r) => ({
    ...r,
    documents: (r.documents ?? []).map((d) => ({ ...d })),
  }));
  const historyStore: Record<number, MockOwnershipHistoryRecord[]> = {};
  for (const [key, list] of Object.entries(options?.ownershipHistory ?? INITIAL_OWNERSHIP_HISTORY)) {
    historyStore[Number(key)] = list.map((h) => ({ ...h }));
  }

  const maxFlatsAllowed = options?.maxFlatsAllowed ?? 50;
  let nextResidentId = 300;
  let nextFlatId = 400;
  let nextHistoryId = 1000;

  const buildTopologyResponse = () => {
    const flatsWithMembers = flatsStore.map((flat) => ({
      ...flat,
      members: residentsStore.filter((r) => r.flat_id === flat.flat_id),
    }));
    return {
      success: true,
      data: {
        wings: wingsStore,
        flats: flatsWithMembers,
        max_flats_allowed: maxFlatsAllowed,
        billable_flats_count: maxFlatsAllowed,
        pricing_model: "FIXED",
      },
    };
  };

  await page.route("**/api/admin/topology/bulk-generate", async (route) => {
    const payload = route.request().postDataJSON() as Record<string, any>;
    const wingsConfig = (payload?.topology_config?.wings_config ?? []) as Array<Record<string, any>>;
    let createdCount = 0;
    for (const wingCfg of wingsConfig) {
      const wingName = String(wingCfg.wing_name || "A").toUpperCase();
      if (!wingsStore.some((w) => w.wing_name === wingName)) {
        wingsStore.push({ wing_id: wingsStore.length + 1, wing_name: wingName });
      }
      if (Array.isArray(wingCfg.custom_flats)) {
        for (const customFlat of wingCfg.custom_flats) {
          flatsStore.push({
            flat_id: nextFlatId++,
            wing_name: wingName,
            floor_number: Number(customFlat.floor_number || 1),
            flat_number: String(customFlat.flat_number),
            occupancy_status: "VACANT",
            flat_type: "REGULAR",
          });
          createdCount += 1;
        }
      } else {
        const startFloor = Number(wingCfg.start_floor_number || 1);
        const endFloor = Number(wingCfg.end_floor_number || 1);
        const perFloor = Number(wingCfg.flats_per_floor_count || 1);
        for (let floor = startFloor; floor <= endFloor; floor++) {
          for (let unit = 1; unit <= perFloor; unit++) {
            flatsStore.push({
              flat_id: nextFlatId++,
              wing_name: wingName,
              floor_number: floor,
              flat_number: `${floor}${String(unit).padStart(2, "0")}`,
              occupancy_status: "VACANT",
              flat_type: "REGULAR",
            });
            createdCount += 1;
          }
        }
      }
    }
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: `Created ${createdCount} flats across configured wings.`,
        data: { created_count: createdCount },
      }),
    });
  });

  await page.route("**/api/admin/topology/flats**", async (route) => {
    const request = route.request();
    const method = request.method();
    const url = request.url();
    const idMatch = url.match(/\/api\/admin\/topology\/flats\/(\d+)$/);

    if (method === "POST") {
      const payload = request.postDataJSON() as Record<string, any>;
      const wingName = String(payload.wing_name || "").trim().toUpperCase();
      const flatNumber = String(payload.flat_number || "").trim().toUpperCase();
      const floorNumber = Number(payload.floor_number || 1);
      const occupancyStatus = String(payload.occupancy_status || "VACANT").toUpperCase() as MockFlatRecord["occupancy_status"];

      if (flatsStore.some((f) => f.wing_name === wingName && f.flat_number === flatNumber)) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: `Flat ${wingName}-${flatNumber} already exists.`,
          }),
        });
        return;
      }

      const newFlat: MockFlatRecord = {
        flat_id: nextFlatId++,
        wing_name: wingName,
        floor_number: floorNumber,
        flat_number: flatNumber,
        occupancy_status: occupancyStatus,
        flat_type: "REGULAR",
      };
      flatsStore.push(newFlat);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Flat ${wingName}-${flatNumber} added successfully.`,
          data: newFlat,
        }),
      });
      return;
    }

    if (method === "PATCH" && idMatch) {
      const flatId = Number(idMatch[1]);
      const payload = request.postDataJSON() as Record<string, any>;
      flatsStore = flatsStore.map((flat) =>
        flat.flat_id === flatId
          ? {
              ...flat,
              floor_number: Number(payload.floor_number ?? flat.floor_number),
              flat_number: String(payload.flat_number ?? flat.flat_number).toUpperCase(),
              occupancy_status: (payload.occupancy_status ?? flat.occupancy_status) as MockFlatRecord["occupancy_status"],
            }
          : flat
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Flat updated successfully." }),
      });
      return;
    }

    if (method === "DELETE" && idMatch) {
      const flatId = Number(idMatch[1]);
      flatsStore = flatsStore.filter((f) => f.flat_id !== flatId);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Flat deleted successfully." }),
      });
      return;
    }

    await route.continue();
  });

  await page.route("**/api/admin/topology", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(buildTopologyResponse()),
    });
  });

  await page.route("**/api/admin/flats/*/ownership-history", async (route) => {
    const match = route.request().url().match(/\/api\/admin\/flats\/(\d+)\/ownership-history$/);
    const flatId = match ? Number(match[1]) : 0;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: historyStore[flatId] ?? [],
      }),
    });
  });

  await page.route("**/api/admin/flats/*/ownership-transfer", async (route) => {
    const match = route.request().url().match(/\/api\/admin\/flats\/(\d+)\/ownership-transfer$/);
    const flatId = match ? Number(match[1]) : 0;
    const payload = route.request().postDataJSON() as Record<string, any>;
    const targetFlat = flatsStore.find((f) => f.flat_id === flatId);
    const existingOwner = residentsStore.find(
      (r) => r.flat_id === flatId && r.resident_type === "OWNER"
    );

    if (payload.deactivate_previous_owner && existingOwner) {
      existingOwner.resident_type = "PAST_OWNER";
      existingOwner.is_active = false;
    }

    const newOwnerId = nextResidentId++;
    residentsStore.push({
      user_id: newOwnerId,
      full_name: String(payload.new_owner_name),
      phone_number: String(payload.new_owner_phone),
      wing_name: targetFlat?.wing_name ?? "A",
      flat_number: targetFlat?.flat_number ?? "101",
      flat_id: flatId,
      resident_type: "OWNER",
      approval_status: "APPROVED",
      is_active: true,
      documents: [],
    });

    if (!historyStore[flatId]) historyStore[flatId] = [];
    historyStore[flatId].unshift({
      history_id: nextHistoryId++,
      flat_id: flatId,
      previous_owner_name: existingOwner?.full_name ?? "Builder / Initial",
      previous_owner_phone: existingOwner?.phone_number ?? null,
      new_owner_name: String(payload.new_owner_name),
      new_owner_phone: String(payload.new_owner_phone),
      transfer_sale_date: String(payload.transfer_sale_date),
      transfer_fee_inr: Number(payload.transfer_fee_inr || 0),
      society_development_fund_inr: Number(payload.society_development_fund_inr || 0),
      payment_mode: String(payload.payment_mode || "NEFT_RTGS"),
      payment_reference_number: payload.payment_reference_number || null,
      transfer_remarks: payload.transfer_remarks || null,
      sale_deed_document_url: payload.sale_deed_document_url || null,
      sale_deed_document_filename: payload.sale_deed_document_filename || null,
      admin_recorder_name: "Ketanbhai Shah",
    });

    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Ownership transfer recorded successfully.",
        data: { new_owner_user_id: newOwnerId },
      }),
    });
  });

  await page.route("**/api/admin/residents/import-csv", async (route) => {
    const payload = route.request().postDataJSON() as Record<string, any>;
    const csvLines = String(payload.csv_content || "")
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .filter((line) => line.trim().length > 0);
    for (const line of csvLines) {
      const [wing, flat, fullName, phone, residentType] = line.split(",").map((s) => s.trim());
      const matchedFlat = flatsStore.find(
        (f) => f.wing_name === wing.toUpperCase() && f.flat_number === flat.toUpperCase()
      );
      residentsStore.push({
        user_id: nextResidentId++,
        full_name: fullName,
        phone_number: phone,
        wing_name: wing.toUpperCase(),
        flat_number: flat.toUpperCase(),
        flat_id: matchedFlat?.flat_id ?? 11,
        resident_type: (residentType as MockResidentRecord["resident_type"]) || "OWNER",
        approval_status: "APPROVED",
        is_active: true,
        documents: [],
      });
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: `Imported ${csvLines.length} residents successfully.`,
        data: { imported_count: csvLines.length },
      }),
    });
  });

  await page.route("**/api/admin/residents/*/approval", async (route) => {
    const match = route.request().url().match(/\/api\/admin\/residents\/(\d+)\/approval$/);
    const userId = match ? Number(match[1]) : 0;
    const payload = route.request().postDataJSON() as Record<string, any>;
    const nextStatus = String(payload.approval_status || "APPROVED") as MockResidentRecord["approval_status"];
    residentsStore = residentsStore.map((r) =>
      r.user_id === userId ? { ...r, approval_status: nextStatus } : r
    );
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: `Resident status updated to ${nextStatus}.`,
      }),
    });
  });

  await page.route("**/api/admin/residents**", async (route) => {
    const request = route.request();
    const method = request.method();
    const url = request.url();
    const idMatch = url.match(/\/api\/admin\/residents\/(\d+)$/);

    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: residentsStore }),
      });
      return;
    }

    if (method === "POST") {
      const payload = request.postDataJSON() as Record<string, any>;
      const wingName = String(payload.wing_name || "").trim().toUpperCase();
      const flatNumber = String(payload.flat_number || "").trim().toUpperCase();
      const matchedFlat = flatsStore.find(
        (f) => f.wing_name === wingName && f.flat_number === flatNumber
      );
      if (!matchedFlat) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: `Flat ${wingName}-${flatNumber} does not exist in society topology.`,
          }),
        });
        return;
      }

      const newUserId = nextResidentId++;
      const docs = Array.isArray(payload.documents)
        ? payload.documents.map((doc: Record<string, any>, idx: number) => ({
            document_id: 700 + idx,
            document_type: String(doc.document_type || "OTHER"),
            document_title: String(doc.document_title || "Document"),
            file_name: String(doc.file_name || "doc.png"),
            file_path_or_url: String(doc.file_path_or_url || ""),
            file_size_bytes: Number(doc.file_size_bytes || 1024),
          }))
        : [];
      residentsStore.push({
        user_id: newUserId,
        full_name: String(payload.full_name).trim(),
        phone_number: String(payload.phone_number).trim(),
        wing_name: wingName,
        flat_number: flatNumber,
        flat_id: matchedFlat.flat_id,
        resident_type: (payload.resident_type || "OWNER") as MockResidentRecord["resident_type"],
        approval_status: (payload.approval_status || "APPROVED") as MockResidentRecord["approval_status"],
        is_active: true,
        documents: docs,
      });

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Resident ${payload.full_name} added successfully.`,
          data: { user_id: newUserId },
        }),
      });
      return;
    }

    if (method === "PATCH" && idMatch) {
      const userId = Number(idMatch[1]);
      const payload = request.postDataJSON() as Record<string, any>;
      residentsStore = residentsStore.map((r) =>
        r.user_id === userId
          ? {
              ...r,
              full_name: String(payload.full_name ?? r.full_name),
              phone_number: String(payload.phone_number ?? r.phone_number),
              wing_name: String(payload.wing_name ?? r.wing_name).toUpperCase(),
              flat_number: String(payload.flat_number ?? r.flat_number).toUpperCase(),
              resident_type: (payload.resident_type ?? r.resident_type) as MockResidentRecord["resident_type"],
              approval_status: (payload.approval_status ?? r.approval_status) as MockResidentRecord["approval_status"],
            }
          : r
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Resident updated successfully." }),
      });
      return;
    }

    if (method === "DELETE" && idMatch) {
      const userId = Number(idMatch[1]);
      residentsStore = residentsStore.filter((r) => r.user_id !== userId);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Resident removed from directory." }),
      });
      return;
    }

    await route.continue();
  });

  return {
    getResidents: () => residentsStore,
    getFlats: () => flatsStore,
  };
}

test.describe("W-13: Resident Directory, Matrix, CSV Import/Export, Ownership Transfer & Mobile Approvals", () => {
  test.describe("1. Parameterized Field Validations", () => {
    const addResidentValidationCases = [
      {
        label: "empty full name prevents submission",
        fullName: "",
        phone: "9825000001",
        wing: "A",
        flat: "101",
        expectedBlocked: "native-required",
      },
      {
        label: "empty phone number prevents submission",
        fullName: "Test Resident",
        phone: "",
        wing: "A",
        flat: "101",
        expectedBlocked: "native-required",
      },
      {
        label: "empty wing prevents submission",
        fullName: "Test Resident",
        phone: "9825000001",
        wing: "",
        flat: "101",
        expectedBlocked: "native-required",
      },
      {
        label: "empty flat number prevents submission",
        fullName: "Test Resident",
        phone: "9825000001",
        wing: "A",
        flat: "",
        expectedBlocked: "native-required",
      },
      {
        label: "non-existent flat returns backend 400 error",
        fullName: "Test Resident",
        phone: "9825000001",
        wing: "Z",
        flat: "999",
        expectedBlocked: "backend-error",
        expectedMessage: /does not exist/i,
      },
    ];

    for (const testCase of addResidentValidationCases) {
      test(`Add Resident validation: ${testCase.label}`, async ({ page }) => {
        await seedSocietyAdminSession(page);
        await mockResidentDirectoryApis(page);
        const directoryPage = new ResidentDirectoryPage(page);
        await directoryPage.goto();

        await directoryPage.addResidentButton.click();
        await page.getByTestId("add-resident-name-input").fill(testCase.fullName);
        await page.getByTestId("add-resident-phone-input").fill(testCase.phone);
        await page.getByTestId("add-resident-wing-input").fill(testCase.wing);
        await page.getByTestId("add-resident-flat-input").fill(testCase.flat);
        await page.getByTestId("add-resident-submit-btn").click();

        if (testCase.expectedBlocked === "native-required") {
          await expect(page.getByTestId("add-resident-submit-btn")).toBeVisible();
        } else {
          await expect(page.getByText(testCase.expectedMessage!)).toBeVisible();
        }
      });
    }

    const singleFlatValidationCases = [
      {
        label: "empty wing name blocks submit",
        wing: "",
        floor: "1",
        flatNumber: "301",
        expectedMode: "native-required",
      },
      {
        label: "negative floor number blocks submit",
        wing: "A",
        floor: "-1",
        flatNumber: "301",
        expectedMode: "native-required",
      },
      {
        label: "empty flat number blocks submit",
        wing: "A",
        floor: "1",
        flatNumber: "",
        expectedMode: "native-required",
      },
      {
        label: "duplicate flat returns backend 400 error",
        wing: "A",
        floor: "1",
        flatNumber: "101",
        expectedMode: "backend-error",
      },
    ];

    for (const testCase of singleFlatValidationCases) {
      test(`Single Flat validation: ${testCase.label}`, async ({ page }) => {
        await seedSocietyAdminSession(page);
        await mockResidentDirectoryApis(page);
        const directoryPage = new ResidentDirectoryPage(page);
        await directoryPage.goto();

        await directoryPage.addFlatButton.click();
        await expect(page.getByTestId("single-flat-modal")).toBeVisible();

        await page.getByTestId("single-flat-wing-input").fill(testCase.wing);
        await page.getByTestId("single-flat-floor-input").fill(testCase.floor);
        await page.getByTestId("single-flat-number-input").fill(testCase.flatNumber);
        await page.getByTestId("single-flat-submit-btn").click();

        if (testCase.expectedMode === "native-required") {
          await expect(page.getByTestId("single-flat-modal")).toBeVisible();
        } else {
          await expect(page.getByTestId("single-flat-error")).toContainText(/already exists/i);
        }
      });
    }

    const transferValidationCases = [
      {
        label: "unselected flat blocks submit",
        flatId: "",
        ownerName: "Buyer Name",
        ownerPhone: "9898012345",
        saleDate: "2026-06-01",
      },
      {
        label: "empty new owner name blocks submit",
        flatId: "11",
        ownerName: "",
        ownerPhone: "9898012345",
        saleDate: "2026-06-01",
      },
      {
        label: "empty new owner phone blocks submit",
        flatId: "11",
        ownerName: "Buyer Name",
        ownerPhone: "",
        saleDate: "2026-06-01",
      },
      {
        label: "empty sale date blocks submit",
        flatId: "11",
        ownerName: "Buyer Name",
        ownerPhone: "9898012345",
        saleDate: "",
      },
    ];

    for (const testCase of transferValidationCases) {
      test(`Ownership Transfer validation: ${testCase.label}`, async ({ page }) => {
        await seedSocietyAdminSession(page);
        await mockResidentDirectoryApis(page);
        const directoryPage = new ResidentDirectoryPage(page);
        await directoryPage.goto();

        await directoryPage.transferButton.click();
        await expect(page.getByTestId("transfer-modal")).toBeVisible();

        if (testCase.flatId) {
          await page.getByTestId("transfer-flat-select").selectOption(testCase.flatId);
        }
        await page.getByTestId("transfer-owner-name-input").fill(testCase.ownerName);
        await page.getByTestId("transfer-owner-phone-input").fill(testCase.ownerPhone);
        await page.getByTestId("transfer-sale-date-input").fill(testCase.saleDate);
        await page.getByTestId("transfer-submit-btn").click();

        await expect(page.getByTestId("transfer-modal")).toBeVisible();
      });
    }
  });

  test.describe("2. Empty Topology, Quota Limits, KPI Cards & Tab Navigation", () => {
    test("disables dependent tabs and actions when no topology is configured", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page, { wings: [], flats: [], residents: [] });
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto();

      await expect(page.getByText("No Wings & Flats Configured Yet")).toBeVisible();
      await expect(directoryPage.setupWingsButton).toBeEnabled();
      await expect(directoryPage.addFlatButton).toBeDisabled();
      await expect(directoryPage.transferButton).toBeDisabled();
      await expect(directoryPage.importCsvButton).toBeDisabled();
      await expect(directoryPage.exportCsvButton).toBeDisabled();
      await expect(directoryPage.addResidentButton).toBeDisabled();
      await expect(directoryPage.tabMembers).toBeDisabled();
      await expect(directoryPage.tabApprovals).toBeDisabled();
    });

    test("disables Setup Wings & Add Flat when flat quota limit is reached", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page, { maxFlatsAllowed: 4 });
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto();

      await expect(page.getByText("Subscription limit reached")).toBeVisible();
      await expect(directoryPage.setupWingsButton).toBeDisabled();
      await expect(directoryPage.addFlatButton).toBeDisabled();
    });

    test("KPI cards switch tabs and apply occupancy filters", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page);
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto();

      await page.getByTestId("kpi-vacant-units").click();
      await expect(page.getByTestId("topology-status-filter")).toHaveValue("VACANT");
      await expect(page.getByTestId("flat-card-13")).toBeVisible();
      await expect(page.getByTestId("flat-card-11")).toHaveCount(0);

      await page.getByTestId("kpi-occupied-units").click();
      await expect(page.getByTestId("topology-status-filter")).toHaveValue("OCCUPIED");
      await expect(page.getByTestId("flat-card-11")).toBeVisible();
      await expect(page.getByTestId("flat-card-13")).toHaveCount(0);

      await page.getByTestId("kpi-total-apartments").click();
      await expect(page.getByTestId("topology-status-filter")).toHaveValue("ALL");
    });

    test("syncs active tab with URL query parameter across all three tabs", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page);
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto();

      await directoryPage.switchTab("residents-tab-members");
      await expect(page).toHaveURL(/tab=MEMBERS_PER_FLAT/);

      await directoryPage.switchTab("residents-tab-approvals");
      await expect(page).toHaveURL(/tab=MOBILE_APP_APPROVAL/);

      await directoryPage.switchTab("residents-tab-wings-and-flats");
      await expect(page).toHaveURL(/tab=WINGS_AND_FLATS/);
    });
  });

  test.describe("3. Wings & Flats Matrix, Bulk Setup & Single Flat CRUD", () => {
    test("filters matrix by search keyword, status, wing sidebar, floor tabs, and refresh", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page);
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto();

      await page.getByTestId("wing-filter-B").click();
      await expect(page.getByTestId("flat-card-21")).toBeVisible();
      await expect(page.getByTestId("flat-card-11")).toHaveCount(0);

      await page.getByTestId("wing-filter-ALL").click();
      await page.getByTestId("floor-filter-2").first().click();
      await expect(page.getByTestId("flat-card-13")).toBeVisible();

      await page.getByTestId("floor-filter-ALL").first().click();
      await page.getByTestId("topology-search-input").fill("999");
      await expect(page.getByText(/No apartments found matching your search filter/i)).toBeVisible();

      await page.getByTestId("topology-search-input").fill("");
      await page.getByTestId("topology-refresh-btn").click();
      await expect(page.getByTestId("flat-card-11")).toBeVisible();
    });

    test("Bulk Wings & Flats Setup modal supports numbering formats, preview rename, and creation", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page, { wings: [], flats: [], residents: [], maxFlatsAllowed: 30 });
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto();

      await directoryPage.setupWingsButton.click();
      await expect(page.getByTestId("bulk-topology-modal")).toBeVisible();

      await page.getByTestId("bulk-add-wing-btn").click();
      await page.getByTestId("bulk-numbering-format-select").selectOption("CUSTOM");
      await page.getByTestId("bulk-preview-toggle-btn").click();
      await expect(page.getByText(/Preview & Inline Rename/i)).toBeVisible();

      await page.getByTestId("bulk-submit-btn").click();
      await expect(directoryPage.feedbackAlert).toContainText(/Created 8 flats/i);
      await expect(page.getByTestId("flat-card-400")).toBeVisible();
    });

    test("Single Flat full CRUD persistence: Create -> Reload -> Edit -> Delete", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page);
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto();

      // Create
      await directoryPage.addFlatButton.click();
      await page.getByTestId("single-flat-wing-input").fill("B");
      await page.getByTestId("single-flat-floor-input").fill("3");
      await page.getByTestId("single-flat-number-input").fill("305");
      await page.getByTestId("single-flat-status-select").selectOption("VACANT");
      await page.getByTestId("single-flat-submit-btn").click();

      await expect(directoryPage.feedbackAlert).toContainText(/Flat B-305 added/i);
      await expect(page.getByTestId("flat-card-400")).toBeVisible();

      // Edit via Flat Details Modal
      await page.getByTestId("flat-card-400").click();
      await expect(page.getByTestId("flat-details-modal")).toBeVisible();
      await page.getByTestId("flat-details-edit-btn").click();
      await page.getByTestId("single-flat-number-input").fill("306");
      await page.getByTestId("single-flat-submit-btn").click();
      await expect(directoryPage.feedbackAlert).toContainText(/Flat updated successfully/i);

      // Delete vacant flat
      await page.getByTestId("flat-card-400").click();
      page.once("dialog", (dialog) => dialog.accept());
      await page.getByTestId("flat-details-delete-btn").click();
      await expect(directoryPage.feedbackAlert).toContainText(/Flat deleted successfully/i);
      await expect(page.getByTestId("flat-card-400")).toHaveCount(0);
    });
  });

  test.describe("4. Members Directory, Resident CRUD, CSV Import & Export", () => {
    test("filters residents by search keyword, wing dropdown, and type dropdown", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page);
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto("MEMBERS_PER_FLAT");

      await page.getByTestId("residents-wing-filter").selectOption("B");
      await expect(page.getByText("Priya Sharma")).toBeVisible();
      await expect(page.getByText("Rameshbhai Patel")).toHaveCount(0);

      await page.getByTestId("residents-wing-filter").selectOption("ALL");
      await page.getByTestId("residents-type-filter").selectOption("FAMILY");
      await expect(page.getByText("Kavita Patel")).toBeVisible();
      await expect(page.getByText("Rameshbhai Patel")).toHaveCount(0);

      await page.getByTestId("residents-type-filter").selectOption("ALL");
      await page.getByTestId("residents-search-input").fill("NoSuchResidentXYZ");
      await expect(page.getByText(/No residents found matching your filter criteria/i)).toBeVisible();
    });

    test("Resident full CRUD lifecycle: Create with document -> Edit -> Delete", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page);
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto("MEMBERS_PER_FLAT");

      // Create
      await directoryPage.addResidentButton.click();
      await page.getByTestId("add-resident-name-input").fill("Amitabh Mehta");
      await page.getByTestId("add-resident-phone-input").fill("9825444444");
      await page.getByTestId("add-resident-wing-input").fill("A");
      await page.getByTestId("add-resident-flat-input").fill("201");
      await page.getByTestId("add-resident-type-select").selectOption("OWNER");
      await page.getByTestId("add-resident-approval-select").selectOption("APPROVED");
      await page.getByTestId("add-resident-submit-btn").click();

      await expect(directoryPage.feedbackAlert).toContainText(/Amitabh Mehta added/i);
      await expect(page.getByText("Amitabh Mehta")).toBeVisible();

      // Edit
      await page.getByTestId("edit-resident-300").click();
      await expect(page.getByTestId("edit-resident-modal")).toBeVisible();
      await page.getByTestId("edit-resident-name-input").fill("Amitabh K. Mehta");
      await page.getByTestId("edit-resident-submit-btn").click();
      await expect(directoryPage.feedbackAlert).toContainText(/Resident updated/i);
      await expect(page.getByText("Amitabh K. Mehta")).toBeVisible();

      // Delete cancelled then confirmed
      page.once("dialog", (dialog) => dialog.dismiss());
      await page.getByTestId("delete-resident-300").click();
      await expect(page.getByText("Amitabh K. Mehta")).toBeVisible();

      page.once("dialog", (dialog) => dialog.accept());
      await page.getByTestId("delete-resident-300").click();
      await expect(directoryPage.feedbackAlert).toContainText(/Resident removed/i);
      await expect(page.getByText("Amitabh K. Mehta")).toHaveCount(0);
    });

    test("CSV Import loads sample, submits, and CSV Export triggers download", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page);
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto("MEMBERS_PER_FLAT");

      await directoryPage.importCsvButton.click();
      await expect(page.getByTestId("csv-import-submit-btn")).toBeDisabled();
      await page.getByTestId("csv-import-load-sample-btn").click();
      await expect(page.getByTestId("csv-import-submit-btn")).toBeEnabled();
      await page.getByTestId("csv-import-submit-btn").click();

      await expect(directoryPage.feedbackAlert).toContainText(/Imported 3 residents/i);

      const downloadPromise = page.waitForEvent("download");
      await directoryPage.exportCsvButton.click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/^society_residents_directory_.*\.csv$/);
    });
  });

  test.describe("5. Mobile App Approvals & Document Verification Modals", () => {
    test("approves and rejects pending registrations and previews verification documents", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page);
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto("MOBILE_APP_APPROVAL");

      await expect(page.getByText("Priya Sharma")).toBeVisible();
      await expect(page.getByText("Sureshbhai Shah")).toBeVisible();

      // Approve Priya Sharma
      await page.getByTestId("approve-resident-103").click();
      await expect(directoryPage.feedbackAlert).toContainText(/APPROVED/i);

      // Reject Sureshbhai Shah
      await page.getByTestId("reject-resident-104").click();
      await expect(directoryPage.feedbackAlert).toContainText(/REJECTED/i);
      await expect(page.getByText("All Member Registrations Approved")).toBeVisible();

      // Switch to Approved Documents Archive & inspect document modals
      await page.getByTestId("approvals-subtab-history").click();
      await page.getByTestId("view-all-docs-101").click();
      await expect(page.getByTestId("view-docs-modal")).toBeVisible();
      await page.getByRole("button", { name: /^View$/ }).click();
      await expect(page.getByTestId("doc-preview-modal")).toBeVisible();
      await page.getByTestId("doc-preview-close-btn").click();
      await page.getByTestId("view-docs-close-btn").click();
    });
  });

  test.describe("6. Ownership Transfer & Historical Audit Trail", () => {
    test("transfers flat ownership with BOTH fees and verifies history modal", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page);
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto();

      await directoryPage.transferButton.click();
      await expect(page.getByTestId("transfer-modal")).toBeVisible();

      await page.getByTestId("transfer-flat-select").selectOption("11");
      await page.getByTestId("transfer-owner-name-input").fill("Rajeshbhai Mehta");
      await page.getByTestId("transfer-owner-phone-input").fill("9898099887");
      await page.getByTestId("transfer-sale-date-input").fill("2026-06-15");
      await page.getByTestId("transfer-fee-category-select").selectOption("BOTH");
      await page.getByTestId("transfer-payment-mode-select").selectOption("UPI");
      await page.getByTestId("transfer-payment-ref-input").fill("UPI99887766");
      await page.getByTestId("transfer-remarks-input").fill("NOC cleared");
      await page.getByTestId("transfer-submit-btn").click();

      await expect(directoryPage.feedbackAlert).toContainText(/Ownership transfer recorded/i);

      // Open Ownership History from Flat Details Modal
      await page.getByTestId("flat-card-11").click();
      await page.getByTestId("flat-details-history-btn").click();
      await expect(page.getByTestId("ownership-history-modal")).toBeVisible();
      await expect(page.getByText("Rajeshbhai Mehta")).toBeVisible();
      await page.getByTestId("ownership-history-close-btn").click();
    });

    test("shows First / Original Owner empty state for flat without transfers", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page);
      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto();

      await page.getByTestId("flat-card-12").click();
      await page.getByTestId("flat-details-history-btn").click();
      await expect(page.getByText("First / Original Owner")).toBeVisible();
    });
  });

  test.describe("7. Double-Click Prevention, Negative API Paths & RBAC", () => {
    test("prevents double-click submission while Add Resident request is in flight", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page);

      const postGate: { release?: () => void } = {};
      await page.unroute("**/api/admin/residents**");
      await page.route("**/api/admin/residents**", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: INITIAL_RESIDENTS }),
          });
          return;
        }
        await new Promise<void>((resolve) => {
          postGate.release = resolve;
        });
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ success: true, message: "Saved", data: { user_id: 999 } }),
        });
      });

      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto();
      await directoryPage.addResidentButton.click();
      await page.getByTestId("add-resident-name-input").fill("Double Click Guard");
      await page.getByTestId("add-resident-phone-input").fill("9825012345");
      await page.getByTestId("add-resident-wing-input").fill("A");
      await page.getByTestId("add-resident-flat-input").fill("101");

      const submitBtn = page.getByTestId("add-resident-submit-btn");
      await submitBtn.click();
      await expect(submitBtn).toBeDisabled();
      postGate.release?.();
    });

    const apiErrorCases = [
      { status: 400, message: "Invalid resident payload." },
      { status: 401, message: "Session expired. Please log in again." },
      { status: 403, message: "Insufficient permissions for residents module." },
      { status: 404, message: "Target flat not found." },
      { status: 500, message: "Internal database error." },
    ];

    for (const errCase of apiErrorCases) {
      test(`handles HTTP ${errCase.status} error on Add Resident submission`, async ({ page }) => {
        await seedSocietyAdminSession(page);
        await mockResidentDirectoryApis(page);

        await page.unroute("**/api/admin/residents**");
        await page.route("**/api/admin/residents**", async (route) => {
          if (route.request().method() === "GET") {
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ success: true, data: INITIAL_RESIDENTS }),
            });
            return;
          }
          await route.fulfill({
            status: errCase.status,
            contentType: "application/json",
            body: JSON.stringify({ success: false, message: errCase.message }),
          });
        });

        const directoryPage = new ResidentDirectoryPage(page);
        await directoryPage.goto();
        await directoryPage.addResidentButton.click();
        await page.getByTestId("add-resident-name-input").fill("Error Case User");
        await page.getByTestId("add-resident-phone-input").fill("9825011122");
        await page.getByTestId("add-resident-wing-input").fill("A");
        await page.getByTestId("add-resident-flat-input").fill("101");
        await page.getByTestId("add-resident-submit-btn").click();

        await expect(page.getByText(errCase.message)).toBeVisible();
      });
    }

    test("handles network abort on CSV import gracefully", async ({ page }) => {
      await seedSocietyAdminSession(page);
      await mockResidentDirectoryApis(page);
      await page.unroute("**/api/admin/residents/import-csv");
      await page.route("**/api/admin/residents/import-csv", async (route) => {
        await route.abort("failed");
      });

      const directoryPage = new ResidentDirectoryPage(page);
      await directoryPage.goto();
      await directoryPage.importCsvButton.click();
      await page.getByTestId("csv-import-load-sample-btn").click();
      await page.getByTestId("csv-import-submit-btn").click();

      await expect(page.getByText(/Network error during CSV upload/i)).toBeVisible();
    });

    test("redirects unauthenticated user to Society Admin login", async ({ page }) => {
      await page.goto("/Society/Admin/residents");
      await expect(page).toHaveURL(/\/Society\/Admin\/login/);
    });

    test("redirects Society Admin without 'residents' permission to first permitted route", async ({ page }) => {
      await seedSocietyAdminSession(page, {
        is_admin_role: false,
        web_permissions: ["dashboard"],
      });
      await page.route("**/api/admin/dashboard/metrics", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: {} }),
        });
      });
      await page.goto("/Society/Admin/residents");
      await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);
    });
  });
});
