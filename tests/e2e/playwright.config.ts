import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, ".env") });

const WEB_BASE_URL =
  process.env.E2E_WEB_BASE_URL || "http://127.0.0.1:5002";
const API_BASE_URL =
  process.env.E2E_API_BASE_URL || "http://127.0.0.1:5002";
const MOBILE_WEB_BASE_URL =
  process.env.E2E_MOBILE_WEB_BASE_URL || "http://localhost:8081";

export default defineConfig({
  testDir: "./web/specs",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: process.env.CI ? 2 : 2,
  reporter: [
    ["html", { open: "never" }],
    [
      "json",
      {
        outputFile:
          process.env.PLAYWRIGHT_JSON_OUTPUT_NAME ||
          "../../logs/reports/playwright-isolated-results.json",
      },
    ],
    ["list"],
  ],
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: WEB_BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "web-public",
      testMatch: /.*public-website.*\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: WEB_BASE_URL,
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "web-auth",
      testMatch: /.*(w02-unified-portal-login|w03-central-super-admin-login).*\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: WEB_BASE_URL,
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "web-crm",
      testMatch: /.*crm.*\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: WEB_BASE_URL,
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "web-admin",
      testMatch: /.*(admin|billing|accounts-payable|ads|gates|residents|helpdesk|notices|committee).*\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: WEB_BASE_URL,
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "mobile-expo-web",
      testMatch: /.*mobile-web.*\.spec\.ts/,
      use: {
        ...devices["Pixel 7"],
        baseURL: MOBILE_WEB_BASE_URL,
      },
    },
    {
      name: "api-contracts",
      testMatch: /.*api-contracts.*\.spec\.ts/,
      use: {
        baseURL: API_BASE_URL,
      },
    },
    {
      name: "security",
      testMatch: /.*(security-pii-and-idor|api-contracts).*\.spec\.ts/,
      use: {
        baseURL: API_BASE_URL,
      },
    },
    {
      name: "features",
      testMatch: /.*(features-completion|mobile-web-member-and-guard).*\.spec\.ts/,
      use: {
        ...devices["Pixel 7"],
        baseURL: MOBILE_WEB_BASE_URL,
      },
    },
    {
      name: "mobile-compat",
      testMatch: /.*mobile-os-and-viewport-compat.*\.spec\.ts/,
      use: {
        baseURL: MOBILE_WEB_BASE_URL,
      },
    },
    {
      name: "full-coverage",
      testMatch: /.*full-coverage-and-responsiveness.*\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: WEB_BASE_URL,
      },
    },
    {
      name: "cross-platform",
      testDir: "../e2e-cross-platform",
      testMatch: /cp\d+.*\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: WEB_BASE_URL,
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
});
