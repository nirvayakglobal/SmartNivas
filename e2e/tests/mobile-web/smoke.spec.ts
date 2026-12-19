import { test, expect } from "@playwright/test";
import { loginAsMobileMember } from "../../fixtures/test-society";

test.describe("Mobile App (Expo Web) — Smoke", () => {
  test("resident signs in to Test Society mobile portal", async ({ page }) => {
    await loginAsMobileMember(page);

    // Verify token was persisted by MobileLoginPage
    const token = await page.evaluate(() =>
      window.localStorage.getItem("smartnivas_mobile_token")
    );
    expect(token).toBeTruthy();
  });
});
