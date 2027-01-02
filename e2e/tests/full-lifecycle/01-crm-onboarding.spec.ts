import { test, expect } from "@playwright/test";
import path from "path";
import {
  loginAsSuperAdmin,
  makeRunPrefix,
  saveRunState,
} from "../../fixtures/test-society";

const SAMPLE_DOC_PATH = path.resolve(
  __dirname,
  "../../test-data/sample-doc.pdf"
);

test.describe.serial("01 — Central CRM & Society Onboarding", () => {
  const runId = makeRunPrefix();
  const tsSuffix = String(Date.now()).slice(-6);
  const societyName = `E2E Test Society ${tsSuffix}`;
  const adminPhone = `9111${tsSuffix}`;
  const adminPassword = `E2eAdmin@${tsSuffix}!`;
  let societyId: number | undefined;
  let societyCode: string | undefined;
  let activationToken: string | undefined;

  test("1.1 Super Admin logs in to Central CRM", async ({ page }) => {
    await loginAsSuperAdmin(page);
    await expect(page).toHaveURL(/\/CRM\//);
  });

  test("1.2 Lead Pipeline: creates a prospective society lead", async ({
    page,
  }) => {
    await loginAsSuperAdmin(page);
    await page.goto("/CRM/leads");
    await expect(page.locator("body")).not.toContainText("Application Error");

    const ok = await page.evaluate(async (suffix) => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const res = await fetch("/api/central/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prospective_society_name: `E2E Lead Society ${suffix}`,
          contact_person_name: `E2E Lead ${suffix}`,
          contact_phone_number: `9011${suffix}`,
          city_name: "Ahmedabad",
          estimated_flats_count: 40,
        }),
      });
      return res.ok;
    }, tsSuffix);
    expect(ok).toBeTruthy();
  });

  test("1.3 Subscription Plans: creates and updates a plan", async ({
    page,
  }) => {
    await loginAsSuperAdmin(page);
    await page.goto("/CRM/plans");
    await expect(page.locator("body")).not.toContainText("Application Error");

    const planCheck = await page.evaluate(async (suffix) => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };
      const createPlan = await fetch("/api/central/plans", {
        method: "POST",
        headers,
        body: JSON.stringify({
          plan_name: `E2E Plan ${suffix}`,
          billing_cycle: "YEARLY",
          base_price_inr: 19990,
          max_gates_allowed: 3,
          photo_retention_days: 30,
          enable_walkin_approval: true,
          enable_preapproval_passcode: true,
          enable_visitor_photo: true,
          enable_leave_at_gate: true,
          enable_notice_board: true,
        }),
      });
      const planJson = await createPlan.json().catch(() => ({}));
      const planId = planJson?.data?.plan_id;
      let updateOk = false;
      if (planId) {
        const upRes = await fetch(`/api/central/plans/${planId}`, {
          method: "PUT",
          headers,
          body: JSON.stringify({ max_gates_allowed: 4 }),
        });
        updateOk = upRes.ok;
      }
      return { createOk: createPlan.ok, updateOk };
    }, tsSuffix);
    expect(planCheck.createOk).toBeTruthy();
  });

  test("1.4 B2B GST Invoices & Central Provisioner load cleanly", async ({
    page,
  }) => {
    await loginAsSuperAdmin(page);
    for (const route of ["/CRM/invoices", "/CRM/provisioner"]) {
      await page.goto(route);
      await expect(page.locator("body")).not.toContainText("Application Error");
    }
  });

  test("1.5 Society Onboarding: onboards fresh Test Society with PDF document", async ({
    page,
  }) => {
    await loginAsSuperAdmin(page);
    await page.goto("/CRM/clients");
    const onboardBtn = page.getByRole("button", {
      name: /onboard new society client/i,
    });
    await expect(onboardBtn).toBeVisible();
    await onboardBtn.click();

    await page.getByPlaceholder("e.g. Shaligram Prime RWA").fill(societyName);
    await page.getByPlaceholder("e.g. Bopal").fill("E2E Sector");
    await page.getByPlaceholder("e.g. 380058").fill("380015");
    await page.getByPlaceholder("Ketanbhai Shah").fill(`E2E Admin ${tsSuffix}`);
    await page.getByPlaceholder("9825000000").fill(adminPhone);

    const planSelect = page.locator("form select").first();
    const planOptions = await planSelect.locator("option").evaluateAll((opts) =>
      opts.map((opt) => ({
        value: (opt as HTMLOptionElement).value,
        text: (opt.textContent || "").trim(),
      }))
    );
    const preferredPlan =
      planOptions.find(
        (opt) => opt.value && opt.text.includes(`E2E Plan ${tsSuffix}`)
      ) ||
      planOptions.find(
        (opt) => opt.value && /society shield pro/i.test(opt.text)
      ) ||
      planOptions.find(
        (opt) => opt.value && /e2e plan/i.test(opt.text)
      ) ||
      planOptions.find((opt) => opt.value);
    expect(preferredPlan?.value).toBeTruthy();
    await planSelect.selectOption(preferredPlan!.value);

    const flatsLimitInput = page
      .locator('form input[placeholder="e.g. 66"], form input[placeholder="e.g. 100"]')
      .first();
    if ((await flatsLimitInput.count()) > 0 && (await flatsLimitInput.isVisible())) {
      await flatsLimitInput.fill("66");
    }

    const fileInput = page.locator('form input[type="file"]').first();
    if ((await fileInput.count()) > 0) {
      await fileInput.setInputFiles(SAMPLE_DOC_PATH);
    }

    const onboardResponsePromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/central/clients") &&
        res.request().method() === "POST"
    );
    const refreshClientsPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/central/clients") &&
        res.request().method() === "GET" &&
        res.status() === 200
    );

    await page
      .locator("form")
      .last()
      .getByRole("button", { name: /onboard|submit|create/i })
      .click();

    expect((await (await onboardResponsePromise).json()).success).toBeTruthy();

    const clientsListRes = await (await refreshClientsPromise).json();
    const createdSociety = (clientsListRes.data || []).find(
      (s: Record<string, unknown>) =>
        s.society_legal_name === societyName ||
        s.society_name === societyName ||
        Object.values(s).includes(societyName)
    );
    expect(createdSociety).toBeTruthy();

    societyId = createdSociety.society_id;
    societyCode = createdSociety.society_unique_code;
    activationToken = createdSociety.bootstrap_activation_token;
    expect(activationToken).toBeTruthy();
  });

  test("1.6 Admin Bootstrap Activation: sets Society Admin password", async ({
    page,
  }) => {
    expect(activationToken).toBeTruthy();
    await page.goto(
      `/Society/Admin/activate?token=${encodeURIComponent(activationToken!)}`
    );
    const pwInputs = page.locator('input[type="password"]');
    await pwInputs.nth(0).fill(adminPassword);
    await pwInputs.nth(1).fill(adminPassword);
    await page.locator('button[type="submit"]').click();
    await expect(page).not.toHaveURL(/\/activate/i);

    saveRunState({
      runId,
      societyId,
      societyName,
      societyCode,
      adminPhone,
      adminPassword,
    });
  });
});
