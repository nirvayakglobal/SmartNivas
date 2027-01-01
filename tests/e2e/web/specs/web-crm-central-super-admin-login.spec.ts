import { test, expect } from "../../../fixtures/baseFixtures";
import { UnifiedPortalLoginPageObject } from "../pages/UnifiedPortalLoginPage";
import {
  authenticateSocietyAdminViaApi,
  injectWebAdminSession,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";

function resolveSuperAdminCredentials(): { phone: string; password: string } {
  return {
    phone: process.env.E2E_SUPER_ADMIN_PHONE || "9000000000",
    password: process.env.E2E_SUPER_ADMIN_PASSWORD || "E2eSuperAdmin@2026!",
  };
}

test.describe("CentralSuperAdminLoginPage (/CRM/login) — Phase 3 Full Coverage", () => {
  test("1. Route, branding, empty defaults, legacy /central/* redirects, and eye toggle", async ({
    page,
  }) => {
    const loginPage = new UnifiedPortalLoginPageObject(page);

    await loginPage.gotoRoute("/CRM/login");
    await expect(loginPage.portalHeading).toHaveText("Operations Portal");
    await expect(loginPage.identifierInput).toHaveValue("");
    await expect(loginPage.passwordInput).toHaveValue("");
    await expect(page.getByText("Powered by Nirvayak Global")).toBeVisible();
    await expect(loginPage.privacyPolicyLink).toHaveAttribute(
      "href",
      "/privacy-policy.html"
    );
    await expect(loginPage.privacyPolicyLink).toHaveAttribute("target", "_blank");

    // Eye toggle switches password input type
    await loginPage.passwordInput.fill("SuperSecret@2026");
    await expect(loginPage.passwordInput).toHaveAttribute("type", "password");
    await loginPage.passwordToggleButton.click();
    await expect(loginPage.passwordInput).toHaveAttribute("type", "text");
    await loginPage.passwordToggleButton.click();
    await expect(loginPage.passwordInput).toHaveAttribute("type", "password");

    // Legacy /central/login and /central/* redirects
    await page.goto("/central/login", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/CRM\/login/);

    await page.goto("/central/leads", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/CRM\/login/);
  });

  test.describe("2 & 3. Field-level validations and double-click prevention", () => {
    test.use({
      errorListenerOptions: {
        allowedConsoleErrorPatterns: [
          /Failed to load resource: the server responded with a status of (400|401)/i,
        ],
      },
    });

    test("2. Required checks, boundaries (min/max+1), invalid formats, special chars, and identifier trimming", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);
      await loginPage.gotoRoute("/CRM/login");

      // Native HTML5 required validation blocks empty submission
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

      await loginPage.identifierInput.fill("9000000000");
      await loginPage.submitLogin();
      const isPasswordMissing = await loginPage.passwordInput.evaluate(
        (element) => (element as HTMLInputElement).validity.valueMissing
      );
      expect(isPasswordMissing).toBe(true);
      expect(authRequestCount).toBe(0);

      // Bypass HTML5 required -> backend 400 exact validation message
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

      // Boundary (1 char, 256 chars), invalid formats, and XSS/SQLi special characters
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

      await loginPage.loginWith("9".repeat(256), "P".repeat(256));
      await loginPage.expectErrorBanner(/Invalid/i);

      let dialogTriggered = false;
      page.on("dialog", async (dialog) => {
        dialogTriggered = true;
        await dialog.dismiss();
      });
      await loginPage.loginWith("<script>alert(1)</script>", "' OR '1'='1");
      await loginPage.expectErrorBanner(/Invalid/i);
      expect(dialogTriggered).toBe(false);

      await loginPage.loginWith("invalid-email@@@", "-99999");
      await loginPage.expectErrorBanner(/Invalid/i);

      // Leading/trailing spaces on identifier are trimmed before real Super Admin login
      await page.unroute("**/api/auth/login");
      const superAdmin = resolveSuperAdminCredentials();
      let submittedPhone = "";
      await page.route("**/api/auth/login", async (route) => {
        const payload = route.request().postDataJSON() as {
          phone_number?: string;
        };
        submittedPhone = payload.phone_number || "";
        await route.continue();
      });

      await loginPage.loginWith(`  ${superAdmin.phone}  `, superAdmin.password);
      await expect(page).toHaveURL(/\/CRM\/leads/);
      expect(submittedPhone).toBe(superAdmin.phone);
    });

    test("3. Disabled loading state and double-click submission prevention", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);
      await loginPage.gotoRoute("/CRM/login");

      let requestsFired = 0;
      let releaseGate!: () => void;
      const requestGate = new Promise<void>((resolve) => {
        releaseGate = resolve;
      });

      await page.route("**/api/auth/login", async (route) => {
        requestsFired += 1;
        await requestGate;
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Invalid credentials.",
          }),
        });
      });

      await loginPage.fillCredentials("9000000000", "WrongPass@123");
      await loginPage.submitButton.dblclick();

      await expect(loginPage.submitButton).toBeDisabled();
      await expect(loginPage.submitButton).toContainText("Signing In...");
      expect(requestsFired).toBe(1);

      releaseGate();
      await loginPage.expectErrorBanner("Invalid credentials.");
      await expect(loginPage.submitButton).toBeEnabled();
      await expect(loginPage.submitButton).toContainText("Sign In");
    });
  });

  test.describe("4. Negative paths & mocked API errors (400/401/403/404/429/500 + offline)", () => {
    test.use({
      errorListenerOptions: {
        allowedServerErrorUrlPatterns: [/\/api\/auth\/login/],
        allowedConsoleErrorPatterns: [
          /Failed to load resource/i,
          /500 \(Internal Server Error\)/i,
        ],
      },
    });

    test("renders graceful error banner for 400, 401, 403, 404, 429, 500, and network failure", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);
      await loginPage.gotoRoute("/CRM/login");

      const errorCases = [
        { status: 400, message: "Bad request: invalid payload." },
        { status: 401, message: "Invalid phone number or password." },
        { status: 403, message: "Super Admin account is suspended." },
        { status: 404, message: "Account not found." },
        { status: 429, message: "Too many failed login attempts. Please try again later." },
        { status: 500, message: "Internal server error." },
      ];

      for (const errorCase of errorCases) {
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

        await loginPage.loginWith("9000000000", "AnyPass@123");
        await loginPage.expectErrorBanner(errorCase.message);
        await expect(loginPage.submitButton).toBeEnabled();
      }

      // Network failure / offline
      await page.unroute("**/api/auth/login");
      await page.route("**/api/auth/login", async (route) => {
        await route.abort("failed");
      });
      await loginPage.loginWith("9000000000", "AnyPass@123");
      await loginPage.expectErrorBanner("Network error connecting to backend API.");
      await expect(loginPage.submitButton).toBeEnabled();
    });
  });

  test("5. Session persistence across reload, sign out, unauthenticated redirects, and RBAC", async ({
    page,
  }) => {
    // Unauthenticated redirects across CRM routes
    for (const crmRoute of ["/CRM/leads", "/CRM/clients", "/CRM/plans"]) {
      await page.goto(crmRoute, { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/CRM\/login/);
    }

    // Super Admin login -> persist across reload -> sign out
    const loginPage = new UnifiedPortalLoginPageObject(page);
    const superAdmin = resolveSuperAdminCredentials();
    await loginPage.gotoRoute("/CRM/login");
    await loginPage.loginWith(superAdmin.phone, superAdmin.password);
    await expect(page).toHaveURL(/\/CRM\/leads/);

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/CRM\/leads/);

    const storedUserRole = await page.evaluate(() => {
      const raw = localStorage.getItem("smart_nivas_user_profile");
      return raw ? JSON.parse(raw).user_role : null;
    });
    expect(storedUserRole).toBe("SUPER_ADMIN");

    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(page).toHaveURL(/\/CRM\/login/);
    const tokenAfterLogout = await page.evaluate(() =>
      localStorage.getItem("smart_nivas_auth_token")
    );
    expect(tokenAfterLogout).toBeNull();

    // Society Admin cannot access /CRM/leads
    const societyAdminSession = await authenticateSocietyAdminViaApi(
      page.request
    );
    await injectWebAdminSession(page, societyAdminSession);
    await page.goto("/CRM/leads", { waitUntil: "domcontentloaded" });
    await expect(page).not.toHaveURL(/\/CRM\/leads/);

    // API-level unauthenticated check
    const apiBaseUrl = resolveApiBaseUrl();
    const unauthLeadsResponse = await page.request.get(
      `${apiBaseUrl}/api/central/leads`
    );
    expect(unauthLeadsResponse.status()).toBe(401);
  });
});
