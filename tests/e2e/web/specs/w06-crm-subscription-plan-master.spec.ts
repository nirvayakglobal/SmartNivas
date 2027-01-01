import { test, expect } from "../../../fixtures/baseFixtures";
import type { Page } from "@playwright/test";

interface SubscriptionPlanRecord {
  plan_id: number;
  plan_name: string;
  billing_cycle: "MONTHLY" | "QUARTERLY" | "YEARLY";
  pricing_model: "FIXED" | "PER_FLAT";
  base_price_inr: number;
  per_flat_monthly_price_inr: number;
  max_gates_allowed: number;
  photo_retention_days: number;
  enable_walkin_approval: boolean;
  enable_preapproval_passcode: boolean;
  enable_visitor_photo: boolean;
  enable_leave_at_gate: boolean;
  enable_notice_board: boolean;
}

const DEFAULT_PLANS: SubscriptionPlanRecord[] = [
  {
    plan_id: 1,
    plan_name: "Starter Society",
    billing_cycle: "YEARLY",
    pricing_model: "FIXED",
    base_price_inr: 14999,
    per_flat_monthly_price_inr: 0,
    max_gates_allowed: 1,
    photo_retention_days: 30,
    enable_walkin_approval: true,
    enable_preapproval_passcode: true,
    enable_visitor_photo: true,
    enable_leave_at_gate: false,
    enable_notice_board: false,
  },
  {
    plan_id: 2,
    plan_name: "SmartNivas Pro",
    billing_cycle: "MONTHLY",
    pricing_model: "PER_FLAT",
    base_price_inr: 0,
    per_flat_monthly_price_inr: 15,
    max_gates_allowed: 4,
    photo_retention_days: 90,
    enable_walkin_approval: true,
    enable_preapproval_passcode: true,
    enable_visitor_photo: true,
    enable_leave_at_gate: true,
    enable_notice_board: true,
  },
];

async function seedSuperAdminSession(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("smart_nivas_auth_token", "mock-super-admin-jwt-token");
    localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify({
        user_id: 1,
        full_name: "Niravayak Super Admin",
        user_role: "SUPER_ADMIN",
        is_admin_role: true,
      })
    );
  });
}

async function mockPlansApi(
  page: Page,
  initialPlans: SubscriptionPlanRecord[] = DEFAULT_PLANS
): Promise<{ getPlans: () => SubscriptionPlanRecord[] }> {
  let plans = initialPlans.map((plan) => ({ ...plan }));
  let nextPlanId =
    plans.reduce((maxId, plan) => Math.max(maxId, plan.plan_id), 0) + 1;

  await page.route("**/api/central/plans", async (route) => {
    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: plans }),
      });
      return;
    }

    if (method === "POST") {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      const planName = String(payload.plan_name ?? "").trim();
      const pricingModel = String(payload.pricing_model ?? "FIXED").toUpperCase();
      const basePrice = Number(payload.base_price_inr ?? 0);
      const perFlatPrice = Number(payload.per_flat_monthly_price_inr ?? 0);

      if (!planName) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Plan name cannot be empty.",
          }),
        });
        return;
      }
      if (planName.length > 80) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Plan name cannot exceed 80 characters.",
          }),
        });
        return;
      }
      if (pricingModel === "PER_FLAT" && perFlatPrice <= 0) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Per-flat monthly price must be greater than zero.",
          }),
        });
        return;
      }
      if (pricingModel === "PER_FLAT" && perFlatPrice > 99999999.99) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Per-flat monthly price exceeds maximum allowed limit.",
          }),
        });
        return;
      }
      if (pricingModel === "FIXED" && basePrice < 0) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Base price cannot be negative.",
          }),
        });
        return;
      }
      if (pricingModel === "FIXED" && basePrice > 99999999.99) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Base price exceeds maximum allowed limit.",
          }),
        });
        return;
      }

      const createdPlan: SubscriptionPlanRecord = {
        plan_id: nextPlanId++,
        plan_name: planName,
        billing_cycle: String(
          payload.billing_cycle ?? "YEARLY"
        ).toUpperCase() as SubscriptionPlanRecord["billing_cycle"],
        pricing_model: pricingModel as SubscriptionPlanRecord["pricing_model"],
        base_price_inr: pricingModel === "FIXED" ? basePrice : 0,
        per_flat_monthly_price_inr: pricingModel === "PER_FLAT" ? perFlatPrice : 0,
        max_gates_allowed: Number(payload.max_gates_allowed ?? 2),
        photo_retention_days: Number(payload.photo_retention_days ?? 60),
        enable_walkin_approval: Boolean(payload.enable_walkin_approval),
        enable_preapproval_passcode: Boolean(payload.enable_preapproval_passcode),
        enable_visitor_photo: Boolean(payload.enable_visitor_photo),
        enable_leave_at_gate: Boolean(payload.enable_leave_at_gate),
        enable_notice_board: Boolean(payload.enable_notice_board),
      };
      plans.push(createdPlan);

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Subscription plan created successfully.",
          data: { plan_id: createdPlan.plan_id },
        }),
      });
      return;
    }

    await route.continue();
  });

  await page.route("**/api/central/plans/*", async (route) => {
    if (route.request().method() === "PUT") {
      const urlParts = route.request().url().split("/");
      const targetPlanId = Number(urlParts[urlParts.length - 1]);
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      const existingIndex = plans.findIndex((p) => p.plan_id === targetPlanId);

      if (existingIndex === -1) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Subscription plan not found.",
          }),
        });
        return;
      }

      const planName = String(payload.plan_name ?? "").trim();
      if (!planName) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Plan name cannot be empty.",
          }),
        });
        return;
      }

      const pricingModel = String(payload.pricing_model ?? "FIXED").toUpperCase();
      plans[existingIndex] = {
        ...plans[existingIndex],
        plan_name: planName,
        billing_cycle: String(
          payload.billing_cycle ?? "YEARLY"
        ).toUpperCase() as SubscriptionPlanRecord["billing_cycle"],
        pricing_model: pricingModel as SubscriptionPlanRecord["pricing_model"],
        base_price_inr:
          pricingModel === "FIXED" ? Number(payload.base_price_inr ?? 0) : 0,
        per_flat_monthly_price_inr:
          pricingModel === "PER_FLAT"
            ? Number(payload.per_flat_monthly_price_inr ?? 0)
            : 0,
        max_gates_allowed: Number(payload.max_gates_allowed ?? 2),
        photo_retention_days: Number(payload.photo_retention_days ?? 60),
        enable_walkin_approval: Boolean(payload.enable_walkin_approval),
        enable_preapproval_passcode: Boolean(payload.enable_preapproval_passcode),
        enable_visitor_photo: Boolean(payload.enable_visitor_photo),
        enable_leave_at_gate: Boolean(payload.enable_leave_at_gate),
        enable_notice_board: Boolean(payload.enable_notice_board),
      };

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Subscription plan updated successfully.",
        }),
      });
      return;
    }

    await route.continue();
  });

  return { getPlans: () => plans };
}

type PlanValidationCase = {
  caseName: string;
  planName: string;
  pricingModel: "FIXED" | "PER_FLAT";
  basePrice?: string;
  perFlatPrice?: string;
  maxGates?: string;
  photoRetention?: string;
  bypassNativeValidation?: boolean;
  expectedInvalidField?:
    | "planName"
    | "basePrice"
    | "perFlatPrice"
    | "maxGates"
    | "photoRetention";
  expectedBanner?: string;
  expectedSuccess?: boolean;
};

const PLAN_VALIDATION_CASES: PlanValidationCase[] = [
  {
    caseName: "empty plan name blocked by HTML5 required",
    planName: "",
    pricingModel: "FIXED",
    basePrice: "19999",
    expectedInvalidField: "planName",
  },
  {
    caseName: "whitespace-only plan name returns backend 400 when native validation bypassed",
    planName: "   ",
    pricingModel: "FIXED",
    basePrice: "19999",
    bypassNativeValidation: true,
    expectedBanner: "Plan name cannot be empty.",
  },
  {
    caseName: "plan name min boundary (1 char) succeeds",
    planName: "A",
    pricingModel: "FIXED",
    basePrice: "19999",
    expectedSuccess: true,
  },
  {
    caseName: "plan name max boundary (80 chars) succeeds",
    planName: "E".repeat(80),
    pricingModel: "FIXED",
    basePrice: "19999",
    expectedSuccess: true,
  },
  {
    caseName: "plan name max+1 boundary (81 chars) returns backend 400",
    planName: "E".repeat(81),
    pricingModel: "FIXED",
    basePrice: "19999",
    expectedBanner: "Plan name cannot exceed 80 characters.",
  },
  {
    caseName: "plan name with special characters and XSS payload saves safely",
    planName: "<script>alert(1)</script> Pro & Tier",
    pricingModel: "FIXED",
    basePrice: "15000",
    expectedSuccess: true,
  },
  {
    caseName: "plan name with leading/trailing spaces is trimmed on save",
    planName: "  Enterprise Gold  ",
    pricingModel: "FIXED",
    basePrice: "24999",
    expectedSuccess: true,
  },
  {
    caseName: "empty base price blocked by HTML5 required",
    planName: "Fixed Empty Price",
    pricingModel: "FIXED",
    basePrice: "",
    expectedInvalidField: "basePrice",
  },
  {
    caseName: "negative base price blocked by HTML5 min=0",
    planName: "Negative Fixed Price",
    pricingModel: "FIXED",
    basePrice: "-1",
    expectedInvalidField: "basePrice",
  },
  {
    caseName: "negative base price returns backend 400 when native validation bypassed",
    planName: "Negative Fixed Bypass",
    pricingModel: "FIXED",
    basePrice: "-100",
    bypassNativeValidation: true,
    expectedBanner: "Base price cannot be negative.",
  },
  {
    caseName: "zero base price (min=0 boundary) succeeds",
    planName: "Free Community Tier",
    pricingModel: "FIXED",
    basePrice: "0",
    expectedSuccess: true,
  },
  {
    caseName: "base price exceeding max limit returns backend 400",
    planName: "Overpriced Fixed Tier",
    pricingModel: "FIXED",
    basePrice: "100000000",
    expectedBanner: "Base price exceeds maximum allowed limit.",
  },
  {
    caseName: "empty per-flat price blocked by HTML5 required",
    planName: "Per-Flat Empty Price",
    pricingModel: "PER_FLAT",
    perFlatPrice: "",
    expectedInvalidField: "perFlatPrice",
  },
  {
    caseName: "zero per-flat price blocked by HTML5 min=0.01",
    planName: "Per-Flat Zero Price",
    pricingModel: "PER_FLAT",
    perFlatPrice: "0",
    expectedInvalidField: "perFlatPrice",
  },
  {
    caseName: "negative per-flat price blocked by HTML5 min=0.01",
    planName: "Per-Flat Negative Price",
    pricingModel: "PER_FLAT",
    perFlatPrice: "-5",
    expectedInvalidField: "perFlatPrice",
  },
  {
    caseName: "zero per-flat price returns backend 400 when native validation bypassed",
    planName: "Per-Flat Zero Bypass",
    pricingModel: "PER_FLAT",
    perFlatPrice: "0",
    bypassNativeValidation: true,
    expectedBanner: "Per-flat monthly price must be greater than zero.",
  },
  {
    caseName: "per-flat price min valid boundary (0.01) succeeds",
    planName: "Per-Flat Micro Tier",
    pricingModel: "PER_FLAT",
    perFlatPrice: "0.01",
    expectedSuccess: true,
  },
  {
    caseName: "per-flat price exceeding max limit returns backend 400",
    planName: "Per-Flat Over Limit",
    pricingModel: "PER_FLAT",
    perFlatPrice: "100000000",
    expectedBanner: "Per-flat monthly price exceeds maximum allowed limit.",
  },
  {
    caseName: "max gates allowed below min (0) blocked by HTML5 min=1",
    planName: "Zero Gates Tier",
    pricingModel: "FIXED",
    basePrice: "9999",
    maxGates: "0",
    expectedInvalidField: "maxGates",
  },
  {
    caseName: "max gates allowed min boundary (1) succeeds",
    planName: "Single Gate Tier",
    pricingModel: "FIXED",
    basePrice: "9999",
    maxGates: "1",
    expectedSuccess: true,
  },
  {
    caseName: "photo retention days below min (14) blocked by HTML5 min=15",
    planName: "Low Retention Tier",
    pricingModel: "FIXED",
    basePrice: "9999",
    photoRetention: "14",
    expectedInvalidField: "photoRetention",
  },
  {
    caseName: "photo retention days min boundary (15) succeeds",
    planName: "Min Retention Tier",
    pricingModel: "FIXED",
    basePrice: "9999",
    photoRetention: "15",
    expectedSuccess: true,
  },
];

const HTTP_ERROR_STATUS_CASES = [
  { status: 400, message: "Invalid numeric value in plan payload." },
  { status: 401, message: "Authentication token expired. Please login again." },
  { status: 403, message: "Super Admin privileges required." },
  { status: 500, message: "Internal database failure while saving plan." },
] as const;

const NON_SUPER_ADMIN_ROLES = [
  { user_role: "SOCIETY_ADMIN", is_admin_role: true },
  { user_role: "RESIDENT", is_admin_role: false },
  { user_role: "GUARD", is_admin_role: false },
] as const;

test.describe("W-06: Subscription Plan Master (SubscriptionPlanMasterPage)", () => {
  test.describe("Parameterized Field-Level Validations", () => {
    for (const testCase of PLAN_VALIDATION_CASES) {
      test(`Validation: ${testCase.caseName}`, async ({ page }) => {
        await seedSuperAdminSession(page);
        await mockPlansApi(page);

        await page.goto("/CRM/plans");
        await expect(
          page.getByTestId("subscription-plan-master-page")
        ).toBeVisible();

        await page.getByTestId("create-plan-btn").click();
        await expect(page.getByTestId("plan-modal")).toBeVisible();

        if (testCase.bypassNativeValidation) {
          await page
            .locator("form")
            .evaluate((formElement) =>
              formElement.setAttribute("novalidate", "true")
            );
        }

        await page.getByTestId("plan-name-input").fill(testCase.planName);

        if (testCase.pricingModel === "PER_FLAT") {
          await page.getByTestId("plan-pricing-model-per_flat").click();
          if (testCase.perFlatPrice !== undefined) {
            await page
              .getByTestId("plan-per-flat-price-input")
              .fill(testCase.perFlatPrice);
          }
        } else {
          await page.getByTestId("plan-pricing-model-fixed").click();
          if (testCase.basePrice !== undefined) {
            await page
              .getByTestId("plan-base-price-input")
              .fill(testCase.basePrice);
          }
        }

        if (testCase.maxGates !== undefined) {
          await page.getByTestId("plan-max-gates-input").fill(testCase.maxGates);
        }
        if (testCase.photoRetention !== undefined) {
          await page
            .getByTestId("plan-photo-retention-input")
            .fill(testCase.photoRetention);
        }

        await page.getByTestId("plan-modal-submit-btn").click();

        if (testCase.expectedInvalidField) {
          const fieldTestIdMap = {
            planName: "plan-name-input",
            basePrice: "plan-base-price-input",
            perFlatPrice: "plan-per-flat-price-input",
            maxGates: "plan-max-gates-input",
            photoRetention: "plan-photo-retention-input",
          } as const;
          const targetInput = page.getByTestId(
            fieldTestIdMap[testCase.expectedInvalidField]
          );
          const isValid = await targetInput.evaluate((inputEl) =>
            (inputEl as HTMLInputElement).checkValidity()
          );
          expect(isValid).toBe(false);
          await expect(page.getByTestId("plan-modal")).toBeVisible();
        } else if (testCase.expectedBanner) {
          const errorBanner = page.getByTestId("plan-form-error-banner");
          await expect(errorBanner).toBeVisible();
          await expect(errorBanner).toContainText(testCase.expectedBanner);
          await expect(page.getByTestId("plan-modal")).toBeVisible();
        } else if (testCase.expectedSuccess) {
          await expect(page.getByTestId("plan-modal")).toBeHidden();
          await expect(page.getByTestId("plan-cards-grid")).toContainText(
            testCase.planName.trim()
          );
        }
      });
    }
  });

  test.describe("Rendering, Controls, Calculator & CRUD Persistence", () => {
    test("renders plan cards, Most Popular badge for Pro plans, pricing badges, and feature flags", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      let capturedAuthHeader = "";
      await page.route("**/api/central/plans", async (route) => {
        capturedAuthHeader = route.request().headers()["authorization"] ?? "";
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: DEFAULT_PLANS }),
        });
      });

      await page.goto("/CRM/plans");
      await expect(page.getByTestId("plan-card-1")).toBeVisible();
      await expect(page.getByTestId("plan-card-2")).toBeVisible();
      expect(capturedAuthHeader).toBe("Bearer mock-super-admin-jwt-token");

      await expect(page.getByTestId("plan-popular-badge-1")).toHaveCount(0);
      await expect(page.getByTestId("plan-popular-badge-2")).toBeVisible();
      await expect(page.getByTestId("plan-popular-badge-2")).toContainText(
        "Most Popular"
      );

      await expect(page.getByTestId("plan-pricing-badge-1")).toHaveText(
        "Fixed"
      );
      await expect(page.getByTestId("plan-pricing-badge-2")).toHaveText(
        "Per-Flat"
      );

      await expect(page.getByTestId("plan-card-1")).toContainText("14,999");
      await expect(page.getByTestId("plan-card-2")).toContainText("1,500");

      const disabledFeature = page
        .getByTestId("plan-card-1")
        .getByText("Digital Notice Board");
      await expect(disabledFeature).toHaveClass(/line-through/);
    });

    test("renders empty grid cleanly when API returns zero plans", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockPlansApi(page, []);

      await page.goto("/CRM/plans");
      await expect(page.getByTestId("plan-cards-grid")).toBeVisible();
      await expect(page.locator('[data-testid^="plan-card-"]')).toHaveCount(0);
    });

    test("modal opens with defaults and closes via Close (X) and Cancel without POSTing", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockPlansApi(page);

      let postRequestCount = 0;
      page.on("request", (request) => {
        if (
          request.url().includes("/api/central/plans") &&
          request.method() === "POST"
        ) {
          postRequestCount += 1;
        }
      });

      await page.goto("/CRM/plans");
      await page.getByTestId("create-plan-btn").click();
      await expect(page.getByTestId("plan-modal")).toBeVisible();
      await expect(page.getByTestId("plan-name-input")).toHaveValue("");
      await expect(page.getByTestId("plan-base-price-input")).toHaveValue(
        "19999"
      );
      await expect(page.getByTestId("plan-billing-cycle-select")).toHaveValue(
        "YEARLY"
      );
      await expect(page.getByTestId("plan-max-gates-input")).toHaveValue("2");
      await expect(page.getByTestId("plan-photo-retention-input")).toHaveValue(
        "60"
      );

      await page.getByTestId("plan-modal-close-btn").click();
      await expect(page.getByTestId("plan-modal")).toBeHidden();

      await page.getByTestId("create-plan-btn").click();
      await page.getByTestId("plan-name-input").fill("Unsaved Draft Plan");
      await page.getByTestId("plan-modal-cancel-btn").click();
      await expect(page.getByTestId("plan-modal")).toBeHidden();

      expect(postRequestCount).toBe(0);
    });

    test("toggles pricing models and dynamically updates live per-flat calculator preview", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockPlansApi(page);

      await page.goto("/CRM/plans");
      await page.getByTestId("create-plan-btn").click();

      await expect(page.getByTestId("plan-base-price-input")).toBeVisible();
      await expect(page.getByTestId("plan-per-flat-preview")).toBeHidden();

      await page.getByTestId("plan-pricing-model-per_flat").click();
      await expect(page.getByTestId("plan-base-price-input")).toBeHidden();
      await expect(
        page.getByTestId("plan-per-flat-price-input")
      ).toBeVisible();
      await expect(page.getByTestId("plan-per-flat-preview")).toBeVisible();

      await page.getByTestId("plan-per-flat-price-input").fill("12");
      await page.getByTestId("plan-sample-flats-input").fill("150");

      await page.getByTestId("plan-billing-cycle-select").selectOption("YEARLY");
      await expect(
        page.getByTestId("plan-per-flat-preview-total")
      ).toContainText("21,600");

      await page
        .getByTestId("plan-billing-cycle-select")
        .selectOption("QUARTERLY");
      await expect(
        page.getByTestId("plan-per-flat-preview-total")
      ).toContainText("5,400");

      await page
        .getByTestId("plan-billing-cycle-select")
        .selectOption("MONTHLY");
      await expect(
        page.getByTestId("plan-per-flat-preview-total")
      ).toContainText("1,800");

      await page.getByTestId("plan-pricing-model-fixed").click();
      await expect(page.getByTestId("plan-per-flat-preview")).toBeHidden();
      await expect(page.getByTestId("plan-base-price-input")).toBeVisible();
    });

    test("full CRUD lifecycle: Create -> Reload -> Edit -> Reload persists plan and feature flags", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockPlansApi(page);

      await page.goto("/CRM/plans");
      await page.getByTestId("create-plan-btn").click();

      await page.getByTestId("plan-name-input").fill("Platinum Society");
      await page.getByTestId("plan-base-price-input").fill("29999");
      await page
        .getByTestId("plan-billing-cycle-select")
        .selectOption("QUARTERLY");
      await page.getByTestId("plan-max-gates-input").fill("5");
      await page.getByTestId("plan-photo-retention-input").fill("120");
      await page.getByTestId("plan-flag-parcel-leave-at-gate").uncheck();
      await page.getByTestId("plan-flag-digital-notice-board").uncheck();
      await page.getByTestId("plan-modal-submit-btn").click();

      await expect(page.getByTestId("plan-modal")).toBeHidden();
      await expect(page.getByTestId("plan-card-3")).toContainText(
        "Platinum Society"
      );

      await page.reload();
      await expect(page.getByTestId("plan-card-3")).toBeVisible();
      await expect(page.getByTestId("plan-card-3")).toContainText("5 Gate(s)");
      await expect(page.getByTestId("plan-card-3")).toContainText("120 Days");

      await page.getByTestId("edit-plan-3").click();
      await expect(page.getByTestId("plan-modal")).toBeVisible();
      await expect(page.getByTestId("plan-name-input")).toHaveValue(
        "Platinum Society"
      );
      await expect(
        page.getByTestId("plan-flag-parcel-leave-at-gate")
      ).not.toBeChecked();

      await page.getByTestId("plan-name-input").fill("Platinum Pro");
      await page.getByTestId("plan-pricing-model-per_flat").click();
      await page.getByTestId("plan-per-flat-price-input").fill("20");
      await page.getByTestId("plan-flag-digital-notice-board").check();
      await page.getByTestId("plan-modal-submit-btn").click();

      await expect(page.getByTestId("plan-modal")).toBeHidden();
      await page.reload();
      await expect(page.getByTestId("plan-card-3")).toContainText(
        "Platinum Pro"
      );
      await expect(page.getByTestId("plan-pricing-badge-3")).toHaveText(
        "Per-Flat"
      );
      await expect(page.getByTestId("plan-popular-badge-3")).toBeVisible();
    });

    test("prevents double-click duplicate submission while POST is in-flight", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      let postRequests = 0;
      let releasePostResponse!: () => void;
      const postHoldPromise = new Promise<void>((resolve) => {
        releasePostResponse = resolve;
      });

      await page.route("**/api/central/plans", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: DEFAULT_PLANS }),
          });
          return;
        }
        if (route.request().method() === "POST") {
          postRequests += 1;
          await postHoldPromise;
          await route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              message: "Created",
              data: { plan_id: 99 },
            }),
          });
        }
      });

      await page.goto("/CRM/plans");
      await page.getByTestId("create-plan-btn").click();
      await page.getByTestId("plan-name-input").fill("Double Click Guard Plan");

      const submitBtn = page.getByTestId("plan-modal-submit-btn");
      await submitBtn.click();
      await expect(submitBtn).toBeDisabled();
      await expect(submitBtn).toHaveText("Saving...");
      await submitBtn.click({ force: true });

      expect(postRequests).toBe(1);
      releasePostResponse();
      await expect(page.getByTestId("plan-modal")).toBeHidden();
    });
  });

  test.describe("Negative Paths, API Errors & RBAC Guards", () => {
    for (const errorCase of HTTP_ERROR_STATUS_CASES) {
      test(`POST /api/central/plans HTTP ${errorCase.status} displays error banner`, async ({
        page,
      }) => {
        await seedSuperAdminSession(page);
        await page.route("**/api/central/plans", async (route) => {
          if (route.request().method() === "GET") {
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ success: true, data: DEFAULT_PLANS }),
            });
            return;
          }
          await route.fulfill({
            status: errorCase.status,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: errorCase.message,
            }),
          });
        });

        await page.goto("/CRM/plans");
        await page.getByTestId("create-plan-btn").click();
        await page.getByTestId("plan-name-input").fill("Error Trigger Plan");
        await page.getByTestId("plan-modal-submit-btn").click();

        const errorBanner = page.getByTestId("plan-form-error-banner");
        await expect(errorBanner).toBeVisible();
        await expect(errorBanner).toContainText(errorCase.message);
        await expect(page.getByTestId("plan-modal")).toBeVisible();
      });
    }

    test("PUT /api/central/plans/:id HTTP 404 displays not-found error banner", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockPlansApi(page);

      await page.route("**/api/central/plans/1", async (route) => {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Subscription plan not found.",
          }),
        });
      });

      await page.goto("/CRM/plans");
      await page.getByTestId("edit-plan-1").click();
      await page.getByTestId("plan-name-input").fill("Missing Plan Update");
      await page.getByTestId("plan-modal-submit-btn").click();

      await expect(page.getByTestId("plan-form-error-banner")).toContainText(
        "Subscription plan not found."
      );
      await expect(page.getByTestId("plan-modal")).toBeVisible();
    });

    test("network failure during save displays network error message", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await page.route("**/api/central/plans", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: DEFAULT_PLANS }),
          });
          return;
        }
        await route.abort("failed");
      });

      await page.goto("/CRM/plans");
      await page.getByTestId("create-plan-btn").click();
      await page.getByTestId("plan-name-input").fill("Offline Plan");
      await page.getByTestId("plan-modal-submit-btn").click();

      await expect(page.getByTestId("plan-form-error-banner")).toContainText(
        "Network error while saving subscription plan."
      );
    });

    test("unauthenticated user navigating to /CRM/plans is redirected to /CRM/login", async ({
      page,
    }) => {
      await page.goto("/CRM/plans");
      await expect(page).toHaveURL(/\/CRM\/login/);
    });

    for (const roleSpec of NON_SUPER_ADMIN_ROLES) {
      test(`RBAC: ${roleSpec.user_role} is blocked from /CRM/plans and redirected to /CRM/login`, async ({
        page,
      }) => {
        await page.addInitScript((roleProfile) => {
          localStorage.setItem("smart_nivas_auth_token", "non-super-admin-token");
          localStorage.setItem(
            "smart_nivas_user_profile",
            JSON.stringify({
              user_id: 22,
              full_name: "Unauthorized Operator",
              ...roleProfile,
            })
          );
        }, roleSpec);

        await page.goto("/CRM/plans");
        await expect(page).toHaveURL(/\/CRM\/login/);
      });
    }
  });
});
