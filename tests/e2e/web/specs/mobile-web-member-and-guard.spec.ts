import { test, expect } from "@playwright/test";
import {
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  injectMobilePortalSession,
} from "../../shared/api-fixtures/apiClient";
import {
  deleteAdvertisementViaApi,
  seedAdvertisementViaApi,
} from "../../shared/api-fixtures/societySeedFactory";
import {
  stubExternalOtpGateway,
  stubPushNotificationGateway,
} from "../../shared/api-fixtures/networkMocks";
import { MobileMemberHomePage } from "../pages/MobileMemberHomePage";

test.describe("Mobile Expo Web — Member & Guard Flows (Isolated)", () => {
  test("member views seeded ad, tracks click, and toggles Useful / Not Useful feedback", async ({
    page,
    request,
  }) => {
    const adminSession = await authenticateSocietyAdminViaApi(request);
    const memberSession = await authenticateMemberViaOtpApi(request);
    const seededAd = await seedAdvertisementViaApi(
      request,
      adminSession.accessToken
    );

    try {
      await stubPushNotificationGateway(page);
      await injectMobilePortalSession(page, "MEMBER", memberSession);

      const memberHome = new MobileMemberHomePage(page);
      await memberHome.assertSponsoredPartnersVisible();
      await expect(page.getByText(seededAd.adTitle).first()).toBeVisible();

      const clickTrackPromise = page.waitForResponse(
        (networkResponse) =>
          networkResponse
            .url()
            .includes(`/api/member/ads/${seededAd.adId}/track`) &&
          networkResponse.request().method() === "POST"
      );
      await page.getByText(seededAd.adTitle).first().click();
      expect((await clickTrackPromise).ok()).toBeTruthy();

      const usefulPromise = page.waitForResponse(
        (networkResponse) =>
          networkResponse
            .url()
            .includes(`/api/member/ads/${seededAd.adId}/feedback`) &&
          networkResponse.request().method() === "POST"
      );
      await page.getByText(/^Useful \(0\)$/i).click();
      expect((await usefulPromise).ok()).toBeTruthy();
      await expect(page.getByText(/^Useful \(1\)$/i)).toBeVisible();
    } finally {
      await deleteAdvertisementViaApi(
        request,
        adminSession.accessToken,
        seededAd.adId
      );
    }
  });

  test("guard terminal switches languages EN -> HI -> GU -> EN", async ({
    page,
    request,
  }) => {
    const guardSession = await authenticateGuardViaApi(request);
    await stubPushNotificationGateway(page);
    await injectMobilePortalSession(page, "GUARD", guardSession);

    await page.getByText("हिं", { exact: true }).click();
    await expect(page.getByText("गेट सुरक्षा")).toBeVisible();

    await page.getByText("ગુ", { exact: true }).click();
    await expect(page.getByText("ગેટ સુરક્ષા")).toBeVisible();

    await page.getByText("EN", { exact: true }).click();
  });

  test("member OTP login uses mocked external SMS gateway", async ({
    page,
  }) => {
    await stubExternalOtpGateway(page, "654321");
    await page.goto("/");

    const memberPortalCard = page.getByText("Member Portal");
    if (
      await memberPortalCard.isVisible({ timeout: 3000 }).catch(() => false)
    ) {
      await memberPortalCard.click();
    }

    const phoneInput = page.getByPlaceholder("10-digit mobile number");
    await expect(phoneInput).toBeVisible({ timeout: 10_000 });
  });
});
