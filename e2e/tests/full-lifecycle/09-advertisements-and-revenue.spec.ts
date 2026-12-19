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

test.describe.serial("09 — Society Advertisements & Revenue Tracking", () => {
  const apiBase = process.env.E2E_API_BASE_URL || "http://127.0.0.1:5002";
  const mobileBaseUrl =
    process.env.E2E_MOBILE_WEB_URL || "http://localhost:8081";

  let createdAdId: number | undefined;
  let advertiserName = "";
  let adTitle = "";

  test("9.1 Admin Portal: creates advertisement with banner and payment details", async ({
    page,
  }) => {
    const state = loadRunState();
    advertiserName = `${state.runId}FreshMart Sponsor`;
    adTitle = `${state.runId}20% Off Society Residents`;

    const todayStr = new Date().toISOString().slice(0, 10);
    const endDate = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });

    await page.goto("/Society/Admin/ads");
    await expect(page.locator("body")).not.toContainText("Application Error");

    await page.getByRole("button", { name: /add advertisement/i }).click();

    const modalForm = page.locator("form").last();
    await modalForm
      .getByPlaceholder("e.g., FreshMart Superstore")
      .fill(advertiserName);
    await modalForm
      .getByPlaceholder("e.g., 20% Off Weekend Grocery Delivery")
      .fill(adTitle);
    await modalForm
      .getByPlaceholder(
        "Full offer details shown when residents tap the ad in the mobile app..."
      )
      .fill("Automated E2E advertisement offer for society residents.");

    const bannerInput = modalForm.locator('input[type="file"]').first();
    if ((await bannerInput.count()) > 0) {
      await bannerInput.setInputFiles(SAMPLE_PHOTO_PATH);
    }

    await modalForm
      .getByPlaceholder("sponsor@example.com")
      .fill("offers@e2esponsor.example");
    await modalForm.getByPlaceholder("+91 98765 43210").fill("9876543210");
    await modalForm.getByPlaceholder("Learn More").fill("Claim Offer");
    await modalForm
      .getByPlaceholder("https://example.com/offer")
      .fill("https://example.com/e2e-offer");

    await modalForm.getByPlaceholder("5000").fill("7500");
    await modalForm.locator("select").first().selectOption("RECEIVED");
    await modalForm
      .getByPlaceholder("UTR / Cheque / Receipt No.")
      .fill("UTR-E2E-AD-001");

    const dateInputs = modalForm.locator('input[type="date"]');
    // First date input is Payment Received Date when status !== PENDING, followed by Start Date and End Date
    await dateInputs.nth(0).fill(todayStr);
    await dateInputs.nth(1).fill(todayStr);
    await dateInputs.nth(2).fill(endDate);

    const createResponsePromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/admin/ads") &&
        res.request().method() === "POST"
    );

    await modalForm
      .getByRole("button", { name: /publish advertisement/i })
      .click();

    const createRes = await createResponsePromise;
    expect(createRes.status()).toBe(201);
    const createJson = await createRes.json();
    expect(createJson.success).toBeTruthy();
    createdAdId = createJson.data?.ad_id;
    expect(createdAdId).toBeTruthy();

    await expect(page.locator("body")).toContainText(adTitle);
    await expect(page.locator("body")).toContainText(advertiserName);

    saveRunState({ ...state });
  });

  test("9.2 Admin Portal: searches, pauses/resumes, and edits advertisement to PARTIAL payment", async ({
    page,
  }) => {
    const state = loadRunState();
    expect(createdAdId).toBeTruthy();

    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/ads");

    // Search & Active tab filter
    await page.getByRole("button", { name: /^Active$/i }).click();
    await page
      .getByPlaceholder("Search advertiser, title, email...")
      .fill(adTitle);
    await expect(page.locator("body")).toContainText(adTitle);

    // Pause advertisement
    const pausePromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/admin/ads/${createdAdId}/status`) &&
        res.request().method() === "PATCH"
    );
    await page.getByTitle("Pause Advertisement").first().click();
    expect((await pausePromise).ok()).toBeTruthy();

    // Verify visible under Paused tab
    await page.getByRole("button", { name: /^Paused$/i }).click();
    await expect(page.locator("body")).toContainText(adTitle);

    // Resume advertisement so it is active for mobile member test
    const resumePromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/admin/ads/${createdAdId}/status`) &&
        res.request().method() === "PATCH"
    );
    await page.getByTitle("Resume Advertisement").first().click();
    expect((await resumePromise).ok()).toBeTruthy();

    await page.getByRole("button", { name: /^All Ads$/i }).click();
    await expect(page.locator("body")).toContainText(adTitle);

    // Edit advertisement to PARTIAL payment (₹10,000 total, ₹4,000 received)
    await page.getByTitle("Edit Advertisement").first().click();
    const modalForm = page.locator("form").last();
    await modalForm.getByPlaceholder("5000").fill("10000");
    await modalForm.locator("select").first().selectOption("PARTIAL");
    await modalForm.getByPlaceholder("2000").fill("4000");

    const updatePromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/admin/ads/${createdAdId}`) &&
        res.request().method() === "PUT"
    );
    await modalForm.getByRole("button", { name: /save changes/i }).click();

    const updateRes = await updatePromise;
    expect(updateRes.ok()).toBeTruthy();
    const updateJson = await updateRes.json();
    expect(updateJson.data?.payment_status).toBe("PARTIAL");
    expect(updateJson.data?.received_amount_inr).toBe(4000);
  });

  test("9.3 Mobile Member App: views active ad, tracks click, and submits Useful / Not Useful feedback", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 412, height: 915 });
    const state = loadRunState();
    expect(state.residentPhone).toBeTruthy();
    expect(createdAdId).toBeTruthy();

    // Authenticate member via OTP API and inject session into Expo Web
    const otpRes = await page.request.post(`${apiBase}/api/auth/otp/send`, {
      data: {
        phone_number: state.residentPhone,
        purpose: "MEMBER_LOGIN",
      },
    });
    const debugOtp = (await otpRes.json().catch(() => ({})))?.data?.debug_otp;
    expect(debugOtp).toBeTruthy();

    const loginRes = await page.request.post(
      `${apiBase}/api/auth/member/login-otp`,
      {
        data: {
          phone_number: state.residentPhone,
          otp_code: debugOtp,
        },
      }
    );
    expect(loginRes.ok()).toBeTruthy();
    const loginJson = await loginRes.json();
    const memberToken = loginJson?.data?.access_token;
    const memberUser = loginJson?.data?.user;
    expect(memberToken).toBeTruthy();

    await page.goto(mobileBaseUrl);
    const memberPortalBtn = page.getByText("Member Portal");
    if (await memberPortalBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await memberPortalBtn.click();
    }

    await page.evaluate(
      ({ token, user }) => {
        window.localStorage.setItem("smartnivas_portal_mode", "MEMBER");
        window.localStorage.setItem("smartnivas_mobile_token", token);
        window.localStorage.setItem(
          "smartnivas_mobile_user",
          JSON.stringify(user)
        );
      },
      { token: memberToken, user: memberUser }
    );

    const adsFetchPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/member/ads") &&
        res.request().method() === "GET"
    );
    await page.reload();
    const adsFetchRes = await adsFetchPromise;
    expect(adsFetchRes.ok()).toBeTruthy();

    await expect(page.getByText("SOCIETY PARTNERS & OFFERS")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(adTitle).first()).toBeVisible();

    // Tap ad card -> opens detail modal & tracks CLICK
    const trackClickPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/member/ads/${createdAdId}/track`) &&
        res.request().method() === "POST"
    );
    await page.getByText(adTitle).first().click();
    expect((await trackClickPromise).ok()).toBeTruthy();

    await expect(page.getByText("SPONSORED PARTNER")).toBeVisible();
    await expect(page.getByText("Claim Offer")).toBeVisible();

    // Submit Useful feedback
    const usefulPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/member/ads/${createdAdId}/feedback`) &&
        res.request().method() === "POST"
    );
    await page.getByText(/Useful \(0\)/i).click();
    const usefulRes = await usefulPromise;
    expect(usefulRes.ok()).toBeTruthy();
    await expect(page.getByText(/Useful \(1\)/i)).toBeVisible();

    // Switch to Not Useful feedback
    const notUsefulPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/member/ads/${createdAdId}/feedback`) &&
        res.request().method() === "POST"
    );
    await page.getByText(/Not Useful \(0\)/i).click();
    const notUsefulRes = await notUsefulPromise;
    expect(notUsefulRes.ok()).toBeTruthy();
    await expect(page.getByText(/Not Useful \(1\)/i)).toBeVisible();
    await expect(page.getByText(/Useful \(0\)/i)).toBeVisible();
  });

  test("9.4 Admin Portal: verifies Ad Revenue Report and cleans up test advertisement", async ({
    page,
  }) => {
    const state = loadRunState();
    expect(createdAdId).toBeTruthy();

    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });

    // Check Financial Reports -> Ad Revenue tab
    await page.goto("/Society/Admin/reports");
    await expect(page.locator("body")).not.toContainText("Application Error");

    const revenueReportPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/admin/ads/reports/revenue") &&
        res.request().method() === "GET"
    );
    await page.getByRole("button", { name: /ad revenue/i }).click();
    const revenueRes = await revenueReportPromise;
    expect(revenueRes.ok()).toBeTruthy();

    await expect(page.locator("body")).toContainText(advertiserName);
    await expect(page.locator("body")).toContainText(adTitle);

    // Return to Advertisements page and delete test ad
    await page.goto("/Society/Admin/ads");
    await page
      .getByPlaceholder("Search advertiser, title, email...")
      .fill(adTitle);
    await expect(page.locator("body")).toContainText(adTitle);

    page.once("dialog", (dialog) => dialog.accept());
    const deletePromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/admin/ads/${createdAdId}`) &&
        res.request().method() === "DELETE"
    );
    await page.getByTitle("Delete Advertisement").first().click();
    expect((await deletePromise).ok()).toBeTruthy();

    await expect(page.locator("body")).not.toContainText(adTitle);
  });
});
