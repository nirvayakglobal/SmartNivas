import { test, expect } from "../../../fixtures/baseFixtures";
import { resolveApiBaseUrl } from "../../shared/api-fixtures/apiClient";

const DEVICE_VIEWPORTS = [
  { label: "Android Small (360x800)", width: 360, height: 800 },
  { label: "Android Modern (412x915)", width: 412, height: 915 },
  { label: "iOS iPhone SE (375x667)", width: 375, height: 667 },
  { label: "iOS iPhone 15 Pro (393x852)", width: 393, height: 852 },
  { label: "iPad / Tablet (768x1024)", width: 768, height: 1024 },
];

test.describe("Android & iOS Multi-Version / Multi-Model Compatibility Suite", () => {
  test("verifies /api/mobile/app-version policy for Android and iOS", async ({
    request,
  }) => {
    const apiBaseUrl = resolveApiBaseUrl();

    for (const platform of ["android", "ios"]) {
      const outdatedRes = await request.get(
        `${apiBaseUrl}/api/mobile/app-version?platform=${platform}&current_version=0.1.0`
      );
      expect(outdatedRes.ok()).toBeTruthy();
      const outdatedData = (await outdatedRes.json()).data;
      expect(outdatedData.platform).toBe(platform);
      expect(outdatedData.force_update_required).toBe(true);

      const currentRes = await request.get(
        `${apiBaseUrl}/api/mobile/app-version?platform=${platform}&current_version=99.0.0`
      );
      expect(currentRes.ok()).toBeTruthy();
      const currentData = (await currentRes.json()).data;
      expect(currentData.force_update_required).toBe(false);
    }
  });

  for (const viewport of DEVICE_VIEWPORTS) {
    test(`renders mobile portal cleanly without horizontal overflow on ${viewport.label}`, async ({
      page,
    }) => {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await page.goto("/");
      await expect(page.getByText(/Smart Nivas|Member Portal/i).first()).toBeVisible({
        timeout: 15_000,
      });
      const hasOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth + 2
      );
      expect(hasOverflow).toBe(false);
    });
  }
});
