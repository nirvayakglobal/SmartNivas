import { test, expect } from "../../../fixtures/baseFixtures";
import { UnifiedPortalLoginPageObject } from "../pages/UnifiedPortalLoginPage";

type SocietyAdminValidationCase = {
  caseName: string;
  identifier: string;
  password: string;
  bypassNativeRequired?: boolean;
  expectedNativeMissing?: "identifier" | "password";
  expectedBanner?: string;
  expectedSentIdentifier?: string;
  expectedSentPassword?: string;
};

const SOCIETY_ADMIN_VALIDATION_CASES: SocietyAdminValidationCase[] = [
  {
    caseName: "empty identifier and password blocked by HTML5 required",
    identifier: "",
    password: "",
    expectedNativeMissing: "identifier",
  },
  {
    caseName: "identifier filled, empty password blocked by HTML5 required",
    identifier: "9825000000",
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
    caseName: "min boundary (1 char)",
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
    identifier: "-9825000000",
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
    identifier: "🔑9825000000",
    password: "Pass🔑123",
    expectedBanner: "Invalid phone number or password.",
  },
  {
    caseName: "whitespace trimmed on identifier while preserved on password",
    identifier: "   9825000000   ",
    password: "  Admin@Shilp2026!  ",
    expectedBanner: "Invalid phone number or password.",
    expectedSentIdentifier: "9825000000",
    expectedSentPassword: "  Admin@Shilp2026!  ",
  },
];

const SOCIETY_ADMIN_HTTP_ERROR_CASES = [
  { status: 400, message: "A valid JSON request body is required." },
  { status: 401, message: "Invalid phone number or password." },
  { status: 403, message: "Society Admin account is deactivated." },
  { status: 404, message: "Account not found." },
  {
    status: 429,
    message: "Too many failed login attempts. Please try again in 15 minutes.",
  },
  { status: 500, message: "Internal server error during authentication." },
] as const;

const PROTECTED_SOCIETY_ADMIN_ROUTES = [
  "/Society/Admin/dashboard",
  "/Society/Admin/residents",
  "/Society/Admin/gates",
  "/Society/Admin/visitor-logs",
  "/Society/Admin/billing",
  "/Society/Admin/accounts-payable",
  "/Society/Admin/reports",
  "/Society/Admin/helpdesk",
  "/Society/Admin/staff",
  "/Society/Admin/notices",
  "/Society/Admin/ads",
  "/Society/Admin/committee",
] as const;

const LEGACY_AND_ALIAS_ADMIN_ROUTES = [
  "/login",
  "/admin/login",
  "/admin/dashboard",
] as const;

const BLOCKED_MOBILE_ONLY_ROLES = [
  { user_role: "RESIDENT", is_admin_role: false },
  { user_role: "GUARD", is_admin_role: false },
] as const;

test.describe("W-04: Society Admin Login (SocietyAdminLoginPage)", () => {
  test.describe("Parameterized Field-Level Validations", () => {
    test.use({
      errorListenerOptions: {
        allowedConsoleErrorPatterns: [
          /Failed to load resource: the server responded with a status of (400|401)/i,
        ],
      },
    });

    for (const validationCase of SOCIETY_ADMIN_VALIDATION_CASES) {
      test(`validates Society Admin login input: ${validationCase.caseName}`, async ({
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

        await loginPage.gotoRoute("/Society/Admin/login");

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

  test.describe("UI States, Branding, Password Toggle & Double-Click Guard", () => {
    test("renders Society Admin Portal branding, hidden subtitle, footer, and Privacy Policy link", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);
      await loginPage.gotoRoute("/Society/Admin/login");

      await expect(loginPage.portalHeading).toHaveText("Society Admin Portal");
      await expect(loginPage.portalSubtitle).toBeHidden();
      await expect(loginPage.errorBanner).toBeHidden();
      await expect(page.getByText("Powered by Nirvayak Global")).toBeVisible();
      await expect(loginPage.privacyPolicyLink).toHaveAttribute(
        "href",
        "/privacy-policy.html"
      );
      await expect(loginPage.privacyPolicyLink).toHaveAttribute(
        "target",
        "_blank"
      );
      await expect(loginPage.privacyPolicyLink).toHaveAttribute(
        "rel",
        "noopener noreferrer"
      );
    });

    test("toggles password visibility between password and text", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);
      await loginPage.gotoRoute("/Society/Admin/login");
      await loginPage.passwordInput.fill("Admin@Shilp2026!");

      await expect(loginPage.passwordInput).toHaveAttribute("type", "password");
      await loginPage.passwordToggleButton.click();
      await expect(loginPage.passwordInput).toHaveAttribute("type", "text");
      await loginPage.passwordToggleButton.click();
      await expect(loginPage.passwordInput).toHaveAttribute("type", "password");
    });

    test("disables submit button during authentication and prevents duplicate requests on double-click", async ({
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

      await loginPage.gotoRoute("/Society/Admin/login");
      await loginPage.fillCredentials("9825000000", "WrongPass@123");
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

  test.describe("Session Persistence, Role Routing & Sign Out", () => {
    test("SOCIETY_ADMIN login persists token, user & society profile, survives reload, and clears on Sign Out", async ({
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
              access_token: "society-admin-jwt-token",
              user: {
                user_id: 101,
                full_name: "Shilp Society Admin",
                user_role: "SOCIETY_ADMIN",
                is_admin_role: true,
              },
              society: {
                society_id: 1,
                society_name: "Shilp Residency",
              },
            },
          }),
        });
      });

      await page.route("**/api/society/**", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: {} }),
        });
      });

      await loginPage.gotoRoute("/Society/Admin/login");
      await loginPage.loginWith("9825000000", "Admin@Shilp2026!");
      await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);

      expect(
        await page.evaluate(() => localStorage.getItem("smart_nivas_auth_token"))
      ).toBe("society-admin-jwt-token");
      expect(
        await page.evaluate(() =>
          localStorage.getItem("smart_nivas_user_profile")
        )
      ).toContain("SOCIETY_ADMIN");
      expect(
        await page.evaluate(() =>
          localStorage.getItem("smart_nivas_society_profile")
        )
      ).toContain("Shilp Residency");

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);

      await page.getByTestId("portal-signout-btn").click();
      await expect(page).toHaveURL(/\/Society\/Admin\/login/);
      expect(
        await page.evaluate(() => localStorage.getItem("smart_nivas_auth_token"))
      ).toBeNull();
      expect(
        await page.evaluate(() =>
          localStorage.getItem("smart_nivas_user_profile")
        )
      ).toBeNull();
      expect(
        await page.evaluate(() =>
          localStorage.getItem("smart_nivas_society_profile")
        )
      ).toBeNull();
    });

    test("committee member with scoped web_permissions redirects to first permitted route", async ({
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
              access_token: "committee-member-jwt-token",
              user: {
                user_id: 202,
                full_name: "Society Treasurer",
                user_role: "RESIDENT",
                is_admin_role: false,
                is_committee_member: true,
                web_permissions: ["billing"],
              },
            },
          }),
        });
      });

      await page.route("**/api/society/**", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: {} }),
        });
      });

      await loginPage.gotoRoute("/Society/Admin/login");
      await loginPage.loginWith("9825100002", "Treasurer@2026!");
      await expect(page).toHaveURL(/\/Society\/Admin\/billing/);
    });

    test("SUPER_ADMIN logging in on Society Admin login redirects to /CRM/leads", async ({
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

      await page.route("**/api/central/**", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: [] }),
        });
      });

      await loginPage.gotoRoute("/Society/Admin/login");
      await loginPage.loginWith("9000000000", "SuperAdmin@2026!");
      await expect(page).toHaveURL(/\/CRM\/leads/);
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

    for (const scenario of SOCIETY_ADMIN_HTTP_ERROR_CASES) {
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

        await loginPage.gotoRoute("/Society/Admin/login");
        await loginPage.loginWith("9825000000", "AnyPass@123");
        await loginPage.expectErrorBanner(scenario.message);
        await expect(loginPage.submitButton).toBeEnabled();
      });
    }

    test("shows fallback error when HTTP 200 lacks access_token", async ({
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

      await loginPage.gotoRoute("/Society/Admin/login");
      await loginPage.loginWith("9825000000", "AnyPass@123");
      await loginPage.expectErrorBanner("Invalid credentials.");
    });

    test("handles offline / network abort failure gracefully", async ({
      page,
    }) => {
      const loginPage = new UnifiedPortalLoginPageObject(page);

      await page.route("**/api/auth/login", async (route) => {
        await route.abort("failed");
      });

      await loginPage.gotoRoute("/Society/Admin/login");
      await loginPage.loginWith("9825000000", "AnyPass@123");
      await loginPage.expectErrorBanner(
        "Network error connecting to backend API."
      );
      await expect(loginPage.submitButton).toBeEnabled();
    });
  });

  test.describe("Auth, Legacy Redirects & RBAC Restrictions", () => {
    for (const adminRoute of PROTECTED_SOCIETY_ADMIN_ROUTES) {
      test(`unauthenticated access to ${adminRoute} redirects to /Society/Admin/login`, async ({
        page,
      }) => {
        await page.addInitScript(() => {
          localStorage.clear();
          sessionStorage.clear();
        });

        await page.goto(adminRoute, { waitUntil: "domcontentloaded" });
        await expect(page).toHaveURL(/\/Society\/Admin\/login/);
      });
    }

    for (const legacyRoute of LEGACY_AND_ALIAS_ADMIN_ROUTES) {
      test(`legacy/alias route ${legacyRoute} redirects to /Society/Admin/login`, async ({
        page,
      }) => {
        await page.addInitScript(() => {
          localStorage.clear();
          sessionStorage.clear();
        });

        await page.goto(legacyRoute, { waitUntil: "domcontentloaded" });
        await expect(page).toHaveURL(/\/Society\/Admin\/login/);
      });
    }

    for (const roleCase of BLOCKED_MOBILE_ONLY_ROLES) {
      test(`blocks mobile-only role (${roleCase.user_role}) at login submit without storing token`, async ({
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
                access_token: "mobile-only-jwt-token",
                user: {
                  user_id: 55,
                  full_name: "Mobile Only User",
                  user_role: roleCase.user_role,
                  is_admin_role: roleCase.is_admin_role,
                },
              },
            }),
          });
        });

        await loginPage.gotoRoute("/Society/Admin/login");
        await loginPage.loginWith("9825100099", "Member@2026!");
        await loginPage.expectErrorBanner(
          "Your account does not have Society Admin Portal access. Please use the Smart Nivas Mobile App."
        );
        expect(
          await page.evaluate(() =>
            localStorage.getItem("smart_nivas_auth_token")
          )
        ).toBeNull();
      });

      test(`blocks mobile-only role (${roleCase.user_role}) from accessing /Society/Admin/dashboard directly`, async ({
        page,
      }) => {
        await page.addInitScript((userRoleInfo) => {
          localStorage.setItem("smart_nivas_auth_token", "mobile-only-token");
          localStorage.setItem(
            "smart_nivas_user_profile",
            JSON.stringify({
              user_id: 55,
              full_name: "Mobile Only User",
              user_role: userRoleInfo.user_role,
              is_admin_role: userRoleInfo.is_admin_role,
            })
          );
        }, roleCase);

        await page.goto("/Society/Admin/dashboard", {
          waitUntil: "domcontentloaded",
        });
        await expect(page).toHaveURL(/\/Society\/Admin\/login/);
      });
    }
  });
});
