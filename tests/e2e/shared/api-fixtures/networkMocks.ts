import { Page } from "@playwright/test";

/**
 * Stubs external SMS OTP delivery so mobile login/registration UI tests
 * never depend on a live third-party SMS gateway.
 */
export async function stubExternalOtpGateway(
  page: Page,
  fixedDebugOtp = "123456"
): Promise<void> {
  await page.route("**/api/auth/otp/send", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "OTP sent via mocked gateway.",
        data: { debug_otp: fixedDebugOtp },
      }),
    });
  });
}

/**
 * Stubs FCM device token registration so web/Expo Web tests do not fail
 * when Firebase Cloud Messaging is unavailable in headless browsers.
 */
export async function stubPushNotificationGateway(page: Page): Promise<void> {
  await page.route("**/api/notifications/register-token", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, message: "Mocked FCM registered." }),
    });
  });
}

/**
 * Simulates a backend 500 error on a given API pattern for boundary/resilience testing.
 */
export async function mockEndpointFailure(
  page: Page,
  urlPattern: string,
  statusCode = 500,
  errorMessage = "Simulated server outage"
): Promise<void> {
  await page.route(urlPattern, async (route) => {
    await route.fulfill({
      status: statusCode,
      contentType: "application/json",
      body: JSON.stringify({
        success: false,
        message: errorMessage,
        error_message: errorMessage,
      }),
    });
  });
}
