import { test, expect } from "@playwright/test";
import { loadRunState } from "../../fixtures/test-society";

test.use({ viewport: { width: 412, height: 915 } });

test.describe.serial("06 — Mobile App (Portal Selection & Guard Portal UI)", () => {
  test("6.1 Portal Selection renders Member Portal & Security Guard Portal", async ({
    page,
  }) => {
    const mobileBaseUrl =
      process.env.E2E_MOBILE_WEB_URL || "http://localhost:8081";

    await page.goto(mobileBaseUrl);
    await expect(page.locator("body")).not.toContainText("Application Error");
    await expect(page.getByText("Member Portal")).toBeVisible();
    await expect(page.getByText("Security Guard Portal")).toBeVisible();
  });

  test("6.2 Guard Portal: verifies Society Code & logs in with 4-digit Passcode", async ({
    page,
  }) => {
    const state = loadRunState();
    const mobileBaseUrl =
      process.env.E2E_MOBILE_WEB_URL || "http://localhost:8081";

    expect(state.guardPasscode).toBeTruthy();
    expect(state.societyCode).toBeTruthy();

    await page.goto(mobileBaseUrl);
    await page.getByText("Security Guard Portal").click();

    const societyCodeInput = page.locator("input").first();
    await societyCodeInput.fill(state.societyCode!);
    await page.getByText(/verify & continue/i).click();

    const passcodeInput = page.getByPlaceholder(
      "Enter 4-digit passcode from Admin"
    );
    await expect(passcodeInput).toBeVisible({ timeout: 10_000 });
    await passcodeInput.fill(state.guardPasscode!);
    await page.getByText(/unlock gate terminal/i).click();
    await expect(passcodeInput).toBeHidden({ timeout: 10_000 });

    const guardToken = await page.evaluate(() =>
      window.localStorage.getItem("smartnivas_mobile_token")
    );
    expect(guardToken).toBeTruthy();
  });
});
