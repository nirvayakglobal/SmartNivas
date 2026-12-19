import { APIRequestContext, Page, expect } from "@playwright/test";
import fs from "fs";
import path from "path";

interface LegacyRunStateFallback {
  societyCode?: string;
  adminPhone?: string;
  adminPassword?: string;
  residentPhone?: string;
  residentPassword?: string;
  guardPasscode?: string;
}

function loadLegacyRunStateFallback(): LegacyRunStateFallback {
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
    ) as LegacyRunStateFallback;
  } catch {
    return {};
  }
}

export interface AuthenticatedSession {
  accessToken: string;
  userRecord: Record<string, unknown>;
  societyProfile?: Record<string, unknown>;
}

export interface ApiClientConfig {
  apiBaseUrl: string;
}

export function resolveApiBaseUrl(): string {
  return process.env.E2E_API_BASE_URL || "http://127.0.0.1:5002";
}

export async function authenticateSuperAdminViaApi(
  request: APIRequestContext,
  credentials?: { phone?: string; password?: string }
): Promise<AuthenticatedSession> {
  const apiBaseUrl = resolveApiBaseUrl();
  const phone =
    credentials?.phone ||
    process.env.E2E_SUPER_ADMIN_PHONE ||
    "9000000000";
  const password =
    credentials?.password ||
    process.env.E2E_SUPER_ADMIN_PASSWORD ||
    "E2eSuperAdmin@2026!";

  const loginResponse = await request.post(`${apiBaseUrl}/api/auth/login`, {
    data: { phone_number: phone, password },
  });
  expect(loginResponse.ok()).toBeTruthy();

  const loginBody = await loginResponse.json();
  return {
    accessToken: loginBody.data.access_token,
    userRecord: loginBody.data.user,
  };
}

export async function authenticateSocietyAdminViaApi(
  request: APIRequestContext,
  credentials?: { phone?: string; password?: string }
): Promise<AuthenticatedSession> {
  const fallbackState = loadLegacyRunStateFallback();
  const apiBaseUrl = resolveApiBaseUrl();
  const phone =
    credentials?.phone ||
    process.env.E2E_ADMIN_PHONE ||
    fallbackState.adminPhone ||
    "";
  const password =
    credentials?.password ||
    process.env.E2E_ADMIN_PASSWORD ||
    fallbackState.adminPassword ||
    "";

  if (!phone || !password) {
    throw new Error(
      "Missing E2E_ADMIN_PHONE or E2E_ADMIN_PASSWORD in tests/e2e/.env"
    );
  }

  const loginResponse = await request.post(`${apiBaseUrl}/api/auth/login`, {
    data: { phone_number: phone, password },
  });
  expect(loginResponse.ok()).toBeTruthy();

  const loginBody = await loginResponse.json();
  return {
    accessToken: loginBody.data.access_token,
    userRecord: loginBody.data.user,
    societyProfile: loginBody.data.society,
  };
}

export async function authenticateGuardViaApi(
  request: APIRequestContext,
  credentials?: { societyCode?: string; passcode?: string }
): Promise<AuthenticatedSession> {
  const fallbackState = loadLegacyRunStateFallback();
  const apiBaseUrl = resolveApiBaseUrl();
  const societyCode =
    credentials?.societyCode ||
    process.env.E2E_SOCIETY_CODE ||
    fallbackState.societyCode ||
    "";
  const passcode =
    credentials?.passcode ||
    process.env.E2E_GUARD_PASSCODE ||
    fallbackState.guardPasscode ||
    "";

  if (!societyCode || !passcode) {
    throw new Error(
      "Missing E2E_SOCIETY_CODE or E2E_GUARD_PASSCODE in tests/e2e/.env"
    );
  }

  const loginResponse = await request.post(
    `${apiBaseUrl}/api/auth/guard/login-passcode`,
    {
      data: { society_code: societyCode, passcode },
    }
  );
  expect(loginResponse.ok()).toBeTruthy();

  const loginBody = await loginResponse.json();
  return {
    accessToken: loginBody.data.access_token,
    userRecord: loginBody.data.user,
  };
}

export async function authenticateMemberViaOtpApi(
  request: APIRequestContext,
  residentPhone?: string
): Promise<AuthenticatedSession> {
  const fallbackState = loadLegacyRunStateFallback();
  const apiBaseUrl = resolveApiBaseUrl();
  const targetPhone =
    residentPhone ||
    process.env.E2E_RESIDENT_PHONE ||
    fallbackState.residentPhone ||
    "";
  const targetPassword =
    process.env.E2E_RESIDENT_PASSWORD || fallbackState.residentPassword || "";

  if (!targetPhone) {
    throw new Error("Missing E2E_RESIDENT_PHONE in tests/e2e/.env");
  }

  const memberCachePath = path.resolve(
    __dirname,
    "../../../../e2e/.auth/member-session.json"
  );
  if (fs.existsSync(memberCachePath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(memberCachePath, "utf-8"));
      if (cached?.token) {
        const meResponse = await request.get(`${apiBaseUrl}/api/auth/me`, {
          headers: { Authorization: `Bearer ${cached.token}` },
        });
        if (meResponse.ok()) {
          return {
            accessToken: cached.token,
            userRecord: cached.user,
          };
        }
      }
    } catch {
      // ignore stale cache
    }
  }

  // Prefer password login when available to avoid OTP rate-limiting under parallel workers
  if (targetPassword) {
    const passwordLoginResponse = await request.post(
      `${apiBaseUrl}/api/auth/login`,
      {
        data: {
          phone_number: targetPhone,
          password: targetPassword,
          society_code:
            process.env.E2E_SOCIETY_CODE || fallbackState.societyCode,
        },
      }
    );
    if (passwordLoginResponse.ok()) {
      const loginBody = await passwordLoginResponse.json();
      return {
        accessToken: loginBody.data.access_token,
        userRecord: loginBody.data.user,
      };
    }
  }

  const otpResponse = await request.post(`${apiBaseUrl}/api/auth/otp/send`, {
    data: { phone_number: targetPhone, purpose: "MEMBER_LOGIN" },
  });
  expect(otpResponse.ok()).toBeTruthy();
  const otpBody = await otpResponse.json();
  const debugOtp = otpBody?.data?.debug_otp;
  expect(debugOtp).toBeTruthy();

  const loginResponse = await request.post(
    `${apiBaseUrl}/api/auth/member/login-otp`,
    {
      data: { phone_number: targetPhone, otp_code: debugOtp },
    }
  );
  expect(loginResponse.ok()).toBeTruthy();

  const loginBody = await loginResponse.json();
  fs.mkdirSync(path.dirname(memberCachePath), { recursive: true });
  fs.writeFileSync(
    memberCachePath,
    JSON.stringify(
      {
        phone: targetPhone,
        token: loginBody.data.access_token,
        user: loginBody.data.user,
      },
      null,
      2
    )
  );
  return {
    accessToken: loginBody.data.access_token,
    userRecord: loginBody.data.user,
  };
}

export async function injectWebAdminSession(
  page: Page,
  session: AuthenticatedSession
): Promise<void> {
  await page.goto("/Society/Admin/login");
  await page.evaluate((authSession) => {
    window.localStorage.setItem(
      "smart_nivas_auth_token",
      authSession.accessToken
    );
    window.localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify(authSession.userRecord)
    );
    if (authSession.societyProfile) {
      window.localStorage.setItem(
        "smart_nivas_society_profile",
        JSON.stringify(authSession.societyProfile)
      );
    }
  }, session);
}

export async function injectMobilePortalSession(
  page: Page,
  portalMode: "MEMBER" | "GUARD",
  session: AuthenticatedSession
): Promise<void> {
  await page.goto("/");
  await page.evaluate(
    ({ mode, authSession }) => {
      window.localStorage.setItem("smartnivas_portal_mode", mode);
      window.localStorage.setItem(
        "smartnivas_mobile_token",
        authSession.accessToken
      );
      window.localStorage.setItem(
        "smartnivas_mobile_user",
        JSON.stringify(authSession.userRecord)
      );
    },
    { mode: portalMode, authSession: session }
  );
  await page.reload();
}
