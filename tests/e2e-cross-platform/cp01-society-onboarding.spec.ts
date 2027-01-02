import { Page } from "../e2e/node_modules/@playwright/test";
import { test, expect } from "../fixtures/baseFixtures";
import { CentralCrmClientsPage } from "../e2e/web/pages/CentralCrmClientsPage";
import { SocietyAdminBootstrapActivationPageObject } from "../e2e/web/pages/SocietyAdminBootstrapActivationPage";

interface CrossPortalPlan {
  plan_id: number;
  plan_name: string;
  billing_cycle: "MONTHLY" | "QUARTERLY" | "YEARLY";
  pricing_model: "FIXED" | "PER_FLAT";
  base_price_inr: number;
  per_flat_monthly_price_inr: number;
  max_flats_allowed: number;
  max_gates_allowed: number;
  photo_retention_days: number;
  is_active: boolean;
}

interface CrossPortalSocietyRecord {
  society_id: number;
  society_legal_name: string;
  society_unique_code: string;
  area_name: string | null;
  pin_code: string | null;
  city_name: string;
  state_name: string;
  rwa_contact_person_name: string;
  rwa_contact_phone_number: string;
  rwa_contact_wing_name: string | null;
  rwa_contact_flat_number: string | null;
  subscribed_plan_id: number;
  plan_name: string;
  max_gates_allowed: number;
  max_flats_allowed: number;
  photo_retention_days: number;
  billable_flats_count: number;
  enable_walkin_approval: boolean;
  enable_preapproval_passcode: boolean;
  enable_visitor_photo: boolean;
  enable_leave_at_gate: boolean;
  enable_notice_board: boolean;
  license_status: "ACTIVE" | "TRIAL" | "GRACE_PERIOD" | "SUSPENDED";
  subscription_expiry_date: string;
  is_bootstrap_pending: boolean;
  bootstrap_activation_token: string | null;
  onboarding_documents_count: number;
}

interface MockCrossPortalState {
  plans: CrossPortalPlan[];
  societies: CrossPortalSocietyRecord[];
  activatedPasswordsByPhone: Record<string, string>;
  nextSocietyId: number;
}

function createInitialCrossPortalState(): MockCrossPortalState {
  return {
    plans: [
      {
        plan_id: 1,
        plan_name: "Smart Gate Pro",
        billing_cycle: "YEARLY",
        pricing_model: "FIXED",
        base_price_inr: 24000,
        per_flat_monthly_price_inr: 0,
        max_flats_allowed: 150,
        max_gates_allowed: 3,
        photo_retention_days: 60,
        is_active: true,
      },
      {
        plan_id: 2,
        plan_name: "Enterprise Per-Flat",
        billing_cycle: "MONTHLY",
        pricing_model: "PER_FLAT",
        base_price_inr: 0,
        per_flat_monthly_price_inr: 25,
        max_flats_allowed: 500,
        max_gates_allowed: 6,
        photo_retention_days: 90,
        is_active: true,
      },
    ],
    societies: [
      {
        society_id: 101,
        society_legal_name: "Shaligram Prime RWA",
        society_unique_code: "SHALIGRAM-BOP-380058",
        area_name: "Bopal",
        pin_code: "380058",
        city_name: "Ahmedabad",
        state_name: "Gujarat",
        rwa_contact_person_name: "Ketanbhai Shah",
        rwa_contact_phone_number: "9825000101",
        rwa_contact_wing_name: "A",
        rwa_contact_flat_number: "402",
        subscribed_plan_id: 1,
        plan_name: "Smart Gate Pro",
        max_gates_allowed: 3,
        max_flats_allowed: 150,
        photo_retention_days: 60,
        billable_flats_count: 120,
        enable_walkin_approval: true,
        enable_preapproval_passcode: true,
        enable_visitor_photo: true,
        enable_leave_at_gate: false,
        enable_notice_board: true,
        license_status: "ACTIVE",
        subscription_expiry_date: "2028-12-31",
        is_bootstrap_pending: true,
        bootstrap_activation_token: "boot-tok-101-initial",
        onboarding_documents_count: 0,
      },
    ],
    activatedPasswordsByPhone: {},
    nextSocietyId: 201,
  };
}

async function seedSuperAdminSession(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("smart_nivas_auth_token", "super-admin-jwt-token");
    localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify({
        user_id: 1,
        full_name: "Niravayak Super Admin",
        phone_number: "9000000000",
        user_role: "CENTRAL_SUPER_ADMIN",
        is_admin_role: true,
      })
    );
  });
}

async function clearPortalSession(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.removeItem("smart_nivas_auth_token");
    localStorage.removeItem("smart_nivas_user_profile");
    localStorage.removeItem("smart_nivas_society_profile");
  });
}

async function setupCrossPortalApiMocks(
  page: Page,
  state: MockCrossPortalState
): Promise<void> {
  await page.route("**/api/central/plans", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: state.plans }),
    });
  });

  await page.route("**/api/central/clients/preview-code", async (route) => {
    const requestBody = route.request().postDataJSON() as {
      society_legal_name?: string;
      area_name?: string;
      pin_code?: string;
      city_name?: string;
    };
    const prefix = (requestBody.society_legal_name || "SOC")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .slice(0, 10);
    const areaPart = (requestBody.area_name || requestBody.city_name || "IND")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "")
      .slice(0, 3);
    const pinPart = (requestBody.pin_code || "380001").trim().slice(0, 6);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: { society_unique_code: `${prefix}-${areaPart}-${pinPart}` },
      }),
    });
  });

  await page.route("**/api/central/clients/*/entitlements", async (route) => {
    const urlParts = route.request().url().split("/");
    const societyId = Number(urlParts[urlParts.length - 2]);
    const targetSociety = state.societies.find(
      (societyItem) => societyItem.society_id === societyId
    );
    if (!targetSociety) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Society not found." }),
      });
      return;
    }

    const patchBody = route.request().postDataJSON() as Partial<CrossPortalSocietyRecord>;
    Object.assign(targetSociety, patchBody);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Entitlements updated.",
        data: targetSociety,
      }),
    });
  });

  await page.route("**/api/central/clients", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.societies }),
      });
      return;
    }

    if (route.request().method() === "POST") {
      const authHeader = route.request().headers()["authorization"] || "";
      if (!authHeader.includes("super-admin-jwt-token")) {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error_code: "FORBIDDEN",
            message: "Central Super Admin access required.",
          }),
        });
        return;
      }

      const payload = route.request().postDataJSON() as {
        society_legal_name: string;
        society_unique_code?: string;
        area_name?: string | null;
        pin_code?: string | null;
        city_name: string;
        state_name?: string;
        rwa_contact_person_name: string;
        rwa_contact_phone_number: string;
        rwa_contact_wing_name?: string | null;
        rwa_contact_flat_number?: string | null;
        subscribed_plan_id: number;
        billable_flats_count?: number;
      };

      const matchedPlan =
        state.plans.find((plan) => plan.plan_id === Number(payload.subscribed_plan_id)) ||
        state.plans[0];
      const newSocietyId = state.nextSocietyId++;
      const activationToken = `boot-tok-${newSocietyId}-cp01`;
      const createdSociety: CrossPortalSocietyRecord = {
        society_id: newSocietyId,
        society_legal_name: payload.society_legal_name,
        society_unique_code:
          payload.society_unique_code || `SOC-${newSocietyId}-380058`,
        area_name: payload.area_name || null,
        pin_code: payload.pin_code || null,
        city_name: payload.city_name,
        state_name: payload.state_name || "Gujarat",
        rwa_contact_person_name: payload.rwa_contact_person_name,
        rwa_contact_phone_number: payload.rwa_contact_phone_number,
        rwa_contact_wing_name: payload.rwa_contact_wing_name || "A",
        rwa_contact_flat_number: payload.rwa_contact_flat_number || "101",
        subscribed_plan_id: matchedPlan.plan_id,
        plan_name: matchedPlan.plan_name,
        max_gates_allowed: matchedPlan.max_gates_allowed,
        max_flats_allowed: matchedPlan.max_flats_allowed,
        photo_retention_days: matchedPlan.photo_retention_days,
        billable_flats_count:
          payload.billable_flats_count || matchedPlan.max_flats_allowed,
        enable_walkin_approval: true,
        enable_preapproval_passcode: true,
        enable_visitor_photo: true,
        enable_leave_at_gate: false,
        enable_notice_board: true,
        license_status: "ACTIVE",
        subscription_expiry_date: "2028-12-31",
        is_bootstrap_pending: true,
        bootstrap_activation_token: activationToken,
        onboarding_documents_count: 0,
      };
      state.societies.unshift(createdSociety);

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Society onboarded successfully.",
          data: {
            ...createdSociety,
            bootstrap_activation_token: activationToken,
            activation_link: `/Society/Admin/activate?token=${activationToken}`,
          },
        }),
      });
    }
  });

  // W-08 Provisioner endpoints: GET succeeds, POST returns 403 CRM_PROVISIONING_DISABLED
  await page.route("**/api/central/provisioner/societies/*/flats", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: { wings: [], flats: [], billable_flats_count: 120 },
        }),
      });
      return;
    }
    await route.fulfill({
      status: 403,
      contentType: "application/json",
      body: JSON.stringify({
        success: false,
        error_code: "CRM_PROVISIONING_DISABLED",
        message: "Wing and flat creation has been moved to the Society Admin Portal.",
      }),
    });
  });

  await page.route("**/api/central/provisioner/societies/*/bulk-generate", async (route) => {
    await route.fulfill({
      status: 403,
      contentType: "application/json",
      body: JSON.stringify({
        success: false,
        error_code: "CRM_PROVISIONING_DISABLED",
        message: "Wing and flat creation has been moved to the Society Admin Portal.",
      }),
    });
  });

  // W-10 Bootstrap Context & Activation endpoints
  await page.route("**/api/auth/activate-society-admin/context*", async (route) => {
    const requestUrl = new URL(route.request().url());
    const tokenParam = (requestUrl.searchParams.get("token") || "").trim();
    if (!tokenParam) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_code: "MISSING_BOOTSTRAP_TOKEN",
          message: "Query parameter 'token' is required.",
        }),
      });
      return;
    }

    const matchedSociety = state.societies.find(
      (societyItem) =>
        societyItem.is_bootstrap_pending &&
        societyItem.bootstrap_activation_token === tokenParam
    );

    if (!matchedSociety) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_code: "INVALID_BOOTSTRAP_TOKEN",
          message: "Invalid or expired bootstrap activation token.",
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Activation context loaded.",
        data: {
          full_name: matchedSociety.rwa_contact_person_name,
          phone_number: matchedSociety.rwa_contact_phone_number,
          society: matchedSociety,
        },
      }),
    });
  });

  await page.route("**/api/auth/activate-society-admin", async (route) => {
    const payload = route.request().postDataJSON() as {
      token?: string;
      new_password?: string;
      full_name?: string | null;
    };
    const tokenValue = (payload.token || "").trim();
    const matchedSociety = state.societies.find(
      (societyItem) =>
        societyItem.is_bootstrap_pending &&
        societyItem.bootstrap_activation_token === tokenValue
    );

    if (!matchedSociety) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_code: "ACTIVATION_FAILED",
          message: "Invalid or already consumed bootstrap activation token.",
        }),
      });
      return;
    }

    if (matchedSociety.license_status === "SUSPENDED") {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error_code: "SOCIETY_SUSPENDED",
          message: "Society account is suspended.",
        }),
      });
      return;
    }

    matchedSociety.is_bootstrap_pending = false;
    matchedSociety.bootstrap_activation_token = null;
    if (payload.full_name) {
      matchedSociety.rwa_contact_person_name = payload.full_name;
    }
    state.activatedPasswordsByPhone[matchedSociety.rwa_contact_phone_number] =
      payload.new_password || "";

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Society Admin activated successfully.",
        data: {
          access_token: `society-admin-jwt-${matchedSociety.society_id}`,
          user: {
            user_id: 500 + matchedSociety.society_id,
            full_name: matchedSociety.rwa_contact_person_name,
            phone_number: matchedSociety.rwa_contact_phone_number,
            user_role: "SOCIETY_ADMIN",
            is_admin_role: true,
            society_id: matchedSociety.society_id,
          },
          society: matchedSociety,
        },
      }),
    });
  });

  // Society Admin Dashboard & Residents endpoints after activation redirect
  await page.route("**/api/admin/dashboard/overview", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          total_wings: 0,
          total_flats: 0,
          occupied_flats: 0,
          vacant_flats: 0,
          active_residents: 1,
          pending_resident_approvals: 0,
          live_visitors_inside: 0,
          open_complaints: 0,
          monthly_billed_inr: 0,
          monthly_collected_inr: 0,
          monthly_expense_inr: 0,
        },
      }),
    });
  });

  await page.route("**/api/admin/wings*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: { wings: [], flats: [] },
      }),
    });
  });

  await page.route("**/api/admin/residents*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: [],
      }),
    });
  });

  await page.route("**/api/admin/pending-approvals*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: [] }),
    });
  });

  await page.route("**/api/auth/login", async (route) => {
    const loginBody = route.request().postDataJSON() as {
      phone_number?: string;
      password?: string;
    };
    const expectedPassword =
      state.activatedPasswordsByPhone[loginBody.phone_number || ""];
    if (!expectedPassword || expectedPassword !== loginBody.password) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Invalid mobile number or password.",
        }),
      });
      return;
    }

    const matchedSociety = state.societies.find(
      (societyItem) =>
        societyItem.rwa_contact_phone_number === loginBody.phone_number
    );
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: {
          access_token: `society-admin-jwt-${matchedSociety?.society_id || 999}`,
          user: {
            user_id: 700,
            full_name: matchedSociety?.rwa_contact_person_name || "Society Admin",
            phone_number: loginBody.phone_number,
            user_role: "SOCIETY_ADMIN",
            is_admin_role: true,
            society_id: matchedSociety?.society_id,
          },
          society: matchedSociety,
        },
      }),
    });
  });
}

test.describe("CP-01: Society Onboarding Cross-Portal Flow (W-07, W-08 -> W-10)", () => {
  test.describe("End-to-End Provisioning to Bootstrap Activation", () => {
    test("Super Admin onboards society in CRM, verifies W-08 provisioner guard, and Society Admin activates via bootstrap link", async ({
      page,
    }) => {
      const state = createInitialCrossPortalState();
      await setupCrossPortalApiMocks(page, state);
      await seedSuperAdminSession(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();

      // Step 1: Onboard new society via W-07 modal
      await clientsPage.openOnboardModal();
      await clientsPage.societyNameInput.fill("Aurelia Heights RWA");
      await clientsPage.areaInput.fill("Prahladnagar");
      await clientsPage.pinCodeInput.fill("380015");
      await clientsPage.cityInput.fill("Ahmedabad");
      await clientsPage.contactNameInput.fill("Meera Desai");
      await clientsPage.contactPhoneInput.fill("9825000999");
      await clientsPage.planSelect.selectOption("1");

      const previewResponsePromise = page.waitForResponse(
        (response) =>
          response.url().includes("/api/central/clients/preview-code") &&
          response.status() === 200
      );
      await previewResponsePromise;
      await expect(clientsPage.societyCodeInput).not.toHaveValue("");

      const createResponsePromise = page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/central/clients") &&
          response.request().method() === "POST"
      );
      await clientsPage.onboardModalSubmitButton.click();
      const createResponse = await createResponsePromise;
      expect(createResponse.status()).toBe(201);
      const createBody = await createResponse.json();
      const createdSocietyId: number = createBody.data.society_id;
      const activationToken: string = createBody.data.bootstrap_activation_token;

      await expect(clientsPage.clientRow(createdSocietyId)).toBeVisible();
      await expect(
        clientsPage.copyActivationLinkButton(createdSocietyId)
      ).toBeVisible();

      // Step 2: Verify W-08 Central Wing Provisioner contract (GET allowed, POST returns 403 CRM_PROVISIONING_DISABLED)
      const w08GetStatus = await page.evaluate(async (targetSocietyId) => {
        const res = await fetch(
          `/api/central/provisioner/societies/${targetSocietyId}/flats`
        );
        return res.status;
      }, createdSocietyId);
      expect(w08GetStatus).toBe(200);

      const w08BulkPostResult = await page.evaluate(async (targetSocietyId) => {
        const res = await fetch(
          `/api/central/provisioner/societies/${targetSocietyId}/bulk-generate`,
          { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }
        );
        return { status: res.status, body: await res.json() };
      }, createdSocietyId);
      expect(w08BulkPostResult.status).toBe(403);
      expect(w08BulkPostResult.body.error_code).toBe("CRM_PROVISIONING_DISABLED");

      // Step 3: Transition to W-10 Bootstrap Activation as unauthenticated Society Admin
      await clearPortalSession(page);
      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto(activationToken);

      await expect(activationPage.tokenAutofillBadge).toBeVisible();
      await expect(activationPage.tokenInput).toBeDisabled();
      await expect(activationPage.tokenInput).toHaveValue(activationToken);
      await expect(activationPage.contextCard).toBeVisible();
      await expect(activationPage.contextSocietyName).toHaveText(
        "Aurelia Heights RWA"
      );
      await expect(activationPage.contextFlatSync).toContainText("A-101");
      await expect(activationPage.mobileInput).toHaveValue("9825000999");
      await expect(activationPage.fullNameInput).toHaveValue("Meera Desai");

      await activationPage.fillActivationForm({
        password: "Admin@Secure2026",
        confirmPassword: "Admin@Secure2026",
      });
      await activationPage.submit();

      // Step 4: Verify redirect to Society Admin Dashboard & localStorage session hydration
      await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);
      await expect(page.getByTestId("society-dashboard-overview-page")).toBeVisible();
      await expect(page.getByTestId("dashboard-society-name")).toContainText(
        "Aurelia Heights RWA"
      );

      const storedToken = await page.evaluate(() =>
        localStorage.getItem("smart_nivas_auth_token")
      );
      expect(storedToken).toBe(`society-admin-jwt-${createdSocietyId}`);

      // Step 5: Verify activated Society Admin can navigate to Wings & Flats provisioning in W-13
      await page.goto("/Society/Admin/residents?tab=WINGS_AND_FLATS");
      await expect(page.getByTestId("residents-setup-wings-btn")).toBeVisible();
    });

    test("Copy Activation Link button copies full /Society/Admin/activate?token= URL to clipboard", async ({
      page,
      context,
    }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      const state = createInitialCrossPortalState();
      await setupCrossPortalApiMocks(page, state);
      await seedSuperAdminSession(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();

      await clientsPage.copyActivationLinkButton(101).click();
      const copiedText = await page.evaluate(() =>
        navigator.clipboard.readText()
      );
      expect(copiedText).toContain("/Society/Admin/activate?token=boot-tok-101-initial");
    });
  });

  test.describe("Entitlements Propagation & Post-Activation Sync", () => {
    test("entitlements updated in W-07 CRM propagate through W-10 activation into Society Admin Portal shell", async ({
      page,
    }) => {
      const state = createInitialCrossPortalState();
      await setupCrossPortalApiMocks(page, state);
      await seedSuperAdminSession(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();

      await clientsPage.clientEntitlementsButton(101).click();
      await expect(clientsPage.entitlementsMaxGatesInput).toBeVisible();
      await clientsPage.entitlementToggle("enable_notice_board").click();
      await clientsPage.entitlementsMaxGatesInput.fill("5");
      await clientsPage.entitlementsModalSubmitButton.click();
      await expect(clientsPage.entitlementsMaxGatesInput).toBeHidden();

      await clearPortalSession(page);
      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto("boot-tok-101-initial");

      await activationPage.fillActivationForm({
        password: "Admin@Secure2026",
        confirmPassword: "Admin@Secure2026",
      });
      await activationPage.submit();

      await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);
      const storedSociety = await page.evaluate(() =>
        JSON.parse(localStorage.getItem("smart_nivas_society_profile") || "{}")
      );
      expect(storedSociety.enable_notice_board).toBe(false);
      expect(storedSociety.max_gates_allowed).toBe(5);
      await expect(
        page.getByRole("link", { name: "Digital Notice Board" })
      ).toBeHidden();
    });

    test("bootstrap token is single-use, CRM pending state clears, and activated admin can log in via password", async ({
      page,
    }) => {
      const state = createInitialCrossPortalState();
      await setupCrossPortalApiMocks(page, state);

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto("boot-tok-101-initial");
      await activationPage.fillActivationForm({
        password: "Admin@Secure2026",
        confirmPassword: "Admin@Secure2026",
      });
      await activationPage.submit();
      await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);

      // Re-visiting same bootstrap token must fail context hydration and re-submission
      await clearPortalSession(page);
      await activationPage.goto("boot-tok-101-initial");
      await expect(activationPage.contextCard).toBeHidden();
      await activationPage.fillActivationForm({
        password: "Admin@Secure2026",
        confirmPassword: "Admin@Secure2026",
      });
      await activationPage.submit();
      await activationPage.expectErrorBanner(/already consumed|Invalid/i);

      // Returning to CRM shows pending activation link is cleared
      await seedSuperAdminSession(page);
      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();
      await expect(clientsPage.clientRow(101)).toBeVisible();
      await expect(clientsPage.copyActivationLinkButton(101)).toBeHidden();

      // Activated admin can sign in via /Society/Admin/login with newly set password
      await clearPortalSession(page);
      await page.goto("/Society/Admin/login");
      const loginStatus = await page.evaluate(async () => {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phone_number: "9825000101",
            password: "Admin@Secure2026",
          }),
        });
        return res.status;
      });
      expect(loginStatus).toBe(200);
    });
  });

  test.describe("Cross-Portal Negative Paths, RBAC & Validation Boundaries", () => {
    const crossPortalNegativeCases = [
      {
        caseName: "suspended society blocks bootstrap activation with 403",
        licenseStatus: "SUSPENDED" as const,
        token: "boot-tok-101-initial",
        password: "Admin@Secure2026",
        confirmPassword: "Admin@Secure2026",
        expectedError: /suspended/i,
      },
      {
        caseName: "unknown bootstrap token fails activation with 400",
        licenseStatus: "ACTIVE" as const,
        token: "boot-tok-nonexistent",
        password: "Admin@Secure2026",
        confirmPassword: "Admin@Secure2026",
        expectedError: /Invalid or already consumed/i,
      },
      {
        caseName: "password min-1 boundary (7 chars) blocked client-side",
        licenseStatus: "ACTIVE" as const,
        token: "boot-tok-101-initial",
        password: "Pass@12",
        confirmPassword: "Pass@12",
        expectedError: "Password must be at least 8 characters.",
      },
      {
        caseName: "mismatched confirm password blocked client-side",
        licenseStatus: "ACTIVE" as const,
        token: "boot-tok-101-initial",
        password: "Admin@Secure2026",
        confirmPassword: "Admin@Different2026",
        expectedError: "Passwords do not match.",
      },
    ];

    for (const testCase of crossPortalNegativeCases) {
      test(`negative path: ${testCase.caseName}`, async ({ page }) => {
        const state = createInitialCrossPortalState();
        state.societies[0].license_status = testCase.licenseStatus;
        await setupCrossPortalApiMocks(page, state);

        const activationPage = new SocietyAdminBootstrapActivationPageObject(
          page
        );
        await activationPage.goto(testCase.token);
        await activationPage.fillActivationForm({
          password: testCase.password,
          confirmPassword: testCase.confirmPassword,
        });
        await activationPage.submit();

        await activationPage.expectErrorBanner(testCase.expectedError);
        await expect(page).toHaveURL(/\/Society\/Admin\/activate/);
      });
    }

    test("non-Super-Admin token is rejected with 403 when attempting society onboarding", async ({
      page,
    }) => {
      const state = createInitialCrossPortalState();
      await setupCrossPortalApiMocks(page, state);
      await page.addInitScript(() => {
        localStorage.setItem("smart_nivas_auth_token", "society-admin-jwt-101");
      });

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();
      await clientsPage.openOnboardModal();
      await clientsPage.societyNameInput.fill("Unauthorized Society");
      await clientsPage.cityInput.fill("Surat");
      await clientsPage.contactNameInput.fill("Test User");
      await clientsPage.contactPhoneInput.fill("9825000888");
      await clientsPage.onboardModalSubmitButton.click();

      await expect(clientsPage.onboardErrorBanner).toBeVisible();
      await expect(clientsPage.onboardErrorBanner).toContainText(
        /Central Super Admin access required/i
      );
    });

    test("prevents double-submit on W-10 activation while POST request is in flight", async ({
      page,
    }) => {
      const state = createInitialCrossPortalState();
      await setupCrossPortalApiMocks(page, state);

      let resolvePendingRequest!: () => void;
      const pendingRequestGate = new Promise<void>((resolve) => {
        resolvePendingRequest = resolve;
      });
      let activationPostCount = 0;

      await page.route("**/api/auth/activate-society-admin", async (route) => {
        activationPostCount += 1;
        await pendingRequestGate;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              access_token: "society-admin-jwt-101",
              user: {
                user_id: 601,
                full_name: "Ketanbhai Shah",
                phone_number: "9825000101",
                user_role: "SOCIETY_ADMIN",
                is_admin_role: true,
                society_id: 101,
              },
              society: state.societies[0],
            },
          }),
        });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto("boot-tok-101-initial");
      await activationPage.fillActivationForm({
        password: "Admin@Secure2026",
        confirmPassword: "Admin@Secure2026",
      });

      await activationPage.submitButton.click();
      await expect(activationPage.submitButton).toBeDisabled();
      expect(activationPostCount).toBe(1);

      resolvePendingRequest();
      await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);
    });
  });
});
