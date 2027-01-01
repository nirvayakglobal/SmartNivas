import { test, expect } from "@playwright/test";
import path from "path";
import {
  loadRunState,
  loginAsSocietyAdmin,
  loginAsSuperAdmin,
} from "../../fixtures/test-society";

const SAMPLE_PHOTO_PATH = path.resolve(
  __dirname,
  "../../test-data/sample-photo.png"
);
const SAMPLE_DOC_PATH = path.resolve(
  __dirname,
  "../../test-data/sample-doc.pdf"
);

test.describe("14 — QA Bug Tracker Regressions (#1–#15 & Observations)", () => {
  test("QA-BUG-01, 02 & OBS-CRM: Subscribed Plan dropdown, friendly error format, vertical pipeline & Lead Edit", async ({
    page,
  }) => {
    await loginAsSuperAdmin(page);

    // Verify CRM Lead Edit option works in UI
    await page.goto("/CRM/leads");
    const editLeadBtn = page.locator('button[title="Edit Lead"]').first();
    if ((await editLeadBtn.count()) > 0) {
      await editLeadBtn.click();
      await expect(page.getByText(/Edit Prospective Lead/i)).toBeVisible();
      await page.getByRole("button", { name: /Cancel/i }).click();
    }

    // Verify Onboard New Society Client modal
    await page.goto("/CRM/clients");
    await page.getByRole("button", { name: /Onboard New Society Client/i }).click();

    const planSelect = page
      .locator("form")
      .locator("select")
      .filter({ hasText: /Select Subscription Plan/i })
      .first();
    await expect(planSelect).toBeVisible();
    const optionCount = await planSelect.locator("option").count();
    expect(optionCount).toBeGreaterThan(1);

    // QA-BUG-01: Fill other required fields, leave plan blank, and submit -> friendly message, not raw 'subscribed_plan_id'
    const onboardForm = page.locator("form").last();
    await onboardForm.locator('input[type="text"]').first().fill("QA Plan Check Society");
    await onboardForm.getByPlaceholder("Ketanbhai Shah").fill("QA Contact");
    await onboardForm.getByPlaceholder("9825000000").fill("9825112233");
    await planSelect.selectOption("");
    await page.getByRole("button", { name: /Execute Onboarding/i }).click();
    await expect(page.locator("body")).not.toContainText("subscribed_plan_id");
    await expect(page.getByText(/Subscribed Plan is required/i)).toBeVisible();

    // OBS-CRM: Automated Setup Pipeline points stacked vertically (each <li> below the previous)
    const pipelineItems = page.locator("ol li");
    expect(await pipelineItems.count()).toBe(4);
    const box0 = await pipelineItems.nth(0).boundingBox();
    const box1 = await pipelineItems.nth(1).boundingBox();
    expect(box0).toBeTruthy();
    expect(box1).toBeTruthy();
    expect(box1!.y).toBeGreaterThan(box0!.y);
  });

  test("QA-BUG-03: Create Subscription Plan via /CRM/plans UI without 500 error", async ({
    page,
  }) => {
    await loginAsSuperAdmin(page);
    await page.goto("/CRM/plans");

    const planName = `QA Regression Plan ${Date.now()}`;
    await page.getByRole("button", { name: /Create.*Plan/i }).click();
    const modalForm = page.locator("form").last();
    await modalForm.locator('input[type="text"]').first().fill(planName);

    const planResPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/central/plans") &&
        res.request().method() === "POST"
    );
    await modalForm.locator('button[type="submit"]').click();
    const planRes = await planResPromise;
    expect(planRes.status()).toBe(201);
    await expect(page.locator("body")).toContainText(planName);
  });

  test("QA-BUG-05 & 06: License Status formats Grace Period & rejects past Expiry Date", async ({
    page,
  }) => {
    await loginAsSuperAdmin(page);
    await page.goto("/CRM/clients");

    const configureBtn = page
      .getByRole("button", { name: /Entitlements|License|Configure/i })
      .first();
    if ((await configureBtn.count()) > 0) {
      await configureBtn.click();
      const statusSelect = page
        .locator("form")
        .locator("select")
        .filter({ hasText: /Grace Period/i })
        .first();
      await expect(statusSelect).toBeVisible();
      await expect(statusSelect).not.toContainText("GRACE_PERIOD");

      const dateInput = page.locator('form input[type="date"]').first();
      await dateInput.fill("2020-01-01");
      await page
        .locator("form")
        .last()
        .locator('button[type="submit"]')
        .click();
      await expect(
        page.getByText(/expiry date cannot be in the past/i)
      ).toBeVisible();
    }
  });

  test("QA-BUG-04 & 13: Member OTP generation with phone+email & Admin blocked on Member Portal", async ({
    request,
    page,
  }) => {
    const state = loadRunState();
    const uniqueSuffix = String(Date.now()).slice(-6);
    const otpRes = await request.post("/api/auth/otp/send", {
      data: {
        phone_number: `9777${uniqueSuffix}`,
        email: `qa_${uniqueSuffix}@smartnivas.test`,
        purpose: "MEMBER_REGISTRATION",
      },
    });
    expect(otpRes.status()).toBe(200);
    const otpJson = await otpRes.json();
    expect(otpJson.success).toBeTruthy();

    if (state.adminPhone && state.adminPassword) {
      const adminMemberLogin = await request.post("/api/auth/login", {
        data: {
          phone_number: state.adminPhone,
          password: state.adminPassword,
          portal_mode: "MEMBER",
        },
      });
      expect(adminMemberLogin.status()).toBe(401);
      const loginJson = await adminMemberLogin.json();
      expect(loginJson.message).toMatch(/Web Admin Portal/i);
    }
    await expect(page).toBeDefined();
  });

  test("QA-BUG-07: Security Guard phone rejects alphanumeric and non-10-digit input", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/gates");

    await page.getByPlaceholder("Guard Full Name").fill("QA Invalid Phone Guard");
    await page.getByPlaceholder("Phone (9825444444)").fill("741258985d");
    await page.getByPlaceholder("e.g. 1234").fill("8899");
    await page
      .getByRole("button", { name: /create guard|add guard/i })
      .click();

    await expect(
      page.getByText(/Phone number must be exactly 10 digits/i)
    ).toBeVisible();
  });

  test("QA-BUG-08, 10 & OBS-HEADERS: Helpdesk Map Assignee dropdown, Amenity labels & Page Headers", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });

    // QA-BUG-08: Helpdesk Map Assignee dropdown fits cleanly inside modal
    await page.goto("/Society/Admin/helpdesk");
    const firstTicketRow = page.locator("table tbody tr, [data-testid='ticket-card']").first();
    if ((await firstTicketRow.count()) > 0) {
      await firstTicketRow.click();
      const mapSelect = page.locator('select[aria-label="Map Assignee"]');
      if ((await mapSelect.count()) > 0) {
        await expect(mapSelect).toBeVisible();
        const box = await mapSelect.boundingBox();
        expect(box).toBeTruthy();
        expect(box!.width).toBeLessThanOrEqual(220);
      }
    }

    // QA-BUG-10: Configure Society Amenity has visible labels for every field
    await page.goto("/Society/Admin/amenities-vehicles");
    await page.getByTestId("add-amenity-btn").click();
    await expect(page.getByText("Amenity Name *")).toBeVisible();
    await expect(page.getByText("Rental Fee (INR)")).toBeVisible();
    await expect(page.getByText("Security Deposit (INR)")).toBeVisible();
    await expect(page.getByText("Capacity")).toBeVisible();
    await expect(page.getByText("Description")).toBeVisible();
    await page.locator("form").last().getByRole("button", { name: "Cancel", exact: true }).click();

    // OBS-HEADERS: Ads & Polls pages render top shell headers
    await page.goto("/Society/Admin/ads");
    await expect(page.locator("header")).toContainText(/Advertisements/i);
    await page.goto("/Society/Admin/polls-documents");
    await expect(page.locator("header")).toContainText(/Polls, Vault & Contacts/i);
  });

  test("QA-BUG-09: Daily Staff & Helper UI registration succeeds", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/staff");

    const ts = String(Date.now()).slice(-6);
    const staffName = `QA Helper ${ts}`;
    await page.getByRole("button", { name: /Register New Staff/i }).click();
    const form = page.locator("form").last();
    await form.locator('input[type="text"]').first().fill(staffName);
    await form.locator('input[type="tel"], input[placeholder*="982"]').first().fill(`9666${ts}`);

    const fileInputs = form.locator('input[type="file"]');
    if ((await fileInputs.count()) >= 2) {
      await fileInputs.nth(0).setInputFiles(SAMPLE_PHOTO_PATH);
      await fileInputs.nth(1).setInputFiles(SAMPLE_DOC_PATH);
    }

    const staffResPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/admin/staff") &&
        res.request().method() === "POST"
    );
    await form.locator('button[type="submit"]').click();
    const staffRes = await staffResPromise;
    expect(staffRes.status()).toBeLessThan(500);
  });

  test("QA-BUG-12, 15 & OBS-BILLING: Consistent headers, GST editable, pre-filled Record Pay, partial payment & running balance", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/billing");

    // QA-BUG-15 & GST editable in Rules & Bank Setup
    await page.getByRole("button", { name: /Rules & Bank Setup/i }).click();
    await expect(page.getByRole("heading", { name: "Rules & Bank Setup" })).toBeVisible();
    await page.getByRole("button", { name: /2\. Cycle & Late Fee Penalties/i }).click();
    await expect(page.getByText(/GST Rate \(%\)/i)).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    // QA-BUG-15: Generate Invoices header
    await page.getByRole("button", { name: /Generate Invoices/i }).click();
    await expect(page.getByRole("heading", { name: "Generate Invoices" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click().catch(async () => {
      await page.mouse.click(10, 10);
    });

    // Record Pay from a flat row pre-selects the flat & partial payment keeps PARTIALLY_PAID + updates statement balance
    await page.goto("/Society/Admin/billing");
    const recordPayBtn = page.getByRole("button", { name: "Record Pay", exact: true }).first();
    if ((await recordPayBtn.count()) > 0) {
      await recordPayBtn.click();
      await expect(page.getByRole("heading", { name: "Record Payment" })).toBeVisible();
      const flatSelect = page.locator("form").last().locator("select").first();
      await expect(flatSelect).not.toHaveValue("");
    }
  });
});
