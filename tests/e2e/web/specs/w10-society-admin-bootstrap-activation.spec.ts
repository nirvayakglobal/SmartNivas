import { test, expect } from "../../../fixtures/baseFixtures";
import { SocietyAdminBootstrapActivationPageObject } from "../pages/SocietyAdminBootstrapActivationPage";

type BootstrapValidationCase = {
  caseName: string;
  token: string;
  fullName: string;
  password: string;
  confirmPassword: string;
  bypassNativeRequired?: boolean;
  expectedNativeMissing?: "token" | "password" | "confirmPassword";
  expectedClientBanner?: string;
  mockBackendStatus?: number;
  mockBackendMessage?: string;
  expectedSentFullName?: string | null;
};

const BOOTSTRAP_VALIDATION_CASES: BootstrapValidationCase[] = [
  {
    caseName: "empty token blocked by HTML5 required",
    token: "",
    fullName: "Ketanbhai Shah",
    password: "Password@123",
    confirmPassword: "Password@123",
    expectedNativeMissing: "token",
  },
  {
    caseName: "token filled, empty password blocked by HTML5 required",
    token: "BOOT-VALID-001",
    fullName: "Ketanbhai Shah",
    password: "",
    confirmPassword: "",
    expectedNativeMissing: "password",
  },
  {
    caseName: "token and password filled, empty confirm password blocked by HTML5 required",
    token: "BOOT-VALID-001",
    fullName: "",
    password: "Password@123",
    confirmPassword: "",
    expectedNativeMissing: "confirmPassword",
  },
  {
    caseName: "empty token and password with native required bypassed triggers backend 400",
    token: "",
    fullName: "",
    password: "",
    confirmPassword: "",
    bypassNativeRequired: true,
    mockBackendStatus: 400,
    mockBackendMessage:
      "Both 'token' and 'new_password' are required for account activation.",
  },
  {
    caseName: "mismatched password and confirm password shows client error without API call",
    token: "BOOT-VALID-001",
    fullName: "Ketanbhai Shah",
    password: "Password@123",
    confirmPassword: "Password@456",
    expectedClientBanner: "Passwords do not match.",
  },
  {
    caseName: "password min-1 boundary (7 chars) shows client error without API call",
    token: "BOOT-VALID-001",
    fullName: "Ketanbhai Shah",
    password: "Pass@12",
    confirmPassword: "Pass@12",
    expectedClientBanner: "Password must be at least 8 characters.",
  },
  {
    caseName: "password 8 spaces passes client length check and triggers backend 400",
    token: "BOOT-VALID-001",
    fullName: "Ketanbhai Shah",
    password: "        ",
    confirmPassword: "        ",
    mockBackendStatus: 400,
    mockBackendMessage: "Password must be at least 8 characters in length.",
  },
  {
    caseName: "password min exact boundary (8 chars) submits to API",
    token: "BOOT-VALID-001",
    fullName: "Ketanbhai Shah",
    password: "Pass@123",
    confirmPassword: "Pass@123",
    mockBackendStatus: 400,
    mockBackendMessage: "Invalid or expired bootstrap activation token.",
    expectedSentFullName: "Ketanbhai Shah",
  },
  {
    caseName: "empty full_name sends null in POST payload",
    token: "BOOT-VALID-001",
    fullName: "",
    password: "Password@123",
    confirmPassword: "Password@123",
    mockBackendStatus: 400,
    mockBackendMessage: "Invalid or expired bootstrap activation token.",
    expectedSentFullName: null,
  },
  {
    caseName: "full_name max+1 boundary (256 chars) with special characters and XSS payload",
    token: "BOOT-VALID-001",
    fullName: `<script>alert(1)</script>${"A".repeat(231)}`,
    password: "Password@123",
    confirmPassword: "Password@123",
    mockBackendStatus: 400,
    mockBackendMessage: "Invalid or expired bootstrap activation token.",
    expectedSentFullName: `<script>alert(1)</script>${"A".repeat(231)}`,
  },
  {
    caseName: "full_name with leading/trailing spaces and unicode emoji",
    token: "BOOT-VALID-001",
    fullName: "  Ketanbhai Shah 🏢  ",
    password: "Password@123",
    confirmPassword: "Password@123",
    mockBackendStatus: 400,
    mockBackendMessage: "Invalid or expired bootstrap activation token.",
    expectedSentFullName: "  Ketanbhai Shah 🏢  ",
  },
];

const ACTIVATION_HTTP_ERROR_CASES = [
  { status: 400, message: "Invalid or expired bootstrap activation token." },
  { status: 401, message: "Unauthorized activation attempt." },
  { status: 403, message: "Society account is suspended." },
  { status: 404, message: "Bootstrap token record not found." },
  { status: 500, message: "Internal server error during activation." },
] as const;

test.describe("W-10: Society Admin Bootstrap Activation (/Society/Admin/activate)", () => {
  test.describe("Rendering, URL Query & Context Hydration", () => {
    test("renders default UI without ?token= query param and keeps token input editable", async ({
      page,
    }) => {
      let contextRequestCount = 0;
      await page.route("**/api/auth/activate-society-admin/context*", async (route) => {
        contextRequestCount += 1;
        await route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto();

      await expect(activationPage.pageHeading).toHaveText("Activate Society Admin");
      await expect(activationPage.tokenInput).toBeEnabled();
      await expect(activationPage.tokenInput).toHaveValue("");
      await expect(activationPage.tokenAutofillBadge).toBeHidden();
      await expect(activationPage.mobileInput).toBeDisabled();
      await expect(activationPage.mobileInput).toHaveValue("Loading...");
      await expect(activationPage.contextCard).toBeHidden();
      await expect(activationPage.errorBanner).toBeHidden();
      await expect(activationPage.submitButton).toContainText("Complete Setup & Sign In");
      expect(contextRequestCount).toBe(0);
    });

    test("pre-fills and locks token input when ?token= is provided in URL", async ({
      page,
    }) => {
      await page.route("**/api/auth/activate-society-admin/context*", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              full_name: "Ketanbhai Shah",
              phone_number: "9825000000",
              society: {
                society_legal_name: "Shilp Residency CHS",
                society_unique_code: "SN-SHILP-01",
                area_name: "Bodakdev",
                city_name: "Ahmedabad",
                pin_code: "380054",
                rwa_contact_wing_name: "A",
                rwa_contact_flat_number: "101",
              },
            },
          }),
        });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto("BOOT-TOKEN-XYZ");

      await expect(activationPage.tokenInput).toBeDisabled();
      await expect(activationPage.tokenInput).toHaveValue("BOOT-TOKEN-XYZ");
      await expect(activationPage.tokenAutofillBadge).toBeVisible();
      await expect(activationPage.mobileInput).toHaveValue("9825000000");
      await expect(activationPage.fullNameInput).toHaveValue("Ketanbhai Shah");
      await expect(activationPage.contextCard).toBeVisible();
      await expect(activationPage.contextSocietyName).toHaveText("Shilp Residency CHS");
      await expect(activationPage.contextSocietyCode).toContainText(
        "Code: SN-SHILP-01 • Bodakdev, Ahmedabad, 380054"
      );
      await expect(activationPage.contextFlatSync).toContainText("Flat to sync: A-101");
    });

    test("does not call context endpoint for whitespace-only ?token=", async ({
      page,
    }) => {
      let contextRequestCount = 0;
      await page.route("**/api/auth/activate-society-admin/context*", async (route) => {
        contextRequestCount += 1;
        await route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto("%20%20%20");

      await expect(activationPage.tokenAutofillBadge).toBeVisible();
      await expect(activationPage.contextCard).toBeHidden();
      expect(contextRequestCount).toBe(0);
    });

    test("renders flat sync without wing prefix when rwa_contact_wing_name is absent", async ({
      page,
    }) => {
      await page.route("**/api/auth/activate-society-admin/context*", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              full_name: null,
              phone_number: null,
              society: {
                society_legal_name: "Greenwood Enclave",
                society_unique_code: "SN-GREEN-02",
                rwa_contact_phone_number: "9898011223",
                rwa_contact_wing_name: "",
                rwa_contact_flat_number: "402",
              },
            },
          }),
        });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto("BOOT-NO-WING");

      await expect(activationPage.mobileInput).toHaveValue("9898011223");
      await expect(activationPage.contextSocietyCode).toHaveText("Code: SN-GREEN-02");
      await expect(activationPage.contextFlatSync).toContainText("Flat to sync: 402");
    });

    test("hides flat sync row when rwa_contact_flat_number is absent", async ({
      page,
    }) => {
      await page.route("**/api/auth/activate-society-admin/context*", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              full_name: "Meera Patel",
              phone_number: "9811122233",
              society: {
                society_legal_name: "Saffron Towers",
                society_unique_code: "SN-SAF-03",
                rwa_contact_flat_number: null,
              },
            },
          }),
        });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto("BOOT-NO-FLAT");

      await expect(activationPage.contextCard).toBeVisible();
      await expect(activationPage.contextFlatSync).toBeHidden();
    });

    test("fetches context dynamically when token is typed manually", async ({
      page,
    }) => {
      let requestedUrl = "";
      await page.route("**/api/auth/activate-society-admin/context*", async (route) => {
        requestedUrl = route.request().url();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              full_name: "Ramesh Desai",
              phone_number: "9700011223",
              society: {
                society_legal_name: "Manual Entry CHS",
                society_unique_code: "SN-MAN-09",
              },
            },
          }),
        });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto();
      await activationPage.tokenInput.fill("  MANUAL-TOK-99  ");

      await expect(activationPage.contextCard).toBeVisible();
      await expect(activationPage.contextSocietyName).toHaveText("Manual Entry CHS");
      expect(requestedUrl).toContain("token=MANUAL-TOK-99");
    });

    test("preserves user-typed full name instead of overwriting with context full_name", async ({
      page,
    }) => {
      await page.route("**/api/auth/activate-society-admin/context*", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 150));
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              full_name: "Server Provided Name",
              phone_number: "9825000000",
              society: {
                society_legal_name: "Shilp Residency CHS",
                society_unique_code: "SN-SHILP-01",
              },
            },
          }),
        });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto("BOOT-RACE-1");
      await activationPage.fullNameInput.fill("Custom Typed Admin");

      await expect(activationPage.contextCard).toBeVisible();
      await expect(activationPage.fullNameInput).toHaveValue("Custom Typed Admin");
    });
  });

  test.describe("Parameterized Field Validations", () => {
    for (const testCase of BOOTSTRAP_VALIDATION_CASES) {
      test(testCase.caseName, async ({ page }) => {
        let postRequestCount = 0;
        let capturedPayload: Record<string, unknown> = {};

        await page.route("**/api/auth/activate-society-admin/context*", async (route) => {
          await route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({ success: false, message: "Not found" }),
          });
        });

        await page.route("**/api/auth/activate-society-admin", async (route) => {
          postRequestCount += 1;
          capturedPayload = route.request().postDataJSON() as Record<string, unknown>;
          await route.fulfill({
            status: testCase.mockBackendStatus ?? 400,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: testCase.mockBackendMessage ?? "Activation failed.",
            }),
          });
        });

        const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
        await activationPage.goto();

        if (testCase.bypassNativeRequired) {
          await activationPage.activationForm.evaluate((formElement) => {
            (formElement as HTMLFormElement).noValidate = true;
          });
        }

        await activationPage.fillActivationForm({
          token: testCase.token,
          fullName: testCase.fullName,
          password: testCase.password,
          confirmPassword: testCase.confirmPassword,
        });
        await activationPage.submit();

        if (testCase.expectedNativeMissing) {
          const targetLocator =
            testCase.expectedNativeMissing === "token"
              ? activationPage.tokenInput
              : testCase.expectedNativeMissing === "password"
                ? activationPage.passwordInput
                : activationPage.confirmPasswordInput;
          const isValueMissing = await targetLocator.evaluate(
            (inputElement) => (inputElement as HTMLInputElement).validity.valueMissing
          );
          expect(isValueMissing).toBe(true);
          expect(postRequestCount).toBe(0);
          return;
        }

        if (testCase.expectedClientBanner) {
          await activationPage.expectErrorBanner(testCase.expectedClientBanner);
          expect(postRequestCount).toBe(0);
          return;
        }

        if (testCase.mockBackendMessage) {
          await activationPage.expectErrorBanner(testCase.mockBackendMessage);
          expect(postRequestCount).toBe(1);
          if (testCase.expectedSentFullName !== undefined) {
            expect(capturedPayload?.full_name).toBe(testCase.expectedSentFullName);
          }
        }
      });
    }
  });

  test.describe("Submission Lifecycle, Double-Click Prevention & Persistence", () => {
    test("disables submit button while activating and prevents double-click duplicate POST", async ({
      page,
    }) => {
      let postRequestCount = 0;
      let releasePostResponse: () => void = () => {};

      await page.route("**/api/auth/activate-society-admin/context*", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              full_name: "Ketanbhai Shah",
              phone_number: "9825000000",
              society: {
                society_legal_name: "Shilp Residency CHS",
                society_unique_code: "SN-SHILP-01",
              },
            },
          }),
        });
      });

      await page.route("**/api/auth/activate-society-admin", async (route) => {
        postRequestCount += 1;
        await new Promise<void>((resolve) => {
          releasePostResponse = resolve;
        });
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Token already consumed.",
          }),
        });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto("BOOT-DBL-CLICK");
      await activationPage.fillActivationForm({
        password: "StrongPassword@2026",
        confirmPassword: "StrongPassword@2026",
      });

      await activationPage.submitButton.dblclick();
      await expect(activationPage.submitButton).toBeDisabled();
      await expect(activationPage.submitButton).toContainText("Activating...");

      releasePostResponse?.();
      await activationPage.expectErrorBanner("Token already consumed.");
      await expect(activationPage.submitButton).toBeEnabled();
      await expect(activationPage.submitButton).toContainText("Complete Setup & Sign In");
      expect(postRequestCount).toBe(1);
    });

    test("stores auth, user, and society profiles in localStorage and redirects to /Society/Admin/dashboard", async ({
      page,
    }) => {
      await page.route("**/api/auth/activate-society-admin/context*", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              full_name: "Ketanbhai Shah",
              phone_number: "9825000000",
              society: {
                society_id: 1,
                society_legal_name: "Shilp Residency CHS",
                society_unique_code: "SN-SHILP-01",
              },
            },
          }),
        });
      });

      await page.route("**/api/auth/activate-society-admin", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Society Admin account activated.",
            data: {
              access_token: "jwt-bootstrap-token-001",
              user: {
                user_id: 101,
                full_name: "Ketanbhai Shah",
                phone_number: "9825000000",
                role: "SOCIETY_ADMIN",
                society_id: 1,
              },
              society: {
                society_id: 1,
                society_legal_name: "Shilp Residency CHS",
                society_unique_code: "SN-SHILP-01",
              },
            },
          }),
        });
      });

      await page.route("**/api/auth/me", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              user_id: 101,
              role: "SOCIETY_ADMIN",
              society_id: 1,
            },
          }),
        });
      });

      await page.route("**/api/society-admin/**", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: {} }),
        });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto("BOOT-SUCCESS-01");
      await activationPage.fillActivationForm({
        password: "StrongPassword@2026",
        confirmPassword: "StrongPassword@2026",
      });
      await activationPage.submit();

      await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);

      const storedAuthToken = await page.evaluate(() =>
        localStorage.getItem("smart_nivas_auth_token")
      );
      const storedUserProfile = await page.evaluate(() =>
        localStorage.getItem("smart_nivas_user_profile")
      );
      const storedSocietyProfile = await page.evaluate(() =>
        localStorage.getItem("smart_nivas_society_profile")
      );

      expect(storedAuthToken).toBe("jwt-bootstrap-token-001");
      expect(JSON.parse(storedUserProfile || "{}").role).toBe("SOCIETY_ADMIN");
      expect(JSON.parse(storedSocietyProfile || "{}").society_unique_code).toBe(
        "SN-SHILP-01"
      );

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);
    });

    test("omits smart_nivas_society_profile when activation response has no society object", async ({
      page,
    }) => {
      await page.addInitScript(() => {
        localStorage.removeItem("smart_nivas_society_profile");
      });

      await page.route("**/api/auth/activate-society-admin", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: {
              access_token: "jwt-bootstrap-no-soc",
              user: {
                user_id: 102,
                full_name: "Admin Two",
                role: "SOCIETY_ADMIN",
              },
            },
          }),
        });
      });

      await page.route("**/api/auth/me", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: { user_id: 102, role: "SOCIETY_ADMIN" },
          }),
        });
      });

      await page.route("**/api/society-admin/**", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: {} }),
        });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto();
      await activationPage.fillActivationForm({
        token: "BOOT-NO-SOC",
        fullName: "Admin Two",
        password: "StrongPassword@2026",
        confirmPassword: "StrongPassword@2026",
      });
      await activationPage.submit();

      await expect(page).toHaveURL(/\/Society\/Admin\/dashboard/);
      const storedSocietyProfile = await page.evaluate(() =>
        localStorage.getItem("smart_nivas_society_profile")
      );
      expect(storedSocietyProfile).toBeNull();
    });
  });

  test.describe("Negative Paths & HTTP Error Handling", () => {
    test.use({
      errorListenerOptions: {
        allowedServerErrorUrlPatterns: [/\/api\/auth\/activate-society-admin/],
        allowedConsoleErrorPatterns: [
          /Failed to load resource/i,
          /500 \(Internal Server Error\)/i,
          /Failed to fetch bootstrap activation context/i,
        ],
      },
    });

    for (const scenario of ACTIVATION_HTTP_ERROR_CASES) {
      test(`handles HTTP ${scenario.status} response from /api/auth/activate-society-admin`, async ({
        page,
      }) => {
        await page.route("**/api/auth/activate-society-admin", async (route) => {
          await route.fulfill({
            status: scenario.status,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: scenario.message,
            }),
          });
        });

        const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
        await activationPage.goto();
        await activationPage.fillActivationForm({
          token: "BOOT-ERR-TEST",
          password: "StrongPassword@2026",
          confirmPassword: "StrongPassword@2026",
        });
        await activationPage.submit();

        await activationPage.expectErrorBanner(scenario.message);
        await expect(activationPage.submitButton).toBeEnabled();
      });
    }

    test("shows fallback 'Activation failed.' message when API error omits message", async ({
      page,
    }) => {
      await page.route("**/api/auth/activate-society-admin", async (route) => {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ success: false }),
        });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto();
      await activationPage.fillActivationForm({
        token: "BOOT-EMPTY-MSG",
        password: "StrongPassword@2026",
        confirmPassword: "StrongPassword@2026",
      });
      await activationPage.submit();

      await activationPage.expectErrorBanner("Activation failed.");
    });

    test("handles network abort during activation POST gracefully", async ({
      page,
    }) => {
      await page.route("**/api/auth/activate-society-admin", async (route) => {
        await route.abort("failed");
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto();
      await activationPage.fillActivationForm({
        token: "BOOT-NET-ERR",
        password: "StrongPassword@2026",
        confirmPassword: "StrongPassword@2026",
      });
      await activationPage.submit();

      await activationPage.expectErrorBanner(
        "Network error during account activation."
      );
      await expect(activationPage.submitButton).toBeEnabled();
    });

    test("handles network abort on context GET without blocking manual form submission", async ({
      page,
    }) => {
      await page.route("**/api/auth/activate-society-admin/context*", async (route) => {
        await route.abort("failed");
      });

      await page.route("**/api/auth/activate-society-admin", async (route) => {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Invalid or expired bootstrap activation token.",
          }),
        });
      });

      const activationPage = new SocietyAdminBootstrapActivationPageObject(page);
      await activationPage.goto("BOOT-CTX-FAIL");
      await expect(activationPage.contextCard).toBeHidden();
      await expect(activationPage.mobileInput).toHaveValue("Loading...");

      await activationPage.fillActivationForm({
        password: "StrongPassword@2026",
        confirmPassword: "StrongPassword@2026",
      });
      await activationPage.submit();

      await activationPage.expectErrorBanner(
        "Invalid or expired bootstrap activation token."
      );
    });
  });
});
