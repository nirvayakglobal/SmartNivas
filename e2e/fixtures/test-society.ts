import { expect, Page } from "@playwright/test";
import fs from "fs";
import path from "path";

const RUN_STATE_PATH = path.resolve(__dirname, "../.auth/run-state.json");

export interface E2ERunState {
  runId: string;
  societyId?: number;
  societyName?: string;
  societyCode?: string;
  adminPhone?: string;
  adminPassword?: string;
  residentPhone?: string;
  residentPassword?: string;
  residentUserId?: number;
  flatId?: number;
  guardPasscode?: string;
  guardPhone?: string;
  gateId?: number;
  noticeTitle?: string;
  complaintTitle?: string;
  invoiceId?: number;
}

export function saveRunState(state: E2ERunState): void {
  fs.mkdirSync(path.dirname(RUN_STATE_PATH), { recursive: true });
  fs.writeFileSync(RUN_STATE_PATH, JSON.stringify(state, null, 2), "utf-8");
}

export function loadRunState(): E2ERunState {
  if (!fs.existsSync(RUN_STATE_PATH)) {
    return { runId: makeRunPrefix() };
  }
  return JSON.parse(fs.readFileSync(RUN_STATE_PATH, "utf-8")) as E2ERunState;
}

export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing required env var ${name}. Copy e2e/.env.e2e.example to e2e/.env.e2e and set it.`
    );
  }
  return value;
}

export function makeRunPrefix(): string {
  return `E2E_${Date.now()}_`;
}

/**
 * Safety Guard: aborts immediately if the authenticated society does not match
 * E2E_SOCIETY_ID / E2E_SOCIETY_NAME (or the society created in the current E2E run).
 */
export async function assertTestSocietySafety(
  page: Page,
  overrideExpected?: { societyId?: number | string; societyName?: string }
): Promise<void> {
  const expectedId =
    overrideExpected?.societyId !== undefined
      ? String(overrideExpected.societyId)
      : process.env.E2E_SOCIETY_ID?.trim();
  const expectedName =
    overrideExpected?.societyName ?? process.env.E2E_SOCIETY_NAME?.trim();

  if (!expectedId && !expectedName) {
    throw new Error(
      "Safety check failed: set E2E_SOCIETY_NAME or E2E_SOCIETY_ID in .env.e2e."
    );
  }

  const societyRaw = await page.evaluate(() =>
    window.localStorage.getItem("smart_nivas_society_profile")
  );
  if (!societyRaw) {
    throw new Error(
      "Safety check failed: smart_nivas_society_profile missing from localStorage."
    );
  }

  const society = JSON.parse(societyRaw) as {
    society_id?: string | number;
    society_name?: string;
    society_legal_name?: string;
  };

  if (expectedId && String(society.society_id) !== expectedId) {
    throw new Error(
      `ABORTED: Logged-in society_id (${society.society_id}) !== expected (${expectedId}).`
    );
  }

  const actualSocietyName = society.society_name ?? society.society_legal_name;
  if (
    expectedName &&
    actualSocietyName?.toLowerCase() !== expectedName.toLowerCase()
  ) {
    throw new Error(
      `ABORTED: Logged-in society_name ("${actualSocietyName}") !== expected ("${expectedName}").`
    );
  }
}

export async function loginAsSuperAdmin(page: Page): Promise<void> {
  const phone = process.env.E2E_SUPER_ADMIN_PHONE?.trim() || "9000000000";
  const password =
    process.env.E2E_SUPER_ADMIN_PASSWORD?.trim() || "E2eSuperAdmin@2026!";
  const adminBaseUrl =
    process.env.E2E_ADMIN_BASE_URL || "http://127.0.0.1:5001";

  await page.goto(`${adminBaseUrl}/CRM/login`);
  await page.getByPlaceholder("Enter username or phone number").fill(phone);
  await page.getByPlaceholder("Enter password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();

  await expect(page).not.toHaveURL(/\/login/i);
  await expect(page).toHaveURL(/\/CRM\//);
}

export async function loginAsSocietyAdmin(
  page: Page,
  credentials?: {
    phone?: string;
    password?: string;
    societyId?: number;
    societyName?: string;
  }
): Promise<void> {
  const phone = credentials?.phone || requireEnv("E2E_ADMIN_PHONE");
  const password = credentials?.password || requireEnv("E2E_ADMIN_PASSWORD");
  const adminBaseUrl =
    process.env.E2E_ADMIN_BASE_URL || "http://127.0.0.1:5001";

  await page.goto(`${adminBaseUrl}/Society/Admin/login`);
  await page.getByPlaceholder("Enter username or phone number").fill(phone);
  await page.getByPlaceholder("Enter password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();

  await expect(page).not.toHaveURL(/\/login/i);
  await assertTestSocietySafety(page, {
    societyId: credentials?.societyId,
    societyName: credentials?.societyName,
  });
}

export async function loginAsMobileMember(
  page: Page,
  credentials?: { phone?: string; password?: string }
): Promise<void> {
  const phone = credentials?.phone || requireEnv("E2E_RESIDENT_PHONE");
  const password = credentials?.password || requireEnv("E2E_RESIDENT_PASSWORD");
  const mobileBaseUrl =
    process.env.E2E_MOBILE_WEB_URL || "http://localhost:8081";

  await page.goto(mobileBaseUrl);

  const phoneInput = page.getByPlaceholder("10-digit mobile number");
  if (!(await phoneInput.isVisible({ timeout: 3000 }).catch(() => false))) {
    await page.evaluate(() => {
      window.localStorage.setItem("smartnivas_portal_mode", "MEMBER");
    });
    await page.reload();
  }

  await phoneInput.fill(phone);
  const passwordInput = page.locator('input[type="password"]').first();
  await passwordInput.fill(password);
  await page.getByText(/sign in/i).first().click();

  await expect(phoneInput).toBeHidden({ timeout: 15_000 });
}
