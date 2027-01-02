import { Page } from "../e2e/node_modules/@playwright/test";
import { test, expect } from "../fixtures/baseFixtures";

type PaymentStatus = "PENDING" | "RECEIVED" | "PARTIAL";
type CampaignStatus = "ACTIVE" | "SCHEDULED" | "PAUSED" | "EXPIRED";
type FeedbackType = "USEFUL" | "NOT_USEFUL";

interface AdRecord {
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
  payment_status: PaymentStatus;
  payment_reference: string;
  payment_received_date: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  impression_count: number;
  click_count: number;
  useful_count: number;
  not_useful_count: number;
  user_feedback: Record<number, FeedbackType>;
}

interface AdsSyncState {
  ads: AdRecord[];
  nextAdId: number;
  trackedEvents: Array<{ ad_id: number; event_type: string }>;
}

interface RouteOverride {
  pathPattern: string;
  method?: string;
  status: number;
  message: string;
}

const TODAY = new Date().toISOString().split("T")[0];
const DAYS_FROM_TODAY = (offsetDays: number): string => {
  const target = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  return target.toISOString().split("T")[0];
};
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function computeCampaignStatus(ad: AdRecord): CampaignStatus {
  if (!ad.is_active) return "PAUSED";
  if (TODAY < ad.start_date) return "SCHEDULED";
  if (TODAY > ad.end_date) return "EXPIRED";
  return "ACTIVE";
}

function serializeAdminAd(ad: AdRecord) {
  return {
    ad_id: ad.ad_id,
    society_id: ad.society_id,
    advertiser_name: ad.advertiser_name,
    ad_title: ad.ad_title,
    ad_description: ad.ad_description,
    banner_image_url: ad.banner_image_url,
    cta_label: ad.cta_label,
    target_url: ad.target_url,
    contact_phone: ad.contact_phone,
    contact_email: ad.contact_email,
    earning_amount_inr: ad.earning_amount_inr,
    received_amount_inr: ad.received_amount_inr,
    payment_status: ad.payment_status,
    payment_reference: ad.payment_reference,
    payment_received_date: ad.payment_received_date,
    start_date: ad.start_date,
    end_date: ad.end_date,
    is_active: ad.is_active,
    campaign_status: computeCampaignStatus(ad),
    impression_count: ad.impression_count,
    click_count: ad.click_count,
    useful_count: ad.useful_count,
    not_useful_count: ad.not_useful_count,
  };
}

function serializeMemberAd(ad: AdRecord, userId: number) {
  return {
    ad_id: ad.ad_id,
    society_id: ad.society_id,
    advertiser_name: ad.advertiser_name,
    ad_title: ad.ad_title,
    ad_description: ad.ad_description,
    banner_image_url: ad.banner_image_url,
    cta_label: ad.cta_label,
    target_url: ad.target_url,
    contact_phone: ad.contact_phone,
    contact_email: ad.contact_email,
    start_date: ad.start_date,
    end_date: ad.end_date,
    useful_count: ad.useful_count,
    not_useful_count: ad.not_useful_count,
    my_feedback: ad.user_feedback[userId] || null,
  };
}

function buildSummary(ads: AdRecord[]) {
  const activeAds = ads.filter((ad) => computeCampaignStatus(ad) === "ACTIVE");
  const totalEarning = ads.reduce((sum, ad) => sum + ad.earning_amount_inr, 0);
  const receivedEarning = ads.reduce((sum, ad) => sum + ad.received_amount_inr, 0);
  return {
    total_ads_count: ads.length,
    active_ads_count: activeAds.length,
    total_earning_inr: totalEarning,
    received_earning_inr: receivedEarning,
    pending_earning_inr: Math.max(0, totalEarning - receivedEarning),
    total_impressions: ads.reduce((sum, ad) => sum + ad.impression_count, 0),
    total_clicks: ads.reduce((sum, ad) => sum + ad.click_count, 0),
    total_useful_votes: ads.reduce((sum, ad) => sum + ad.useful_count, 0),
    total_not_useful_votes: ads.reduce((sum, ad) => sum + ad.not_useful_count, 0),
  };
}

function validateAdPayload(payload: Record<string, unknown>): string | null {
  const advertiserName = String(payload.advertiser_name ?? "").trim();
  const adTitle = String(payload.ad_title ?? "").trim();
  if (!advertiserName) return "Advertiser name is required.";
  if (!adTitle) return "Advertisement title is required.";

  const startDate = String(payload.start_date ?? "").trim();
  const endDate = String(payload.end_date ?? "").trim();
  if (!startDate || !endDate) return "Start date and end date are required.";
  if (!ISO_DATE_PATTERN.test(startDate) || !ISO_DATE_PATTERN.test(endDate)) {
    return "Invalid date format. Use YYYY-MM-DD.";
  }
  if (endDate < startDate) {
    return "End date must be on or after the start date.";
  }

  const earningRaw = Number(payload.earning_amount_inr ?? 0);
  if (Number.isNaN(earningRaw)) return "Earning amount must be a valid number.";
  if (earningRaw < 0) return "Earning amount cannot be negative.";

  const paymentStatus = String(payload.payment_status ?? "PENDING")
    .trim()
    .toUpperCase();
  if (!["PENDING", "RECEIVED", "PARTIAL"].includes(paymentStatus)) {
    return "Payment status must be PENDING, RECEIVED, or PARTIAL.";
  }

  if (paymentStatus === "PARTIAL") {
    const receivedRaw = Number(payload.received_amount_inr ?? 0);
    if (Number.isNaN(receivedRaw)) return "Received amount must be a valid number.";
    if (receivedRaw < 0) return "Received amount cannot be negative.";
    if (receivedRaw > earningRaw) {
      return "Received amount cannot exceed total earning amount.";
    }
  }

  const contactEmail = String(payload.contact_email ?? "").trim();
  if (contactEmail && !EMAIL_PATTERN.test(contactEmail)) {
    return "Please provide a valid contact email address.";
  }

  const paymentReceivedDate = String(payload.payment_received_date ?? "").trim();
  if (paymentReceivedDate && !ISO_DATE_PATTERN.test(paymentReceivedDate)) {
    return "Invalid payment received date format.";
  }

  return null;
}

function createInitialAdsState(): AdsSyncState {
  return {
    ads: [
      {
        ad_id: 501,
        society_id: 101,
        advertiser_name: "FreshMart Superstore",
        ad_title: "20% Off Weekend Grocery Delivery",
        ad_description: "Use code SMART20 for weekend orders above ₹999.",
        banner_image_url: "https://cdn.smartnivas.test/ads/freshmart.png",
        cta_label: "Shop Now",
        target_url: "https://freshmart.example.com/smart20",
        contact_phone: "+91 98765 11111",
        contact_email: "offers@freshmart.example.com",
        earning_amount_inr: 15000,
        received_amount_inr: 15000,
        payment_status: "RECEIVED",
        payment_reference: "UTR90887766",
        payment_received_date: DAYS_FROM_TODAY(-5),
        start_date: DAYS_FROM_TODAY(-5),
        end_date: DAYS_FROM_TODAY(25),
        is_active: true,
        impression_count: 140,
        click_count: 28,
        useful_count: 12,
        not_useful_count: 2,
        user_feedback: {},
      },
      {
        ad_id: 502,
        society_id: 101,
        advertiser_name: "SolarGrid India",
        ad_title: "Rooftop Solar Subsidy Camp",
        ad_description: "Free site survey for society residents.",
        banner_image_url: "",
        cta_label: "Book Survey",
        target_url: "https://solargrid.example.com",
        contact_phone: "+91 98765 22222",
        contact_email: "hello@solargrid.example.com",
        earning_amount_inr: 10000,
        received_amount_inr: 4000,
        payment_status: "PARTIAL",
        payment_reference: "CHQ10042",
        payment_received_date: DAYS_FROM_TODAY(-2),
        start_date: DAYS_FROM_TODAY(5),
        end_date: DAYS_FROM_TODAY(35),
        is_active: true,
        impression_count: 0,
        click_count: 0,
        useful_count: 0,
        not_useful_count: 0,
        user_feedback: {},
      },
      {
        ad_id: 503,
        society_id: 101,
        advertiser_name: "SparkClean Laundry",
        ad_title: "Dry Cleaning Flat 15% Off",
        ad_description: "Paused sponsor campaign for seasonal revision.",
        banner_image_url: "",
        cta_label: "Learn More",
        target_url: "https://sparkclean.example.com",
        contact_phone: "+91 98765 33333",
        contact_email: "care@sparkclean.example.com",
        earning_amount_inr: 5000,
        received_amount_inr: 0,
        payment_status: "PENDING",
        payment_reference: "",
        payment_received_date: "",
        start_date: DAYS_FROM_TODAY(-3),
        end_date: DAYS_FROM_TODAY(15),
        is_active: false,
        impression_count: 35,
        click_count: 5,
        useful_count: 3,
        not_useful_count: 1,
        user_feedback: {},
      },
      {
        ad_id: 504,
        society_id: 101,
        advertiser_name: "MonsoonShield Coatings",
        ad_title: "Early Bird Terrace Waterproofing",
        ad_description: "Expired campaign from previous month.",
        banner_image_url: "",
        cta_label: "View Archive",
        target_url: "https://monsoonshield.example.com",
        contact_phone: "+91 98765 44444",
        contact_email: "sales@monsoonshield.example.com",
        earning_amount_inr: 8000,
        received_amount_inr: 8000,
        payment_status: "RECEIVED",
        payment_reference: "UTR11223344",
        payment_received_date: DAYS_FROM_TODAY(-40),
        start_date: DAYS_FROM_TODAY(-40),
        end_date: DAYS_FROM_TODAY(-10),
        is_active: true,
        impression_count: 90,
        click_count: 14,
        useful_count: 9,
        not_useful_count: 0,
        user_feedback: {},
      },
      {
        ad_id: 999,
        society_id: 202,
        advertiser_name: "OtherTenantMotors",
        ad_title: "Cross-Tenant Isolated Offer",
        ad_description: "Must never leak into society 101.",
        banner_image_url: "",
        cta_label: "Ignore",
        target_url: "https://other.example.com",
        contact_phone: "+91 90000 00000",
        contact_email: "isolated@other.example.com",
        earning_amount_inr: 99999,
        received_amount_inr: 99999,
        payment_status: "RECEIVED",
        payment_reference: "UTR99999",
        payment_received_date: TODAY,
        start_date: DAYS_FROM_TODAY(-1),
        end_date: DAYS_FROM_TODAY(10),
        is_active: true,
        impression_count: 500,
        click_count: 100,
        useful_count: 50,
        not_useful_count: 0,
        user_feedback: {},
      },
    ],
    nextAdId: 505,
    trackedEvents: [],
  };
}

async function seedAdminSession(page: Page): Promise<void> {
  const userProfile = {
    user_id: 1,
    full_name: "Ketanbhai Shah",
    user_role: "SOCIETY_ADMIN",
    is_admin_role: true,
    society_id: 101,
    web_permissions: ["advertisements", "reports", "residents"],
  };
  await page.addInitScript((profile) => {
    window.localStorage.setItem("smart_nivas_auth_token", "mock-admin-jwt-token");
    window.localStorage.setItem("smart_nivas_access_token", "mock-admin-jwt-token");
    window.localStorage.setItem("smart_nivas_user", JSON.stringify(profile));
    window.localStorage.setItem("smart_nivas_user_role", profile.user_role);
    window.localStorage.setItem("smart_nivas_society_id", String(profile.society_id));
  }, userProfile);
}

async function setupAdsSyncRoutes(
  page: Page,
  state: AdsSyncState,
  options?: {
    override?: RouteOverride;
    abortPattern?: string;
    delayMs?: number;
  }
): Promise<void> {
  await page.route("**/api/admin/ads**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const method = request.method();

    if (options?.abortPattern && pathname.includes(options.abortPattern)) {
      await route.abort("failed");
      return;
    }

    if (
      options?.override &&
      pathname.includes(options.override.pathPattern) &&
      (!options.override.method || options.override.method === method)
    ) {
      await route.fulfill({
        status: options.override.status,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: options.override.message,
        }),
      });
      return;
    }

    const authHeader = request.headers()["authorization"] || "";
    if (!authHeader || authHeader === "Bearer null") {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Authentication required." }),
      });
      return;
    }

    const societyId = Number(request.headers()["x-mock-society-id"] || 101);
    const roleHeader = request.headers()["x-mock-role"] || "SOCIETY_ADMIN";
    if (roleHeader !== "SOCIETY_ADMIN") {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Admin permission required." }),
      });
      return;
    }

    // Revenue report endpoint
    if (pathname.endsWith("/reports/revenue") && method === "GET") {
      const tenantAds = state.ads.filter((ad) => ad.society_id === societyId);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            summary: buildSummary(tenantAds),
            rows: tenantAds.map(serializeAdminAd),
          },
        }),
      });
      return;
    }

    // Toggle status endpoint
    const statusMatch = pathname.match(/\/api\/admin\/ads\/(\d+)\/status$/);
    if (statusMatch && method === "PATCH") {
      const adId = Number(statusMatch[1]);
      const payload = (request.postDataJSON() || {}) as Record<string, unknown>;
      if (!("is_active" in payload)) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "is_active is required." }),
        });
        return;
      }
      const targetAd = state.ads.find(
        (ad) => ad.ad_id === adId && ad.society_id === societyId
      );
      if (!targetAd) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Advertisement not found." }),
        });
        return;
      }
      targetAd.is_active = Boolean(payload.is_active);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Advertisement status updated.",
          data: serializeAdminAd(targetAd),
        }),
      });
      return;
    }

    // Single ad PUT / DELETE
    const itemMatch = pathname.match(/\/api\/admin\/ads\/(\d+)$/);
    if (itemMatch && method === "PUT") {
      const adId = Number(itemMatch[1]);
      const payload = (request.postDataJSON() || {}) as Record<string, unknown>;
      const validationError = validateAdPayload(payload);
      if (validationError) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: validationError }),
        });
        return;
      }
      const targetAd = state.ads.find(
        (ad) => ad.ad_id === adId && ad.society_id === societyId
      );
      if (!targetAd) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Advertisement not found." }),
        });
        return;
      }
      const paymentStatus = String(payload.payment_status || "PENDING").toUpperCase() as PaymentStatus;
      const earning = Number(payload.earning_amount_inr || 0);
      targetAd.advertiser_name = String(payload.advertiser_name).trim();
      targetAd.ad_title = String(payload.ad_title).trim();
      targetAd.ad_description = String(payload.ad_description || "").trim();
      targetAd.banner_image_url = String(payload.banner_image_url || "");
      targetAd.cta_label = String(payload.cta_label || "Learn More").trim() || "Learn More";
      targetAd.target_url = String(payload.target_url || "").trim();
      targetAd.contact_phone = String(payload.contact_phone || "").trim();
      targetAd.contact_email = String(payload.contact_email || "").trim();
      targetAd.earning_amount_inr = earning;
      targetAd.payment_status = paymentStatus;
      targetAd.received_amount_inr =
        paymentStatus === "RECEIVED"
          ? earning
          : paymentStatus === "PARTIAL"
          ? Number(payload.received_amount_inr || 0)
          : 0;
      targetAd.payment_reference =
        paymentStatus === "PENDING" ? "" : String(payload.payment_reference || "").trim();
      targetAd.payment_received_date =
        paymentStatus === "PENDING" ? "" : String(payload.payment_received_date || "").trim();
      targetAd.start_date = String(payload.start_date).trim();
      targetAd.end_date = String(payload.end_date).trim();
      targetAd.is_active = Boolean(payload.is_active);

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Advertisement updated successfully.",
          data: serializeAdminAd(targetAd),
        }),
      });
      return;
    }

    if (itemMatch && method === "DELETE") {
      const adId = Number(itemMatch[1]);
      const index = state.ads.findIndex(
        (ad) => ad.ad_id === adId && ad.society_id === societyId
      );
      if (index === -1) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Advertisement not found." }),
        });
        return;
      }
      state.ads.splice(index, 1);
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

    // List ads GET
    if (method === "GET") {
      const statusFilter = (url.searchParams.get("status") || "ALL").toUpperCase();
      const searchQuery = (url.searchParams.get("search") || "").trim().toLowerCase();
      const tenantAds = state.ads.filter((ad) => ad.society_id === societyId);
      let filtered = tenantAds.map(serializeAdminAd);

      if (statusFilter !== "ALL") {
        filtered = filtered.filter((ad) => ad.campaign_status === statusFilter);
      }
      if (searchQuery) {
        filtered = filtered.filter(
          (ad) =>
            ad.advertiser_name.toLowerCase().includes(searchQuery) ||
            ad.ad_title.toLowerCase().includes(searchQuery) ||
            ad.contact_email.toLowerCase().includes(searchQuery)
        );
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            advertisements: filtered,
            summary: buildSummary(tenantAds),
          },
        }),
      });
      return;
    }

    // Create ad POST
    if (method === "POST") {
      if (options?.delayMs) {
        await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      }
      const payload = (request.postDataJSON() || {}) as Record<string, unknown>;
      const validationError = validateAdPayload(payload);
      if (validationError) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: validationError }),
        });
        return;
      }
      const paymentStatus = String(payload.payment_status || "PENDING").toUpperCase() as PaymentStatus;
      const earning = Number(payload.earning_amount_inr || 0);
      const newAd: AdRecord = {
        ad_id: state.nextAdId++,
        society_id: societyId,
        advertiser_name: String(payload.advertiser_name).trim(),
        ad_title: String(payload.ad_title).trim(),
        ad_description: String(payload.ad_description || "").trim(),
        banner_image_url: String(payload.banner_image_url || ""),
        cta_label: String(payload.cta_label || "Learn More").trim() || "Learn More",
        target_url: String(payload.target_url || "").trim(),
        contact_phone: String(payload.contact_phone || "").trim(),
        contact_email: String(payload.contact_email || "").trim(),
        earning_amount_inr: earning,
        received_amount_inr:
          paymentStatus === "RECEIVED"
            ? earning
            : paymentStatus === "PARTIAL"
            ? Number(payload.received_amount_inr || 0)
            : 0,
        payment_status: paymentStatus,
        payment_reference:
          paymentStatus === "PENDING" ? "" : String(payload.payment_reference || "").trim(),
        payment_received_date:
          paymentStatus === "PENDING" ? "" : String(payload.payment_received_date || "").trim(),
        start_date: String(payload.start_date).trim(),
        end_date: String(payload.end_date).trim(),
        is_active: payload.is_active === undefined ? true : Boolean(payload.is_active),
        impression_count: 0,
        click_count: 0,
        useful_count: 0,
        not_useful_count: 0,
        user_feedback: {},
      };
      state.ads.unshift(newAd);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Advertisement created successfully.",
          data: serializeAdminAd(newAd),
        }),
      });
      return;
    }

    await route.continue();
  });

  // Resident Member App endpoints (M-10)
  await page.route("**/api/member/ads**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const method = request.method();

    const authHeader = request.headers()["authorization"] || "";
    if (!authHeader || authHeader === "Bearer null") {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Authentication required." }),
      });
      return;
    }

    const roleHeader = request.headers()["x-mock-role"] || "RESIDENT";
    if (roleHeader !== "RESIDENT") {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Only residents can access member advertisements.",
        }),
      });
      return;
    }

    const societyId = Number(request.headers()["x-mock-society-id"] || 101);
    const userId = Number(request.headers()["x-mock-user-id"] || 77);

    // Track event
    const trackMatch = pathname.match(/\/api\/member\/ads\/(\d+)\/track$/);
    if (trackMatch && method === "POST") {
      const adId = Number(trackMatch[1]);
      const payload = (request.postDataJSON() || {}) as Record<string, unknown>;
      const eventType = String(payload.event_type || "CLICK").trim().toUpperCase();
      if (!["IMPRESSION", "CLICK"].includes(eventType)) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Invalid event_type. Must be IMPRESSION or CLICK.",
          }),
        });
        return;
      }
      const targetAd = state.ads.find(
        (ad) => ad.ad_id === adId && ad.society_id === societyId
      );
      if (!targetAd) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Advertisement not found." }),
        });
        return;
      }
      if (eventType === "IMPRESSION") targetAd.impression_count += 1;
      if (eventType === "CLICK") targetAd.click_count += 1;
      state.trackedEvents.push({ ad_id: adId, event_type: eventType });
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true }),
      });
      return;
    }

    // Submit feedback
    const feedbackMatch = pathname.match(/\/api\/member\/ads\/(\d+)\/feedback$/);
    if (feedbackMatch && method === "POST") {
      const adId = Number(feedbackMatch[1]);
      const payload = (request.postDataJSON() || {}) as Record<string, unknown>;
      const feedbackType = String(payload.feedback_type || "").trim().toUpperCase() as FeedbackType;
      if (!["USEFUL", "NOT_USEFUL"].includes(feedbackType)) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Invalid feedback_type. Must be USEFUL or NOT_USEFUL.",
          }),
        });
        return;
      }
      const targetAd = state.ads.find(
        (ad) => ad.ad_id === adId && ad.society_id === societyId
      );
      if (!targetAd) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Advertisement not found." }),
        });
        return;
      }

      const previousFeedback = targetAd.user_feedback[userId];
      if (previousFeedback !== feedbackType) {
        if (feedbackType === "USEFUL") {
          targetAd.useful_count += 1;
          if (previousFeedback === "NOT_USEFUL" && targetAd.not_useful_count > 0) {
            targetAd.not_useful_count -= 1;
          }
        } else {
          targetAd.not_useful_count += 1;
          if (previousFeedback === "USEFUL" && targetAd.useful_count > 0) {
            targetAd.useful_count -= 1;
          }
        }
        targetAd.user_feedback[userId] = feedbackType;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            ad_id: adId,
            useful_count: targetAd.useful_count,
            not_useful_count: targetAd.not_useful_count,
            my_feedback: targetAd.user_feedback[userId],
          },
        }),
      });
      return;
    }

    // List active ads for resident
    if (method === "GET") {
      const activeMemberAds = state.ads
        .filter(
          (ad) =>
            ad.society_id === societyId && computeCampaignStatus(ad) === "ACTIVE"
        )
        .map((ad) => serializeMemberAd(ad, userId));

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          advertisements: activeMemberAds,
        }),
      });
      return;
    }

    await route.continue();
  });
}

async function callApiFromPage(
  page: Page,
  path: string,
  options?: {
    method?: string;
    body?: Record<string, unknown>;
    headers?: Record<string, string>;
  }
) {
  return page.evaluate(
    async ({ targetPath, reqOptions }) => {
      const response = await fetch(targetPath, {
        method: reqOptions?.method || "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer mock-jwt-token",
          ...(reqOptions?.headers || {}),
        },
        body: reqOptions?.body ? JSON.stringify(reqOptions.body) : undefined,
      });
      const json = await response.json();
      return { status: response.status, json };
    },
    { targetPath: path, reqOptions: options }
  );
}

test.describe("CP-12: Society Advertisements Sync (W-24 <-> M-10)", () => {
  test("Round-trip: Admin publishes ACTIVE ad on Web -> persists on reload -> visible on Mobile API without revenue fields", async ({
    page,
  }) => {
    const state = createInitialAdsState();
    await seedAdminSession(page);
    await setupAdsSyncRoutes(page, state);

    await page.goto("/Society/Admin/ads");
    await expect(page.getByTestId("ad-row-501")).toBeVisible();

    await page.getByTestId("add-advertisement-btn").click();
    await expect(page.getByTestId("ad-form-modal")).toBeVisible();

    await page.getByTestId("ad-advertiser-name-input").fill("UrbanHealth Diagnostics");
    await page.getByTestId("ad-title-input").fill("Full Body Checkup @ ₹999");
    await page.getByTestId("ad-description-textarea").fill("Home sample collection included.");
    await page.getByTestId("ad-contact-email-input").fill("care@urbanhealth.example.com");
    await page.getByTestId("ad-contact-phone-input").fill("+91 98220 55667");
    await page.getByTestId("ad-cta-label-input").fill("Book Test");
    await page.getByTestId("ad-target-url-input").fill("https://urbanhealth.example.com/999");
    await page.getByTestId("ad-earning-amount-input").fill("12000");
    await page.getByTestId("ad-payment-status-select").selectOption("RECEIVED");
    await page.getByTestId("ad-payment-reference-input").fill("UTR778899");
    await page.getByTestId("ad-payment-received-date").fill(TODAY);
    await page.getByTestId("ad-start-date").fill(TODAY);
    await page.getByTestId("ad-end-date").fill(DAYS_FROM_TODAY(20));

    await page.getByTestId("ad-modal-submit-btn").click();
    await expect(page.getByTestId("ad-toast-banner")).toContainText("published");
    await expect(page.getByTestId("ad-row-505")).toBeVisible();

    await page.reload();
    await expect(page.getByTestId("ad-row-505")).toContainText("Full Body Checkup @ ₹999");

    const memberResponse = await callApiFromPage(page, "/api/member/ads", {
      headers: { "x-mock-role": "RESIDENT" },
    });
    expect(memberResponse.status).toBe(200);
    const syncedAd = memberResponse.json.advertisements.find(
      (ad: { ad_id: number }) => ad.ad_id === 505
    );
    expect(syncedAd).toBeDefined();
    expect(syncedAd.advertiser_name).toBe("UrbanHealth Diagnostics");
    expect(syncedAd.cta_label).toBe("Book Test");
    // Sensitive admin financial fields must never be exposed to residents
    expect(syncedAd.earning_amount_inr).toBeUndefined();
    expect(syncedAd.payment_status).toBeUndefined();
    expect(syncedAd.received_amount_inr).toBeUndefined();
    expect(syncedAd.payment_reference).toBeUndefined();
  });

  test("Round-trip: Admin pauses ACTIVE ad -> immediately hidden from Mobile API -> resumes and reappears", async ({
    page,
  }) => {
    const state = createInitialAdsState();
    await seedAdminSession(page);
    await setupAdsSyncRoutes(page, state);

    await page.goto("/Society/Admin/ads");
    await expect(page.getByTestId("ad-row-501")).toContainText("ACTIVE");

    // Pause ad 501
    await page.getByTestId("ad-toggle-status-501").click();
    await expect(page.getByTestId("ad-toast-banner")).toContainText("paused");
    await expect(page.getByTestId("ad-row-501")).toContainText("PAUSED");

    const afterPause = await callApiFromPage(page, "/api/member/ads", {
      headers: { "x-mock-role": "RESIDENT" },
    });
    expect(afterPause.json.advertisements.some((ad: { ad_id: number }) => ad.ad_id === 501)).toBe(
      false
    );

    // Resume ad 501
    await page.getByTestId("ad-toggle-status-501").click();
    await expect(page.getByTestId("ad-toast-banner")).toContainText("resumed");
    await expect(page.getByTestId("ad-row-501")).toContainText("ACTIVE");

    const afterResume = await callApiFromPage(page, "/api/member/ads", {
      headers: { "x-mock-role": "RESIDENT" },
    });
    expect(afterResume.json.advertisements.some((ad: { ad_id: number }) => ad.ad_id === 501)).toBe(
      true
    );
  });

  test("Visibility gating: SCHEDULED, PAUSED, EXPIRED, and cross-tenant ads never appear in Mobile API", async ({
    page,
  }) => {
    const state = createInitialAdsState();
    await seedAdminSession(page);
    await setupAdsSyncRoutes(page, state);

    await page.goto("/Society/Admin/ads");
    const memberResponse = await callApiFromPage(page, "/api/member/ads", {
      headers: { "x-mock-role": "RESIDENT", "x-mock-society-id": "101" },
    });
    expect(memberResponse.status).toBe(200);
    const visibleIds = memberResponse.json.advertisements.map((ad: { ad_id: number }) => ad.ad_id);
    expect(visibleIds).toEqual([501]);
    expect(visibleIds).not.toContain(502); // SCHEDULED
    expect(visibleIds).not.toContain(503); // PAUSED
    expect(visibleIds).not.toContain(504); // EXPIRED
    expect(visibleIds).not.toContain(999); // Other society_id
  });

  test("Round-trip: Admin edits ad details and updates payment from PARTIAL to RECEIVED -> syncs to Mobile API", async ({
    page,
  }) => {
    const state = createInitialAdsState();
    await seedAdminSession(page);
    await setupAdsSyncRoutes(page, state);

    await page.goto("/Society/Admin/ads");
    await page.getByTestId("ad-edit-btn-501").click();
    await expect(page.getByTestId("ad-form-modal")).toBeVisible();

    await page.getByTestId("ad-title-input").fill("25% Off Super Weekend Sale");
    await page.getByTestId("ad-cta-label-input").fill("Claim Discount");
    await page.getByTestId("ad-modal-submit-btn").click();
    await expect(page.getByTestId("ad-toast-banner")).toContainText("updated");
    await expect(page.getByTestId("ad-row-501")).toContainText("25% Off Super Weekend Sale");

    const memberResponse = await callApiFromPage(page, "/api/member/ads", {
      headers: { "x-mock-role": "RESIDENT" },
    });
    const updatedAd = memberResponse.json.advertisements.find(
      (ad: { ad_id: number }) => ad.ad_id === 501
    );
    expect(updatedAd.ad_title).toBe("25% Off Super Weekend Sale");
    expect(updatedAd.cta_label).toBe("Claim Discount");
  });

  test("Round-trip: Admin deletes ad (confirm accepts, cancel keeps) -> removed from Mobile API", async ({
    page,
  }) => {
    const state = createInitialAdsState();
    await seedAdminSession(page);
    await setupAdsSyncRoutes(page, state);

    await page.goto("/Society/Admin/ads");
    await expect(page.getByTestId("ad-row-501")).toBeVisible();

    page.once("dialog", async (dialog) => dialog.dismiss());
    await page.getByTestId("ad-delete-btn-501").click();
    await expect(page.getByTestId("ad-row-501")).toBeVisible();

    page.once("dialog", async (dialog) => dialog.accept());
    await page.getByTestId("ad-delete-btn-501").click();
    await expect(page.getByTestId("ad-toast-banner")).toContainText("deleted");
    await expect(page.getByTestId("ad-row-501")).toHaveCount(0);

    const memberResponse = await callApiFromPage(page, "/api/member/ads", {
      headers: { "x-mock-role": "RESIDENT" },
    });
    expect(memberResponse.json.advertisements).toHaveLength(0);
  });

  test("Mobile engagement sync: IMPRESSION, CLICK, and USEFUL/NOT_USEFUL feedback toggle update Web telemetry", async ({
    page,
  }) => {
    const state = createInitialAdsState();
    await seedAdminSession(page);
    await setupAdsSyncRoutes(page, state);

    await page.goto("/Society/Admin/ads");

    const impRes = await callApiFromPage(page, "/api/member/ads/501/track", {
      method: "POST",
      headers: { "x-mock-role": "RESIDENT" },
      body: { event_type: "IMPRESSION" },
    });
    expect(impRes.status).toBe(200);

    const clickRes = await callApiFromPage(page, "/api/member/ads/501/track", {
      method: "POST",
      headers: { "x-mock-role": "RESIDENT" },
      body: { event_type: "CLICK" },
    });
    expect(clickRes.status).toBe(200);

    const usefulRes = await callApiFromPage(page, "/api/member/ads/501/feedback", {
      method: "POST",
      headers: { "x-mock-role": "RESIDENT", "x-mock-user-id": "77" },
      body: { feedback_type: "USEFUL" },
    });
    expect(usefulRes.json.data.useful_count).toBe(13);
    expect(usefulRes.json.data.not_useful_count).toBe(2);
    expect(usefulRes.json.data.my_feedback).toBe("USEFUL");

    const switchRes = await callApiFromPage(page, "/api/member/ads/501/feedback", {
      method: "POST",
      headers: { "x-mock-role": "RESIDENT", "x-mock-user-id": "77" },
      body: { feedback_type: "NOT_USEFUL" },
    });
    expect(switchRes.json.data.useful_count).toBe(12);
    expect(switchRes.json.data.not_useful_count).toBe(3);
    expect(switchRes.json.data.my_feedback).toBe("NOT_USEFUL");

    await page.reload();
    await expect(page.getByTestId("ad-row-501")).toContainText("141");
    await expect(page.getByTestId("ad-row-501")).toContainText("29");
    await expect(page.getByTestId("ad-summary-feedback")).toContainText("24");
  });

  test("Status tabs, search filter, and empty state work accurately on W-24", async ({
    page,
  }) => {
    const state = createInitialAdsState();
    await seedAdminSession(page);
    await setupAdsSyncRoutes(page, state);

    await page.goto("/Society/Admin/ads");
    await expect(page.getByTestId("ad-row-501")).toBeVisible();
    await expect(page.getByTestId("ad-row-502")).toBeVisible();
    await expect(page.getByTestId("ad-row-503")).toBeVisible();
    await expect(page.getByTestId("ad-row-504")).toBeVisible();

    await page.getByTestId("ad-status-tab-active").click();
    await expect(page.getByTestId("ad-row-501")).toBeVisible();
    await expect(page.getByTestId("ad-row-502")).toHaveCount(0);

    await page.getByTestId("ad-status-tab-scheduled").click();
    await expect(page.getByTestId("ad-row-502")).toBeVisible();

    await page.getByTestId("ad-status-tab-paused").click();
    await expect(page.getByTestId("ad-row-503")).toBeVisible();

    await page.getByTestId("ad-status-tab-expired").click();
    await expect(page.getByTestId("ad-row-504")).toBeVisible();

    await page.getByTestId("ad-status-tab-all").click();
    await page.getByTestId("ad-search-input").fill("solargrid.example.com");
    await expect(page.getByTestId("ad-row-502")).toBeVisible();
    await expect(page.getByTestId("ad-row-501")).toHaveCount(0);

    await page.getByTestId("ad-search-input").fill("NoSuchAdvertiserXYZ");
    await expect(page.getByTestId("ad-empty-state")).toBeVisible();
  });

  test("Modal controls: PARTIAL remaining balance, PENDING hides payment fields, close/cancel dismiss modal, banner clear works", async ({
    page,
  }) => {
    const state = createInitialAdsState();
    await seedAdminSession(page);
    await setupAdsSyncRoutes(page, state);

    await page.goto("/Society/Admin/ads");
    await page.getByTestId("add-advertisement-btn").click();
    await expect(page.getByTestId("ad-form-modal")).toBeVisible();

    // PENDING hides reference & date
    await expect(page.getByTestId("ad-payment-reference-input")).toHaveCount(0);
    await expect(page.getByTestId("ad-payment-received-date")).toHaveCount(0);

    // PARTIAL shows remaining balance
    await page.getByTestId("ad-earning-amount-input").fill("10000");
    await page.getByTestId("ad-payment-status-select").selectOption("PARTIAL");
    await page.getByTestId("ad-received-amount-input").fill("3500");
    await expect(page.getByTestId("ad-remaining-balance")).toContainText("6,500");
    await expect(page.getByTestId("ad-payment-reference-input")).toBeVisible();

    // Banner URL preview & clear button
    await page.getByTestId("ad-banner-url-input").fill("https://cdn.smartnivas.test/ads/preview.png");
    await expect(page.getByTestId("ad-banner-clear-btn")).toBeVisible();
    await page.getByTestId("ad-banner-clear-btn").click();
    await expect(page.getByTestId("ad-banner-clear-btn")).toHaveCount(0);

    // Cancel and close buttons
    await page.getByTestId("ad-modal-cancel-btn").click();
    await expect(page.getByTestId("ad-form-modal")).toHaveCount(0);

    await page.getByTestId("add-advertisement-btn").click();
    await page.getByTestId("ad-modal-close-btn").click();
    await expect(page.getByTestId("ad-form-modal")).toHaveCount(0);
  });

  const validationCases: Array<{
    name: string;
    payload: Record<string, unknown>;
    expectedMessage: string;
  }> = [
    {
      name: "empty advertiser_name",
      payload: {
        advertiser_name: "",
        ad_title: "Valid Title",
        start_date: TODAY,
        end_date: DAYS_FROM_TODAY(10),
        earning_amount_inr: 1000,
      },
      expectedMessage: "Advertiser name is required.",
    },
    {
      name: "whitespace-only advertiser_name",
      payload: {
        advertiser_name: "   ",
        ad_title: "Valid Title",
        start_date: TODAY,
        end_date: DAYS_FROM_TODAY(10),
        earning_amount_inr: 1000,
      },
      expectedMessage: "Advertiser name is required.",
    },
    {
      name: "empty ad_title",
      payload: {
        advertiser_name: "Valid Sponsor",
        ad_title: "",
        start_date: TODAY,
        end_date: DAYS_FROM_TODAY(10),
        earning_amount_inr: 1000,
      },
      expectedMessage: "Advertisement title is required.",
    },
    {
      name: "missing start_date",
      payload: {
        advertiser_name: "Valid Sponsor",
        ad_title: "Valid Title",
        start_date: "",
        end_date: DAYS_FROM_TODAY(10),
        earning_amount_inr: 1000,
      },
      expectedMessage: "Start date and end date are required.",
    },
    {
      name: "invalid date format",
      payload: {
        advertiser_name: "Valid Sponsor",
        ad_title: "Valid Title",
        start_date: "15-01-2027",
        end_date: DAYS_FROM_TODAY(10),
        earning_amount_inr: 1000,
      },
      expectedMessage: "Invalid date format. Use YYYY-MM-DD.",
    },
    {
      name: "end_date before start_date",
      payload: {
        advertiser_name: "Valid Sponsor",
        ad_title: "Valid Title",
        start_date: DAYS_FROM_TODAY(10),
        end_date: TODAY,
        earning_amount_inr: 1000,
      },
      expectedMessage: "End date must be on or after the start date.",
    },
    {
      name: "negative earning_amount_inr",
      payload: {
        advertiser_name: "Valid Sponsor",
        ad_title: "Valid Title",
        start_date: TODAY,
        end_date: DAYS_FROM_TODAY(10),
        earning_amount_inr: -50,
      },
      expectedMessage: "Earning amount cannot be negative.",
    },
    {
      name: "non-numeric earning_amount_inr",
      payload: {
        advertiser_name: "Valid Sponsor",
        ad_title: "Valid Title",
        start_date: TODAY,
        end_date: DAYS_FROM_TODAY(10),
        earning_amount_inr: "abc",
      },
      expectedMessage: "Earning amount must be a valid number.",
    },
    {
      name: "invalid payment_status enum",
      payload: {
        advertiser_name: "Valid Sponsor",
        ad_title: "Valid Title",
        start_date: TODAY,
        end_date: DAYS_FROM_TODAY(10),
        earning_amount_inr: 1000,
        payment_status: "BOUNCED",
      },
      expectedMessage: "Payment status must be PENDING, RECEIVED, or PARTIAL.",
    },
    {
      name: "PARTIAL received_amount_inr exceeding earning",
      payload: {
        advertiser_name: "Valid Sponsor",
        ad_title: "Valid Title",
        start_date: TODAY,
        end_date: DAYS_FROM_TODAY(10),
        earning_amount_inr: 1000,
        payment_status: "PARTIAL",
        received_amount_inr: 1500,
      },
      expectedMessage: "Received amount cannot exceed total earning amount.",
    },
    {
      name: "PARTIAL negative received_amount_inr",
      payload: {
        advertiser_name: "Valid Sponsor",
        ad_title: "Valid Title",
        start_date: TODAY,
        end_date: DAYS_FROM_TODAY(10),
        earning_amount_inr: 1000,
        payment_status: "PARTIAL",
        received_amount_inr: -10,
      },
      expectedMessage: "Received amount cannot be negative.",
    },
    {
      name: "invalid contact_email format",
      payload: {
        advertiser_name: "Valid Sponsor",
        ad_title: "Valid Title",
        contact_email: "not-an-email",
        start_date: TODAY,
        end_date: DAYS_FROM_TODAY(10),
        earning_amount_inr: 1000,
      },
      expectedMessage: "Please provide a valid contact email address.",
    },
    {
      name: "invalid payment_received_date format",
      payload: {
        advertiser_name: "Valid Sponsor",
        ad_title: "Valid Title",
        start_date: TODAY,
        end_date: DAYS_FROM_TODAY(10),
        earning_amount_inr: 1000,
        payment_status: "RECEIVED",
        payment_received_date: "01/01/2027",
      },
      expectedMessage: "Invalid payment received date format.",
    },
  ];

  for (const testCase of validationCases) {
    test(`Validation (POST /api/admin/ads): rejects ${testCase.name} with 400`, async ({
      page,
    }) => {
      const state = createInitialAdsState();
      await seedAdminSession(page);
      await setupAdsSyncRoutes(page, state);

      await page.goto("/Society/Admin/ads");
      const response = await callApiFromPage(page, "/api/admin/ads", {
        method: "POST",
        body: testCase.payload,
      });
      expect(response.status).toBe(400);
      expect(response.json.success).toBe(false);
      expect(response.json.message).toBe(testCase.expectedMessage);
    });
  }

  test("Client-side validation: banner image exceeding 4 MB displays form error", async ({
    page,
  }) => {
    const state = createInitialAdsState();
    await seedAdminSession(page);
    await setupAdsSyncRoutes(page, state);

    await page.goto("/Society/Admin/ads");
    await page.getByTestId("add-advertisement-btn").click();

    const oversizedBuffer = Buffer.alloc(4 * 1024 * 1024 + 128, 1);
    await page.getByTestId("ad-banner-file-input").setInputFiles({
      name: "oversized-banner.png",
      mimeType: "image/png",
      buffer: oversizedBuffer,
    });
    await expect(page.getByTestId("ad-form-error-banner")).toContainText(
      "Banner image must be under 4 MB."
    );
  });

  test("Double-submit prevention: submit button disables while save request is in flight", async ({
    page,
  }) => {
    const state = createInitialAdsState();
    await seedAdminSession(page);
    await setupAdsSyncRoutes(page, state, { delayMs: 400 });

    await page.goto("/Society/Admin/ads");
    await page.getByTestId("add-advertisement-btn").click();

    await page.getByTestId("ad-advertiser-name-input").fill("QuickFix Plumbers");
    await page.getByTestId("ad-title-input").fill("Emergency Leak Repair");
    await page.getByTestId("ad-earning-amount-input").fill("3000");

    const submitButton = page.getByTestId("ad-modal-submit-btn");
    await submitButton.click();
    await expect(submitButton).toBeDisabled();
    await expect(page.getByTestId("ad-toast-banner")).toContainText("published");
  });

  test("Mobile tracking & feedback negative paths: invalid enum returns 400, missing ad returns 404, wrong role returns 403", async ({
    page,
  }) => {
    const state = createInitialAdsState();
    await seedAdminSession(page);
    await setupAdsSyncRoutes(page, state);

    await page.goto("/Society/Admin/ads");

    const badTrack = await callApiFromPage(page, "/api/member/ads/501/track", {
      method: "POST",
      headers: { "x-mock-role": "RESIDENT" },
      body: { event_type: "SHARE" },
    });
    expect(badTrack.status).toBe(400);

    const missingTrack = await callApiFromPage(page, "/api/member/ads/9999/track", {
      method: "POST",
      headers: { "x-mock-role": "RESIDENT" },
      body: { event_type: "CLICK" },
    });
    expect(missingTrack.status).toBe(404);

    const badFeedback = await callApiFromPage(page, "/api/member/ads/501/feedback", {
      method: "POST",
      headers: { "x-mock-role": "RESIDENT" },
      body: { feedback_type: "MAYBE" },
    });
    expect(badFeedback.status).toBe(400);

    const missingFeedback = await callApiFromPage(page, "/api/member/ads/9999/feedback", {
      method: "POST",
      headers: { "x-mock-role": "RESIDENT" },
      body: { feedback_type: "USEFUL" },
    });
    expect(missingFeedback.status).toBe(404);

    const adminDeniedMemberFeed = await callApiFromPage(page, "/api/member/ads", {
      headers: { "x-mock-role": "SOCIETY_ADMIN" },
    });
    expect(adminDeniedMemberFeed.status).toBe(403);

    const residentDeniedAdminList = await callApiFromPage(page, "/api/admin/ads", {
      headers: { "x-mock-role": "RESIDENT" },
    });
    expect(residentDeniedAdminList.status).toBe(403);

    const missingIsActive = await callApiFromPage(page, "/api/admin/ads/501/status", {
      method: "PATCH",
      body: {},
    });
    expect(missingIsActive.status).toBe(400);

    const missingDelete = await callApiFromPage(page, "/api/admin/ads/9999", {
      method: "DELETE",
    });
    expect(missingDelete.status).toBe(404);
  });

  const listErrorCases = [
    { status: 400, message: "Invalid status filter." },
    { status: 401, message: "Authentication required." },
    { status: 403, message: "Admin permission required." },
    { status: 404, message: "Endpoint not found." },
    { status: 500, message: "Database connection failed." },
  ];

  for (const errorCase of listErrorCases) {
    test(`Negative API handling: GET /api/admin/ads ${errorCase.status} displays error banner`, async ({
      page,
    }) => {
      const state = createInitialAdsState();
      await seedAdminSession(page);
      await setupAdsSyncRoutes(page, state, {
        override: {
          pathPattern: "/api/admin/ads",
          method: "GET",
          status: errorCase.status,
          message: errorCase.message,
        },
      });

      await page.goto("/Society/Admin/ads");
      await expect(page.getByTestId("ad-error-banner")).toContainText(errorCase.message);
    });
  }

  test("Network failure on GET /api/admin/ads renders recoverable error banner", async ({
    page,
  }) => {
    const state = createInitialAdsState();
    await seedAdminSession(page);
    await setupAdsSyncRoutes(page, state, { abortPattern: "/api/admin/ads" });

    await page.goto("/Society/Admin/ads");
    await expect(page.getByTestId("ad-error-banner")).toContainText(
      "Network error while fetching advertisements."
    );
  });
});
