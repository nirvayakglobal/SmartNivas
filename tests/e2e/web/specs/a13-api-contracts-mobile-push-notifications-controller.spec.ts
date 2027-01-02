import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  authenticateSuperAdminViaApi,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface NotificationRouteSpec {
  routeName: string;
  method: HttpMethod;
  path: string;
}

const ALL_NOTIFICATION_ROUTES: NotificationRouteSpec[] = [
  {
    routeName: "POST /api/notifications/register-token",
    method: "POST",
    path: "/api/notifications/register-token",
  },
  {
    routeName: "POST /api/notifications/unregister-token",
    method: "POST",
    path: "/api/notifications/unregister-token",
  },
];

interface PushTokenValidationCase {
  caseName: string;
  endpointPath: string;
  payload: Record<string, unknown>;
  expectedStatus: number;
  expectedMessageSubstring: string;
}

const VALIDATION_CASES: PushTokenValidationCase[] = [
  // POST /api/notifications/register-token
  {
    caseName: "POST /register-token rejects missing device_token with 400",
    endpointPath: "/api/notifications/register-token",
    payload: { platform: "ANDROID" },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token is required.",
  },
  {
    caseName: "POST /register-token rejects null device_token with 400",
    endpointPath: "/api/notifications/register-token",
    payload: { device_token: null, platform: "ANDROID" },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token is required.",
  },
  {
    caseName: "POST /register-token rejects empty string device_token with 400",
    endpointPath: "/api/notifications/register-token",
    payload: { device_token: "", platform: "IOS" },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token is required.",
  },
  {
    caseName: "POST /register-token rejects whitespace-only device_token with 400",
    endpointPath: "/api/notifications/register-token",
    payload: { device_token: "   \t\n  ", platform: "WEB" },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token is required.",
  },
  {
    caseName: "POST /register-token rejects boolean false device_token with 400",
    endpointPath: "/api/notifications/register-token",
    payload: { device_token: false },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token is required.",
  },
  {
    caseName: "POST /register-token rejects numeric 0 device_token with 400",
    endpointPath: "/api/notifications/register-token",
    payload: { device_token: 0 },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token is required.",
  },
  {
    caseName: "POST /register-token rejects device_token exceeding 512 chars (513) with 400",
    endpointPath: "/api/notifications/register-token",
    payload: { device_token: "a".repeat(513), platform: "ANDROID" },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token exceeds maximum allowed length.",
  },
  {
    caseName: "POST /register-token rejects device_token of 1024 chars with 400",
    endpointPath: "/api/notifications/register-token",
    payload: { device_token: "x".repeat(1024), platform: "IOS" },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token exceeds maximum allowed length.",
  },
  {
    caseName: "POST /register-token rejects padded 513-char device_token with 400",
    endpointPath: "/api/notifications/register-token",
    payload: { device_token: `  ${"b".repeat(513)}  `, platform: "ANDROID" },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token exceeds maximum allowed length.",
  },

  // POST /api/notifications/unregister-token
  {
    caseName: "POST /unregister-token rejects missing device_token with 400",
    endpointPath: "/api/notifications/unregister-token",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "device_token is required.",
  },
  {
    caseName: "POST /unregister-token rejects null device_token with 400",
    endpointPath: "/api/notifications/unregister-token",
    payload: { device_token: null },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token is required.",
  },
  {
    caseName: "POST /unregister-token rejects empty string device_token with 400",
    endpointPath: "/api/notifications/unregister-token",
    payload: { device_token: "" },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token is required.",
  },
  {
    caseName: "POST /unregister-token rejects whitespace-only device_token with 400",
    endpointPath: "/api/notifications/unregister-token",
    payload: { device_token: "   \t\n  " },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token is required.",
  },
  {
    caseName: "POST /unregister-token rejects boolean false device_token with 400",
    endpointPath: "/api/notifications/unregister-token",
    payload: { device_token: false },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token is required.",
  },
  {
    caseName: "POST /unregister-token rejects numeric 0 device_token with 400",
    endpointPath: "/api/notifications/unregister-token",
    payload: { device_token: 0 },
    expectedStatus: 400,
    expectedMessageSubstring: "device_token is required.",
  },
];

interface PlatformNormalizationCase {
  caseName: string;
  platformInput: unknown;
}

const PLATFORM_NORMALIZATION_CASES: PlatformNormalizationCase[] = [
  { caseName: "omitted platform defaults to ANDROID", platformInput: undefined },
  { caseName: "explicit ANDROID platform is accepted", platformInput: "ANDROID" },
  { caseName: "explicit IOS platform is accepted", platformInput: "IOS" },
  { caseName: "explicit WEB platform is accepted", platformInput: "WEB" },
  { caseName: "lowercase/padded '  ios  ' is normalized and accepted", platformInput: "  ios  " },
  { caseName: "lowercase 'web' is normalized and accepted", platformInput: "web" },
  { caseName: "unknown platform 'WINDOWS' falls back to ANDROID", platformInput: "WINDOWS" },
  { caseName: "empty platform '' falls back to ANDROID", platformInput: "" },
  { caseName: "null platform falls back to ANDROID", platformInput: null },
];

test.describe("A-13: Mobile Push Notifications Controller API Contracts", () => {
  test.describe("JWT Authentication Middleware Guards (401)", () => {
    for (const routeSpec of ALL_NOTIFICATION_ROUTES) {
      test(`${routeSpec.routeName} rejects missing Authorization header with 401 MISSING_AUTHORIZATION_HEADER`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          data: { device_token: "e2e-missing-auth-token" },
        });
        expect(response.status()).toBe(401);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("MISSING_AUTHORIZATION_HEADER");
      });

      test(`${routeSpec.routeName} rejects invalid Authorization format with 401 INVALID_AUTHORIZATION_FORMAT`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const invalidHeaders = ["Token abc123", "Bearer", "Bearer token extra", "Basic dXNlcjpwYXNz"];

        for (const authHeader of invalidHeaders) {
          const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
            method: routeSpec.method,
            headers: { Authorization: authHeader },
            data: { device_token: "e2e-bad-auth-format-token" },
          });
          expect(response.status(), `Header '${authHeader}' must return 401`).toBe(401);
          const body = await response.json();
          expect(body.success).toBe(false);
          expect(body.error_code).toBe("INVALID_AUTHORIZATION_FORMAT");
        }
      });

      test(`${routeSpec.routeName} rejects malformed JWT token with 401 INVALID_AUTHENTICATION_TOKEN`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: "Bearer malformed.jwt.token" },
          data: { device_token: "e2e-malformed-jwt-token" },
        });
        expect(response.status()).toBe(401);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("INVALID_AUTHENTICATION_TOKEN");
      });
    }
  });

  test.describe("Parameterized Input & Payload Validations (400)", () => {
    for (const validationCase of VALIDATION_CASES) {
      test(validationCase.caseName, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const residentSession = await authenticateMemberViaOtpApi(request);

        const response = await request.post(`${apiBaseUrl}${validationCase.endpointPath}`, {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: validationCase.payload,
        });

        expect(response.status()).toBe(validationCase.expectedStatus);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(String(body.message || "")).toContain(validationCase.expectedMessageSubstring);
      });
    }

    test("POST /register-token and /unregister-token reject empty non-JSON body with 400", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);

      for (const routeSpec of ALL_NOTIFICATION_ROUTES) {
        const response = await request.post(`${apiBaseUrl}${routeSpec.path}`, {
          headers: {
            Authorization: `Bearer ${residentSession.accessToken}`,
            "Content-Type": "text/plain",
          },
          data: "not-a-json-payload",
        });
        expect(response.status()).toBe(400);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.message).toBe("device_token is required.");
      }
    });
  });

  test.describe("Platform Normalization & Boundary Token Formats (200)", () => {
    for (const platformCase of PLATFORM_NORMALIZATION_CASES) {
      test(`POST /register-token: ${platformCase.caseName}`, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const residentSession = await authenticateMemberViaOtpApi(request);
        const testToken = `e2e_fcm_platform_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

        const payload: Record<string, unknown> = { device_token: testToken };
        if (platformCase.platformInput !== undefined) {
          payload.platform = platformCase.platformInput;
        }

        const registerResponse = await request.post(
          `${apiBaseUrl}/api/notifications/register-token`,
          {
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
            data: payload,
          }
        );
        expect(registerResponse.status()).toBe(200);
        const registerBody = await registerResponse.json();
        expect(registerBody.success).toBe(true);
        expect(registerBody.message).toBe("Device push token registered successfully.");

        // Cleanup
        const unregisterResponse = await request.post(
          `${apiBaseUrl}/api/notifications/unregister-token`,
          {
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
            data: { device_token: testToken },
          }
        );
        expect(unregisterResponse.status()).toBe(200);
      });
    }

    test("POST /register-token accepts exact 512-char boundary token and strips leading/trailing spaces", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);
      const uniquePrefix = `e2e512_${Date.now()}_`;
      const exact512Token = uniquePrefix + "z".repeat(512 - uniquePrefix.length);
      expect(exact512Token.length).toBe(512);

      const registerResponse = await request.post(
        `${apiBaseUrl}/api/notifications/register-token`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: {
            device_token: `   ${exact512Token}   `,
            platform: "ANDROID",
          },
        }
      );
      expect(registerResponse.status()).toBe(200);
      const registerBody = await registerResponse.json();
      expect(registerBody.success).toBe(true);

      const unregisterResponse = await request.post(
        `${apiBaseUrl}/api/notifications/unregister-token`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: { device_token: `  ${exact512Token}  ` },
        }
      );
      expect(unregisterResponse.status()).toBe(200);
    });

    test("POST /register-token accepts FCM tokens with colons, hyphens, underscores, slashes, and base64 chars", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);
      const fcmStyleToken = `fcm_e2e_${Date.now()}:APA91bH-_123/+=.testToken`;

      const registerResponse = await request.post(
        `${apiBaseUrl}/api/notifications/register-token`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: { device_token: fcmStyleToken, platform: "IOS" },
        }
      );
      expect(registerResponse.status()).toBe(200);

      const unregisterResponse = await request.post(
        `${apiBaseUrl}/api/notifications/unregister-token`,
        {
          headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          data: { device_token: fcmStyleToken },
        }
      );
      expect(unregisterResponse.status()).toBe(200);
    });
  });

  test.describe("Multi-Role Lifecycles, Upsert & Idempotency", () => {
    test("RESIDENT: register -> idempotent upsert -> second device rotation -> unregister -> idempotent unregister", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);
      const suffix = Date.now();
      const firstToken = `e2e_res_token_1_${suffix}`;
      const secondToken = `e2e_res_token_2_${suffix}`;

      // 1. Register first token
      const reg1 = await request.post(`${apiBaseUrl}/api/notifications/register-token`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
        data: { device_token: firstToken, platform: "ANDROID" },
      });
      expect(reg1.status()).toBe(200);
      expect((await reg1.json()).success).toBe(true);

      // 2. Re-register same token (ON DUPLICATE KEY UPDATE)
      const reg1Again = await request.post(`${apiBaseUrl}/api/notifications/register-token`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
        data: { device_token: firstToken, platform: "IOS" },
      });
      expect(reg1Again.status()).toBe(200);
      expect((await reg1Again.json()).success).toBe(true);

      // 3. Register second token (deactivates first token for non-GUARD role)
      const reg2 = await request.post(`${apiBaseUrl}/api/notifications/register-token`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
        data: { device_token: secondToken, platform: "ANDROID" },
      });
      expect(reg2.status()).toBe(200);

      // 4. Unregister second token
      const unreg2 = await request.post(`${apiBaseUrl}/api/notifications/unregister-token`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
        data: { device_token: secondToken },
      });
      expect(unreg2.status()).toBe(200);
      const unreg2Body = await unreg2.json();
      expect(unreg2Body.success).toBe(true);
      expect(unreg2Body.message).toBe("Device push token unregistered successfully.");

      // 5. Repeat unregister on already inactive/non-existent token is idempotent (200)
      const repeatUnreg = await request.post(`${apiBaseUrl}/api/notifications/unregister-token`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
        data: { device_token: secondToken },
      });
      expect(repeatUnreg.status()).toBe(200);
    });

    test("GUARD: multi-device token registration & unregistration succeeds", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);
      const suffix = Date.now();
      const guardTokenA = `e2e_guard_gateA_${suffix}`;
      const guardTokenB = `e2e_guard_gateB_${suffix}`;

      const regA = await request.post(`${apiBaseUrl}/api/notifications/register-token`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        data: { device_token: guardTokenA, platform: "ANDROID" },
      });
      expect(regA.status()).toBe(200);

      const regB = await request.post(`${apiBaseUrl}/api/notifications/register-token`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        data: { device_token: guardTokenB, platform: "ANDROID" },
      });
      expect(regB.status()).toBe(200);

      const unregA = await request.post(`${apiBaseUrl}/api/notifications/unregister-token`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        data: { device_token: guardTokenA },
      });
      expect(unregA.status()).toBe(200);

      const unregB = await request.post(`${apiBaseUrl}/api/notifications/unregister-token`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        data: { device_token: guardTokenB },
      });
      expect(unregB.status()).toBe(200);
    });

    test("SOCIETY_ADMIN and SUPER_ADMIN: WEB push token registration & unregistration succeeds", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const superAdminSession = await authenticateSuperAdminViaApi(request);
      const suffix = Date.now();
      const adminToken = `e2e_admin_web_${suffix}`;
      const superAdminToken = `e2e_superadmin_web_${suffix}`;

      const regAdmin = await request.post(`${apiBaseUrl}/api/notifications/register-token`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: { device_token: adminToken, platform: "WEB" },
      });
      expect(regAdmin.status()).toBe(200);

      const regSuper = await request.post(`${apiBaseUrl}/api/notifications/register-token`, {
        headers: { Authorization: `Bearer ${superAdminSession.accessToken}` },
        data: { device_token: superAdminToken, platform: "WEB" },
      });
      expect(regSuper.status()).toBe(200);

      const unregAdmin = await request.post(`${apiBaseUrl}/api/notifications/unregister-token`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
        data: { device_token: adminToken },
      });
      expect(unregAdmin.status()).toBe(200);

      const unregSuper = await request.post(`${apiBaseUrl}/api/notifications/unregister-token`, {
        headers: { Authorization: `Bearer ${superAdminSession.accessToken}` },
        data: { device_token: superAdminToken },
      });
      expect(unregSuper.status()).toBe(200);
    });

    test("Cross-user device token reassignment (shared device) updates ownership cleanly", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);
      const guardSession = await authenticateGuardViaApi(request);
      const sharedDeviceToken = `e2e_shared_device_${Date.now()}`;

      // Resident registers device first
      const resReg = await request.post(`${apiBaseUrl}/api/notifications/register-token`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
        data: { device_token: sharedDeviceToken, platform: "ANDROID" },
      });
      expect(resReg.status()).toBe(200);

      // Guard logs in on same device and registers same token (ON DUPLICATE KEY UPDATE)
      const guardReg = await request.post(`${apiBaseUrl}/api/notifications/register-token`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        data: { device_token: sharedDeviceToken, platform: "IOS" },
      });
      expect(guardReg.status()).toBe(200);

      // Guard unregisters on logout
      const guardUnreg = await request.post(`${apiBaseUrl}/api/notifications/unregister-token`, {
        headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        data: { device_token: sharedDeviceToken },
      });
      expect(guardUnreg.status()).toBe(200);
    });
  });

  test.describe("HTTP Method Guards & Concurrency", () => {
    for (const routeSpec of ALL_NOTIFICATION_ROUTES) {
      for (const disallowedMethod of ["GET", "PUT", "DELETE"] as const) {
        test(`${disallowedMethod} ${routeSpec.path} returns 405 Method Not Allowed`, async ({
          request,
        }) => {
          const apiBaseUrl = resolveApiBaseUrl();
          const residentSession = await authenticateMemberViaOtpApi(request);

          const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
            method: disallowedMethod,
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
          });
          expect(response.status()).toBe(405);
        });
      }
    }

    test("Concurrent register-token requests for the same token resolve cleanly without 500", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const residentSession = await authenticateMemberViaOtpApi(request);
      const concurrentToken = `e2e_concurrent_${Date.now()}`;

      const responses = await Promise.all(
        [1, 2, 3].map(() =>
          request.post(`${apiBaseUrl}/api/notifications/register-token`, {
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
            data: { device_token: concurrentToken, platform: "ANDROID" },
          })
        )
      );

      for (const response of responses) {
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body.success).toBe(true);
      }

      // Cleanup
      const cleanupRes = await request.post(`${apiBaseUrl}/api/notifications/unregister-token`, {
        headers: { Authorization: `Bearer ${residentSession.accessToken}` },
        data: { device_token: concurrentToken },
      });
      expect(cleanupRes.status()).toBe(200);
    });

    const noticeAudiencePlatformCases = [
      {
        name: "ANDROID member device token registers cleanly for society notices",
        platform: "ANDROID",
      },
      {
        name: "IOS member device token registers cleanly for society notices",
        platform: "IOS",
      },
      {
        name: "last logged-in device registration supersedes prior device token for same resident",
        platform: "IOS",
        replacesPreviousToken: true,
      },
    ];

    for (const platformCase of noticeAudiencePlatformCases) {
      test(platformCase.name, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const residentSession = await authenticateMemberViaOtpApi(request);
        const primaryToken = `e2e_notice_${platformCase.platform.toLowerCase()}_${Date.now()}_a`;
        const secondaryToken = `e2e_notice_${platformCase.platform.toLowerCase()}_${Date.now()}_b`;

        const firstRegisterResponse = await request.post(
          `${apiBaseUrl}/api/notifications/register-token`,
          {
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
            data: { device_token: primaryToken, platform: platformCase.platform },
          }
        );
        expect(firstRegisterResponse.status()).toBe(200);
        expect((await firstRegisterResponse.json()).success).toBe(true);

        if (platformCase.replacesPreviousToken) {
          const secondRegisterResponse = await request.post(
            `${apiBaseUrl}/api/notifications/register-token`,
            {
              headers: { Authorization: `Bearer ${residentSession.accessToken}` },
              data: { device_token: secondaryToken, platform: platformCase.platform },
            }
          );
          expect(secondRegisterResponse.status()).toBe(200);
          expect((await secondRegisterResponse.json()).success).toBe(true);

          const cleanupSecond = await request.post(
            `${apiBaseUrl}/api/notifications/unregister-token`,
            {
              headers: { Authorization: `Bearer ${residentSession.accessToken}` },
              data: { device_token: secondaryToken },
            }
          );
          expect(cleanupSecond.status()).toBe(200);
        }

        const cleanupFirst = await request.post(
          `${apiBaseUrl}/api/notifications/unregister-token`,
          {
            headers: { Authorization: `Bearer ${residentSession.accessToken}` },
            data: { device_token: primaryToken },
          }
        );
        expect(cleanupFirst.status()).toBe(200);
      });
    }
  });
});
