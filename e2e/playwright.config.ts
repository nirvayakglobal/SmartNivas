import { defineConfig, devices } from "@playwright/test";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, ".env.e2e") });

const ADMIN_BASE_URL =
  process.env.E2E_ADMIN_BASE_URL || "http://127.0.0.1:5001";
const MOBILE_WEB_URL =
  process.env.E2E_MOBILE_WEB_URL || "http://localhost:8081";
const SLOW_MO = Number(process.env.E2E_SLOW_MO || "0");

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [
    ["html", { open: "never" }],
    [
      "json",
      {
        outputFile:
          process.env.PLAYWRIGHT_JSON_OUTPUT_NAME ||
          "../logs/reports/playwright-primary-results.json",
      },
    ],
    ["list"],
  ],
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    launchOptions: {
      slowMo: SLOW_MO,
    },
  },
  projects: [
    {
      name: "full-lifecycle",
      testMatch: /tests\/full-lifecycle\/.*\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: ADMIN_BASE_URL,
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "society-admin",
      testMatch: /tests\/society-admin\/.*\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: ADMIN_BASE_URL,
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "mobile-web",
      testMatch: /tests\/mobile-web\/.*\.spec\.ts/,
      use: {
        ...devices["Pixel 7"],
        baseURL: MOBILE_WEB_URL,
      },
    },
    {
      name: "cross-app",
      testMatch: /tests\/cross-app\/.*\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: ADMIN_BASE_URL,
      },
    },
  ],
});
