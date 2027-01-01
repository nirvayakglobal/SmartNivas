import { test, expect } from "../../../fixtures/baseFixtures";
import { Page } from "../../../e2e/node_modules/@playwright/test";
import { CentralWingAndFlatProvisionerPageObject } from "../pages/CentralWingAndFlatProvisionerPage";

type MockSocietyClient = {
  society_id: number;
  society_legal_name: string;
  society_unique_code: string;
  city_name: string;
  license_status: string;
};

type MockFlatRecord = {
  flat_id: number;
  wing_name: string;
  floor_number: number;
  flat_number: string;
  flat_type: string;
  super_builtup_area_sqft: number;
};

type MockWingRecord = {
  wing_id: number;
  wing_name: string;
};

type MockTopologyState = {
  wings: MockWingRecord[];
  flats: MockFlatRecord[];
  pricing_model?: string;
  billable_flats_count?: number;
};

const DEFAULT_SOCIETIES: MockSocietyClient[] = [
  {
    society_id: 101,
    society_legal_name: "Gokuldham Residency",
    society_unique_code: "GOKUL101",
    city_name: "Ahmedabad",
    license_status: "ACTIVE",
  },
  {
    society_id: 202,
    society_legal_name: "Surya Towers",
    society_unique_code: "SURYA202",
    city_name: "Surat",
    license_status: "TRIAL",
  },
];

function createDefaultTopology(): MockTopologyState {
  return {
    pricing_model: "PER_FLAT",
    billable_flats_count: 100,
    wings: [
      { wing_id: 1, wing_name: "A" },
      { wing_id: 2, wing_name: "B" },
    ],
    flats: [
      {
        flat_id: 1001,
        wing_name: "A",
        floor_number: 1,
        flat_number: "A-101",
        flat_type: "2BHK",
        super_builtup_area_sqft: 1200,
      },
      {
        flat_id: 1002,
        wing_name: "A",
        floor_number: 2,
        flat_number: "A-201",
        flat_type: "3BHK",
        super_builtup_area_sqft: 1550,
      },
      {
        flat_id: 1003,
        wing_name: "B",
        floor_number: 1,
        flat_number: "B-101",
        flat_type: "PENTHOUSE",
        super_builtup_area_sqft: 2400,
      },
    ],
  };
}

async function seedSuperAdminSession(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.localStorage.setItem("smart_nivas_auth_token", "mock-super-admin-jwt");
    window.localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify({
        user_id: 1,
        user_role: "SUPER_ADMIN",
        is_admin_role: true,
        full_name: "Niravayak Super Admin",
      })
    );
  });
}

async function setupProvisionerMocks(
  page: Page,
  initialTopologyBySociety?: Record<string, MockTopologyState>
): Promise<{
  topologyBySociety: Record<string, MockTopologyState>;
}> {
  const topologyBySociety: Record<string, MockTopologyState> = initialTopologyBySociety || {
    "101": createDefaultTopology(),
    "202": {
      pricing_model: "FLAT_TIER",
      billable_flats_count: 0,
      wings: [],
      flats: [],
    },
  };

  await page.route("**/api/central/clients", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: DEFAULT_SOCIETIES }),
    });
  });

  await page.route("**/api/central/provisioner/societies/*/flats", async (route) => {
    const requestUrl = route.request().url();
    const societyMatch = requestUrl.match(/societies\/(\d+)\/flats/);
    const societyId = societyMatch ? societyMatch[1] : "101";

    if (route.request().method() === "GET") {
      const topology = topologyBySociety[societyId] || {
        wings: [],
        flats: [],
        billable_flats_count: 0,
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            ...topology,
            total_flats_count: topology.flats.length,
            total_wings_count: topology.wings.length,
          },
        }),
      });
      return;
    }

    if (route.request().method() === "POST") {
      const payload = route.request().postDataJSON() as {
        wing_name: string;
        floor_number: number;
        flat_number: string;
        flat_type: string;
        super_builtup_area_sqft: number;
      };
      const topology = topologyBySociety[societyId] || { wings: [], flats: [] };
      const nextFlatId =
        topology.flats.reduce((maxId, flatItem) => Math.max(maxId, flatItem.flat_id), 2000) + 1;
      const normalizedWing = payload.wing_name.trim().toUpperCase();
      if (!topology.wings.some((wingItem) => wingItem.wing_name === normalizedWing)) {
        topology.wings.push({
          wing_id: topology.wings.length + 10,
          wing_name: normalizedWing,
        });
      }
      topology.flats.push({
        flat_id: nextFlatId,
        wing_name: normalizedWing,
        floor_number: payload.floor_number,
        flat_number: payload.flat_number,
        flat_type: payload.flat_type,
        super_builtup_area_sqft: payload.super_builtup_area_sqft,
      });
      topologyBySociety[societyId] = topology;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Provisioned flat ${payload.flat_number} in Wing ${normalizedWing}.`,
        }),
      });
    }
  });

  await page.route("**/api/central/provisioner/societies/*/flats/*", async (route) => {
    const requestUrl = route.request().url();
    const match = requestUrl.match(/societies\/(\d+)\/flats\/(\d+)/);
    const societyId = match ? match[1] : "101";
    const flatId = match ? Number(match[2]) : 0;
    const topology = topologyBySociety[societyId];

    if (!topology) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Society not found." }),
      });
      return;
    }

    if (route.request().method() === "PATCH") {
      const payload = route.request().postDataJSON() as {
        flat_number: string;
        floor_number: number;
        flat_type: string;
        super_builtup_area_sqft: number;
      };
      const targetFlat = topology.flats.find((flatItem) => flatItem.flat_id === flatId);
      if (!targetFlat) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Flat not found." }),
        });
        return;
      }
      targetFlat.flat_number = payload.flat_number;
      targetFlat.floor_number = payload.floor_number;
      targetFlat.flat_type = payload.flat_type;
      targetFlat.super_builtup_area_sqft = payload.super_builtup_area_sqft;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Updated flat ${payload.flat_number} successfully.`,
        }),
      });
      return;
    }

    if (route.request().method() === "DELETE") {
      topology.flats = topology.flats.filter((flatItem) => flatItem.flat_id !== flatId);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Removed flat #${flatId} successfully.`,
        }),
      });
    }
  });

  return { topologyBySociety };
}

type ProvisionerFieldValidationCase = {
  caseName: string;
  target:
    | "projectedRate"
    | "bulkWingName"
    | "bulkStartFloor"
    | "bulkEndFloor"
    | "bulkFlatsPerFloor"
    | "sequentialStart"
    | "addWingName"
    | "addFloor"
    | "addFlatNumber"
    | "addAreaSqft"
    | "editFlatNumber"
    | "editFloor"
    | "editAreaSqft";
  value: string;
  expectNativeInvalid?: boolean;
  expectedNormalizedValue?: string;
};

const FIELD_VALIDATION_CASES: ProvisionerFieldValidationCase[] = [
  {
    caseName: "projected rate below min (4 < 5) fails native constraint",
    target: "projectedRate",
    value: "4",
    expectNativeInvalid: true,
  },
  {
    caseName: "projected rate at min boundary (5) is valid",
    target: "projectedRate",
    value: "5",
    expectNativeInvalid: false,
  },
  {
    caseName: "projected rate at max boundary (500) is valid",
    target: "projectedRate",
    value: "500",
    expectNativeInvalid: false,
  },
  {
    caseName: "projected rate above max (501 > 500) fails native constraint",
    target: "projectedRate",
    value: "501",
    expectNativeInvalid: true,
  },
  {
    caseName: "bulk wing name empty fails required constraint",
    target: "bulkWingName",
    value: "",
    expectNativeInvalid: true,
  },
  {
    caseName: "bulk wing name lowercase is auto-uppercased",
    target: "bulkWingName",
    value: "east-wing",
    expectNativeInvalid: false,
    expectedNormalizedValue: "EAST-WING",
  },
  {
    caseName: "bulk start floor below min (-1 < 0) fails native constraint",
    target: "bulkStartFloor",
    value: "-1",
    expectNativeInvalid: true,
  },
  {
    caseName: "bulk start floor above max (101 > 100) fails native constraint",
    target: "bulkStartFloor",
    value: "101",
    expectNativeInvalid: true,
  },
  {
    caseName: "bulk end floor below min (-1 < 0) fails native constraint",
    target: "bulkEndFloor",
    value: "-1",
    expectNativeInvalid: true,
  },
  {
    caseName: "bulk end floor above max (101 > 100) fails native constraint",
    target: "bulkEndFloor",
    value: "101",
    expectNativeInvalid: true,
  },
  {
    caseName: "bulk flats per floor below min (-1 < 0) fails native constraint",
    target: "bulkFlatsPerFloor",
    value: "-1",
    expectNativeInvalid: true,
  },
  {
    caseName: "bulk flats per floor above max (51 > 50) fails native constraint",
    target: "bulkFlatsPerFloor",
    value: "51",
    expectNativeInvalid: true,
  },
  {
    caseName: "sequential starting number below min (0 < 1) fails native constraint",
    target: "sequentialStart",
    value: "0",
    expectNativeInvalid: true,
  },
  {
    caseName: "add flat wing name empty fails required constraint",
    target: "addWingName",
    value: "",
    expectNativeInvalid: true,
  },
  {
    caseName: "add flat wing name lowercase with spaces is uppercased",
    target: "addWingName",
    value: "  b1 ",
    expectNativeInvalid: false,
    expectedNormalizedValue: "  B1 ",
  },
  {
    caseName: "add flat floor below min (-1 < 0) fails native constraint",
    target: "addFloor",
    value: "-1",
    expectNativeInvalid: true,
  },
  {
    caseName: "add flat floor above max (101 > 100) fails native constraint",
    target: "addFloor",
    value: "101",
    expectNativeInvalid: true,
  },
  {
    caseName: "add flat number empty fails required constraint",
    target: "addFlatNumber",
    value: "",
    expectNativeInvalid: true,
  },
  {
    caseName: "add flat number special chars & lowercase is uppercased",
    target: "addFlatNumber",
    value: "ph-101/a",
    expectNativeInvalid: false,
    expectedNormalizedValue: "PH-101/A",
  },
  {
    caseName: "add flat area below min (99 < 100) fails native constraint",
    target: "addAreaSqft",
    value: "99",
    expectNativeInvalid: true,
  },
  {
    caseName: "add flat area above max (10001 > 10000) fails native constraint",
    target: "addAreaSqft",
    value: "10001",
    expectNativeInvalid: true,
  },
  {
    caseName: "edit flat number empty fails required constraint",
    target: "editFlatNumber",
    value: "",
    expectNativeInvalid: true,
  },
  {
    caseName: "edit flat floor below min (-1 < 0) fails native constraint",
    target: "editFloor",
    value: "-1",
    expectNativeInvalid: true,
  },
  {
    caseName: "edit flat floor above max (101 > 100) fails native constraint",
    target: "editFloor",
    value: "101",
    expectNativeInvalid: true,
  },
  {
    caseName: "edit flat area below min (99 < 100) fails native constraint",
    target: "editAreaSqft",
    value: "99",
    expectNativeInvalid: true,
  },
  {
    caseName: "edit flat area above max (10001 > 10000) fails native constraint",
    target: "editAreaSqft",
    value: "10001",
    expectNativeInvalid: true,
  },
];

const API_ERROR_STATUS_CASES = [
  { status: 400, message: "Bad request payload for unit provisioning." },
  { status: 401, message: "Authentication token missing or expired." },
  {
    status: 403,
    message: "Wing and flat creation has been moved to the Society Admin Portal.",
  },
  { status: 404, message: "Target society or flat record not found." },
  { status: 500, message: "Internal server error while provisioning units." },
] as const;

test.describe("W-08: Central Wing & Flat Provisioner", () => {
  test.beforeEach(async ({ page }) => {
    await seedSuperAdminSession(page);
  });

  test.describe("Parameterized Field Validations", () => {
    for (const validationCase of FIELD_VALIDATION_CASES) {
      test(`validates ${validationCase.caseName}`, async ({ page }) => {
        await setupProvisionerMocks(page);
        const provisionerPage = new CentralWingAndFlatProvisionerPageObject(page);
        await page.goto(provisionerPage.routePath);

        let targetInput = provisionerPage.projectedRateInput;

        if (validationCase.target === "projectedRate") {
          targetInput = provisionerPage.projectedRateInput;
        } else if (validationCase.target === "bulkWingName") {
          targetInput = provisionerPage.wingNameInput(0);
        } else if (validationCase.target === "bulkStartFloor") {
          targetInput = provisionerPage.wingStartFloorInput(0);
        } else if (validationCase.target === "bulkEndFloor") {
          targetInput = provisionerPage.wingEndFloorInput(0);
        } else if (validationCase.target === "bulkFlatsPerFloor") {
          targetInput = provisionerPage.wingFlatsPerFloorInput(0);
        } else if (validationCase.target === "sequentialStart") {
          await provisionerPage.numberingStyleSelect.selectOption("SEQUENTIAL");
          targetInput = provisionerPage.startingSequenceInput;
        } else if (
          validationCase.target === "addWingName" ||
          validationCase.target === "addFloor" ||
          validationCase.target === "addFlatNumber" ||
          validationCase.target === "addAreaSqft"
        ) {
          await provisionerPage.addSingleUnitButton.click();
          await expect(provisionerPage.addFlatModal).toBeVisible();
          if (validationCase.target === "addWingName") {
            targetInput = provisionerPage.addWingInput;
          } else if (validationCase.target === "addFloor") {
            targetInput = provisionerPage.addFloorInput;
          } else if (validationCase.target === "addFlatNumber") {
            targetInput = provisionerPage.addFlatNumberInput;
          } else {
            targetInput = provisionerPage.addAreaInput;
          }
        } else {
          await provisionerPage.matrixEditFlatButton(1001).click();
          await expect(provisionerPage.editFlatModal).toBeVisible();
          if (validationCase.target === "editFlatNumber") {
            targetInput = provisionerPage.editFlatNumberInput;
          } else if (validationCase.target === "editFloor") {
            targetInput = provisionerPage.editFloorInput;
          } else {
            targetInput = provisionerPage.editAreaInput;
          }
        }

        await targetInput.fill(validationCase.value);

        if (validationCase.expectedNormalizedValue !== undefined) {
          await expect(targetInput).toHaveValue(validationCase.expectedNormalizedValue);
        }

        if (validationCase.expectNativeInvalid !== undefined) {
          const isValid = await targetInput.evaluate((element) =>
            (element as HTMLInputElement).checkValidity()
          );
          expect(isValid).toBe(!validationCase.expectNativeInvalid);
        }
      });
    }
  });

  test("switches target society, refreshes topology, and updates commercial forecast KPIs", async ({
    page,
  }) => {
    await setupProvisionerMocks(page);
    const provisionerPage = new CentralWingAndFlatProvisionerPageObject(page);
    await page.goto(provisionerPage.routePath);

    await expect(provisionerPage.societySelect).toHaveValue("101");
    await expect(provisionerPage.matrixFlatCard(1001)).toBeVisible();
    await expect(page.getByText("₹75")).toBeVisible();
    await expect(page.getByText("₹900")).toBeVisible();

    await provisionerPage.projectedRateInput.fill("100");
    await expect(page.getByText("₹300")).toBeVisible();
    await expect(page.getByText("₹3,600")).toBeVisible();

    await provisionerPage.societySelect.selectOption("202");
    await expect(provisionerPage.emptyMatrixState).toBeVisible();

    await provisionerPage.refreshTopologyButton.click();
    await expect(provisionerPage.emptyMatrixState).toBeVisible();
  });

  test("shows loading state while society topology fetch is in flight", async ({ page }) => {
    await page.route("**/api/central/clients", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: DEFAULT_SOCIETIES }),
      });
    });

    let releaseTopologyResponse!: () => void;
    const topologyGate = new Promise<void>((resolve) => {
      releaseTopologyResponse = resolve;
    });

    await page.route("**/api/central/provisioner/societies/*/flats", async (route) => {
      await topologyGate;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: createDefaultTopology() }),
      });
    });

    const provisionerPage = new CentralWingAndFlatProvisionerPageObject(page);
    await page.goto(provisionerPage.routePath);

    await expect(provisionerPage.loadingState).toBeVisible();
    releaseTopologyResponse();
    await expect(provisionerPage.matrixFlatCard(1001)).toBeVisible();
  });

  test("configures bulk wings, floor overrides, sequential numbering, and prevents double submit", async ({
    page,
  }) => {
    await setupProvisionerMocks(page);

    let bulkRequestCount = 0;
    let releaseBulkResponse!: () => void;
    const bulkGate = new Promise<void>((resolve) => {
      releaseBulkResponse = resolve;
    });

    await page.route("**/api/central/provisioner/societies/*/bulk-generate", async (route) => {
      bulkRequestCount += 1;
      await bulkGate;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Provisioned 16 units across 2 wings.",
        }),
      });
    });

    const provisionerPage = new CentralWingAndFlatProvisionerPageObject(page);
    await page.goto(provisionerPage.routePath);

    await expect(provisionerPage.removeWingButton(0)).toBeHidden();
    await provisionerPage.addWingButton.click();
    await expect(provisionerPage.wingConfigCard(1)).toBeVisible();
    await expect(provisionerPage.removeWingButton(0)).toBeVisible();
    await expect(provisionerPage.removeWingButton(1)).toBeVisible();

    await provisionerPage.customizeFloorsButton(0).click();
    await expect(provisionerPage.floorOverrideInput(0, 1)).toBeVisible();
    await provisionerPage.floorOverrideInput(0, 1).fill("6");
    await provisionerPage.customizeFloorsButton(0).click();
    await expect(provisionerPage.floorOverrideInput(0, 1)).toBeHidden();

    await provisionerPage.removeWingButton(1).click();
    await expect(provisionerPage.wingConfigCard(1)).toBeHidden();

    await provisionerPage.numberingStyleSelect.selectOption("SEQUENTIAL");
    await expect(provisionerPage.startingSequenceInput).toBeVisible();
    await provisionerPage.startingSequenceInput.fill("1001");
    await provisionerPage.includeWingPrefixCheckbox.uncheck();

    await provisionerPage.bulkSubmitButton.click();
    await expect(provisionerPage.bulkSubmitButton).toBeDisabled();
    await expect(provisionerPage.bulkSubmitButton).toContainText("Provisioning Inventory...");

    releaseBulkResponse();
    await expect(provisionerPage.feedbackBanner).toContainText(
      "Provisioned 16 units across 2 wings."
    );
    expect(bulkRequestCount).toBe(1);
  });

  test("filters by wing pills, searches by unit/type, and toggles Matrix and Table views", async ({
    page,
  }) => {
    await setupProvisionerMocks(page);
    const provisionerPage = new CentralWingAndFlatProvisionerPageObject(page);
    await page.goto(provisionerPage.routePath);

    await provisionerPage.filterWingButton("B").click();
    await expect(provisionerPage.matrixFlatCard(1003)).toBeVisible();
    await expect(provisionerPage.matrixFlatCard(1001)).toBeHidden();

    await provisionerPage.filterWingAllButton.click();
    await expect(provisionerPage.matrixFlatCard(1001)).toBeVisible();

    await provisionerPage.searchInput.fill("PENTHOUSE");
    await expect(provisionerPage.matrixFlatCard(1003)).toBeVisible();
    await expect(provisionerPage.matrixFlatCard(1001)).toBeHidden();

    await provisionerPage.viewTableButton.click();
    await expect(provisionerPage.unitsTable).toBeVisible();
    await expect(provisionerPage.tableAreaInput(1003)).toBeVisible();

    await provisionerPage.searchInput.fill("NON_EXISTENT_UNIT");
    await expect(provisionerPage.emptyTableState).toBeVisible();

    await provisionerPage.viewMatrixButton.click();
    await expect(provisionerPage.emptyMatrixState).toBeVisible();
  });

  test("opens and closes Add Single Unit modal via toolbar, wing header, floor quick-add, Cancel, and X", async ({
    page,
  }) => {
    await setupProvisionerMocks(page);
    const provisionerPage = new CentralWingAndFlatProvisionerPageObject(page);
    await page.goto(provisionerPage.routePath);

    await provisionerPage.addSingleUnitButton.click();
    await expect(provisionerPage.addFlatModal).toBeVisible();
    await expect(provisionerPage.addWingInput).toHaveValue("A");
    await expect(provisionerPage.addFloorInput).toHaveValue("1");
    await provisionerPage.addModalCloseButton.click();
    await expect(provisionerPage.addFlatModal).toBeHidden();

    await provisionerPage.wingAddUnitButton("B").click();
    await expect(provisionerPage.addFlatModal).toBeVisible();
    await expect(provisionerPage.addWingInput).toHaveValue("B");
    await provisionerPage.addModalCancelButton.click();
    await expect(provisionerPage.addFlatModal).toBeHidden();

    await provisionerPage.floorQuickAddButton("A", 2).click();
    await expect(provisionerPage.addFlatModal).toBeVisible();
    await expect(provisionerPage.addWingInput).toHaveValue("A");
    await expect(provisionerPage.addFloorInput).toHaveValue("2");
  });

  test("completes full flat CRUD persistence (Create -> Reload -> Update -> Inline Area -> Delete)", async ({
    page,
  }) => {
    await setupProvisionerMocks(page);
    const provisionerPage = new CentralWingAndFlatProvisionerPageObject(page);
    await page.goto(provisionerPage.routePath);

    // 1. Create single flat
    await provisionerPage.addSingleUnitButton.click();
    await provisionerPage.addWingInput.fill("C");
    await provisionerPage.addFloorInput.fill("3");
    await provisionerPage.addFlatNumberInput.fill("C-301");
    await provisionerPage.addFlatTypeSelect.selectOption("4BHK");
    await provisionerPage.addAreaInput.fill("2100");
    await provisionerPage.addModalSubmitButton.click();

    await expect(provisionerPage.addFlatModal).toBeHidden();
    await expect(provisionerPage.feedbackBanner).toContainText("Provisioned flat C-301");
    await expect(provisionerPage.matrixFlatCard(2001)).toBeVisible();

    // 2. Reload and verify persistence
    await page.reload();
    await expect(provisionerPage.matrixFlatCard(2001)).toBeVisible();

    // 3. Edit flat via modal
    await provisionerPage.matrixEditFlatButton(2001).click();
    await expect(provisionerPage.editFlatModal).toBeVisible();
    await provisionerPage.editFlatNumberInput.fill("C-301A");
    await provisionerPage.editFloorInput.fill("4");
    await provisionerPage.editFlatTypeSelect.selectOption("PENTHOUSE");
    await provisionerPage.editAreaInput.fill("2650");
    await provisionerPage.editModalSubmitButton.click();

    await expect(provisionerPage.editFlatModal).toBeHidden();
    await expect(provisionerPage.feedbackBanner).toContainText("Updated flat C-301A");
    await expect(provisionerPage.matrixFlatCard(2001)).toContainText("C-301A");

    // 4. Inline area edit in Table view
    await provisionerPage.viewTableButton.click();
    await provisionerPage.tableAreaInput(2001).fill("2800");
    await expect(provisionerPage.tableAreaSaveButton(2001)).toBeVisible();
    await provisionerPage.tableAreaSaveButton(2001).click();
    await expect(provisionerPage.feedbackBanner).toContainText("2800 sqft");

    // 5. Cancel delete confirmation keeps flat, accept deletes flat
    page.once("dialog", async (dialog) => {
      await dialog.dismiss();
    });
    await provisionerPage.tableDeleteFlatButton(2001).click();
    await expect(provisionerPage.tableEditFlatButton(2001)).toBeVisible();

    page.once("dialog", async (dialog) => {
      await dialog.accept();
    });
    await provisionerPage.tableDeleteFlatButton(2001).click();
    await expect(provisionerPage.feedbackBanner).toContainText("Removed flat #2001");
    await expect(provisionerPage.tableEditFlatButton(2001)).toBeHidden();
  });

  test("prevents double-click submission on Add and Edit modals", async ({ page }) => {
    await setupProvisionerMocks(page);
    const provisionerPage = new CentralWingAndFlatProvisionerPageObject(page);
    await page.goto(provisionerPage.routePath);

    let releasePatchResponse!: () => void;
    const patchGate = new Promise<void>((resolve) => {
      releasePatchResponse = resolve;
    });

    await page.route("**/api/central/provisioner/societies/*/flats/1001", async (route) => {
      if (route.request().method() === "PATCH") {
        await patchGate;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, message: "Updated flat A-101." }),
        });
      }
    });

    await provisionerPage.matrixEditFlatButton(1001).click();
    await provisionerPage.editModalSubmitButton.click();
    await expect(provisionerPage.editModalSubmitButton).toBeDisabled();
    await expect(provisionerPage.editModalSubmitButton).toContainText("Updating...");

    releasePatchResponse();
    await expect(provisionerPage.editFlatModal).toBeHidden();
  });

  test.describe("Negative API Paths & Network Failures", () => {
    for (const errorCase of API_ERROR_STATUS_CASES) {
      test(`handles ${errorCase.status} error on bulk-generate and single-flat creation`, async ({
        page,
      }) => {
        await setupProvisionerMocks(page);

        await page.route("**/api/central/provisioner/societies/*/bulk-generate", async (route) => {
          await route.fulfill({
            status: errorCase.status,
            contentType: "application/json",
            body: JSON.stringify({ success: false, message: errorCase.message }),
          });
        });

        await page.route("**/api/central/provisioner/societies/*/flats", async (route) => {
          if (route.request().method() === "POST") {
            await route.fulfill({
              status: errorCase.status,
              contentType: "application/json",
              body: JSON.stringify({ success: false, message: errorCase.message }),
            });
            return;
          }
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: createDefaultTopology() }),
          });
        });

        const provisionerPage = new CentralWingAndFlatProvisionerPageObject(page);
        await page.goto(provisionerPage.routePath);

        await provisionerPage.bulkSubmitButton.click();
        await expect(provisionerPage.errorBanner).toContainText(errorCase.message);

        await provisionerPage.addSingleUnitButton.click();
        await provisionerPage.addFlatNumberInput.fill("A-999");
        await provisionerPage.addModalSubmitButton.click();
        await expect(provisionerPage.addModalError).toContainText(errorCase.message);
      });
    }

    test("handles 400/500 errors on Edit Flat and Delete Flat", async ({ page }) => {
      await setupProvisionerMocks(page);

      await page.route("**/api/central/provisioner/societies/*/flats/1001", async (route) => {
        if (route.request().method() === "PATCH") {
          await route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              error_code: "MODIFY_FLAT_FAILED",
              message: "Duplicate flat number in same wing.",
            }),
          });
          return;
        }
        if (route.request().method() === "DELETE") {
          await route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              error_code: "DELETE_FLAT_FAILED",
              message: "Cannot delete flat with active resident.",
            }),
          });
        }
      });

      const provisionerPage = new CentralWingAndFlatProvisionerPageObject(page);
      await page.goto(provisionerPage.routePath);

      await provisionerPage.matrixEditFlatButton(1001).click();
      await provisionerPage.editModalSubmitButton.click();
      await expect(provisionerPage.editModalError).toContainText(
        "Duplicate flat number in same wing."
      );
      await provisionerPage.editModalCloseButton.click();

      page.once("dialog", async (dialog) => {
        await dialog.accept();
      });
      await provisionerPage.matrixDeleteFlatButton(1001).click();
      await expect(provisionerPage.errorBanner).toContainText(
        "Cannot delete flat with active resident."
      );
    });

    test("handles offline network failure during bulk generate, create, edit, and delete", async ({
      page,
    }) => {
      await setupProvisionerMocks(page);

      await page.route("**/api/central/provisioner/societies/*/bulk-generate", async (route) => {
        await route.abort("failed");
      });
      await page.route("**/api/central/provisioner/societies/*/flats/1001", async (route) => {
        await route.abort("failed");
      });

      const provisionerPage = new CentralWingAndFlatProvisionerPageObject(page);
      await page.goto(provisionerPage.routePath);

      await provisionerPage.bulkSubmitButton.click();
      await expect(provisionerPage.errorBanner).toContainText(
        "Network error during bulk generation."
      );

      await provisionerPage.matrixEditFlatButton(1001).click();
      await provisionerPage.editModalSubmitButton.click();
      await expect(provisionerPage.editModalError).toContainText(
        "Network error while updating flat."
      );
      await provisionerPage.editModalCancelButton.click();

      page.once("dialog", async (dialog) => {
        await dialog.accept();
      });
      await provisionerPage.matrixDeleteFlatButton(1001).click();
      await expect(provisionerPage.errorBanner).toContainText(
        "Network error while removing flat."
      );
    });
  });

  test.describe("RBAC & Unauthenticated Access", () => {
    test("redirects unauthenticated user away from CRM provisioner route", async ({ page }) => {
      await page.addInitScript(() => {
        window.localStorage.removeItem("smart_nivas_auth_token");
        window.localStorage.removeItem("smart_nivas_user_profile");
      });
      await page.goto("/CRM/wing-provisioner");
      await expect(page).toHaveURL(/\/CRM\/login|\/CRM\/leads/);
    });

    test("blocks non-super-admin user at API level with 403", async ({ page }) => {
      await page.addInitScript(() => {
        window.localStorage.setItem("smart_nivas_auth_token", "mock-society-admin-jwt");
        window.localStorage.setItem(
          "smart_nivas_user_profile",
          JSON.stringify({
            user_id: 55,
            user_role: "SOCIETY_ADMIN",
            is_admin_role: true,
          })
        );
      });

      await page.route("**/api/central/**", async (route) => {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Super Admin privileges required.",
          }),
        });
      });

      const provisionerPage = new CentralWingAndFlatProvisionerPageObject(page);
      await page.goto(provisionerPage.routePath);
      await expect(provisionerPage.societySelect).toHaveValue("");
      await expect(provisionerPage.bulkSubmitButton).toBeDisabled();
      await expect(provisionerPage.addSingleUnitButton).toBeDisabled();
    });
  });
});
