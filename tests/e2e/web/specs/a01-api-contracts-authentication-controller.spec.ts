import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  authenticateSuperAdminViaApi,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";

interface ValidationCase {
  caseName: string;
  endpointPath: string;
  method: "GET" | "POST";
  payload?: Record<string, unknown> | null;
  sendRawInvalidJson?: boolean;
  queryString?: string;
  expectedStatus: number;
  expectedErrorCode: string;
}

const VALIDATION_CASES: ValidationCase[] = [
  // POST /api/auth/login
  {
    caseName: "POST /login rejects empty JSON body with 400 INVALID_JSON_BODY",
    endpointPath: "/api/auth/login",
    method: "POST",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedErrorCode: "INVALID_JSON_BODY",
  },
  {
    caseName: "POST /login rejects missing phone_number with 400 MISSING_REQUIRED_FIELDS",
    endpointPath: "/api/auth/login",
    method: "POST",
    payload: { password: "SomePassword123!" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELDS",
  },
  {
    caseName: "POST /login rejects empty phone_number with 400 MISSING_REQUIRED_FIELDS",
    endpointPath: "/api/auth/login",
    method: "POST",
    payload: { phone_number: "", password: "SomePassword123!" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELDS",
  },
  {
    caseName: "POST /login rejects missing password with 400 MISSING_REQUIRED_FIELDS",
    endpointPath: "/api/auth/login",
    method: "POST",
    payload: { phone_number: "9000000000" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELDS",
  },
  {
    caseName: "POST /login rejects empty password with 400 MISSING_REQUIRED_FIELDS",
    endpointPath: "/api/auth/login",
    method: "POST",
    payload: { phone_number: "9000000000", password: "" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELDS",
  },
  {
    caseName: "POST /login rejects invalid society_code with 401 AUTHENTICATION_FAILED",
    endpointPath: "/api/auth/login",
    method: "POST",
    payload: {
      phone_number: "9000000000",
      password: "WrongPassword!",
      society_code: "NON_EXISTENT_SOC_999",
    },
    expectedStatus: 401,
    expectedErrorCode: "AUTHENTICATION_FAILED",
  },

  // GET /api/auth/activate-society-admin/context
  {
    caseName: "GET /activate-society-admin/context rejects missing token query param with 400",
    endpointPath: "/api/auth/activate-society-admin/context",
    method: "GET",
    queryString: "",
    expectedStatus: 400,
    expectedErrorCode: "MISSING_BOOTSTRAP_TOKEN",
  },
  {
    caseName: "GET /activate-society-admin/context rejects whitespace-only token with 400",
    endpointPath: "/api/auth/activate-society-admin/context",
    method: "GET",
    queryString: "?token=%20%20%20",
    expectedStatus: 400,
    expectedErrorCode: "MISSING_BOOTSTRAP_TOKEN",
  },
  {
    caseName: "GET /activate-society-admin/context rejects unknown token with 404",
    endpointPath: "/api/auth/activate-society-admin/context",
    method: "GET",
    queryString: "?token=invalid-bootstrap-token-e2e-check",
    expectedStatus: 404,
    expectedErrorCode: "INVALID_BOOTSTRAP_TOKEN",
  },

  // POST /api/auth/activate-society-admin
  {
    caseName: "POST /activate-society-admin rejects invalid JSON body with 400",
    endpointPath: "/api/auth/activate-society-admin",
    method: "POST",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedErrorCode: "INVALID_JSON_BODY",
  },
  {
    caseName: "POST /activate-society-admin rejects missing token with 400",
    endpointPath: "/api/auth/activate-society-admin",
    method: "POST",
    payload: { new_password: "ValidPassword@123" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELDS",
  },
  {
    caseName: "POST /activate-society-admin rejects missing new_password with 400",
    endpointPath: "/api/auth/activate-society-admin",
    method: "POST",
    payload: { token: "sample-bootstrap-token" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELDS",
  },
  {
    caseName: "POST /activate-society-admin rejects 7-char password (min-1) with 400 ACTIVATION_FAILED",
    endpointPath: "/api/auth/activate-society-admin",
    method: "POST",
    payload: { token: "sample-bootstrap-token", new_password: "Pass123" },
    expectedStatus: 400,
    expectedErrorCode: "ACTIVATION_FAILED",
  },
  {
    caseName: "POST /activate-society-admin rejects unknown token with 400 ACTIVATION_FAILED",
    endpointPath: "/api/auth/activate-society-admin",
    method: "POST",
    payload: {
      token: "non-existent-bootstrap-token-000",
      new_password: "ValidPassword@123",
      full_name: "Test Admin",
    },
    expectedStatus: 400,
    expectedErrorCode: "ACTIVATION_FAILED",
  },

  // POST /api/auth/guard/verify-society-code
  {
    caseName: "POST /guard/verify-society-code rejects missing society_code with 400",
    endpointPath: "/api/auth/guard/verify-society-code",
    method: "POST",
    payload: {},
    expectedStatus: 400,
    expectedErrorCode: "MISSING_SOCIETY_CODE",
  },
  {
    caseName: "POST /guard/verify-society-code rejects empty society_code with 400",
    endpointPath: "/api/auth/guard/verify-society-code",
    method: "POST",
    payload: { society_code: "" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_SOCIETY_CODE",
  },
  {
    caseName: "POST /guard/verify-society-code rejects unknown society_code with 404",
    endpointPath: "/api/auth/guard/verify-society-code",
    method: "POST",
    payload: { society_code: "UNKNOWN_CODE_999" },
    expectedStatus: 404,
    expectedErrorCode: "INVALID_SOCIETY_CODE",
  },

  // POST /api/auth/otp/send
  {
    caseName: "POST /otp/send rejects missing phone_number with 400 MISSING_PHONE_NUMBER",
    endpointPath: "/api/auth/otp/send",
    method: "POST",
    payload: { purpose: "MEMBER_REGISTRATION", email: "member@example.com" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_PHONE_NUMBER",
  },
  {
    caseName: "POST /otp/send rejects 9-digit phone (min-1) with 400 OTP_SEND_FAILED",
    endpointPath: "/api/auth/otp/send",
    method: "POST",
    payload: {
      phone_number: "987654321",
      purpose: "MEMBER_REGISTRATION",
      email: "member@example.com",
    },
    expectedStatus: 400,
    expectedErrorCode: "OTP_SEND_FAILED",
  },
  {
    caseName: "POST /otp/send rejects 16-digit phone (max+1) with 400 OTP_SEND_FAILED",
    endpointPath: "/api/auth/otp/send",
    method: "POST",
    payload: {
      phone_number: "1234567890123456",
      purpose: "MEMBER_REGISTRATION",
      email: "member@example.com",
    },
    expectedStatus: 400,
    expectedErrorCode: "OTP_SEND_FAILED",
  },
  {
    caseName: "POST /otp/send rejects invalid purpose with 400 OTP_SEND_FAILED",
    endpointPath: "/api/auth/otp/send",
    method: "POST",
    payload: {
      phone_number: "9876543210",
      purpose: "INVALID_PURPOSE",
      email: "member@example.com",
    },
    expectedStatus: 400,
    expectedErrorCode: "OTP_SEND_FAILED",
  },
  {
    caseName: "POST /otp/send rejects missing email for MEMBER_REGISTRATION with 400 OTP_SEND_FAILED",
    endpointPath: "/api/auth/otp/send",
    method: "POST",
    payload: {
      phone_number: "9876543210",
      purpose: "MEMBER_REGISTRATION",
    },
    expectedStatus: 400,
    expectedErrorCode: "OTP_SEND_FAILED",
  },
  {
    caseName: "POST /otp/send rejects malformed email for MEMBER_REGISTRATION with 400 OTP_SEND_FAILED",
    endpointPath: "/api/auth/otp/send",
    method: "POST",
    payload: {
      phone_number: "9876543210",
      purpose: "MEMBER_REGISTRATION",
      email: "invalid-email-format",
    },
    expectedStatus: 400,
    expectedErrorCode: "OTP_SEND_FAILED",
  },
  {
    caseName: "POST /otp/send rejects >160 char email (max+1) with 400 OTP_SEND_FAILED",
    endpointPath: "/api/auth/otp/send",
    method: "POST",
    payload: {
      phone_number: "9876543210",
      purpose: "MEMBER_REGISTRATION",
      email: `${"a".repeat(155)}@test.com`,
    },
    expectedStatus: 400,
    expectedErrorCode: "OTP_SEND_FAILED",
  },

  // POST /api/auth/otp/verify
  {
    caseName: "POST /otp/verify rejects missing otp_code with 400 MISSING_OTP_FIELDS",
    endpointPath: "/api/auth/otp/verify",
    method: "POST",
    payload: { phone_number: "9876543210" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_OTP_FIELDS",
  },
  {
    caseName: "POST /otp/verify rejects 5-digit otp_code (min-1) with 400 OTP_VERIFICATION_FAILED",
    endpointPath: "/api/auth/otp/verify",
    method: "POST",
    payload: { phone_number: "9876543210", otp_code: "12345" },
    expectedStatus: 400,
    expectedErrorCode: "OTP_VERIFICATION_FAILED",
  },
  {
    caseName: "POST /otp/verify rejects 7-digit otp_code (max+1) with 400 OTP_VERIFICATION_FAILED",
    endpointPath: "/api/auth/otp/verify",
    method: "POST",
    payload: { phone_number: "9876543210", otp_code: "1234567" },
    expectedStatus: 400,
    expectedErrorCode: "OTP_VERIFICATION_FAILED",
  },

  // POST /api/auth/member/register
  {
    caseName: "POST /member/register rejects invalid JSON body with 400 INVALID_JSON_BODY",
    endpointPath: "/api/auth/member/register",
    method: "POST",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedErrorCode: "INVALID_JSON_BODY",
  },
  {
    caseName: "POST /member/register rejects missing required fields with 400 MISSING_REQUIRED_FIELDS",
    endpointPath: "/api/auth/member/register",
    method: "POST",
    payload: { phone_number: "9876543210", full_name: "Incomplete User" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_REQUIRED_FIELDS",
  },
  {
    caseName: "POST /member/register rejects non-numeric society_id with 400 INVALID_SOCIETY_OR_FLAT_ID",
    endpointPath: "/api/auth/member/register",
    method: "POST",
    payload: {
      phone_number: "9876543210",
      verification_token: "token-abc",
      society_id: "not-a-number",
      flat_id: 1,
      full_name: "Test Member",
      resident_type: "OWNER",
      password: "Password123",
    },
    expectedStatus: 400,
    expectedErrorCode: "INVALID_SOCIETY_OR_FLAT_ID",
  },
  {
    caseName: "POST /member/register rejects non-array documents with 400 INVALID_DOCUMENTS_FORMAT",
    endpointPath: "/api/auth/member/register",
    method: "POST",
    payload: {
      phone_number: "9876543210",
      verification_token: "token-abc",
      society_id: 1,
      flat_id: 1,
      full_name: "Test Member",
      resident_type: "OWNER",
      password: "Password123",
      documents: "invalid-string",
    },
    expectedStatus: 400,
    expectedErrorCode: "INVALID_DOCUMENTS_FORMAT",
  },
  {
    caseName: "POST /member/register rejects invalid resident_type with 400 REGISTRATION_FAILED",
    endpointPath: "/api/auth/member/register",
    method: "POST",
    payload: {
      phone_number: "9876543210",
      verification_token: "token-abc",
      society_id: 1,
      flat_id: 1,
      full_name: "Test Member",
      resident_type: "GUEST",
      password: "Password123",
      documents: [],
    },
    expectedStatus: 400,
    expectedErrorCode: "REGISTRATION_FAILED",
  },
  {
    caseName: "POST /member/register rejects 3-char password (min-1) with 400 REGISTRATION_FAILED",
    endpointPath: "/api/auth/member/register",
    method: "POST",
    payload: {
      phone_number: "9876543210",
      verification_token: "token-abc",
      society_id: 1,
      flat_id: 1,
      full_name: "Test Member",
      resident_type: "OWNER",
      password: "123",
      documents: [],
    },
    expectedStatus: 400,
    expectedErrorCode: "REGISTRATION_FAILED",
  },
  {
    caseName: "POST /member/register rejects OWNER missing KYC documents with 400 REGISTRATION_FAILED",
    endpointPath: "/api/auth/member/register",
    method: "POST",
    payload: {
      phone_number: "9876543210",
      verification_token: "token-abc",
      society_id: 1,
      flat_id: 1,
      full_name: "Test Owner",
      resident_type: "OWNER",
      password: "Password123",
      documents: [
        { document_type: "AADHAAR_CARD", file_data_url: "data:image/png;base64,iVBORw0KGgo=" },
      ],
    },
    expectedStatus: 400,
    expectedErrorCode: "REGISTRATION_FAILED",
  },
  {
    caseName: "POST /member/register rejects TENANT missing KYC documents with 400 REGISTRATION_FAILED",
    endpointPath: "/api/auth/member/register",
    method: "POST",
    payload: {
      phone_number: "9876543210",
      verification_token: "token-abc",
      society_id: 1,
      flat_id: 1,
      full_name: "Test Tenant",
      resident_type: "TENANT",
      password: "Password123",
      documents: [
        { document_type: "AADHAAR_CARD", file_data_url: "data:image/png;base64,iVBORw0KGgo=" },
        { document_type: "OWNER_PHOTO", file_data_url: "data:image/png;base64,iVBORw0KGgo=" },
      ],
    },
    expectedStatus: 400,
    expectedErrorCode: "REGISTRATION_FAILED",
  },

  // POST /api/auth/guard/login-passcode
  {
    caseName: "POST /guard/login-passcode rejects missing passcode with 400 MISSING_GUARD_PASSCODE",
    endpointPath: "/api/auth/guard/login-passcode",
    method: "POST",
    payload: { society_code: "SOC001" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_GUARD_PASSCODE",
  },
  {
    caseName: "POST /guard/login-passcode rejects missing society_code with 400 MISSING_GUARD_PASSCODE",
    endpointPath: "/api/auth/guard/login-passcode",
    method: "POST",
    payload: { passcode: "1234" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_GUARD_PASSCODE",
  },

  // POST /api/auth/member/login-otp
  {
    caseName: "POST /member/login-otp rejects missing otp_code with 400 MISSING_OTP_LOGIN_FIELDS",
    endpointPath: "/api/auth/member/login-otp",
    method: "POST",
    payload: { phone_number: "9876543210" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_OTP_LOGIN_FIELDS",
  },
  {
    caseName: "POST /member/login-otp rejects non-numeric society_id with 400 INVALID_SOCIETY_ID",
    endpointPath: "/api/auth/member/login-otp",
    method: "POST",
    payload: { phone_number: "9876543210", otp_code: "123456", society_id: "abc" },
    expectedStatus: 400,
    expectedErrorCode: "INVALID_SOCIETY_ID",
  },
  {
    caseName: "POST /member/login-otp rejects 5-digit otp_code (min-1) with 401 AUTHENTICATION_FAILED",
    endpointPath: "/api/auth/member/login-otp",
    method: "POST",
    payload: { phone_number: "9876543210", otp_code: "12345" },
    expectedStatus: 401,
    expectedErrorCode: "AUTHENTICATION_FAILED",
  },

  // POST /api/auth/member/reset-password
  {
    caseName: "POST /member/reset-password rejects missing new_password with 400 MISSING_RESET_PASSWORD_FIELDS",
    endpointPath: "/api/auth/member/reset-password",
    method: "POST",
    payload: { phone_number: "9876543210", otp_code: "123456" },
    expectedStatus: 400,
    expectedErrorCode: "MISSING_RESET_PASSWORD_FIELDS",
  },
  {
    caseName: "POST /member/reset-password rejects 5-char password (min-1) with 400 PASSWORD_RESET_FAILED",
    endpointPath: "/api/auth/member/reset-password",
    method: "POST",
    payload: { phone_number: "9876543210", otp_code: "123456", new_password: "12345" },
    expectedStatus: 400,
    expectedErrorCode: "PASSWORD_RESET_FAILED",
  },
];

test.describe("A-01 API Contracts — authentication_controller", () => {
  test.describe("Parameterized Input & Schema Validations", () => {
    for (const testCase of VALIDATION_CASES) {
      test(testCase.caseName, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const targetUrl = `${apiBaseUrl}${testCase.endpointPath}${testCase.queryString ?? ""}`;

        const response =
          testCase.method === "GET"
            ? await request.get(targetUrl)
            : testCase.sendRawInvalidJson
              ? await request.post(targetUrl, {
                  headers: { "Content-Type": "application/json" },
                  data: "{invalid-json",
                })
              : await request.post(targetUrl, {
                  data: testCase.payload ?? {},
                });

        expect(response.status()).toBe(testCase.expectedStatus);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe(testCase.expectedErrorCode);
        expect(typeof body.message).toBe("string");
      });
    }
  });

  test.describe("JWT Middleware & RBAC Guards (/api/auth/me & /api/auth/change-password)", () => {
    test("rejects /api/auth/me with 401 MISSING_AUTHORIZATION_HEADER when header is absent", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const response = await request.get(`${apiBaseUrl}/api/auth/me`);
      expect(response.status()).toBe(401);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error_code).toBe("MISSING_AUTHORIZATION_HEADER");
    });

    test("rejects /api/auth/me with 401 INVALID_AUTHORIZATION_FORMAT for non-Bearer scheme", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const invalidHeaders = ["Basic dXNlcjpwYXNz", "Bearer", "Token abcdef"];

      for (const headerValue of invalidHeaders) {
        const response = await request.get(`${apiBaseUrl}/api/auth/me`, {
          headers: { Authorization: headerValue },
        });
        expect(response.status()).toBe(401);
        const body = await response.json();
        expect(body.error_code).toBe("INVALID_AUTHORIZATION_FORMAT");
      }
    });

    test("rejects /api/auth/me with 401 INVALID_AUTHENTICATION_TOKEN for tampered JWT", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const tamperedJwt =
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoxLCJ1c2VyX3JvbGUiOiJTVVBFUl9BRE1JTiJ9.invalid_signature_xyz";
      const response = await request.get(`${apiBaseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${tamperedJwt}` },
      });
      expect(response.status()).toBe(401);
      const body = await response.json();
      expect(body.error_code).toBe("INVALID_AUTHENTICATION_TOKEN");
    });

    test("rejects /api/auth/change-password without token (401) and with invalid payload (400)", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();

      const unauthResponse = await request.post(
        `${apiBaseUrl}/api/auth/change-password`,
        { data: { new_password: "NewPassword@123" } }
      );
      expect(unauthResponse.status()).toBe(401);

      const adminSession = await authenticateSocietyAdminViaApi(request);
      const missingNewPasswordResp = await request.post(
        `${apiBaseUrl}/api/auth/change-password`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: { current_password: "anything" },
        }
      );
      expect(missingNewPasswordResp.status()).toBe(400);
      const missingBody = await missingNewPasswordResp.json();
      expect(missingBody.error_code).toBe("MISSING_NEW_PASSWORD");

      const shortPasswordResp = await request.post(
        `${apiBaseUrl}/api/auth/change-password`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: { current_password: "anything", new_password: "12345" },
        }
      );
      expect(shortPasswordResp.status()).toBe(400);
      const shortBody = await shortPasswordResp.json();
      expect(shortBody.error_code).toBe("PASSWORD_CHANGE_FAILED");

      const wrongCurrentResp = await request.post(
        `${apiBaseUrl}/api/auth/change-password`,
        {
          headers: { Authorization: `Bearer ${adminSession.accessToken}` },
          data: {
            current_password: "DefinitelyWrongPassword!999",
            new_password: "ValidNewPassword@123",
          },
        }
      );
      expect(wrongCurrentResp.status()).toBe(400);
      const wrongBody = await wrongCurrentResp.json();
      expect(wrongBody.error_code).toBe("PASSWORD_CHANGE_FAILED");
    });

    test("returns full RBAC claims on GET /api/auth/me for SUPER_ADMIN, SOCIETY_ADMIN, GUARD, and RESIDENT", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();

      const superAdmin = await authenticateSuperAdminViaApi(request);
      const superMe = await request.get(`${apiBaseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${superAdmin.accessToken}` },
      });
      expect(superMe.status()).toBe(200);
      const superMeBody = await superMe.json();
      expect(superMeBody.data.user.user_role).toBe("SUPER_ADMIN");

      const societyAdmin = await authenticateSocietyAdminViaApi(request);
      const adminMe = await request.get(`${apiBaseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${societyAdmin.accessToken}` },
      });
      expect(adminMe.status()).toBe(200);
      const adminMeBody = await adminMe.json();
      expect(adminMeBody.data.user.user_role).toBe("SOCIETY_ADMIN");
      expect(Array.isArray(adminMeBody.data.user.web_permissions)).toBe(true);

      const guard = await authenticateGuardViaApi(request);
      const guardMe = await request.get(`${apiBaseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${guard.accessToken}` },
      });
      expect(guardMe.status()).toBe(200);
      const guardMeBody = await guardMe.json();
      expect(guardMeBody.data.user.user_role).toBe("SECURITY_GUARD");

      const member = await authenticateMemberViaOtpApi(request);
      const memberMe = await request.get(`${apiBaseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${member.accessToken}` },
      });
      expect(memberMe.status()).toBe(200);
      const memberMeBody = await memberMe.json();
      expect(memberMeBody.data.user.user_role).toBe("RESIDENT");
      expect(Array.isArray(memberMeBody.data.user.mobile_permissions)).toBe(true);
    });
  });

  test.describe("Role Login, Portal Mode, Onboarding Discovery & OTP Lifecycle", () => {
    test("enforces portal_mode=MEMBER restriction for non-RESIDENT accounts on /api/auth/login", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminPhone = process.env.E2E_ADMIN_PHONE || "";
      const adminPassword = process.env.E2E_ADMIN_PASSWORD || "";
      if (!adminPhone || !adminPassword) {
        const superPhone = process.env.E2E_SUPER_ADMIN_PHONE || "9000000000";
        const superPassword =
          process.env.E2E_SUPER_ADMIN_PASSWORD || "E2eSuperAdmin@2026!";
        const blockedResponse = await request.post(`${apiBaseUrl}/api/auth/login`, {
          data: {
            phone_number: superPhone,
            password: superPassword,
            portal_mode: "MEMBER",
          },
        });
        expect(blockedResponse.status()).toBe(401);
        const blockedBody = await blockedResponse.json();
        expect(blockedBody.error_code).toBe("AUTHENTICATION_FAILED");
        return;
      }

      const blockedAdminResponse = await request.post(`${apiBaseUrl}/api/auth/login`, {
        data: {
          phone_number: adminPhone,
          password: adminPassword,
          portal_mode: "MEMBER",
        },
      });
      expect(blockedAdminResponse.status()).toBe(401);
      const blockedBody = await blockedAdminResponse.json();
      expect(blockedBody.error_code).toBe("AUTHENTICATION_FAILED");
    });

    test("lists active societies on GET /api/auth/societies and returns 404 for unknown topology", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const societiesResponse = await request.get(`${apiBaseUrl}/api/auth/societies`);
      expect(societiesResponse.status()).toBe(200);
      const societiesBody = await societiesResponse.json();
      expect(societiesBody.success).toBe(true);
      expect(Array.isArray(societiesBody.data.societies)).toBe(true);

      if (societiesBody.data.societies.length > 0) {
        const firstSocietyId = societiesBody.data.societies[0].society_id;
        const topologyResponse = await request.get(
          `${apiBaseUrl}/api/auth/societies/${firstSocietyId}/topology`
        );
        expect(topologyResponse.status()).toBe(200);
        const topologyBody = await topologyResponse.json();
        expect(topologyBody.success).toBe(true);
        expect(Array.isArray(topologyBody.data.wings)).toBe(true);
        expect(Array.isArray(topologyBody.data.flats)).toBe(true);
      }

      const missingTopologyResponse = await request.get(
        `${apiBaseUrl}/api/auth/societies/99999999/topology`
      );
      expect(missingTopologyResponse.status()).toBe(404);
      const missingBody = await missingTopologyResponse.json();
      expect(missingBody.error_code).toBe("SOCIETY_NOT_FOUND");

      const nonNumericTopologyResponse = await request.get(
        `${apiBaseUrl}/api/auth/societies/abc/topology`
      );
      expect(nonNumericTopologyResponse.status()).toBe(404);
    });

    test("verifies guard society code and authenticates guard via passcode", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const societyCode = process.env.E2E_SOCIETY_CODE || "";
      if (societyCode) {
        const verifyResp = await request.post(
          `${apiBaseUrl}/api/auth/guard/verify-society-code`,
          { data: { society_code: ` ${societyCode.toLowerCase()} ` } }
        );
        expect(verifyResp.status()).toBe(200);
        const verifyBody = await verifyResp.json();
        expect(verifyBody.success).toBe(true);
        expect(verifyBody.data.society_unique_code).toBe(societyCode.toUpperCase());
      }

      const guardSession = await authenticateGuardViaApi(request);
      expect(guardSession.accessToken.length).toBeGreaterThan(20);
      expect(guardSession.userRecord.user_role).toBe("SECURITY_GUARD");
    });

    test("completes registration OTP send -> verify flow and rejects email mismatch", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const uniqueSuffix = String(Date.now()).slice(-8);
      const testPhone = `98${uniqueSuffix}`;
      const testEmail = `e2e.auth.${uniqueSuffix}@smartnivas.test`;

      const sendOtpResp = await request.post(`${apiBaseUrl}/api/auth/otp/send`, {
        data: {
          phone_number: `+91 ${testPhone}`,
          purpose: "MEMBER_REGISTRATION",
          email: ` ${testEmail.toUpperCase()} `,
        },
      });
      expect(sendOtpResp.status()).toBe(200);
      const sendOtpBody = await sendOtpResp.json();
      expect(sendOtpBody.success).toBe(true);
      expect(sendOtpBody.data.phone_number).toBe(testPhone);
      expect(sendOtpBody.data.expires_in_seconds).toBe(600);

      if (sendOtpBody.data.debug_otp) {
        const mismatchEmailResp = await request.post(
          `${apiBaseUrl}/api/auth/otp/verify`,
          {
            data: {
              phone_number: testPhone,
              otp_code: sendOtpBody.data.debug_otp,
              email: "different.user@smartnivas.test",
            },
          }
        );
        expect(mismatchEmailResp.status()).toBe(400);
        const mismatchBody = await mismatchEmailResp.json();
        expect(mismatchBody.error_code).toBe("OTP_VERIFICATION_FAILED");

        const verifyResp = await request.post(`${apiBaseUrl}/api/auth/otp/verify`, {
          data: {
            phone_number: testPhone,
            otp_code: sendOtpBody.data.debug_otp,
            email: testEmail,
          },
        });
        expect(verifyResp.status()).toBe(200);
        const verifyBody = await verifyResp.json();
        expect(verifyBody.success).toBe(true);
        expect(typeof verifyBody.data.verification_token).toBe("string");
      }
    });

    test("authenticates approved member via OTP login endpoint", async ({
      request,
    }) => {
      const memberSession = await authenticateMemberViaOtpApi(request);
      expect(memberSession.accessToken.length).toBeGreaterThan(20);
      expect(memberSession.userRecord.user_role).toBe("RESIDENT");
    });

    test("rejects unapproved/unknown phone for PASSWORD_RESET OTP send with 400", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const sendResetResp = await request.post(`${apiBaseUrl}/api/auth/otp/send`, {
        data: {
          phone_number: "9000099999",
          purpose: "PASSWORD_RESET",
        },
      });
      expect(sendResetResp.status()).toBe(400);
      const body = await sendResetResp.json();
      expect(body.error_code).toBe("OTP_SEND_FAILED");
    });
  });
});
