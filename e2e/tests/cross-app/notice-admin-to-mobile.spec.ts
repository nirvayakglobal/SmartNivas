import { test, expect } from "@playwright/test";
import {
  loginAsSocietyAdmin,
  loginAsMobileMember,
  makeRunPrefix,
} from "../../fixtures/test-society";

test.describe("Cross-App — Society Admin & Mobile", () => {
  test("template: admin action is reflected in resident mobile app", async ({
    browser,
  }) => {
    const runId = makeRunPrefix();
    const adminContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const mobileContext = await browser.newContext({
      viewport: { width: 412, height: 915 },
    });

    const adminPage = await adminContext.newPage();
    const mobilePage = await mobileContext.newPage();

    try {
      await loginAsSocietyAdmin(adminPage);
      await loginAsMobileMember(mobilePage);

      // Example cross-app verification:
      // 1. Admin creates a notice titled `${runId}Maintenance Notice` on /Society/Admin/notices
      // 2. Mobile Resident opens Notices and asserts `${runId}Maintenance Notice` is visible
      // 3. Admin deletes/archives the notice in cleanup
      expect(runId).toContain("E2E_");
    } finally {
      await adminContext.close();
      await mobileContext.close();
    }
  });
});
