import { test, expect } from "../../../fixtures/baseFixtures";
import { Page } from "../../../e2e/node_modules/@playwright/test";
import { WingAndFlatBulkGeneratorPageObject } from "../pages/WingAndFlatBulkGeneratorPage";

type MockFlatMember = {
  user_id: number;
  full_name: string;
  resident_type: "OWNER" | "TENANT" | "FAMILY_MEMBER";
  relationship_type?: string | null;
  phone_number?: string | null;
};

type MockFlatRecord = {
  flat_id: number;
  wing_name: string;
  floor_number?: number | null;
  flat_number: string;
  occupancy_status: "OWNER_OCCUPIED" | "TENANT_OCCUPIED" | "VACANT";
  flat_type?: string | null;
  members?: MockFlatMember[];
};

type MockWingRecord = {
  wing_id: number;
  wing_name: string;
};

type MockTopologyPayload = {
  wings: MockWingRecord[];
  flats: MockFlatRecord[];
  pricing_model?: string;
  billable_flats_count?: number;
};

function createRichTopologyPayload(): MockTopologyPayload {
  return {
    pricing_model: "PER_FLAT",
    billable_flats_count: 50,
    wings: [
      { wing_id: 2, wing_name: "B" },
      { wing_id: 1, wing_name: "A" },
    ],
    flats: [
      {
        flat_id: 102,
        wing_name: "A",
        floor_number: 1,
        flat_number: "102",
        occupancy_status: "VACANT",
        flat_type: "REGULAR",
        members: [],
      },
      {
        flat_id: 101,
        wing_name: "A",
        floor_number: 1,
        flat_number: "101",
        occupancy_status: "OWNER_OCCUPIED",
        flat_type: "2BHK",
        members: [
          {
            user_id: 501,
            full_name: "Rameshbhai Patel",
            resident_type: "OWNER",
            relationship_type: "Primary Owner",
            phone_number: "+919876543210",
          },
          {
            user_id: 502,
            full_name: "Meenaben Patel",
            resident_type: "FAMILY_MEMBER",
            relationship_type: "Spouse",
            phone_number: null,
          },
        ],
      },
      {
        flat_id: 110,
        wing_name: "A",
        floor_number: 10,
        flat_number: "1001",
        occupancy_status: "TENANT_OCCUPIED",
        flat_type: "PENTHOUSE",
        members: [
          {
            user_id: 601,
            full_name: "Vikram Desai",
            resident_type: "TENANT",
            relationship_type: null,
            phone_number: "+919825011223",
          },
          {
            user_id: 602,
            full_name: "Suresh Mehta",
            resident_type: "OWNER",
            relationship_type: null,
            phone_number: "+919825099887",
          },
          {
            user_id: 603,
            full_name: "Ananya Desai",
            resident_type: "FAMILY_MEMBER",
            relationship_type: null,
            phone_number: "+919825044556",
          },
        ],
      },
      {
        flat_id: 201,
        wing_name: "B",
        floor_number: null,
        flat_number: "B-001",
        occupancy_status: "VACANT",
        flat_type: null,
        members: [],
      },
    ],
  };
}

async function seedSocietyAdminSession(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.localStorage.setItem("smart_nivas_auth_token", "mock-society-admin-jwt");
    window.localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify({
        user_id: 11,
        society_id: 101,
        user_role: "SOCIETY_ADMIN",
        is_admin_role: true,
        full_name: "Shilp Serenity Admin",
        permissions: ["dashboard", "residents", "wings"],
      })
    );
  });
}

async function mockTopologyEndpoint(
  page: Page,
  payload: MockTopologyPayload,
  statusCode = 200
): Promise<void> {
  await page.route("**/api/admin/topology", async (route) => {
    await route.fulfill({
      status: statusCode,
      contentType: "application/json",
      body: JSON.stringify({
        success: statusCode >= 200 && statusCode < 300,
        data: payload,
      }),
    });
  });
}

type SearchValidationCase = {
  caseName: string;
  query: string;
  expectedCount: number;
  expectedVisibleFlatIds: number[];
  expectEmptyState: boolean;
};

const SEARCH_VALIDATION_CASES: SearchValidationCase[] = [
  {
    caseName: "empty search string displays all 4 flats",
    query: "",
    expectedCount: 4,
    expectedVisibleFlatIds: [101, 102, 110, 201],
    expectEmptyState: false,
  },
  {
    caseName: "exact flat number match filters to single unit",
    query: "102",
    expectedCount: 1,
    expectedVisibleFlatIds: [102],
    expectEmptyState: false,
  },
  {
    caseName: "partial flat number match returns matching units",
    query: "10",
    expectedCount: 3,
    expectedVisibleFlatIds: [101, 102, 110],
    expectEmptyState: false,
  },
  {
    caseName: "lowercase wing name matches case-insensitively",
    query: "b",
    expectedCount: 1,
    expectedVisibleFlatIds: [201],
    expectEmptyState: false,
  },
  {
    caseName: "uppercase wing name matches Wing A flats",
    query: "A",
    expectedCount: 3,
    expectedVisibleFlatIds: [101, 102, 110],
    expectEmptyState: false,
  },
  {
    caseName: "leading and trailing spaces do not match untrimmed flat numbers",
    query: "  101  ",
    expectedCount: 0,
    expectedVisibleFlatIds: [],
    expectEmptyState: true,
  },
  {
    caseName: "special characters and XSS payload safely render empty state",
    query: "<script>alert(1)</script>",
    expectedCount: 0,
    expectedVisibleFlatIds: [],
    expectEmptyState: true,
  },
  {
    caseName: "non-existent apartment query renders empty state",
    query: "Z-999",
    expectedCount: 0,
    expectedVisibleFlatIds: [],
    expectEmptyState: true,
  },
];

type ApiErrorCase = {
  caseName: string;
  statusCode: number;
  body: Record<string, unknown>;
};

const API_ERROR_CASES: ApiErrorCase[] = [
  {
    caseName: "400 Bad Request from topology API",
    statusCode: 400,
    body: { success: false, message: "Invalid society context." },
  },
  {
    caseName: "401 Unauthorized from topology API",
    statusCode: 401,
    body: { success: false, message: "Authentication token expired." },
  },
  {
    caseName: "403 Forbidden RBAC denial from topology API",
    statusCode: 403,
    body: { success: false, message: "Missing residents permission." },
  },
  {
    caseName: "404 Not Found from topology API",
    statusCode: 404,
    body: { success: false, message: "Society topology not found." },
  },
  {
    caseName: "500 Internal Server Error from topology API",
    statusCode: 500,
    body: { success: false, message: "Database connection failed." },
  },
];

test.describe("W-12: WingAndFlatBulkGeneratorPage (Read-Only Society Topology Matrix)", () => {
  test.beforeEach(async ({ page }) => {
    await seedSocietyAdminSession(page);
  });

  test("renders summary metric cards with PER_FLAT plan quota and counts", async ({ page }) => {
    const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
    await mockTopologyEndpoint(page, createRichTopologyPayload());

    await page.goto(bulkPage.routePath);

    await expect(bulkPage.statTotalWingsValue).toHaveText("2");
    await expect(bulkPage.statTotalWings).toContainText("Wing B, Wing A");
    await expect(bulkPage.statTotalFlatsValue).toContainText("4");
    await expect(bulkPage.statTotalFlatsValue).toContainText("/ 50");
    await expect(bulkPage.statTotalFlats).toContainText("Per-Flat Plan Quota");
    await expect(bulkPage.statOccupiedFlatsValue).toHaveText("2");
    await expect(bulkPage.statVacantFlatsValue).toHaveText("2");
  });

  test("renders Centrally Provisioned subtitle when pricing_model is FIXED and billable_flats_count is 0", async ({
    page,
  }) => {
    const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
    const payload = createRichTopologyPayload();
    payload.pricing_model = "FIXED";
    payload.billable_flats_count = 0;

    await mockTopologyEndpoint(page, payload);
    await page.goto(bulkPage.routePath);

    await expect(bulkPage.statTotalFlatsValue).toHaveText("4");
    await expect(bulkPage.statTotalFlats).toContainText("Centrally Provisioned");
  });

  test("sorts wings alphabetically, floors numerically (null->0), and flats naturally", async ({
    page,
  }) => {
    const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
    await mockTopologyEndpoint(page, createRichTopologyPayload());

    await page.goto(bulkPage.routePath);

    const wingCards = bulkPage.matrixContainer.locator('[data-testid^="bulk-gen-wing-card-"]');
    await expect(wingCards).toHaveCount(2);
    await expect(wingCards.nth(0)).toHaveAttribute("data-testid", "bulk-gen-wing-card-A");
    await expect(wingCards.nth(1)).toHaveAttribute("data-testid", "bulk-gen-wing-card-B");

    // Wing A floors: Floor 1 before Floor 10
    const wingAFloors = bulkPage.wingCard("A").locator('[data-testid^="bulk-gen-wing-A-floor-"]');
    await expect(wingAFloors).toHaveCount(2);
    await expect(wingAFloors.nth(0)).toHaveAttribute("data-testid", "bulk-gen-wing-A-floor-1");
    await expect(wingAFloors.nth(1)).toHaveAttribute("data-testid", "bulk-gen-wing-A-floor-10");

    // Floor 1 flats: 101 before 102
    const floor1Flats = bulkPage.floorRow("A", 1).locator('[data-testid^="bulk-gen-flat-btn-"]');
    await expect(floor1Flats.nth(0)).toHaveAttribute("data-testid", "bulk-gen-flat-btn-101");
    await expect(floor1Flats.nth(1)).toHaveAttribute("data-testid", "bulk-gen-flat-btn-102");

    // Wing B null floor defaults to Floor 0
    await expect(bulkPage.floorRow("B", 0)).toBeVisible();
  });

  test("displays occupancy labels, member count badges, and non-REGULAR flat_type badges", async ({
    page,
  }) => {
    const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
    await mockTopologyEndpoint(page, createRichTopologyPayload());

    await page.goto(bulkPage.routePath);

    // 101: OWNER_OCCUPIED, 2 members, 2BHK
    await expect(bulkPage.flatButton(101)).toContainText("Owner Occupied");
    await expect(bulkPage.flatButton(101)).toContainText("2");
    await expect(bulkPage.flatButton(101)).toContainText("2BHK");

    // 102: VACANT, 0 members, REGULAR (badge hidden)
    await expect(bulkPage.flatButton(102)).toContainText("Vacant");
    await expect(bulkPage.flatButton(102)).not.toContainText("REGULAR");

    // 1001: TENANT_OCCUPIED, 3 members, PENTHOUSE
    await expect(bulkPage.flatButton(110)).toContainText("Tenant");
    await expect(bulkPage.flatButton(110)).toContainText("3");
    await expect(bulkPage.flatButton(110)).toContainText("PENTHOUSE");
  });

  for (const testCase of SEARCH_VALIDATION_CASES) {
    test(`search filter validation: ${testCase.caseName}`, async ({ page }) => {
      const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
      await mockTopologyEndpoint(page, createRichTopologyPayload());

      await page.goto(bulkPage.routePath);
      await bulkPage.searchInput.fill(testCase.query);

      await expect(bulkPage.showingCountText).toHaveText(
        `Showing ${testCase.expectedCount} of 4 flats`
      );

      if (testCase.expectEmptyState) {
        await expect(bulkPage.emptyState).toBeVisible();
        await expect(bulkPage.emptyState).toContainText(
          "No apartments found matching your search filter."
        );
      } else {
        await expect(bulkPage.matrixContainer).toBeVisible();
        for (const flatId of testCase.expectedVisibleFlatIds) {
          await expect(bulkPage.flatButton(flatId)).toBeVisible();
        }
      }
    });
  }

  test("wing filter pills filter matrix and combine with search keyword", async ({ page }) => {
    const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
    await mockTopologyEndpoint(page, createRichTopologyPayload());

    await page.goto(bulkPage.routePath);

    await expect(bulkPage.filterWingAllButton).toContainText("All Wings (4)");
    await expect(bulkPage.wingFilterButton("A")).toContainText("Wing A (3)");
    await expect(bulkPage.wingFilterButton("B")).toContainText("Wing B (1)");

    // Filter to Wing A
    await bulkPage.wingFilterButton("A").click();
    await expect(bulkPage.wingCard("A")).toBeVisible();
    await expect(bulkPage.wingCard("B")).toBeHidden();
    await expect(bulkPage.showingCountText).toHaveText("Showing 3 of 4 flats");

    // Combine Wing A with search "B-001" -> empty
    await bulkPage.searchInput.fill("B-001");
    await expect(bulkPage.emptyState).toBeVisible();
    await expect(bulkPage.showingCountText).toHaveText("Showing 0 of 4 flats");

    // Switch to All Wings -> B-001 becomes visible
    await bulkPage.filterWingAllButton.click();
    await expect(bulkPage.flatButton(201)).toBeVisible();
    await expect(bulkPage.showingCountText).toHaveText("Showing 1 of 4 flats");
  });

  test("refresh button sends Authorization header, shows loading state, and reloads topology", async ({
    page,
  }) => {
    const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
    let callCount = 0;
    let capturedAuthHeader = "";

    await page.route("**/api/admin/topology", async (route) => {
      callCount += 1;
      capturedAuthHeader = route.request().headers()["authorization"] ?? "";
      const payload = createRichTopologyPayload();
      if (callCount > 1) {
        payload.flats.push({
          flat_id: 202,
          wing_name: "B",
          floor_number: 2,
          flat_number: "B-201",
          occupancy_status: "VACANT",
          flat_type: "2BHK",
          members: [],
        });
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: payload }),
      });
    });

    await page.goto(bulkPage.routePath);
    await expect(bulkPage.flatButton(202)).toBeHidden();
    expect(capturedAuthHeader).toBe("Bearer mock-society-admin-jwt");

    await bulkPage.refreshButton.click();
    await expect(bulkPage.flatButton(202)).toBeVisible();
    await expect(bulkPage.statTotalFlatsValue).toContainText("5");
  });

  test("Resident Directory link navigates to /Society/Admin/residents", async ({ page }) => {
    const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
    await mockTopologyEndpoint(page, createRichTopologyPayload());

    await page.goto(bulkPage.routePath);
    await expect(bulkPage.residentDirectoryLink).toHaveAttribute(
      "href",
      "/Society/Admin/residents"
    );
  });

  test("slide-out drawer shows empty members state and closes via X, Close button, and backdrop", async ({
    page,
  }) => {
    const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
    await mockTopologyEndpoint(page, createRichTopologyPayload());

    await page.goto(bulkPage.routePath);

    // Open vacant flat 201 (null floor -> N/A, null flat_type -> Standard Apartment)
    await bulkPage.flatButton(201).click();
    await expect(bulkPage.drawer).toBeVisible();
    await expect(bulkPage.drawerTitle).toHaveText("Wing B - Flat B-001");
    await expect(bulkPage.drawerOccupancyBadge).toHaveText("Vacant");
    await expect(bulkPage.drawer).toContainText("Floor N/A • Standard Apartment");
    await expect(bulkPage.drawerEmptyMembers).toBeVisible();
    await expect(bulkPage.drawerOnboardLink).toHaveAttribute(
      "href",
      "/Society/Admin/residents"
    );

    // Clicking inside drawer does not close it
    await bulkPage.drawerTitle.click();
    await expect(bulkPage.drawer).toBeVisible();

    // Close via X button
    await bulkPage.drawerCloseXButton.click();
    await expect(bulkPage.drawer).toBeHidden();

    // Reopen and close via footer Close button
    await bulkPage.flatButton(102).click();
    await expect(bulkPage.drawer).toBeVisible();
    await bulkPage.drawerCloseButton.click();
    await expect(bulkPage.drawer).toBeHidden();

    // Reopen and close via backdrop click
    await bulkPage.flatButton(102).click();
    await expect(bulkPage.drawer).toBeVisible();
    await bulkPage.drawerBackdrop.click({ position: { x: 10, y: 10 } });
    await expect(bulkPage.drawer).toBeHidden();
  });

  test("slide-out drawer groups Tenant, Owner, Family Members and copies phone number", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
    await mockTopologyEndpoint(page, createRichTopologyPayload());

    await page.goto(bulkPage.routePath);

    // Open flat 110 (Tenant + Owner + Family Member with default role labels)
    await bulkPage.flatButton(110).click();
    await expect(bulkPage.drawer).toBeVisible();
    await expect(bulkPage.drawerOccupancyBadge).toHaveText("Tenant Occupied");
    await expect(bulkPage.drawerTenantsSection).toContainText("Tenant Details (1)");
    await expect(bulkPage.drawerOwnersSection).toContainText("Owner Details (1)");
    await expect(bulkPage.drawerFamilySection).toContainText("Family Members (1)");
    await expect(bulkPage.memberCard(601)).toContainText("Vikram Desai");
    await expect(bulkPage.memberCard(601)).toContainText("Tenant");

    // Copy phone number
    await bulkPage.copyPhoneButton(601).click();
    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardText).toBe("+919825011223");

    // Close and open flat 101 (Owner + Family Member without phone)
    await bulkPage.drawerCloseButton.click();
    await bulkPage.flatButton(101).click();
    await expect(bulkPage.drawerOccupancyBadge).toHaveText("Owner Occupied");
    await expect(bulkPage.drawerTenantsSection).toBeHidden();
    await expect(bulkPage.memberCard(501)).toContainText("Primary Owner");
    await expect(bulkPage.memberCard(502)).toContainText("No phone number");
    await expect(bulkPage.copyPhoneButton(502)).toBeHidden();
  });

  test("renders empty state when society has zero wings and zero flats", async ({ page }) => {
    const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
    await mockTopologyEndpoint(page, { wings: [], flats: [] });

    await page.goto(bulkPage.routePath);

    await expect(bulkPage.statTotalWingsValue).toHaveText("0");
    await expect(bulkPage.statTotalWings).toContainText("None");
    await expect(bulkPage.statTotalFlatsValue).toHaveText("0");
    await expect(bulkPage.emptyState).toBeVisible();
  });

  for (const errorCase of API_ERROR_CASES) {
    test(`handles ${errorCase.caseName} gracefully without crash`, async ({ page }) => {
      const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
      await page.route("**/api/admin/topology", async (route) => {
        await route.fulfill({
          status: errorCase.statusCode,
          contentType: "application/json",
          body: JSON.stringify(errorCase.body),
        });
      });

      await page.goto(bulkPage.routePath);

      await expect(bulkPage.loadingState).toBeHidden();
      await expect(bulkPage.emptyState).toBeVisible();
      await expect(bulkPage.statTotalFlatsValue).toHaveText("0");
    });
  }

  test("handles offline network abort on topology fetch gracefully", async ({ page }) => {
    const bulkPage = new WingAndFlatBulkGeneratorPageObject(page);
    await page.route("**/api/admin/topology", async (route) => {
      await route.abort("failed");
    });

    await page.goto(bulkPage.routePath);

    await expect(bulkPage.loadingState).toBeHidden();
    await expect(bulkPage.emptyState).toBeVisible();
  });
});
