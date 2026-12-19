import { test, expect } from "@playwright/test";
import { loadRunState, loginAsSocietyAdmin } from "../../fixtures/test-society";

test.describe.serial("07 — Push Notifications & Cross-App Persistence", () => {
  test("7.1 Push Notifications: registers and unregisters FCM device token", async ({
    page,
  }) => {
    const state = loadRunState();
    const syntheticFcmToken = `e2e_fcm_token_${Date.now()}`;

    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });

    const pushResult = await page.evaluate(async (fcmToken) => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };
      const regRes = await fetch("/api/notifications/register-token", {
        method: "POST",
        headers,
        body: JSON.stringify({
          device_token: fcmToken,
          platform: "ANDROID",
        }),
      });
      const unregRes = await fetch("/api/notifications/unregister-token", {
        method: "POST",
        headers,
        body: JSON.stringify({ device_token: fcmToken }),
      });
      return { regOk: regRes.ok, unregOk: unregRes.ok };
    }, syntheticFcmToken);

    expect(pushResult.regOk).toBeTruthy();
    expect(pushResult.unregOk).toBeTruthy();
  });

  test("7.2 Notice Board persistence check", async ({ page }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/notices");
    if (state.noticeTitle) {
      await expect(page.locator("body")).toContainText(state.noticeTitle);
    }
  });
});
