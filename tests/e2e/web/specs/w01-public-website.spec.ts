import { test, expect } from "../../../fixtures/baseFixtures";
import { SmartNivasProductWebsitePage } from "../pages/SmartNivasProductWebsitePage";

type ContactValidationCase = {
  caseName: string;
  name: string;
  email: string;
  mobile?: string;
  message: string;
  expectedInvalidField: "name" | "email-missing" | "email-format" | "message" | null;
};

const CONTACT_VALIDATION_CASES: ContactValidationCase[] = [
  {
    caseName: "empty required fields (name missing)",
    name: "",
    email: "",
    mobile: "",
    message: "",
    expectedInvalidField: "name",
  },
  {
    caseName: "name provided, email missing",
    name: "Rajesh Patel",
    email: "",
    mobile: "",
    message: "",
    expectedInvalidField: "email-missing",
  },
  {
    caseName: "invalid email: plain text without @",
    name: "Rajesh Patel",
    email: "not-an-email",
    message: "Inquiry message",
    expectedInvalidField: "email-format",
  },
  {
    caseName: "invalid email: missing TLD",
    name: "Rajesh Patel",
    email: "missing@domain",
    message: "Inquiry message",
    expectedInvalidField: "email-format",
  },
  {
    caseName: "invalid email: missing local part",
    name: "Rajesh Patel",
    email: "@nodomain.com",
    message: "Inquiry message",
    expectedInvalidField: "email-format",
  },
  {
    caseName: "invalid email: whitespace in email",
    name: "Rajesh Patel",
    email: "spaces in@email.com",
    message: "Inquiry message",
    expectedInvalidField: "email-format",
  },
  {
    caseName: "invalid email: multiple @ symbols",
    name: "Rajesh Patel",
    email: "user@@domain.com",
    message: "Inquiry message",
    expectedInvalidField: "email-format",
  },
  {
    caseName: "invalid email: missing domain after @",
    name: "Rajesh Patel",
    email: "user@",
    message: "Inquiry message",
    expectedInvalidField: "email-format",
  },
  {
    caseName: "invalid email: trailing dot in domain",
    name: "Rajesh Patel",
    email: "user@domain.",
    message: "Inquiry message",
    expectedInvalidField: "email-format",
  },
  {
    caseName: "invalid email: leading dot in domain",
    name: "Rajesh Patel",
    email: "user@.domain.com",
    message: "Inquiry message",
    expectedInvalidField: "email-format",
  },
  {
    caseName: "invalid email: consecutive dots in domain",
    name: "Rajesh Patel",
    email: "user@domain..com",
    message: "Inquiry message",
    expectedInvalidField: "email-format",
  },
  {
    caseName: "invalid email: 1-character TLD",
    name: "Rajesh Patel",
    email: "user@domain.c",
    message: "Inquiry message",
    expectedInvalidField: "email-format",
  },
  {
    caseName: "valid email, empty required message",
    name: "Rajesh Patel",
    email: "committee@shilpserenity.in",
    message: "",
    expectedInvalidField: "message",
  },
  {
    caseName: "minimum 1-char boundary with optional mobile omitted",
    name: "A",
    email: "a@b.co",
    message: "Hi",
    expectedInvalidField: null,
  },
  {
    caseName: "valid email: dotted local part, plus tag, and subdomain",
    name: "Rajesh Patel",
    email: "first.last+tag@mail.society.org",
    message: "Inquiry message",
    expectedInvalidField: null,
  },
  {
    caseName: "valid email: uppercase address",
    name: "Rajesh Patel",
    email: "ADMIN@SHILPSERENITY.IN",
    message: "Inquiry message",
    expectedInvalidField: null,
  },
  {
    caseName: "valid email: long TLD",
    name: "Rajesh Patel",
    email: "committee@smartnivas.technology",
    message: "Inquiry message",
    expectedInvalidField: null,
  },
  {
    caseName: "valid email: surrounding whitespace trimmed",
    name: "Rajesh Patel",
    email: "  info@society.in  ",
    message: "Inquiry message",
    expectedInvalidField: null,
  },
  {
    caseName: "long boundary message with special chars, XSS payload, and emoji",
    name: "  Meera Shah  ",
    email: "admin@society-123.co.in",
    mobile: "+91 98765 43210",
    message: `${"A".repeat(480)} 🏢 <script>alert(1)</script> & "quotes"`,
    expectedInvalidField: null,
  },
];

const DESKTOP_NAV_LINKS: Array<{ testId: string; expectedHref: string }> = [
  { testId: "nav-link-top", expectedHref: "#top" },
  { testId: "nav-link-roles", expectedHref: "#roles" },
  { testId: "nav-link-security", expectedHref: "#security" },
  { testId: "nav-link-privacy", expectedHref: "#privacy" },
  { testId: "nav-link-contact", expectedHref: "#contact" },
  { testId: "nav-book-demo-btn", expectedHref: "#contact" },
];

const CAPABILITY_FILTER_CASES: Array<{
  categoryKey: "ALL" | "WEB_ADMIN" | "MEMBER_APP" | "GUARD_APP";
  expectedCount: number;
}> = [
  { categoryKey: "ALL", expectedCount: 15 },
  { categoryKey: "WEB_ADMIN", expectedCount: 6 },
  { categoryKey: "MEMBER_APP", expectedCount: 6 },
  { categoryKey: "GUARD_APP", expectedCount: 3 },
];

const ROLE_CARD_CASES: Array<{ roleKey: string; expectedHref: string }> = [
  { roleKey: "society-admin", expectedHref: "#management-tools" },
  { roleKey: "security-guard", expectedHref: "#security" },
  { roleKey: "resident-member", expectedHref: "#privacy" },
];

const CONTACT_HTTP_ERROR_CODES = [400, 401, 403, 404, 500] as const;

test.describe("W-01: Smart Nivas Public Website (SmartNivasProductWebsite)", () => {
  test.describe("Contact Form Parameterized Field Validations", () => {
    for (const validationCase of CONTACT_VALIDATION_CASES) {
      test(`validates contact form: ${validationCase.caseName}`, async ({
        page,
      }) => {
        const publicSite = new SmartNivasProductWebsitePage(page);
        let contactPostCount = 0;

        await page.route("**/contact.php", async (route) => {
          contactPostCount += 1;
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, message: "Received" }),
          });
        });

        await publicSite.gotoHome();
        await publicSite.contactForm.scrollIntoViewIfNeeded();
        await publicSite.fillContactForm({
          name: validationCase.name,
          email: validationCase.email,
          mobile: validationCase.mobile,
          message: validationCase.message,
        });
        await publicSite.contactSubmitButton.click();

        if (validationCase.expectedInvalidField === "name") {
          const isMissing = await publicSite.contactNameInput.evaluate(
            (el: HTMLInputElement) => el.validity.valueMissing
          );
          expect(isMissing).toBe(true);
          expect(contactPostCount).toBe(0);
        } else if (validationCase.expectedInvalidField === "email-missing") {
          const isMissing = await publicSite.contactEmailInput.evaluate(
            (el: HTMLInputElement) => el.validity.valueMissing
          );
          expect(isMissing).toBe(true);
          expect(contactPostCount).toBe(0);
        } else if (validationCase.expectedInvalidField === "email-format") {
          const validityState = await publicSite.contactEmailInput.evaluate(
            (el: HTMLInputElement) => ({
              valid: el.validity.valid,
              typeMismatch: el.validity.typeMismatch,
              patternMismatch: el.validity.patternMismatch,
            })
          );
          expect(validityState.valid).toBe(false);
          expect(
            validityState.typeMismatch || validityState.patternMismatch
          ).toBe(true);
          await expect(publicSite.contactForm).toBeVisible();
          expect(contactPostCount).toBe(0);
        } else if (validationCase.expectedInvalidField === "message") {
          const isMissing = await publicSite.contactMessageTextarea.evaluate(
            (el: HTMLTextAreaElement) => el.validity.valueMissing
          );
          expect(isMissing).toBe(true);
          expect(contactPostCount).toBe(0);
        } else {
          await expect(publicSite.contactSuccessBanner).toBeVisible();
          expect(contactPostCount).toBe(1);
        }
      });
    }
  });

  test.describe("Navigation Header, Dropdown & Mobile Drawer", () => {
    for (const navItem of DESKTOP_NAV_LINKS) {
      test(`desktop nav item ${navItem.testId} links to ${navItem.expectedHref}`, async ({
        page,
      }) => {
        const publicSite = new SmartNivasProductWebsitePage(page);
        await publicSite.gotoHome();
        await expect(publicSite.desktopNav).toBeVisible();
        await expect(page.getByTestId(navItem.testId)).toHaveAttribute(
          "href",
          navItem.expectedHref
        );
      });
    }

    test("features dropdown opens, shows anchor links, and opens demo modal", async ({
      page,
    }) => {
      const publicSite = new SmartNivasProductWebsitePage(page);
      await publicSite.gotoHome();

      await publicSite.featuresDropdownButton.click();
      await expect(publicSite.featuresDropdownMenu).toBeVisible();
      await expect(
        page.getByTestId("nav-dropdown-link-management-tools")
      ).toHaveAttribute("href", "#management-tools");
      await expect(
        page.getByTestId("nav-dropdown-link-roles")
      ).toHaveAttribute("href", "#roles");

      await publicSite.dropdownDemoVideoButton.click();
      await expect(publicSite.demoVideoModal).toBeVisible();
      await publicSite.demoVideoCloseButton.click();
      await expect(publicSite.demoVideoModal).toBeHidden();
    });

    test("mobile viewport drawer toggles open/closed and launches demo modal", async ({
      page,
    }) => {
      const publicSite = new SmartNivasProductWebsitePage(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await publicSite.gotoHome();

      await publicSite.mobileMenuToggleButton.click();
      await expect(publicSite.mobileDrawer).toBeVisible();
      await expect(
        page.getByTestId("nav-mobile-book-demo-btn")
      ).toHaveAttribute("href", "#contact");

      // Toggle closed
      await publicSite.mobileMenuToggleButton.click();
      await expect(publicSite.mobileDrawer).toBeHidden();

      // Re-open and launch demo modal
      await publicSite.mobileMenuToggleButton.click();
      await publicSite.mobileDemoVideoButton.click();
      await expect(publicSite.demoVideoModal).toBeVisible();
      await expect(publicSite.mobileDrawer).toBeHidden();
    });
  });

  test.describe("Demo Video Modal Controls & Chapters", () => {
    test("opens from Hero Watch Demo, switches all 4 chapters, restarts, toggles play/pause, and closes", async ({
      page,
    }) => {
      const publicSite = new SmartNivasProductWebsitePage(page);
      await publicSite.gotoHome();

      await publicSite.watchDemoButton.click();
      await expect(publicSite.demoVideoModal).toBeVisible();
      await expect(publicSite.demoVideoPlayer).toBeVisible();

      for (const chapterIndex of [0, 1, 2, 3]) {
        await publicSite.demoChapterButton(chapterIndex).click();
        await expect(publicSite.demoChapterButton(chapterIndex)).toHaveClass(
          /bg-primary/
        );
      }

      await publicSite.demoVideoPlayPauseButton.click();
      await publicSite.demoVideoRestartButton.click();
      await expect(publicSite.demoChapterButton(0)).toHaveClass(/bg-primary/);

      // Clicking inside dialog must not close modal (stopPropagation)
      await publicSite.demoVideoDialog.click();
      await expect(publicSite.demoVideoModal).toBeVisible();

      // Clicking backdrop closes modal
      await publicSite.demoVideoModal.click({ position: { x: 8, y: 8 } });
      await expect(publicSite.demoVideoModal).toBeHidden();
    });
  });

  test.describe("Hero, Roles, Security & Capability Filters", () => {
    test("renders all 3 hero trust highlights and role ecosystem cards", async ({
      page,
    }) => {
      const publicSite = new SmartNivasProductWebsitePage(page);
      await publicSite.gotoHome();

      await expect(
        page.getByTestId("hero-trust-highlight-secure-access")
      ).toBeVisible();
      await expect(
        page.getByTestId("hero-trust-highlight-real-time")
      ).toBeVisible();
      await expect(
        page.getByTestId("hero-trust-highlight-community")
      ).toBeVisible();

      for (const roleCase of ROLE_CARD_CASES) {
        await expect(
          page.getByTestId(`role-card-${roleCase.roleKey}`)
        ).toBeVisible();
        await expect(
          page.getByTestId(`role-learn-more-${roleCase.roleKey}`)
        ).toHaveAttribute("href", roleCase.expectedHref);
      }
    });

    for (const filterCase of CAPABILITY_FILTER_CASES) {
      test(`capability filter ${filterCase.categoryKey} displays ${filterCase.expectedCount} cards`, async ({
        page,
      }) => {
        const publicSite = new SmartNivasProductWebsitePage(page);
        await publicSite.gotoHome();

        await publicSite.capabilityFilterButton(filterCase.categoryKey).click();
        await expect(
          publicSite.capabilityFilterButton(filterCase.categoryKey)
        ).toHaveClass(/bg-primary/);
        await expect(publicSite.allCapabilityCards()).toHaveCount(
          filterCase.expectedCount
        );
      });
    }
  });

  test.describe("Contact Form Submission, Copy Email & Double-Click Guard", () => {
    test("copies contact email to clipboard and shows confirmation state", async ({
      page,
    }) => {
      const publicSite = new SmartNivasProductWebsitePage(page);
      await publicSite.gotoHome();
      await publicSite.copyEmailButton.click();
      await expect(publicSite.copyEmailButton).toContainText(
        "Copied to Clipboard!"
      );
    });

    test("prevents duplicate POST requests while submission is in flight", async ({
      page,
    }) => {
      const publicSite = new SmartNivasProductWebsitePage(page);
      let submitRequests = 0;
      let releaseResponse: (() => void) | null = null;

      await page.route("**/contact.php", async (route) => {
        submitRequests += 1;
        await new Promise<void>((resolve) => {
          releaseResponse = resolve;
        });
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, message: "Sent!" }),
        });
      });

      await publicSite.gotoHome();
      await publicSite.fillContactForm({
        name: "Meera Shah",
        email: "meera@greenvalley.org",
        message: "Need onboarding for 120 flats.",
      });

      await publicSite.contactSubmitButton.click();
      await expect(publicSite.contactSubmitButton).toBeDisabled();
      await expect(publicSite.contactSubmitButton).toContainText(
        "Sending to info@nirvayakglobal.com..."
      );

      await publicSite.contactSubmitButton.click({ force: true });
      expect(submitRequests).toBe(1);

      if (releaseResponse) {
        (releaseResponse as () => void)();
      }
      await expect(publicSite.contactSuccessBanner).toBeVisible();
    });

    test("submits payload, displays server message, and resets form on Send another message", async ({
      page,
    }) => {
      const publicSite = new SmartNivasProductWebsitePage(page);
      let capturedPayload: Record<string, unknown> | null = null;

      await page.route("**/contact.php", async (route) => {
        capturedPayload = route.request().postDataJSON() as Record<
          string,
          unknown
        >;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Thank you! Your society inquiry is logged.",
          }),
        });
      });

      await publicSite.gotoHome();
      await publicSite.fillContactForm({
        name: "Suresh Desai",
        email: "suresh@palmgrove.in",
        mobile: "9898012345",
        message: "Interested in Smart Nivas for 4 wings.",
      });
      await publicSite.contactSubmitButton.click();

      await expect(publicSite.contactSuccessBanner).toBeVisible();
      await expect(publicSite.contactSuccessMessage).toContainText(
        "Thank you! Your society inquiry is logged."
      );
      expect(capturedPayload).toMatchObject({
        name: "Suresh Desai",
        email: "suresh@palmgrove.in",
        phone: "9898012345",
        projectType: "Smart Nivas Inquiry",
        message: "Interested in Smart Nivas for 4 wings.",
      });

      await publicSite.sendAnotherMessageButton.click();
      await expect(publicSite.contactForm).toBeVisible();
      await expect(publicSite.contactNameInput).toHaveValue("");
      await expect(publicSite.contactEmailInput).toHaveValue("");
      await expect(publicSite.contactMobileInput).toHaveValue("");
      await expect(publicSite.contactMessageTextarea).toHaveValue("");
    });
  });

  test.describe("Negative Paths & HTTP Error Handling", () => {
    test.use({
      errorListenerOptions: {
        allowedConsoleErrorPatterns: [
          /Failed to load resource: the server responded with a status of (400|401|403|404|500)/i,
          /Failed to load resource: net::ERR_FAILED/i,
        ],
      },
    });

    for (const statusCode of CONTACT_HTTP_ERROR_CODES) {
      test(`handles HTTP ${statusCode} from /contact.php with mailto fallback`, async ({
        page,
      }) => {
        const publicSite = new SmartNivasProductWebsitePage(page);

        await page.addInitScript(() => {
          window.addEventListener("beforeunload", (event) => {
            event.preventDefault();
          });
        });

        await page.route("**/contact.php", async (route) => {
          await route.fulfill({
            status: statusCode,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: `Error ${statusCode}`,
            }),
          });
        });

        await publicSite.gotoHome();
        await publicSite.fillContactForm({
          name: "Test User",
          email: "test@example.com",
          message: `Testing HTTP ${statusCode}`,
        });
        await publicSite.contactSubmitButton.click();

        await expect(publicSite.contactSuccessBanner).toBeVisible();
        await expect(publicSite.contactSuccessMessage).toContainText(
          "Your inquiry was processed. We will get back to you shortly!"
        );
      });
    }

    test("handles HTTP 200 with success=false via fallback", async ({ page }) => {
      const publicSite = new SmartNivasProductWebsitePage(page);

      await page.addInitScript(() => {
        window.addEventListener("beforeunload", (event) => {
          event.preventDefault();
        });
      });

      await page.route("**/contact.php", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "SMTP disabled" }),
        });
      });

      await publicSite.gotoHome();
      await publicSite.fillContactForm({
        name: "Fallback User",
        email: "fallback@example.com",
        message: "Testing success=false fallback",
      });
      await publicSite.contactSubmitButton.click();

      await expect(publicSite.contactSuccessBanner).toBeVisible();
      await expect(publicSite.contactSuccessMessage).toContainText(
        "Your inquiry was processed. We will get back to you shortly!"
      );
    });

    test("handles offline / network abort failure gracefully", async ({
      page,
    }) => {
      const publicSite = new SmartNivasProductWebsitePage(page);

      await page.addInitScript(() => {
        window.addEventListener("beforeunload", (event) => {
          event.preventDefault();
        });
      });

      await page.route("**/contact.php", async (route) => {
        await route.abort("failed");
      });

      await publicSite.gotoHome();
      await publicSite.fillContactForm({
        name: "Offline User",
        email: "offline@example.com",
        message: "Testing network failure fallback",
      });
      await publicSite.contactSubmitButton.click();

      await expect(publicSite.contactSuccessBanner).toBeVisible();
      await expect(publicSite.contactSuccessMessage).toContainText(
        "Your inquiry was processed. We will get back to you shortly!"
      );
    });
  });

  test.describe("Public Access, Outbound Links & Footer", () => {
    test("loads publicly without authentication and exposes privacy/terms/portal links", async ({
      page,
    }) => {
      const publicSite = new SmartNivasProductWebsitePage(page);

      await page.addInitScript(() => {
        localStorage.clear();
        sessionStorage.clear();
      });

      await publicSite.gotoHome();
      await expect(page).toHaveURL(/\/$/);
      await expect(publicSite.heroHeading).toContainText(
        "Run Your Society Smarter."
      );

      await expect(publicSite.privacyLearnMoreLink).toHaveAttribute(
        "href",
        "/privacy-policy.html"
      );
      await expect(publicSite.footer).toBeVisible();
      await expect(publicSite.footerPrivacyLink).toHaveAttribute(
        "href",
        "/privacy-policy.html"
      );
      await expect(publicSite.footerTermsLink).toHaveAttribute(
        "href",
        "/privacy-policy.html"
      );
      await expect(publicSite.exploreSecurityButton).toHaveAttribute(
        "href",
        "/guard/login"
      );

      await publicSite.accessPlatformButton.click();
      await expect(page).toHaveURL(/\/Society\/Admin\/login/);
    });
  });
});
