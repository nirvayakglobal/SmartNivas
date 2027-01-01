import fs from "fs";
import path from "path";
import { test, expect } from "../../../fixtures/baseFixtures";
import { UnifiedPortalLoginPageObject } from "../pages/UnifiedPortalLoginPage";
import {
  authenticateSocietyAdminViaApi,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";

interface RunStateCredentials {
  adminPhone?: string;
  adminPassword?: string;
  residentPhone?: string;
  residentPassword?: string;
}

function readRunStateCredentials(): RunStateCredentials {
  const runStatePath = path.resolve(
    __dirname,
    "../../../../e2e/.auth/run-state.json"
  );
  if (!fs.existsSync(runStatePath)) {
    return {};
  }
  try {
    return JSON.parse(
      fs.readFileSync(runStatePath, "utf-8")
    ) as RunStateCredentials;
  } catch {
    return {};
  }
}

function resolveSuperAdminCredentials(): { phone: string; password: string } {
  return {
    phone: process.env.E2E_SUPER_ADMIN_PHONE || "9000000000",
    password: process.env.E2E_SUPER_ADMIN_PASSWORD || "E2eSuperAdmin@2026!",
  };
}

function resolveSocietyAdminCredentials(): { phone: string; password: string } {
  const runState = readRunStateCredentials();
  return {
    phone:
      process.env.E2E_SOCIETY_ADMIN_PHONE ||
      runState.adminPhone ||
      "9876543210",
    password:
      process.env.E2E_SOCIETY_ADMIN_PASSWORD ||
      runState.adminPassword ||
      "SocietyAdmin@123",
  };
}

test.describe("Unified Portal Login — Full Phase 3 Coverage (Web)", () => {
  test("1. Portal routes, branding, legacy redirects, and password eye toggle", async ({
    page,
  }) => {
    const loginPage = new UnifiedPortalLoginPageObject(page);

    await loginPage.gotoRoute("/Society/Admin/login");
    await expect(loginPage.portalHeading).toHaveText("Society Admin Portal");
    await expect(page.getByText("Powered by Nirvayak Global")).toBeVisible();
    await expect(loginPage.privacyPolicyLink).toHaveAttribute(
      "href",
      "/privacy-policy.html"
    );
    await expect(loginPage.privacyPolicyLink).toHaveAttribute("target", "_blank");

    // Eye toggle switches password input type between password and text
    await loginPage.passwordInput.fill("SecretPass@123");
    await expect(loginPage.passwordInput).toHaveAttribute("type", "password");
    await loginPage.passwordToggleButton.click();
    await expect(loginPage.passwordInput).toHaveAttribute("type", "text");
    await loginPage.passwordToggleButton.click();
    await expect(loginPage.passwordInput).toHaveAttribute("type", "password");

    // Dedicated portal routes served by web_application
    await loginPage.gotoRoute("/CRM/login");
    await expect(loginPage.portalHeading).toHaveText("Operations Portal");

    // Legacy route redirects
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/Society\/Admin\/login/);

    await page.goto("/admin/login", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/Society\/Admin\/login/);

    await page.goto("/central/login", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/CRM\/login/);
  });

  test.describe("2 & 3. Validation and double-click negative auth states", () => {
    test.use({
      errorListenerOptions: {
        allowedConsoleErrorPatterns: [
          /Failed to load resource: the server responded with a status of (400|401)/i,
        ],
      },
    });

    test("2. Field-level validations: required checks, boundaries, trimming, special chars, and invalid formats", async ({
    page,
  }) => {
    const loginPage = new UnifiedPortalLoginPageObject(page);
    await loginPage.gotoRoute("/Society/Admin/login");

    // Native HTML5 required validation blocks empty submission without network call
    let authRequestCount = 0;
    await page.route("**/api/auth/login", async (route) => {
      authRequestCount += 1;
      await route.continue();
    });

    await loginPage.submitLogin();
    const isIdentifierMissing = await loginPage.identifierInput.evaluate(
      (element) => (element as HTMLInputElement).validity.valueMissing
    );
    expect(isIdentifierMissing).toBe(true);
    expect(authRequestCount).toBe(0);

    // Fill identifier only -> password required blocks submit
    await loginPage.identifierInput.fill("9876543210");
    await loginPage.submitLogin();
    const isPasswordMissing = await loginPage.passwordInput.evaluate(
      (element) => (element as HTMLInputElement).validity.valueMissing
    );
    expect(isPasswordMissing).toBe(true);
    expect(authRequestCount).toBe(0);

    // Bypass HTML5 required to verify backend 400 validation message
    await page.evaluate(() => {
      const formElement = document.querySelector("form");
      if (formElement) {
        formElement.setAttribute("novalidate", "true");
      }
      document.querySelectorAll("input[required]").forEach((inputElement) => {
        inputElement.removeAttribute("required");
      });
    });
    await loginPage.fillCredentials("", "");
    await loginPage.submitLogin();
    await loginPage.expectErrorBanner(
      "Both 'phone_number' and 'password' are required."
    );

    // Min boundary (1 char), Max+1 boundary (256 chars), XSS/SQLi, and invalid formats
    // Mock 401 on these extra negative payloads so consecutive runs do not trip IP rate-limiting
    await page.unroute("**/api/auth/login");
    await page.route("**/api/auth/login", async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Invalid phone number or password.",
        }),
      });
    });

    await loginPage.loginWith("a", "b");
    await loginPage.expectErrorBanner(/Invalid/i);

    const oversizedIdentifier = "9".repeat(256);
    const oversizedPassword = "P".repeat(256);
    await loginPage.loginWith(oversizedIdentifier, oversizedPassword);
    await loginPage.expectErrorBanner(/Invalid/i);

    // Invalid formats & special characters / XSS-like input render safely as text
    let xssTriggered = false;
    page.on("dialog", async (dialog) => {
      xssTriggered = true;
      await dialog.dismiss();
    });
    await loginPage.loginWith("<script>alert(1)</script>", "' OR '1'='1");
    await loginPage.expectErrorBanner(/Invalid/i);
    expect(xssTriggered).toBe(false);

    await loginPage.loginWith("not-an-email@@@", "-99999");
    await loginPage.expectErrorBanner(/Invalid/i);

    // Leading/trailing whitespace in identifier is trimmed before real API submission
    await page.unroute("**/api/auth/login");
    const adminCredentials = resolveSocietyAdminCredentials();
    await authenticateSocietyAdminViaApi(page.request, adminCredentials);
    let capturedSubmittedPhone = "";
    await page.route("**/api/auth/login", async (route) => {
      const payload = route.request().postDataJSON() as {
        phone_number?: string;
      };
      capturedSubmittedPhone = payload.phone_number || "";
      await route.continue();
    });
    await loginPage.loginWith(
      `  ${adminCredentials.phone}  `,
      adminCredentials.password
    );
    await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);
    expect(capturedSubmittedPhone).toBe(adminCredentials.phone);
  });

  test("3. Loading disabled state and double-click submission prevention", async ({
    page,
  }) => {
    const loginPage = new UnifiedPortalLoginPageObject(page);
    await loginPage.gotoRoute("/Society/Admin/login");

    let loginRequestsSent = 0;
    let releaseAuthRequest!: () => void;
    const authGatePromise = new Promise<void>((resolve) => {
      releaseAuthRequest = resolve;
    });

    await page.route("**/api/auth/login", async (route) => {
      loginRequestsSent += 1;
      await authGatePromise;
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Invalid credentials.",
        }),
      });
    });

    await loginPage.fillCredentials("9876543210", "WrongPass@123");
    await loginPage.submitButton.dblclick();

    await expect(loginPage.submitButton).toBeDisabled();
    await expect(loginPage.submitButton).toContainText("Signing In...");
    expect(loginRequestsSent).toBe(1);

    releaseAuthRequest();
    await loginPage.expectErrorBanner("Invalid credentials.");
    await expect(loginPage.submitButton).toBeEnabled();
    await expect(loginPage.submitButton).toContainText("Sign In");
    });
  });

  test.describe("4. Negative paths & mocked HTTP error states (400/401/403/404/429/500 + offline)", () => {
    test.use({
      errorListenerOptions: {
        allowedServerErrorUrlPatterns: [/\/api\/auth\/login/],
        allowedConsoleErrorPatterns: [
          /Failed to load resource/i,
          /500 \(Internal Server Error\)/i,
        ],
      },
    });

    test("handles 400, 401, 403, 404, 429, 500, and network abort gracefully", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);
      await loginPage.gotoRoute("/Society/Admin/login");

      const mockedErrorCases = [
        { status: 400, message: "Bad request: missing credentials." },
        { status: 401, message: "Invalid phone number or password." },
        { status: 403, message: "Account is deactivated by admin." },
        { status: 404, message: "User account not found." },
        { status: 429, message: "Too many failed login attempts. Try again later." },
        { status: 500, message: "Internal server error during login." },
      ];

      for (const errorCase of mockedErrorCases) {
        await page.unroute("**/api/auth/login");
        await page.route("**/api/auth/login", async (route) => {
          await route.fulfill({
            status: errorCase.status,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: errorCase.message,
            }),
          });
        });

        await loginPage.loginWith("9876543210", "AnyPass@123");
        await loginPage.expectErrorBanner(errorCase.message);
        await expect(loginPage.submitButton).toBeEnabled();
      }

      // Offline / network failure
      await page.unroute("**/api/auth/login");
      await page.route("**/api/auth/login", async (route) => {
        await route.abort("failed");
      });
      await loginPage.loginWith("9876543210", "AnyPass@123");
      await loginPage.expectErrorBanner("Network error connecting to backend API.");
      await expect(loginPage.submitButton).toBeEnabled();
    });
  });

  test("5. Session persistence across reload & logout + RBAC/unauthenticated redirects", async ({
    page,
  }) => {
    // Unauthenticated redirects
    await page.goto("/Society/Admin/dashboard", {
      waitUntil: "domcontentloaded",
    });
    await expect(page).toHaveURL(/\/Society\/Admin\/login/);

    await page.goto("/CRM/leads", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/CRM\/login/);

    // Super Admin login -> persist across reload -> logout
    const loginPage = new UnifiedPortalLoginPageObject(page);
    const superAdmin = resolveSuperAdminCredentials();
    await loginPage.gotoRoute("/CRM/login");
    await loginPage.loginWith(superAdmin.phone, superAdmin.password);
    await expect(page).toHaveURL(/\/CRM\/leads/);

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/CRM\/leads/);

    const crmToken = await page.evaluate(() =>
      localStorage.getItem("smart_nivas_auth_token")
    );
    expect(crmToken).toBeTruthy();

    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(page).toHaveURL(/\/CRM\/login/);
    const clearedToken = await page.evaluate(() =>
      localStorage.getItem("smart_nivas_auth_token")
    );
    expect(clearedToken).toBeNull();

    // Society Admin login -> persist across reload -> blocked from /CRM/leads -> logout
    const societyAdmin = resolveSocietyAdminCredentials();
    await authenticateSocietyAdminViaApi(page.request, societyAdmin);
    await loginPage.gotoRoute("/Society/Admin/login");
    await loginPage.loginWith(societyAdmin.phone, societyAdmin.password);
    await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);

    // Society Admin cannot access Central CRM
    await page.goto("/CRM/leads", { waitUntil: "domcontentloaded" });
    await expect(page).not.toHaveURL(/\/CRM\/leads/);

    // Resident account blocked from Society Admin Portal
    await page.evaluate(() => localStorage.clear());
    const runState = readRunStateCredentials();

    await loginPage.gotoRoute("/Society/Admin/login");
    await page.route("**/api/auth/login", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            access_token: "resident-mock-token",
            user: {
              user_id: 999,
              user_role: "RESIDENT",
              is_admin_role: false,
              web_permissions: [],
            },
          },
        }),
      });
    });
    await loginPage.loginWith(
      runState.residentPhone || "9825100001",
      runState.residentPassword || "Member@123"
    );
    await loginPage.expectErrorBanner(
      "Your account does not have Society Admin Portal access. Please use the Smart Nivas Mobile App."
    );
    const residentTokenStored = await page.evaluate(() =>
      localStorage.getItem("smart_nivas_auth_token")
    );
    expect(residentTokenStored).toBeNull();

    // Verify API-level unauthenticated rejection on protected endpoint
    const apiBaseUrl = resolveApiBaseUrl();
    const unauthMetricsResponse = await page.request.get(
      `${apiBaseUrl}/api/admin/dashboard/metrics`
    );
    expect(unauthMetricsResponse.status()).toBe(401);
  });
});
