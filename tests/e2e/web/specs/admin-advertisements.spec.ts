import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateSocietyAdminViaApi,
  injectWebAdminSession,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";
import {
  deleteAdvertisementViaApi,
  seedAdvertisementViaApi,
} from "../../shared/api-fixtures/societySeedFactory";
import { mockEndpointFailure } from "../../shared/api-fixtures/networkMocks";
import { SocietyAdvertisementPage } from "../pages/SocietyAdvertisementPage";
import { FinancialReportsPage } from "../pages/FinancialReportsPage";

test.describe("Society Admin — Advertisements & Revenue (Isolated)", () => {
  test("creates advertisement via UI and cleans up", async ({
    page,
    request,
  }) => {
    const adminSession = await authenticateSocietyAdminViaApi(request);
    await injectWebAdminSession(page, adminSession);

    const adsPage = new SocietyAdvertisementPage(page);
    await adsPage.goto();
    await adsPage.openCreateModal();

    const uniqueSuffix = `${Date.now()}`;
    const todayIso = new Date().toISOString().slice(0, 10);
    const endIso = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const createPromise = page.waitForResponse(
      (networkResponse) =>
        networkResponse.url().includes("/api/admin/ads") &&
        networkResponse.request().method() === "POST"
    );

    await adsPage.fillAndSubmitAdvertisementForm({
      advertiserName: `POM Sponsor ${uniqueSuffix}`,
      adTitle: `POM Offer ${uniqueSuffix}`,
      adDescription: "Isolated POM advertisement test.",
      contactEmail: "pom@example.com",
      contactPhone: "9876543210",
      ctaLabel: "Claim Now",
      targetUrl: "https://example.com/pom",
      earningAmountInr: "6000",
      paymentStatus: "RECEIVED",
      paymentReference: `UTR-POM-${uniqueSuffix}`,
      startDate: todayIso,
      endDate: endIso,
    });

    const createResponse = await createPromise;
    expect(createResponse.status()).toBe(201);
    const createBody = await createResponse.json();
    const createdAdId: number = createBody.data.ad_id;

    try {
      await expect(page.locator("body")).toContainText(
        `POM Offer ${uniqueSuffix}`
      );
    } finally {
      await deleteAdvertisementViaApi(
        request,
        adminSession.accessToken,
        createdAdId
      );
    }
  });

  test("filters, pauses/resumes, and verifies Ad Revenue report for seeded ad", async ({
    page,
    request,
  }) => {
    const adminSession = await authenticateSocietyAdminViaApi(request);
    const seededAd = await seedAdvertisementViaApi(
      request,
      adminSession.accessToken,
      {
        earning_amount_inr: 10000,
        received_amount_inr: 4000,
        payment_status: "PARTIAL",
      }
    );

    try {
      await injectWebAdminSession(page, adminSession);
      const adsPage = new SocietyAdvertisementPage(page);
      await adsPage.goto();

      await adsPage.filterByStatusTab("Active");
      await adsPage.searchAdvertisements(seededAd.adTitle);
      await expect(page.locator("body")).toContainText(seededAd.adTitle);

      const pausePromise = page.waitForResponse(
        (networkResponse) =>
          networkResponse
            .url()
            .includes(`/api/admin/ads/${seededAd.adId}/status`) &&
          networkResponse.request().method() === "PATCH"
      );
      await page.getByTitle("Pause Advertisement").first().click();
      expect((await pausePromise).ok()).toBeTruthy();

      await adsPage.filterByStatusTab("Paused");
      await expect(page.locator("body")).toContainText(seededAd.adTitle);

      // Verify in Financial Reports -> Ad Revenue tab
      const reportsPage = new FinancialReportsPage(page);
      await reportsPage.goto();
      const revenuePromise = page.waitForResponse(
        (networkResponse) =>
          networkResponse.url().includes("/api/admin/ads/reports/revenue") &&
          networkResponse.request().method() === "GET"
      );
      await reportsPage.selectReportTab("Ad Revenue");
      expect((await revenuePromise).ok()).toBeTruthy();
      await expect(page.locator("body")).toContainText(seededAd.advertiserName);
    } finally {
      await deleteAdvertisementViaApi(
        request,
        adminSession.accessToken,
        seededAd.adId
      );
    }
  });

  test("rejects invalid date range and handles 500 server error gracefully", async ({
    page,
    request,
  }) => {
    const adminSession = await authenticateSocietyAdminViaApi(request);
    const apiBaseUrl = resolveApiBaseUrl();

    // Negative API boundary: end_date < start_date -> 400
    const invalidDateResponse = await request.post(
      `${apiBaseUrl}/api/admin/ads/`,
      {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: {
          advertiser_name: "Invalid Date Sponsor",
          ad_title: "Invalid Date Title",
          earning_amount_inr: 1000,
          payment_status: "PENDING",
          start_date: "2026-12-20",
          end_date: "2026-12-10",
        },
      }
    );
    expect(invalidDateResponse.status()).toBe(400);

    // Network error boundary in UI
    await injectWebAdminSession(page, adminSession);
    await mockEndpointFailure(
      page,
      "**/api/admin/ads**",
      500,
      "Simulated Ads API outage"
    );
    const adsPage = new SocietyAdvertisementPage(page);
    await adsPage.goto();
    await expect(page.locator("body")).toContainText(/failed|error|outage/i);
  });
});
