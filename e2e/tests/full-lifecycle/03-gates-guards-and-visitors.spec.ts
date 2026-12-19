import { test, expect } from "@playwright/test";
import path from "path";
import {
  loadRunState,
  loginAsSocietyAdmin,
  saveRunState,
} from "../../fixtures/test-society";

const SAMPLE_PHOTO_PATH = path.resolve(
  __dirname,
  "../../test-data/sample-photo.png"
);
const SAMPLE_DOC_PATH = path.resolve(
  __dirname,
  "../../test-data/sample-doc.pdf"
);

test.describe.serial("03 — Gates, Security Guards, Daily Staff & Visitor Logs", () => {
  const tsSuffix = String(Date.now()).slice(-6);
  const gateName = `E2E Gate ${tsSuffix}`;
  const guardName = `E2E Guard ${tsSuffix}`;
  const guardPhone = `9333${tsSuffix}`;
  const guardPasscode = "4567";

  test("3.1 Gates Setup: creates a new society gate", async ({ page }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/gates");

    const addGatePromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/admin/gates") &&
        res.request().method() === "POST"
    );
    await page.getByPlaceholder("e.g. Main North Gate / Gate 1").fill(gateName);
    await page.getByRole("button", { name: /add gate/i }).click();
    const gateJson = await (await addGatePromise).json();
    expect(gateJson.success).toBeTruthy();
    await expect(page.locator("body")).toContainText(gateName);

    saveRunState({ ...state, gateId: gateJson.data?.gate_id });
  });

  test("3.2 Security Guard Setup: creates guard with 4-digit passcode", async ({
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

    const addGuardPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/admin/guards") &&
        res.request().method() === "POST"
    );
    await page.getByPlaceholder("Guard Full Name").fill(guardName);
    await page.getByPlaceholder("Phone (9825444444)").fill(guardPhone);
    await page.getByPlaceholder("e.g. 1234").fill(guardPasscode);
    await page
      .getByRole("button", { name: /create guard|add guard/i })
      .click();
    expect((await (await addGuardPromise).json()).success).toBeTruthy();
    await expect(page.locator("body")).toContainText(guardName);

    // Fetch/generate the Guard Society Access Code for Mobile Guard Portal login
    const gateCode = await page.evaluate(async () => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const r = await fetch("/api/admin/society-code/regenerate", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const j = await r.json();
      return (
        j?.data?.society_unique_code ||
        j?.data?.society_gate_access_code ||
        j?.data?.society_code
      );
    });

    saveRunState({
      ...state,
      guardPasscode,
      guardPhone,
      societyCode: gateCode || state.societyCode,
    });
  });

  test("3.3 Geofence Config: saves society perimeter coordinates", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });

    const geoSaveOk = await page.evaluate(async () => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const res = await fetch("/api/admin/geofence", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          geofence_tracking_enabled: true,
          geofence_center_latitude: 23.0225,
          geofence_center_longitude: 72.5714,
          geofence_radius_meters: 250,
        }),
      });
      return res.ok;
    });
    expect(geoSaveOk).toBeTruthy();
  });

  test("3.4 Daily Staff & Helpers: registers helper with photo & KYC document", async ({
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
    await expect(page.locator("body")).not.toContainText("Application Error");

    const addStaffBtn = page
      .getByRole("button", { name: /register new staff/i })
      .first();
    await addStaffBtn.click();
    const staffForm = page.locator("form").last();
    await staffForm
      .getByPlaceholder("e.g. Meena Devi")
      .fill(`E2E Helper ${tsSuffix}`);
    await staffForm
      .getByPlaceholder("10 digit mobile")
      .fill(`9444${tsSuffix}`);

    const fileInputs = staffForm.locator('input[type="file"]');
    if ((await fileInputs.count()) >= 1) {
      await fileInputs.nth(0).setInputFiles(SAMPLE_PHOTO_PATH);
    }
    if ((await fileInputs.count()) >= 2) {
      await fileInputs.nth(1).setInputFiles(SAMPLE_DOC_PATH);
    }
    await staffForm.getByRole("button", { name: /register profile/i }).click();
    await expect(page.locator("body")).not.toContainText("Application Error");
  });

  test("3.5 Visitor Entry Register loads cleanly", async ({ page }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/visitor-logs");
    await expect(page.locator("body")).not.toContainText("Application Error");
  });
});
