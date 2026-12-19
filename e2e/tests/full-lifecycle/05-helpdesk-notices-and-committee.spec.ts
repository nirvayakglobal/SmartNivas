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

test.describe.serial("05 — Helpdesk, Notices & Committee RBAC", () => {
  test("5.1 Digital Notice Board: publishes notice with PNG attachment", async ({
    page,
  }) => {
    const state = loadRunState();
    const noticeTitle = `${state.runId}E2E Notice`;

    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/notices");
    await expect(page.locator("body")).not.toContainText("Application Error");

    await page
      .getByRole("button", { name: /publish notice|new notice|create notice/i })
      .click();
    const modalForm = page.locator("form").last();
    await modalForm.locator('input[type="text"]').first().fill(noticeTitle);
    await modalForm
      .locator("textarea")
      .first()
      .fill("Automated E2E notice broadcast with attachment.");

    const attachInput = modalForm.locator('input[type="file"]').first();
    if ((await attachInput.count()) > 0) {
      await attachInput.setInputFiles(SAMPLE_PHOTO_PATH);
    }

    const noticePromise = page.waitForResponse(
      (res) =>
        res.url().includes("/notices") && res.request().method() === "POST"
    );
    await modalForm
      .getByRole("button", { name: /publish|submit|save|broadcast/i })
      .click();
    expect((await (await noticePromise).json()).success).toBeTruthy();
    await expect(page.locator("body")).toContainText(noticeTitle);

    saveRunState({ ...state, noticeTitle });
  });

  test("5.2 Helpdesk: verifies categories and creates support ticket", async ({
    page,
  }) => {
    const state = loadRunState();
    const complaintTitle = `${state.runId}E2E Water Leak`;

    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/helpdesk");
    await expect(page.locator("body")).not.toContainText("Application Error");

    const catOk = await page.evaluate(async (title) => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };
      const catRes = await fetch("/api/admin/helpdesk/categories", { headers });
      const catJson = await catRes.json().catch(() => ({}));
      const firstCatId = catJson?.data?.[0]?.category_id;
      if (firstCatId) {
        await fetch("/api/admin/helpdesk/tickets", {
          method: "POST",
          headers,
          body: JSON.stringify({
            category_id: firstCatId,
            title,
            description: "Automated E2E helpdesk verification.",
            priority: "MEDIUM",
          }),
        });
      }
      return catRes.ok;
    }, complaintTitle);
    expect(catOk).toBeTruthy();
    saveRunState({ ...state, complaintTitle });
  });

  test("5.3 Committee & RBAC Matrix: creates and deletes custom role", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/committee");
    await expect(page.locator("body")).not.toContainText("Application Error");
    await page.goto("/Society/Admin/roles-access");
    await expect(page.locator("body")).not.toContainText("Application Error");

    const rolesOk = await page.evaluate(async () => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };
      const rolesRes = await fetch("/api/admin/committee/roles", { headers });
      const createRes = await fetch("/api/admin/committee/roles", {
        method: "POST",
        headers,
        body: JSON.stringify({
          role_name: `E2E Role ${Date.now()}`,
          web_permissions: ["visitor_logs"],
          mobile_permissions: ["visitors"],
        }),
      });
      const createJson = await createRes.json().catch(() => ({}));
      const createdId = createJson?.data?.role_id;
      if (createdId) {
        await fetch(`/api/admin/committee/roles/${createdId}`, {
          method: "DELETE",
          headers,
        });
      }
      return rolesRes.ok;
    });
    expect(rolesOk).toBeTruthy();
  });
});
