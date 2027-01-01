import { test, expect } from "../../../fixtures/baseFixtures";
import { UnifiedPortalLoginPageObject } from "../pages/UnifiedPortalLoginPage";

type LoginFieldValidationCase = {
  caseName: string;
  identifier: string;
  password: string;
  bypassNativeRequired?: boolean;
  expectedNativeMissing?: "identifier" | "password";
  expectedBanner?: string;
  expectedSentIdentifier?: string;
  expectedSentPassword?: string;
};

const LOGIN_VALIDATION_CASES: LoginFieldValidationCase[] = [
  {
    caseName: "empty identifier and password blocked by HTML5 required",
    identifier: "",
    password: "",
    expectedNativeMissing: "identifier",
  },
  {
    caseName: "identifier filled, empty password blocked by HTML5 required",
    identifier: "9825100001",
    password: "",
    expectedNativeMissing: "password",
  },
  {
    caseName: "empty payload with native required bypassed returns backend 400",
    identifier: "",
    password: "",
    bypassNativeRequired: true,
    expectedBanner: "Both 'phone_number' and 'password' are required.",
  },
  {
    caseName: "min boundary (1 char identifier & password)",
    identifier: "a",
    password: "b",
    expectedBanner: "Invalid phone number or password.",
  },
  {
    caseName: "max boundary (255 chars)",
    identifier: "9".repeat(255),
    password: "P".repeat(255),
    expectedBanner: "Invalid phone number or password.",
  },
  {
    caseName: "max+1 boundary (256 chars)",
    identifier: "9".repeat(256),
    password: "P".repeat(256),
    expectedBanner: "Invalid phone number or password.",
  },
  {
    caseName: "invalid email-like format",
    identifier: "not-an-email@@@",
    password: "Password@123",
    expectedBanner: "Invalid phone number or password.",
  },
  {
    caseName: "negative number identifier & zero password",
    identifier: "-9876543210",
    password: "0",
    expectedBanner: "Invalid phone number or password.",
  },
  {
    caseName: "XSS & SQL injection special characters",
    identifier: "<script>alert(1)</script>",
    password: "' OR '1'='1",
    expectedBanner: "Invalid phone number or password.",
  },
  {
    caseName: "emoji characters in identifier and password",
    identifier: "🔑9825100001",
    password: "Pass🔑123",
    expectedBanner: "Invalid phone number or password.",
  },
  {
    caseName: "whitespace trimmed on identifier while preserved on password",
    identifier: "   9825100001   ",
    password: "  Member@Pass2026!  ",
    expectedBanner: "Invalid phone number or password.",
    expectedSentIdentifier: "9825100001",
    expectedSentPassword: "  Member@Pass2026!  ",
  },
];

const PORTAL_VARIANT_CASES = [
  {
    route: "/member/login",
    expectedTitle: "Resident Member Portal",
    expectedSubtitle: "Housing Society Resident Access",
  },
  {
    route: "/resident/login",
    expectedTitle: "Resident Member Portal",
    expectedSubtitle: "Housing Society Resident Access",
  },
  {
    route: "/guard/login",
    expectedTitle: "Security Guard Portal",
    expectedSubtitle: "Gate & Visitor Check-In Access",
  },
] as const;

const PERMISSION_REDIRECT_CASES = [
  { permissionKey: "dashboard", expectedPath: "/Society/Admin/dashboard" },
  { permissionKey: "residents", expectedPath: "/Society/Admin/residents" },
  { permissionKey: "gates", expectedPath: "/Society/Admin/gates" },
  { permissionKey: "visitor_logs", expectedPath: "/Society/Admin/visitor-logs" },
  { permissionKey: "billing", expectedPath: "/Society/Admin/billing" },
  { permissionKey: "accounts_payable", expectedPath: "/Society/Admin/accounts-payable" },
  { permissionKey: "reports", expectedPath: "/Society/Admin/reports" },
  { permissionKey: "helpdesk", expectedPath: "/Society/Admin/helpdesk" },
  { permissionKey: "staff", expectedPath: "/Society/Admin/staff" },
  { permissionKey: "notices", expectedPath: "/Society/Admin/notices" },
  { permissionKey: "advertisements", expectedPath: "/Society/Admin/ads" },
  { permissionKey: "committee_roles", expectedPath: "/Society/Admin/committee-roles" },
] as const;

const LOGIN_HTTP_ERROR_CASES = [
  { status: 400, message: "A valid JSON request body is required." },
  { status: 401, message: "Invalid phone number or password." },
  { status: 403, message: "This user account has been deactivated." },
  { status: 404, message: "Invalid society unique code specified." },
  {
    status: 429,
    message: "Too many failed login attempts. Please try again in 15 minutes.",
  },
  { status: 500, message: "Internal server error during authentication." },
] as const;

test.describe("W-02: Unified Portal Login (UnifiedPortalLoginPage)", () => {
  test.describe("Parameterized Field-Level Validations", () => {
    test.use({
      errorListenerOptions: {
        allowedConsoleErrorPatterns: [
          /Failed to load resource: the server responded with a status of (400|401)/i,
        ],
      },
    });

    for (const validationCase of LOGIN_VALIDATION_CASES) {
      test(`validates login input: ${validationCase.caseName}`, async ({
        page,
      }) => {
        const loginPage = new UnifiedPortalLoginPageObject(page);
        let loginRequestCount = 0;
        let capturedPayload: { phone_number?: string; password?: string } = {};
        let dialogTriggered = false;

        page.on("dialog", async (dialog) => {
          dialogTriggered = true;
          await dialog.dismiss();
        });

        await page.route("**/api/auth/login", async (route) => {
          loginRequestCount += 1;
          capturedPayload = route.request().postDataJSON() as {
            phone_number?: string;
            password?: string;
          };
          if (!capturedPayload?.phone_number || !capturedPayload?.password) {
            await route.fulfill({
              status: 400,
              contentType: "application/json",
              body: JSON.stringify({
                success: false,
                error_code: "MISSING_REQUIRED_FIELDS",
                message: "Both 'phone_number' and 'password' are required.",
              }),
            });
            return;
          }
          await route.fulfill({
            status: 401,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              error_code: "AUTHENTICATION_FAILED",
              message: "Invalid phone number or password.",
            }),
          });
        });

        await loginPage.gotoRoute("/member/login");

        if (validationCase.bypassNativeRequired) {
          await page.evaluate(() => {
            const formElement = document.querySelector("form");
            if (formElement) {
              formElement.setAttribute("novalidate", "true");
            }
            document
              .querySelectorAll("input[required]")
              .forEach((inputElement) =>
                inputElement.removeAttribute("required")
              );
          });
        }

        await loginPage.fillCredentials(
          validationCase.identifier,
          validationCase.password
        );
        await loginPage.submitLogin();

        if (validationCase.expectedNativeMissing === "identifier") {
          const isMissing = await loginPage.identifierInput.evaluate(
            (el: HTMLInputElement) => el.validity.valueMissing
          );
          expect(isMissing).toBe(true);
          expect(loginRequestCount).toBe(0);
        } else if (validationCase.expectedNativeMissing === "password") {
          const isMissing = await loginPage.passwordInput.evaluate(
            (el: HTMLInputElement) => el.validity.valueMissing
          );
          expect(isMissing).toBe(true);
          expect(loginRequestCount).toBe(0);
        } else if (validationCase.expectedBanner) {
          await loginPage.expectErrorBanner(validationCase.expectedBanner);
          expect(loginRequestCount).toBe(1);
          if (validationCase.expectedSentIdentifier !== undefined) {
            expect(capturedPayload.phone_number).toBe(
              validationCase.expectedSentIdentifier
            );
          }
          if (validationCase.expectedSentPassword !== undefined) {
            expect(capturedPayload.password).toBe(
              validationCase.expectedSentPassword
            );
          }
        }

        expect(dialogTriggered).toBe(false);
      });
    }
  });

  test.describe("Portal Variants, Password Toggle, Privacy Link & Double-Click Guard", () => {
    for (const variant of PORTAL_VARIANT_CASES) {
      test(`renders portal variant ${variant.route} with title "${variant.expectedTitle}"`, async ({
        page,
      }) => {
        const loginPage = new UnifiedPortalLoginPageObject(page);
        await loginPage.gotoRoute(variant.route);
        await expect(loginPage.portalHeading).toHaveText(variant.expectedTitle);
        await expect(loginPage.portalSubtitle).toHaveText(
          variant.expectedSubtitle
        );
        await expect(loginPage.privacyPolicyLink).toHaveAttribute(
          "href",
          "/privacy-policy.html"
        );
        await expect(loginPage.privacyPolicyLink).toHaveAttribute(
          "target",
          "_blank"
        );
      });
    }

    test("toggles password visibility between masked and plaintext", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);
      await loginPage.gotoRoute("/guard/login");
      await loginPage.passwordInput.fill("Guard@Gate2026!");

      await expect(loginPage.passwordInput).toHaveAttribute("type", "password");
      await loginPage.passwordToggleButton.click();
      await expect(loginPage.passwordInput).toHaveAttribute("type", "text");
      await loginPage.passwordToggleButton.click();
      await expect(loginPage.passwordInput).toHaveAttribute("type", "password");
    });

    test("disables submit button while authenticating and prevents double-click duplicate requests", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);
      let requestsSent = 0;
      let releaseAuthRequest!: () => void;
      const authGate = new Promise<void>((resolve) => {
        releaseAuthRequest = resolve;
      });

      await page.route("**/api/auth/login", async (route) => {
        requestsSent += 1;
        await authGate;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Invalid credentials.",
          }),
        });
      });

      await loginPage.gotoRoute("/member/login");
      await loginPage.fillCredentials("9800000001", "WrongPass@123");
      await loginPage.submitButton.dblclick();

      await expect(loginPage.submitButton).toBeDisabled();
      await expect(loginPage.submitButton).toContainText("Signing In...");
      expect(requestsSent).toBe(1);

      releaseAuthRequest();
      await loginPage.expectErrorBanner("Invalid credentials.");
      await expect(loginPage.submitButton).toBeEnabled();
      await expect(loginPage.submitButton).toContainText("Sign In");
    });
  });

  test.describe("Role-Based Redirection & Storage Persistence", () => {
    for (const permCase of PERMISSION_REDIRECT_CASES) {
      test(`committee member with web_permissions ["${permCase.permissionKey}"] redirects to ${permCase.expectedPath}`, async ({
        page,
      }) => {
        const loginPage = new UnifiedPortalLoginPageObject(page);

        await page.route("**/api/auth/login", async (route) => {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              data: {
                access_token: `token-${permCase.permissionKey}`,
                user: {
                  user_id: 42,
                  full_name: "Committee Member",
                  user_role: "RESIDENT",
                  is_admin_role: false,
                  web_permissions: [permCase.permissionKey],
                },
                society: {
                  society_id: 1,
                  society_name: "Shilp Serenity",
                },
              },
            }),
          });
        });

        await loginPage.gotoRoute("/member/login");
        await loginPage.loginWith("9825100042", "Committee@123");
        await expect(page).toHaveURL(new RegExp(permCase.expectedPath));
      });
    }

    test("persists auth token, user, and society in localStorage and survives reload", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);

      await page.route("**/api/auth/login", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              access_token: "committee-jwt-token",
              user: {
                user_id: 42,
                full_name: "Committee Secretary",
                user_role: "RESIDENT",
                is_admin_role: false,
                web_permissions: ["helpdesk", "notices"],
              },
              society: {
                society_id: 1,
                society_name: "Shilp Serenity",
              },
            },
          }),
        });
      });

      await loginPage.gotoRoute("/member/login");
      await loginPage.loginWith("9825100042", "Committee@123");
      await expect(page).toHaveURL(/\/Society\/Admin\/helpdesk/);

      expect(
        await page.evaluate(() => localStorage.getItem("smart_nivas_auth_token"))
      ).toBe("committee-jwt-token");
      expect(
        await page.evaluate(() =>
          localStorage.getItem("smart_nivas_user_profile")
        )
      ).toContain("Committee Secretary");
      expect(
        await page.evaluate(() =>
          localStorage.getItem("smart_nivas_society_profile")
        )
      ).toContain("Shilp Serenity");

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/Society\/Admin\/helpdesk/);
    });

    test("SUPER_ADMIN redirects to /CRM/leads and omits society profile when absent", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);

      await page.route("**/api/auth/login", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              access_token: "super-admin-jwt-token",
              user: {
                user_id: 1,
                full_name: "Niravayak Super Admin",
                user_role: "SUPER_ADMIN",
                is_admin_role: true,
              },
            },
          }),
        });
      });

      await loginPage.gotoRoute("/member/login");
      await loginPage.loginWith("9000000000", "SuperAdmin@123");
      await expect(page).toHaveURL(/\/CRM\/leads/);

      expect(
        await page.evaluate(() =>
          localStorage.getItem("smart_nivas_society_profile")
        )
      ).toBeNull();
    });

    test("SOCIETY_ADMIN with undefined web_permissions redirects to default /Society/Admin/dashboard", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);

      await page.route("**/api/auth/login", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              access_token: "society-admin-token",
              user: {
                user_id: 10,
                full_name: "Society Admin",
                user_role: "SOCIETY_ADMIN",
              },
            },
          }),
        });
      });

      await loginPage.gotoRoute("/member/login");
      await loginPage.loginWith("9825100010", "Admin@123");
      await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);
    });
  });

  test.describe("Negative Paths & HTTP Error Handling", () => {
    test.use({
      errorListenerOptions: {
        allowedServerErrorUrlPatterns: [/\/api\/auth\/login/],
        allowedConsoleErrorPatterns: [
          /Failed to load resource/i,
          /500 \(Internal Server Error\)/i,
        ],
      },
    });

    for (const scenario of LOGIN_HTTP_ERROR_CASES) {
      test(`handles HTTP ${scenario.status} response from /api/auth/login`, async ({
        page,
      }) => {
        const loginPage = new UnifiedPortalLoginPageObject(page);

        await page.route("**/api/auth/login", async (route) => {
          await route.fulfill({
            status: scenario.status,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: scenario.message,
            }),
          });
        });

        await loginPage.gotoRoute("/member/login");
        await loginPage.loginWith("9825100001", "AnyPass@123");
        await loginPage.expectErrorBanner(scenario.message);
        await expect(loginPage.submitButton).toBeEnabled();
      });
    }

    test("shows fallback message when HTTP 200 lacks access_token", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);

      await page.route("**/api/auth/login", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: {} }),
        });
      });

      await loginPage.gotoRoute("/member/login");
      await loginPage.loginWith("9825100001", "AnyPass@123");
      await loginPage.expectErrorBanner("Invalid credentials.");
    });

    test("handles offline / network abort failure gracefully", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);

      await page.route("**/api/auth/login", async (route) => {
        await route.abort("failed");
      });

      await loginPage.gotoRoute("/member/login");
      await loginPage.loginWith("9825100001", "AnyPass@123");
      await loginPage.expectErrorBanner(
        "Network error connecting to backend API."
      );
      await expect(loginPage.submitButton).toBeEnabled();
    });
  });

  test.describe("Auth & RBAC Restrictions", () => {
    test("redirects unauthenticated users from protected Society Admin & CRM routes", async ({
      page,
    }) => {
      await page.addInitScript(() => {
        localStorage.clear();
        sessionStorage.clear();
      });

      await page.goto("/Society/Admin/dashboard", {
        waitUntil: "domcontentloaded",
      });
      await expect(page).toHaveURL(/\/Society\/Admin\/login/);

      await page.goto("/CRM/leads", { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/CRM\/login/);
    });

    test("blocks resident without admin role or web_permissions from Society Admin Portal", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);
      await loginPage.gotoRoute("/member/login");

      await page.route("**/api/auth/login", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              access_token: "resident-only-token",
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

      await loginPage.loginWith("9825100001", "Member@Pass2026!");
      await loginPage.expectErrorBanner(
        "Your account does not have Society Admin Portal access. Please use the Smart Nivas Mobile App."
      );

      const tokenAfterBlock = await page.evaluate(() =>
        localStorage.getItem("smart_nivas_auth_token")
      );
      expect(tokenAfterBlock).toBeNull();
    });
  });
});
