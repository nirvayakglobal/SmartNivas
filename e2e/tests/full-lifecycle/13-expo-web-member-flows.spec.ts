import { test, expect } from "@playwright/test";
import {
  authenticateMemberViaApi,
  loadRunState,
} from "../../fixtures/test-society";

test.use({ viewport: { width: 412, height: 915 } });

test.describe.serial("13 — Expo Web Member Portal Full Flows (No Emulator Required)", () => {
  const mobileBaseUrl =
    process.env.E2E_MOBILE_WEB_URL || "http://localhost:8081";

  test("13.1 Member Login UI: Password & Email OTP Login tabs + Forgot Password mode render cleanly", async ({
    page,
  }) => {
    await page.goto(mobileBaseUrl);
    await expect(page.locator("body")).not.toContainText("Application Error");

    await page.getByText("Member Portal").click();
    await expect(page.getByText("Password", { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText("OTP Login", { exact: true })).toBeVisible();
    await expect(
      page.getByPlaceholder("10-digit mobile number")
    ).toBeVisible();

    // Switch to OTP Login tab (Option B: Email OTP Login enabled)
    await page.getByText("OTP Login", { exact: true }).click();
    await expect(page.getByText("Send Login OTP")).toBeVisible();

    // Switch back to Password tab and open Forgot / Change Password flow
    await page.getByText("Password", { exact: true }).click();
    await page.getByText("Forgot / Change Password?").click();
    await expect(page.getByText("Reset / Change Password")).toBeVisible();
    await expect(page.getByText("Send Reset OTP")).toBeVisible();
    await page.getByText("Back to Sign In").click();
  });

  test("13.2 Member Login Negative: rejects invalid credentials without setting mobile token", async ({
    page,
  }) => {
    await page.goto(mobileBaseUrl);
    await page.getByText("Member Portal").click();

    await page.getByPlaceholder("10-digit mobile number").fill("9999900000");
    await page.getByPlaceholder("••••••••").fill("WrongPassword123");
    await page.getByText("Sign In", { exact: true }).click();

    await expect(
      page.getByText(/invalid|not authorized|pending|failed/i)
    ).toBeVisible({ timeout: 10_000 });

    const storedToken = await page.evaluate(() =>
      window.localStorage.getItem("smartnivas_mobile_token")
    );
    expect(storedToken).toBeFalsy();
  });

  test("13.3 Expo Web Family Members: view, add with email, edit email, and remove member", async ({
    page,
  }) => {
    const state = loadRunState();
    const { token: memberToken, user: memberUser } =
      await authenticateMemberViaApi(page.request, state);

    await page.goto(mobileBaseUrl);
    await page.evaluate(
      ({ token, user }) => {
        window.localStorage.setItem("smartnivas_portal_mode", "MEMBER");
        window.localStorage.setItem("smartnivas_portal_locked", "true");
        window.localStorage.setItem("smartnivas_mobile_token", token);
        window.localStorage.setItem(
          "smartnivas_mobile_user",
          JSON.stringify(user)
        );
      },
      { token: memberToken, user: memberUser }
    );
    await page.reload();

    // Open Family Members from Home dashboard quick actions
    const familyTile = page.getByText("Family Members").first();
    await expect(familyTile).toBeVisible({ timeout: 10_000 });
    await familyTile.click();

    await expect(page.getByText("Flat Family & Alert Access")).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText("Account Password")).toBeVisible();

    const addBtn = page.getByText("Add", { exact: true });
    if (await addBtn.isVisible().catch(() => false)) {
      const initialEmail = `expo.family.${Date.now()}@example.com`;
      const updatedEmail = `expo.family.updated.${Date.now()}@example.com`;

      await addBtn.click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByText("Add Family Member", { exact: true })).toBeVisible();

      await dialog.getByPlaceholder("e.g. Aarav Patel").fill("Expo Web Member");
      await dialog
        .getByPlaceholder("e.g. name@example.com")
        .fill(initialEmail);

      // Toggle off Has Mobile Number so non-login member can be added without phone collision
      const hasMobileSwitch = dialog.getByRole("switch").first();
      await hasMobileSwitch.click();

      await dialog.getByText("Add Member to Flat").click();
      await expect(
        page.getByText("Expo Web Member", { exact: true })
      ).toBeVisible({
        timeout: 10_000,
      });
      await expect(page.getByText(`✉️ ${initialEmail}`)).toBeVisible();

      // Edit the newly added member's email
      await page.getByText("Edit", { exact: true }).last().click();
      await expect(dialog.getByText("Edit Flat Member")).toBeVisible();
      await dialog
        .getByPlaceholder("e.g. name@example.com")
        .fill(updatedEmail);
      await dialog.getByText("Save Changes").click();
      await expect(page.getByText(`✉️ ${updatedEmail}`)).toBeVisible({
        timeout: 10_000,
      });

      // Clean up test member
      page.once("dialog", (d) => d.accept());
      await page.getByLabel("Remove Expo Web Member").click();
      await expect(
        page.getByText("Expo Web Member", { exact: true })
      ).toBeHidden({
        timeout: 10_000,
      });
    }
  });

  test("13.4 Expo Web Core Member Tabs: Home, Bills, Helpdesk, Staff, and Notices render without errors", async ({
    page,
  }) => {
    const state = loadRunState();
    const { token: memberToken, user: memberUser } =
      await authenticateMemberViaApi(page.request, state);

    await page.goto(mobileBaseUrl);
    await page.evaluate(
      ({ token, user }) => {
        window.localStorage.setItem("smartnivas_portal_mode", "MEMBER");
        window.localStorage.setItem("smartnivas_portal_locked", "true");
        window.localStorage.setItem("smartnivas_mobile_token", token);
        window.localStorage.setItem(
          "smartnivas_mobile_user",
          JSON.stringify(user)
        );
      },
      { token: memberToken, user: memberUser }
    );
    await page.reload();

    for (const tabLabel of ["Bills", "Helpdesk", "Staff", "Notices", "Home"]) {
      await page.getByText(tabLabel, { exact: true }).last().click();
      await expect(page.locator("body")).not.toContainText("Application Error");
    }
  });

  test("13.5 Unassigned SOCIETY_ADMIN Login: restores Register & Verify Email option even when portal is locked", async ({
    page,
  }) => {
    const state = loadRunState();
    await page.goto(mobileBaseUrl);
    await page.evaluate(() => {
      window.localStorage.removeItem("smartnivas_mobile_token");
      window.localStorage.removeItem("smartnivas_mobile_user");
      window.localStorage.setItem("smartnivas_portal_mode", "MEMBER");
      window.localStorage.setItem("smartnivas_portal_locked", "true");
    });
    await page.reload();

    const registerBtn = page.getByText(/New Member\? Register & Verify Email/i);
    await expect(registerBtn).toBeHidden();

    if (!state.adminPhone || !state.adminPassword) {
      await page.route("**/api/auth/login", (route) =>
        route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error_code: "AUTHENTICATION_FAILED",
            message:
              "Society Admin accounts can only access the Web Admin Portal. Please register as a Resident to use the Member Portal.",
          }),
        })
      );
    }

    await page
      .getByPlaceholder("10-digit mobile number")
      .fill(state.adminPhone || "9825000000");
    await page
      .getByPlaceholder("••••••••")
      .fill(state.adminPassword || "Admin@Shilp2026!");
    await page.getByText("Sign In", { exact: true }).click();

    await expect(
      page.getByText(/Society Admin accounts can only access the Web Admin Portal/i)
    ).toBeVisible({ timeout: 10_000 });
    await expect(registerBtn).toBeVisible();

    await registerBtn.click();
    await expect(
      page.getByText("Member Registration", { exact: true })
    ).toBeVisible({ timeout: 10_000 });
  });
});
