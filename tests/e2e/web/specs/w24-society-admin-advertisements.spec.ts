import { Page, Route } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";

interface AdvertisementRecord {
  ad_id: number;
  society_id: number;
  advertiser_name: string;
  ad_title: string;
  ad_description: string;
  banner_image_url: string;
  cta_label: string;
  target_url: string;
  contact_phone: string;
  contact_email: string;
  earning_amount_inr: number;
  received_amount_inr: number;
  payment_status: "PENDING" | "RECEIVED" | "PARTIAL";
  payment_reference: string;
  payment_received_date: string | null;
  start_date: string;
  end_date: string;
  is_active: boolean;
  campaign_status: "ACTIVE" | "SCHEDULED" | "PAUSED" | "EXPIRED";
  impression_count: number;
  click_count: number;
  useful_count: number;
  not_useful_count: number;
}

interface AdvertisementSummary {
  total_ads_count: number;
  active_ads_count: number;
  total_earning_inr: number;
  received_earning_inr: number;
  pending_earning_inr: number;
  total_impressions: number;
  total_clicks: number;
  total_useful_votes: number;
  total_not_useful_votes: number;
}

const SAMPLE_ADVERTISEMENTS: AdvertisementRecord[] = [
  {
    ad_id: 201,
    society_id: 101,
    advertiser_name: "FreshMart Superstore",
    ad_title: "20% Off Weekend Grocery Delivery",
    ad_description: "Exclusive discount for society residents on orders above ₹999.",
    banner_image_url: "https://example.com/freshmart-banner.png",
    cta_label: "Order Now",
    target_url: "https://freshmart.example.com/offer",
    contact_phone: "+91 98765 43210",
    contact_email: "ads@freshmart.example.com",
    earning_amount_inr: 15000,
    received_amount_inr: 15000,
    payment_status: "RECEIVED",
    payment_reference: "UTR-FM-9901",
    payment_received_date: "2027-01-01",
    start_date: "2027-01-01",
    end_date: "2027-01-31",
    is_active: true,
    campaign_status: "ACTIVE",
    impression_count: 1420,
    click_count: 95,
    useful_count: 42,
    not_useful_count: 3,
  },
  {
    ad_id: 202,
    society_id: 101,
    advertiser_name: "Sparkle Dental Clinic",
    ad_title: "Free Dental Checkup Camp",
    ad_description: "Book a complimentary consultation this Sunday.",
    banner_image_url: "",
    cta_label: "Book Slot",
    target_url: "https://sparkledental.example.com",
    contact_phone: "+91 99887 76655",
    contact_email: "care@sparkledental.example.com",
    earning_amount_inr: 10000,
    received_amount_inr: 4000,
    payment_status: "PARTIAL",
    payment_reference: "CHQ-4411",
    payment_received_date: "2027-01-02",
    start_date: "2027-02-01",
    end_date: "2027-02-28",
    is_active: true,
    campaign_status: "SCHEDULED",
    impression_count: 0,
    click_count: 0,
    useful_count: 0,
    not_useful_count: 0,
  },
  {
    ad_id: 203,
    society_id: 101,
    advertiser_name: "UrbanFit Gym",
    ad_title: "Annual Membership 30% Off",
    ad_description: "Valid for all wing residents.",
    banner_image_url: "",
    cta_label: "Join Today",
    target_url: "",
    contact_phone: "9123456789",
    contact_email: "",
    earning_amount_inr: 8000,
    received_amount_inr: 0,
    payment_status: "PENDING",
    payment_reference: "",
    payment_received_date: null,
    start_date: "2026-12-01",
    end_date: "2026-12-31",
    is_active: false,
    campaign_status: "PAUSED",
    impression_count: 510,
    click_count: 24,
    useful_count: 11,
    not_useful_count: 2,
  },
];

function computeSummaryFromAds(adsList: AdvertisementRecord[]): AdvertisementSummary {
  const totalEarning = adsList.reduce((acc, item) => acc + item.earning_amount_inr, 0);
  const receivedEarning = adsList.reduce((acc, item) => acc + item.received_amount_inr, 0);
  return {
    total_ads_count: adsList.length,
    active_ads_count: adsList.filter((item) => item.campaign_status === "ACTIVE").length,
    total_earning_inr: totalEarning,
    received_earning_inr: receivedEarning,
    pending_earning_inr: Math.max(0, totalEarning - receivedEarning),
    total_impressions: adsList.reduce((acc, item) => acc + item.impression_count, 0),
    total_clicks: adsList.reduce((acc, item) => acc + item.click_count, 0),
    total_useful_votes: adsList.reduce((acc, item) => acc + item.useful_count, 0),
    total_not_useful_votes: adsList.reduce((acc, item) => acc + item.not_useful_count, 0),
  };
}

async function seedAdminSession(
  page: Page,
  options?: {
    token?: string | null;
    userProfile?: Record<string, unknown> | null;
  }
): Promise<void> {
  const authToken =
    options?.token === undefined ? "mock-society-admin-jwt-token" : options.token;
  const userProfile =
    options?.userProfile === undefined
      ? {
          user_id: 1,
          full_name: "Ketanbhai Shah",
          user_role: "SOCIETY_ADMIN",
          is_admin_role: true,
          society_id: 101,
          permissions: ["advertisements", "reports"],
        }
      : options.userProfile;

  await page.addInitScript(
    ({ tokenValue, userValue }) => {
      if (tokenValue !== null) {
        window.localStorage.setItem("smart_nivas_auth_token", tokenValue);
      } else {
        window.localStorage.removeItem("smart_nivas_auth_token");
      }

      if (userValue !== null) {
        window.localStorage.setItem(
          "smart_nivas_user_profile",
          JSON.stringify(userValue)
        );
      } else {
        window.localStorage.removeItem("smart_nivas_user_profile");
      }
    },
    {
      tokenValue: authToken,
      userValue: userProfile,
    }
  );
}

async function setupStatefulAdsMock(
  page: Page,
  initialAds: AdvertisementRecord[] = SAMPLE_ADVERTISEMENTS
): Promise<{
  getAds: () => AdvertisementRecord[];
  capturedRequests: Array<{ method: string; url: string; body?: unknown }>;
}> {
  let adsStore: AdvertisementRecord[] = initialAds.map((item) => ({ ...item }));
  let nextAdId = 500;
  const capturedRequests: Array<{ method: string; url: string; body?: unknown }> = [];

  await page.route("**/api/admin/ads**", async (route: Route) => {
    const request = route.request();
    const requestMethod = request.method();
    const requestUrl = new URL(request.url());
    const pathname = requestUrl.pathname;

    let parsedBody: Record<string, unknown> | undefined;
    if (requestMethod === "POST" || requestMethod === "PUT" || requestMethod === "PATCH") {
      try {
        parsedBody = request.postDataJSON() as Record<string, unknown>;
      } catch {
        parsedBody = undefined;
      }
    }
    capturedRequests.push({ method: requestMethod, url: request.url(), body: parsedBody });

    if (requestMethod === "GET" && (pathname === "/api/admin/ads" || pathname === "/api/admin/ads/")) {
      const statusParam = requestUrl.searchParams.get("status");
      const searchParam = (requestUrl.searchParams.get("search") || "").trim().toLowerCase();

      let filteredAds = adsStore;
      if (statusParam && statusParam !== "ALL") {
        filteredAds = filteredAds.filter((item) => item.campaign_status === statusParam);
      }
      if (searchParam) {
        filteredAds = filteredAds.filter(
          (item) =>
            item.advertiser_name.toLowerCase().includes(searchParam) ||
            item.ad_title.toLowerCase().includes(searchParam) ||
            item.contact_email.toLowerCase().includes(searchParam)
        );
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            advertisements: filteredAds,
            summary: computeSummaryFromAds(adsStore),
          },
        }),
      });
      return;
    }

    if (requestMethod === "POST" && (pathname === "/api/admin/ads" || pathname === "/api/admin/ads/")) {
      const payload = parsedBody || {};
      const advertiserName = String(payload.advertiser_name || "").trim();
      const adTitle = String(payload.ad_title || "").trim();
      const startDate = String(payload.start_date || "");
      const endDate = String(payload.end_date || "");
      const earningAmount = Number(payload.earning_amount_inr || 0);
      const receivedAmount = Number(payload.received_amount_inr || 0);

      if (!advertiserName) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Advertiser name is required." }),
        });
        return;
      }
      if (!adTitle) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Advertisement title is required." }),
        });
        return;
      }
      if (endDate < startDate) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "End date must be on or after the start date.",
          }),
        });
        return;
      }
      if (receivedAmount > earningAmount) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Received amount cannot exceed total earning amount.",
          }),
        });
        return;
      }

      const createdRecord: AdvertisementRecord = {
        ad_id: ++nextAdId,
        society_id: 101,
        advertiser_name: advertiserName,
        ad_title: adTitle,
        ad_description: String(payload.ad_description || "").trim(),
        banner_image_url: String(payload.banner_image_url || ""),
        cta_label: String(payload.cta_label || "Learn More").trim() || "Learn More",
        target_url: String(payload.target_url || "").trim(),
        contact_phone: String(payload.contact_phone || "").trim(),
        contact_email: String(payload.contact_email || "").trim(),
        earning_amount_inr: earningAmount,
        received_amount_inr: receivedAmount,
        payment_status: (String(payload.payment_status || "PENDING") as AdvertisementRecord["payment_status"]),
        payment_reference: String(payload.payment_reference || ""),
        payment_received_date: payload.payment_received_date ? String(payload.payment_received_date) : null,
        start_date: startDate,
        end_date: endDate,
        is_active: payload.is_active !== false,
        campaign_status: payload.is_active === false ? "PAUSED" : "ACTIVE",
        impression_count: 0,
        click_count: 0,
        useful_count: 0,
        not_useful_count: 0,
      };
      adsStore = [createdRecord, ...adsStore];

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Advertisement created successfully.",
          data: createdRecord,
        }),
      });
      return;
    }

    const statusMatch = pathname.match(/^\/api\/admin\/ads\/(\d+)\/status$/);
    if (requestMethod === "PATCH" && statusMatch) {
      const targetAdId = Number(statusMatch[1]);
      const nextIsActive = Boolean(parsedBody?.is_active);
      const existingIndex = adsStore.findIndex((item) => item.ad_id === targetAdId);
      if (existingIndex === -1) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Advertisement not found." }),
        });
        return;
      }
      adsStore[existingIndex] = {
        ...adsStore[existingIndex],
        is_active: nextIsActive,
        campaign_status: nextIsActive ? "ACTIVE" : "PAUSED",
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Advertisement status updated.",
          data: adsStore[existingIndex],
        }),
      });
      return;
    }

    const itemMatch = pathname.match(/^\/api\/admin\/ads\/(\d+)$/);
    if (itemMatch) {
      const targetAdId = Number(itemMatch[1]);
      const existingIndex = adsStore.findIndex((item) => item.ad_id === targetAdId);

      if (existingIndex === -1) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Advertisement not found." }),
        });
        return;
      }

      if (requestMethod === "PUT") {
        const payload = parsedBody || {};
        adsStore[existingIndex] = {
          ...adsStore[existingIndex],
          advertiser_name: String(payload.advertiser_name || "").trim(),
          ad_title: String(payload.ad_title || "").trim(),
          ad_description: String(payload.ad_description || "").trim(),
          banner_image_url: String(payload.banner_image_url || ""),
          cta_label: String(payload.cta_label || "Learn More").trim() || "Learn More",
          target_url: String(payload.target_url || "").trim(),
          contact_phone: String(payload.contact_phone || "").trim(),
          contact_email: String(payload.contact_email || "").trim(),
          earning_amount_inr: Number(payload.earning_amount_inr || 0),
          received_amount_inr: Number(payload.received_amount_inr || 0),
          payment_status: (String(payload.payment_status || "PENDING") as AdvertisementRecord["payment_status"]),
          payment_reference: String(payload.payment_reference || ""),
          payment_received_date: payload.payment_received_date ? String(payload.payment_received_date) : null,
          start_date: String(payload.start_date || ""),
          end_date: String(payload.end_date || ""),
          is_active: Boolean(payload.is_active),
          campaign_status: payload.is_active ? "ACTIVE" : "PAUSED",
        };
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Advertisement updated successfully.",
            data: adsStore[existingIndex],
          }),
        });
        return;
      }

      if (requestMethod === "DELETE") {
        adsStore = adsStore.filter((item) => item.ad_id !== targetAdId);
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Advertisement deleted successfully.",
          }),
        });
        return;
      }
    }

    await route.continue();
  });

  return {
    getAds: () => adsStore,
    capturedRequests,
  };
}

interface ValidationTestCase {
  name: string;
  setupForm: (page: Page) => Promise<void>;
  expectedOutcome: "native-invalid" | "backend-400" | "accepted";
  expectedNativeTestId?: string;
  expectedErrorText?: RegExp;
}

const VALIDATION_CASES: ValidationTestCase[] = [
  {
    name: "empty advertiser_name blocks submission via required constraint",
    setupForm: async (page) => {
      await page.getByTestId("ad-advertiser-name-input").fill("");
      await page.getByTestId("ad-title-input").fill("Valid Offer Title");
      await page.getByTestId("ad-earning-amount-input").fill("5000");
    },
    expectedOutcome: "native-invalid",
    expectedNativeTestId: "ad-advertiser-name-input",
  },
  {
    name: "whitespace-only advertiser_name returns 400 from backend",
    setupForm: async (page) => {
      await page.getByTestId("ad-advertiser-name-input").fill("   ");
      await page.getByTestId("ad-title-input").fill("Valid Offer Title");
      await page.getByTestId("ad-earning-amount-input").fill("5000");
    },
    expectedOutcome: "backend-400",
    expectedErrorText: /advertiser name is required/i,
  },
  {
    name: "empty ad_title blocks submission via required constraint",
    setupForm: async (page) => {
      await page.getByTestId("ad-advertiser-name-input").fill("Valid Sponsor");
      await page.getByTestId("ad-title-input").fill("");
      await page.getByTestId("ad-earning-amount-input").fill("5000");
    },
    expectedOutcome: "native-invalid",
    expectedNativeTestId: "ad-title-input",
  },
  {
    name: "whitespace-only ad_title returns 400 from backend",
    setupForm: async (page) => {
      await page.getByTestId("ad-advertiser-name-input").fill("Valid Sponsor");
      await page.getByTestId("ad-title-input").fill("   ");
      await page.getByTestId("ad-earning-amount-input").fill("5000");
    },
    expectedOutcome: "backend-400",
    expectedErrorText: /advertisement title is required/i,
  },
  {
    name: "invalid contact_email format fails HTML5 email validation",
    setupForm: async (page) => {
      await page.getByTestId("ad-advertiser-name-input").fill("Valid Sponsor");
      await page.getByTestId("ad-title-input").fill("Valid Offer");
      await page.getByTestId("ad-contact-email-input").fill("invalid-email-without-at");
      await page.getByTestId("ad-earning-amount-input").fill("5000");
    },
    expectedOutcome: "native-invalid",
    expectedNativeTestId: "ad-contact-email-input",
  },
  {
    name: "invalid target_url format fails HTML5 url validation",
    setupForm: async (page) => {
      await page.getByTestId("ad-advertiser-name-input").fill("Valid Sponsor");
      await page.getByTestId("ad-title-input").fill("Valid Offer");
      await page.getByTestId("ad-target-url-input").fill("not-a-valid-url");
      await page.getByTestId("ad-earning-amount-input").fill("5000");
    },
    expectedOutcome: "native-invalid",
    expectedNativeTestId: "ad-target-url-input",
  },
  {
    name: "empty earning_amount_inr blocks submission via required constraint",
    setupForm: async (page) => {
      await page.getByTestId("ad-advertiser-name-input").fill("Valid Sponsor");
      await page.getByTestId("ad-title-input").fill("Valid Offer");
      await page.getByTestId("ad-earning-amount-input").fill("");
    },
    expectedOutcome: "native-invalid",
    expectedNativeTestId: "ad-earning-amount-input",
  },
  {
    name: "negative earning_amount_inr (-1, min - 1) fails min=0 constraint",
    setupForm: async (page) => {
      await page.getByTestId("ad-advertiser-name-input").fill("Valid Sponsor");
      await page.getByTestId("ad-title-input").fill("Valid Offer");
      await page.getByTestId("ad-earning-amount-input").fill("-1");
    },
    expectedOutcome: "native-invalid",
    expectedNativeTestId: "ad-earning-amount-input",
  },
  {
    name: "PARTIAL status with empty received_amount_inr fails required constraint",
    setupForm: async (page) => {
      await page.getByTestId("ad-advertiser-name-input").fill("Valid Sponsor");
      await page.getByTestId("ad-title-input").fill("Valid Offer");
      await page.getByTestId("ad-earning-amount-input").fill("5000");
      await page.getByTestId("ad-payment-status-select").selectOption("PARTIAL");
      await page.getByTestId("ad-received-amount-input").fill("");
    },
    expectedOutcome: "native-invalid",
    expectedNativeTestId: "ad-received-amount-input",
  },
  {
    name: "PARTIAL status with received_amount_inr > earning_amount_inr (max + 1) fails max constraint",
    setupForm: async (page) => {
      await page.getByTestId("ad-advertiser-name-input").fill("Valid Sponsor");
      await page.getByTestId("ad-title-input").fill("Valid Offer");
      await page.getByTestId("ad-earning-amount-input").fill("5000");
      await page.getByTestId("ad-payment-status-select").selectOption("PARTIAL");
      await page.getByTestId("ad-received-amount-input").fill("5001");
    },
    expectedOutcome: "native-invalid",
    expectedNativeTestId: "ad-received-amount-input",
  },
  {
    name: "end_date earlier than start_date returns 400 from backend",
    setupForm: async (page) => {
      await page.getByTestId("ad-advertiser-name-input").fill("Valid Sponsor");
      await page.getByTestId("ad-title-input").fill("Valid Offer");
      await page.getByTestId("ad-earning-amount-input").fill("5000");
      await page.getByTestId("ad-start-date").fill("2027-03-20");
      await page.getByTestId("ad-end-date").fill("2027-03-10");
    },
    expectedOutcome: "backend-400",
    expectedErrorText: /end date must be on or after the start date/i,
  },
  {
    name: "special characters & leading/trailing spaces are trimmed and accepted",
    setupForm: async (page) => {
      await page.getByTestId("ad-advertiser-name-input").fill("  Café & Co. (Wing-A)  ");
      await page.getByTestId("ad-title-input").fill("  50% Off — Opening Special!  ");
      await page.getByTestId("ad-description-textarea").fill("Valid with special chars: ₹500 @ 10%");
      await page.getByTestId("ad-earning-amount-input").fill("0");
      await page.getByTestId("ad-start-date").fill("2027-03-10");
      await page.getByTestId("ad-end-date").fill("2027-03-10");
    },
    expectedOutcome: "accepted",
  },
];

test.describe("W-24: Society Advertisement Management — Exhaustive Suite", () => {
  test.describe("1. Initial Render, KPIs, Loading & Empty States", () => {
    test("displays loading indicator while advertisements fetch is in-flight", async ({ page }) => {
      await seedAdminSession(page);
      let releaseResponse!: () => void;
      const responseGate = new Promise<void>((resolve) => {
        releaseResponse = resolve;
      });

      await page.route("**/api/admin/ads**", async (route) => {
        await responseGate;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: { advertisements: [], summary: computeSummaryFromAds([]) },
          }),
        });
      });

      await page.goto("/Society/Admin/ads");
      await expect(page.getByTestId("ad-loading-state")).toBeVisible();
      await expect(page.getByTestId("ad-loading-state")).toContainText("Loading advertisements...");

      releaseResponse();
      await expect(page.getByTestId("ad-empty-state")).toBeVisible();
    });

    test("renders empty state when society has zero advertisements", async ({ page }) => {
      await seedAdminSession(page);
      await setupStatefulAdsMock(page, []);

      await page.goto("/Society/Admin/ads");
      await expect(page.getByTestId("ad-empty-state")).toBeVisible();
      await expect(page.getByTestId("ad-empty-state")).toContainText("No advertisements found");
      await expect(page.getByTestId("ad-summary-total-revenue")).toContainText("0");
      await expect(page.getByTestId("ad-summary-active-campaigns")).toContainText("0 / 0 total");
    });

    test("renders summary KPI strip and all advertisement rows with badges & metrics", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulAdsMock(page, SAMPLE_ADVERTISEMENTS);

      await page.goto("/Society/Admin/ads");

      await expect(page.getByTestId("ad-summary-total-revenue")).toContainText("33,000");
      await expect(page.getByTestId("ad-summary-received")).toContainText("₹19,000");
      await expect(page.getByTestId("ad-summary-pending")).toContainText("₹14,000");
      await expect(page.getByTestId("ad-summary-active-campaigns")).toContainText("1 / 3 total");
      await expect(page.getByTestId("ad-summary-feedback")).toContainText("53");
      await expect(page.getByTestId("ad-summary-feedback")).toContainText("5");
      await expect(page.getByTestId("ad-summary-feedback")).toContainText("119");

      const firstRow = page.getByTestId("ad-row-201");
      await expect(firstRow).toContainText("FreshMart Superstore");
      await expect(firstRow).toContainText("20% Off Weekend Grocery Delivery");
      await expect(firstRow).toContainText("ads@freshmart.example.com");
      await expect(firstRow).toContainText("+91 98765 43210");
      await expect(firstRow).toContainText("ACTIVE");
      await expect(firstRow).toContainText("RECEIVED");
      await expect(firstRow).toContainText("1420");
      await expect(firstRow).toContainText("95");
      await expect(firstRow.locator('img[alt="20% Off Weekend Grocery Delivery"]')).toBeVisible();

      const partialRow = page.getByTestId("ad-row-202");
      await expect(partialRow).toContainText("SCHEDULED");
      await expect(partialRow).toContainText("PARTIAL");
      await expect(partialRow).toContainText("Rec: ₹4,000");
    });
  });

  test.describe("2. Status Filter Tabs & Search Controls", () => {
    const statusTabCases: Array<{
      tabTestId: string;
      expectedStatusParam: string | null;
      expectedVisibleRowIds: number[];
      expectedHiddenRowIds: number[];
    }> = [
      {
        tabTestId: "ad-status-tab-active",
        expectedStatusParam: "ACTIVE",
        expectedVisibleRowIds: [201],
        expectedHiddenRowIds: [202, 203],
      },
      {
        tabTestId: "ad-status-tab-scheduled",
        expectedStatusParam: "SCHEDULED",
        expectedVisibleRowIds: [202],
        expectedHiddenRowIds: [201, 203],
      },
      {
        tabTestId: "ad-status-tab-paused",
        expectedStatusParam: "PAUSED",
        expectedVisibleRowIds: [203],
        expectedHiddenRowIds: [201, 202],
      },
      {
        tabTestId: "ad-status-tab-expired",
        expectedStatusParam: "EXPIRED",
        expectedVisibleRowIds: [],
        expectedHiddenRowIds: [201, 202, 203],
      },
      {
        tabTestId: "ad-status-tab-all",
        expectedStatusParam: null,
        expectedVisibleRowIds: [201, 202, 203],
        expectedHiddenRowIds: [],
      },
    ];

    for (const tabCase of statusTabCases) {
      test(`clicking ${tabCase.tabTestId} filters list via API`, async ({ page }) => {
        await seedAdminSession(page);
        await setupStatefulAdsMock(page, SAMPLE_ADVERTISEMENTS);

        await page.goto("/Society/Admin/ads");
        await expect(page.getByTestId("ad-row-201")).toBeVisible();

        const responsePromise = page.waitForResponse((response) => {
          if (!response.url().includes("/api/admin/ads") || response.request().method() !== "GET") {
            return false;
          }
          const parsedUrl = new URL(response.url());
          return parsedUrl.searchParams.get("status") === tabCase.expectedStatusParam;
        });

        await page.getByTestId(tabCase.tabTestId).click();
        await responsePromise;

        for (const rowId of tabCase.expectedVisibleRowIds) {
          await expect(page.getByTestId(`ad-row-${rowId}`)).toBeVisible();
        }
        for (const rowId of tabCase.expectedHiddenRowIds) {
          await expect(page.getByTestId(`ad-row-${rowId}`)).toBeHidden();
        }
      });
    }

    test("searches by advertiser, title, and email and combines with status tab", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulAdsMock(page, SAMPLE_ADVERTISEMENTS);

      await page.goto("/Society/Admin/ads");
      await expect(page.getByTestId("ad-row-201")).toBeVisible();

      const searchPromise = page.waitForResponse(
        (response) =>
          response.url().includes("search=Sparkle") && response.request().method() === "GET"
      );
      await page.getByTestId("ad-search-input").fill("  Sparkle  ");
      await searchPromise;

      await expect(page.getByTestId("ad-row-202")).toBeVisible();
      await expect(page.getByTestId("ad-row-201")).toBeHidden();

      await page.getByTestId("ad-status-tab-active").click();
      await expect(page.getByTestId("ad-empty-state")).toBeVisible();
    });
  });

  test.describe("3. Modal Behavior, Conditional Payment Fields & Banner Upload", () => {
    test("opens create modal with defaults and closes via X and Cancel buttons", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulAdsMock(page, SAMPLE_ADVERTISEMENTS);

      await page.goto("/Society/Admin/ads");
      await page.getByTestId("add-advertisement-btn").click();
      await expect(page.getByTestId("ad-form-modal")).toBeVisible();
      await expect(page.getByTestId("ad-cta-label-input")).toHaveValue("Learn More");
      await expect(page.getByTestId("ad-payment-status-select")).toHaveValue("PENDING");
      await expect(page.getByTestId("ad-is-active-checkbox")).toBeChecked();

      await page.getByTestId("ad-modal-close-btn").click();
      await expect(page.getByTestId("ad-form-modal")).toBeHidden();

      await page.getByTestId("add-advertisement-btn").click();
      await expect(page.getByTestId("ad-form-modal")).toBeVisible();
      await page.getByTestId("ad-modal-cancel-btn").click();
      await expect(page.getByTestId("ad-form-modal")).toBeHidden();
    });

    test("toggles PARTIAL, RECEIVED, and PENDING payment fields and computes remaining balance", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulAdsMock(page, []);

      await page.goto("/Society/Admin/ads");
      await page.getByTestId("add-advertisement-btn").click();

      await expect(page.getByTestId("ad-received-amount-input")).toBeHidden();
      await expect(page.getByTestId("ad-payment-reference-input")).toBeHidden();
      await expect(page.getByTestId("ad-payment-received-date")).toBeHidden();

      await page.getByTestId("ad-earning-amount-input").fill("12000");
      await page.getByTestId("ad-payment-status-select").selectOption("PARTIAL");

      await expect(page.getByTestId("ad-received-amount-input")).toBeVisible();
      await expect(page.getByTestId("ad-payment-reference-input")).toBeVisible();
      await expect(page.getByTestId("ad-payment-received-date")).toBeVisible();

      await page.getByTestId("ad-received-amount-input").fill("4500");
      await expect(page.getByTestId("ad-remaining-balance")).toContainText("₹7,500");

      await page.getByTestId("ad-payment-reference-input").fill("UTR-12345");
      await page.getByTestId("ad-payment-status-select").selectOption("RECEIVED");
      await expect(page.getByTestId("ad-received-amount-input")).toBeHidden();
      await expect(page.getByTestId("ad-payment-reference-input")).toHaveValue("UTR-12345");

      await page.getByTestId("ad-payment-status-select").selectOption("PENDING");
      await expect(page.getByTestId("ad-payment-reference-input")).toBeHidden();
    });

    test("previews banner URL, clears preview, and rejects banner file over 4 MB", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulAdsMock(page, []);

      await page.goto("/Society/Admin/ads");
      await page.getByTestId("add-advertisement-btn").click();

      await page
        .getByTestId("ad-banner-url-input")
        .fill("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=");
      await expect(page.locator('img[alt="Banner preview"]')).toBeVisible();

      await page.getByTestId("ad-banner-clear-btn").click();
      await expect(page.locator('img[alt="Banner preview"]')).toBeHidden();
      await expect(page.getByTestId("ad-banner-url-input")).toHaveValue("");

      // Upload > 4 MB file
      const oversizedBuffer = Buffer.alloc(4 * 1024 * 1024 + 1024, 65);
      await page.getByTestId("ad-banner-file-input").setInputFiles({
        name: "oversized-banner.png",
        mimeType: "image/png",
        buffer: oversizedBuffer,
      });

      await expect(page.getByTestId("ad-form-error-banner")).toBeVisible();
      await expect(page.getByTestId("ad-form-error-banner")).toContainText(
        "Banner image must be under 4 MB."
      );
    });
  });

  test.describe("4. Parameterized Field Validation Matrix", () => {
    for (const testCase of VALIDATION_CASES) {
      test(`validation: ${testCase.name}`, async ({ page }) => {
        await seedAdminSession(page);
        await setupStatefulAdsMock(page, []);

        await page.goto("/Society/Admin/ads");
        await page.getByTestId("add-advertisement-btn").click();
        await testCase.setupForm(page);

        if (testCase.expectedOutcome === "native-invalid") {
          await page.getByTestId("ad-modal-submit-btn").click();
          const targetInput = page.getByTestId(testCase.expectedNativeTestId!);
          const isValid = await targetInput.evaluate(
            (element) => (element as HTMLInputElement).checkValidity()
          );
          expect(isValid).toBe(false);
          await expect(page.getByTestId("ad-form-modal")).toBeVisible();
        } else if (testCase.expectedOutcome === "backend-400") {
          const responsePromise = page.waitForResponse(
            (response) =>
              response.url().includes("/api/admin/ads") &&
              response.request().method() === "POST"
          );
          await page.getByTestId("ad-modal-submit-btn").click();
          const response = await responsePromise;
          expect(response.status()).toBe(400);
          await expect(page.getByTestId("ad-form-error-banner")).toBeVisible();
          await expect(page.getByTestId("ad-form-error-banner")).toContainText(
            testCase.expectedErrorText!
          );
        } else {
          const responsePromise = page.waitForResponse(
            (response) =>
              response.url().includes("/api/admin/ads") &&
              response.request().method() === "POST"
          );
          await page.getByTestId("ad-modal-submit-btn").click();
          const response = await responsePromise;
          expect(response.status()).toBe(201);
          await expect(page.getByTestId("ad-form-modal")).toBeHidden();
          await expect(page.getByTestId("ad-toast-banner")).toContainText(
            "Advertisement published successfully."
          );
        }
      });
    }
  });

  test.describe("5. Full CRUD Persistence, Toggle, Delete & Double-Click Guard", () => {
    test("persists Create -> Reload -> Update -> Reload -> Delete across page reloads", async ({
      page,
    }) => {
      await seedAdminSession(page);
      await setupStatefulAdsMock(page, []);

      await page.goto("/Society/Admin/ads");
      await expect(page.getByTestId("ad-empty-state")).toBeVisible();

      // Create
      await page.getByTestId("add-advertisement-btn").click();
      await page.getByTestId("ad-advertiser-name-input").fill("Metro Optics");
      await page.getByTestId("ad-title-input").fill("Buy 1 Get 1 Eyewear");
      await page.getByTestId("ad-description-textarea").fill("Valid all month.");
      await page.getByTestId("ad-contact-email-input").fill("hello@metrooptics.in");
      await page.getByTestId("ad-contact-phone-input").fill("9876500000");
      await page.getByTestId("ad-cta-label-input").fill("Visit Store");
      await page.getByTestId("ad-target-url-input").fill("https://metrooptics.in");
      await page.getByTestId("ad-earning-amount-input").fill("9000");
      await page.getByTestId("ad-payment-status-select").selectOption("PARTIAL");
      await page.getByTestId("ad-received-amount-input").fill("3000");
      await page.getByTestId("ad-payment-reference-input").fill("UTR-MO-01");
      await page.getByTestId("ad-payment-received-date").fill("2027-01-02");
      await page.getByTestId("ad-start-date").fill("2027-01-02");
      await page.getByTestId("ad-end-date").fill("2027-01-30");

      await page.getByTestId("ad-modal-submit-btn").click();
      await expect(page.getByTestId("ad-toast-banner")).toContainText(
        "Advertisement published successfully."
      );
      await expect(page.getByTestId("ad-row-501")).toContainText("Metro Optics");

      // Reload & Verify Create persisted
      await page.reload();
      await expect(page.getByTestId("ad-row-501")).toContainText("Metro Optics");
      await expect(page.getByTestId("ad-row-501")).toContainText("Rec: ₹3,000");

      // Update
      await page.getByTestId("ad-edit-btn-501").click();
      await expect(page.getByTestId("ad-form-modal")).toContainText("Edit Advertisement");
      await page.getByTestId("ad-title-input").fill("Buy 1 Get 2 Eyewear");
      await page.getByTestId("ad-payment-status-select").selectOption("RECEIVED");
      await page.getByTestId("ad-modal-submit-btn").click();
      await expect(page.getByTestId("ad-toast-banner")).toContainText(
        "Advertisement updated successfully."
      );

      // Reload & Verify Update persisted
      await page.reload();
      await expect(page.getByTestId("ad-row-501")).toContainText("Buy 1 Get 2 Eyewear");
      await expect(page.getByTestId("ad-row-501")).toContainText("RECEIVED");

      // Delete (first cancel confirm, then accept confirm)
      page.once("dialog", (dialog) => dialog.dismiss());
      await page.getByTestId("ad-delete-btn-501").click();
      await expect(page.getByTestId("ad-row-501")).toBeVisible();

      page.once("dialog", (dialog) => dialog.accept());
      await page.getByTestId("ad-delete-btn-501").click();
      await expect(page.getByTestId("ad-toast-banner")).toContainText("Advertisement deleted.");
      await expect(page.getByTestId("ad-empty-state")).toBeVisible();

      // Reload & Verify Delete persisted
      await page.reload();
      await expect(page.getByTestId("ad-empty-state")).toBeVisible();
    });

    test("prevents double-click duplicate submission while save is in-flight", async ({ page }) => {
      await seedAdminSession(page);
      let postCallCount = 0;
      let releasePost!: () => void;
      const postGate = new Promise<void>((resolve) => {
        releasePost = resolve;
      });

      await page.route("**/api/admin/ads**", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              data: { advertisements: [], summary: computeSummaryFromAds([]) },
            }),
          });
          return;
        }
        if (route.request().method() === "POST") {
          postCallCount += 1;
          await postGate;
          await route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              data: { ...SAMPLE_ADVERTISEMENTS[0], ad_id: 901 },
            }),
          });
          return;
        }
        await route.continue();
      });

      await page.goto("/Society/Admin/ads");
      await page.getByTestId("add-advertisement-btn").click();
      await page.getByTestId("ad-advertiser-name-input").fill("Guard Sponsor");
      await page.getByTestId("ad-title-input").fill("Double Click Guard");
      await page.getByTestId("ad-earning-amount-input").fill("5000");

      const submitButton = page.getByTestId("ad-modal-submit-btn");
      await submitButton.click();

      await expect(submitButton).toBeDisabled();
      await expect(submitButton).toContainText("Saving...");
      expect(postCallCount).toBe(1);

      releasePost();
      await expect(page.getByTestId("ad-form-modal")).toBeHidden();
      expect(postCallCount).toBe(1);
    });

    test("toggles active status between Pause and Resume", async ({ page }) => {
      await seedAdminSession(page);
      await setupStatefulAdsMock(page, [SAMPLE_ADVERTISEMENTS[0]]);

      await page.goto("/Society/Admin/ads");
      const toggleButton = page.getByTestId("ad-toggle-status-201");

      await toggleButton.click();
      await expect(page.getByTestId("ad-toast-banner")).toContainText("Advertisement paused.");
      await expect(page.getByTestId("ad-row-201")).toContainText("PAUSED");

      await toggleButton.click();
      await expect(page.getByTestId("ad-toast-banner")).toContainText("Advertisement resumed.");
      await expect(page.getByTestId("ad-row-201")).toContainText("ACTIVE");
    });
  });

  test.describe("6. Error Handling, Network Failures & RBAC", () => {
    test("shows error banner when GET /api/admin/ads returns 500", async ({ page }) => {
      await seedAdminSession(page);
      await page.route("**/api/admin/ads**", async (route) => {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Internal database failure." }),
        });
      });

      await page.goto("/Society/Admin/ads");
      await expect(page.getByTestId("ad-error-banner")).toBeVisible();
      await expect(page.getByTestId("ad-error-banner")).toContainText(
        "Internal database failure."
      );
    });

    test("shows network error banner when GET /api/admin/ads aborts", async ({ page }) => {
      await seedAdminSession(page);
      await page.route("**/api/admin/ads**", async (route) => {
        await route.abort("failed");
      });

      await page.goto("/Society/Admin/ads");
      await expect(page.getByTestId("ad-error-banner")).toBeVisible();
      await expect(page.getByTestId("ad-error-banner")).toContainText(
        "Network error while fetching advertisements."
      );
    });

    test("shows form error when PUT returns 404 or POST fails network", async ({ page }) => {
      await seedAdminSession(page);
      await setupStatefulAdsMock(page, [SAMPLE_ADVERTISEMENTS[0]]);

      await page.route("**/api/admin/ads/201", async (route) => {
        if (route.request().method() === "PUT") {
          await route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({ success: false, message: "Advertisement not found." }),
          });
          return;
        }
        await route.continue();
      });

      await page.goto("/Society/Admin/ads");
      await page.getByTestId("ad-edit-btn-201").click();
      await page.getByTestId("ad-modal-submit-btn").click();
      await expect(page.getByTestId("ad-form-error-banner")).toContainText(
        "Advertisement not found."
      );

      // Network failure on POST
      await page.getByTestId("ad-modal-cancel-btn").click();
      await page.route("**/api/admin/ads", async (route) => {
        if (route.request().method() === "POST") {
          await route.abort("failed");
          return;
        }
        await route.continue();
      });
      await page.getByTestId("add-advertisement-btn").click();
      await page.getByTestId("ad-advertiser-name-input").fill("Offline Sponsor");
      await page.getByTestId("ad-title-input").fill("Offline Offer");
      await page.getByTestId("ad-earning-amount-input").fill("1000");
      await page.getByTestId("ad-modal-submit-btn").click();
      await expect(page.getByTestId("ad-form-error-banner")).toContainText(
        "Network error saving advertisement."
      );
    });

    test("shows error banner when PATCH status or DELETE fails", async ({ page }) => {
      await seedAdminSession(page);
      await setupStatefulAdsMock(page, [SAMPLE_ADVERTISEMENTS[0]]);

      await page.route("**/api/admin/ads/201/status", async (route) => {
        await route.abort("failed");
      });

      await page.goto("/Society/Admin/ads");
      await page.getByTestId("ad-toggle-status-201").click();
      await expect(page.getByTestId("ad-error-banner")).toContainText(
        "Failed to update advertisement status."
      );

      await page.route("**/api/admin/ads/201", async (route) => {
        if (route.request().method() === "DELETE") {
          await route.fulfill({
            status: 403,
            contentType: "application/json",
            body: JSON.stringify({ success: false, message: "Forbidden: insufficient role." }),
          });
          return;
        }
        await route.continue();
      });

      page.once("dialog", (dialog) => dialog.accept());
      await page.getByTestId("ad-delete-btn-201").click();
      await expect(page.getByTestId("ad-error-banner")).toContainText(
        "Forbidden: insufficient role."
      );
    });

    test("redirects unauthenticated user away from /Society/Admin/ads", async ({ page }) => {
      await seedAdminSession(page, { token: null, userProfile: null });
      await page.goto("/Society/Admin/ads");
      await expect(page).not.toHaveURL(/\/Society\/Admin\/ads$/);
    });

    test("blocks user without advertisements permission from /Society/Admin/ads", async ({
      page,
    }) => {
      await seedAdminSession(page, {
        userProfile: {
          user_id: 42,
          full_name: "Limited Guard",
          user_role: "SECURITY_GUARD",
          is_admin_role: false,
          society_id: 101,
          permissions: [],
        },
      });
      await page.goto("/Society/Admin/ads");
      await expect(page.getByTestId("add-advertisement-btn")).toBeHidden();
    });
  });
});
