import { test, expect } from "@playwright/test";
import { loginAsSocietyAdmin } from "../../fixtures/test-society";

test.describe("Society Admin Portal — Smoke", () => {
  test("logs in to Test Society and loads core navigation modules", async ({
    page,
  }) => {
    await loginAsSocietyAdmin(page);

    await expect(page).toHaveURL(/\/Society\/Admin\//);

    // Verify primary admin sections are reachable without runtime errors
    const routes = [
      "/Society/Admin/dashboard",
      "/Society/Admin/residents",
      "/Society/Admin/visitor-logs",
      "/Society/Admin/helpdesk",
      "/Society/Admin/notices",
    ];

    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator("body")).not.toContainText("Application Error");
    }
  });
});
