import { expect, Locator, Page } from "@playwright/test";

export class SmartNivasProductWebsitePage {
  readonly page: Page;
  readonly header: Locator;
  readonly brandLink: Locator;
  readonly desktopNav: Locator;
  readonly featuresDropdownButton: Locator;
  readonly featuresDropdownMenu: Locator;
  readonly dropdownDemoVideoButton: Locator;
  readonly bookDemoButton: Locator;
  readonly mobileMenuToggleButton: Locator;
  readonly mobileDrawer: Locator;
  readonly mobileDemoVideoButton: Locator;

  readonly heroSection: Locator;
  readonly heroHeading: Locator;
  readonly accessPlatformButton: Locator;
  readonly watchDemoButton: Locator;

  readonly rolesSection: Locator;
  readonly securitySection: Locator;
  readonly exploreSecurityButton: Locator;
  readonly capabilitiesSection: Locator;

  readonly privacySection: Locator;
  readonly privacyLearnMoreLink: Locator;
  readonly contactSection: Locator;
  readonly copyEmailButton: Locator;
  readonly contactForm: Locator;
  readonly contactNameInput: Locator;
  readonly contactEmailInput: Locator;
  readonly contactMobileInput: Locator;
  readonly contactMessageTextarea: Locator;
  readonly contactSubmitButton: Locator;
  readonly contactSuccessBanner: Locator;
  readonly contactSuccessMessage: Locator;
  readonly sendAnotherMessageButton: Locator;

  readonly footer: Locator;
  readonly footerPrivacyLink: Locator;
  readonly footerTermsLink: Locator;

  readonly demoVideoModal: Locator;
  readonly demoVideoDialog: Locator;
  readonly demoVideoCloseButton: Locator;
  readonly demoVideoPlayer: Locator;
  readonly demoVideoPlayPauseButton: Locator;
  readonly demoVideoRestartButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.header = page.getByTestId("public-site-header");
    this.brandLink = page.getByTestId("nav-brand-link");
    this.desktopNav = page.getByTestId("desktop-nav");
    this.featuresDropdownButton = page.getByTestId("nav-features-dropdown-btn");
    this.featuresDropdownMenu = page.getByTestId("nav-features-dropdown-menu");
    this.dropdownDemoVideoButton = page.getByTestId("nav-dropdown-demo-video-btn");
    this.bookDemoButton = page.getByTestId("nav-book-demo-btn");
    this.mobileMenuToggleButton = page.getByTestId("nav-mobile-menu-toggle-btn");
    this.mobileDrawer = page.getByTestId("nav-mobile-drawer");
    this.mobileDemoVideoButton = page.getByTestId("nav-mobile-demo-video-btn");

    this.heroSection = page.getByTestId("hero-section");
    this.heroHeading = page.getByTestId("hero-heading");
    this.accessPlatformButton = page.getByTestId("hero-access-platform-btn");
    this.watchDemoButton = page.getByTestId("hero-watch-demo-btn");

    this.rolesSection = page.getByTestId("roles-section");
    this.securitySection = page.getByTestId("security-section");
    this.exploreSecurityButton = page.getByTestId("security-explore-btn");
    this.capabilitiesSection = page.getByTestId("capabilities-section");

    this.privacySection = page.getByTestId("privacy-section");
    this.privacyLearnMoreLink = page.getByTestId("privacy-learn-more-link");
    this.contactSection = page.getByTestId("contact-section");
    this.copyEmailButton = page.getByTestId("contact-copy-email-btn");
    this.contactForm = page.getByTestId("contact-form");
    this.contactNameInput = page.getByTestId("contact-name-input");
    this.contactEmailInput = page.getByTestId("contact-email-input");
    this.contactMobileInput = page.getByTestId("contact-mobile-input");
    this.contactMessageTextarea = page.getByTestId("contact-message-textarea");
    this.contactSubmitButton = page.getByTestId("contact-submit-btn");
    this.contactSuccessBanner = page.getByTestId("contact-success-banner");
    this.contactSuccessMessage = page.getByTestId("contact-success-message");
    this.sendAnotherMessageButton = page.getByTestId("contact-send-another-btn");

    this.footer = page.getByTestId("public-site-footer");
    this.footerPrivacyLink = page.getByTestId("footer-privacy-link");
    this.footerTermsLink = page.getByTestId("footer-terms-link");

    this.demoVideoModal = page.getByTestId("demo-video-modal");
    this.demoVideoDialog = page.getByTestId("demo-video-dialog");
    this.demoVideoCloseButton = page.getByTestId("demo-video-close-btn");
    this.demoVideoPlayer = page.getByTestId("demo-video-player");
    this.demoVideoPlayPauseButton = page.getByTestId("demo-video-play-pause-btn");
    this.demoVideoRestartButton = page.getByTestId("demo-video-restart-btn");
  }

  async gotoHome(): Promise<void> {
    await this.page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(this.heroHeading).toBeVisible();
  }

  capabilityFilterButton(categoryKey: "ALL" | "WEB_ADMIN" | "MEMBER_APP" | "GUARD_APP"): Locator {
    return this.page.getByTestId(`capability-filter-${categoryKey}`);
  }

  allCapabilityCards(): Locator {
    return this.capabilitiesSection.locator('[data-testid^="capability-card-"]');
  }

  demoChapterButton(chapterIndex: number): Locator {
    return this.page.getByTestId(`demo-video-chapter-${chapterIndex}`);
  }

  async fillContactForm(params: {
    name: string;
    email: string;
    mobile?: string;
    message: string;
  }): Promise<void> {
    await this.contactNameInput.fill(params.name);
    await this.contactEmailInput.fill(params.email);
    if (params.mobile !== undefined) {
      await this.contactMobileInput.fill(params.mobile);
    }
    await this.contactMessageTextarea.fill(params.message);
  }
}
