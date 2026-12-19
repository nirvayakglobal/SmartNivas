# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: api-contracts-isolation-and-rbac.spec.ts >> API Contracts — Zero-Knowledge Isolation, Guard Privacy & RBAC >> enforces bifurcated Committee RBAC permissions on mobile endpoints
- Location: web\specs\api-contracts-isolation-and-rbac.spec.ts:57:3

# Error details

```
Error: expect(received).toBeTruthy()

Received: false
```

# Test source

```ts
  1   | import { APIRequestContext, Page, expect } from "@playwright/test";
  2   | import fs from "fs";
  3   | import path from "path";
  4   | 
  5   | interface LegacyRunStateFallback {
  6   |   societyCode?: string;
  7   |   adminPhone?: string;
  8   |   adminPassword?: string;
  9   |   residentPhone?: string;
  10  |   guardPasscode?: string;
  11  | }
  12  | 
  13  | function loadLegacyRunStateFallback(): LegacyRunStateFallback {
  14  |   const runStatePath = path.resolve(
  15  |     __dirname,
  16  |     "../../../../e2e/.auth/run-state.json"
  17  |   );
  18  |   if (!fs.existsSync(runStatePath)) {
  19  |     return {};
  20  |   }
  21  |   try {
  22  |     return JSON.parse(
  23  |       fs.readFileSync(runStatePath, "utf-8")
  24  |     ) as LegacyRunStateFallback;
  25  |   } catch {
  26  |     return {};
  27  |   }
  28  | }
  29  | 
  30  | export interface AuthenticatedSession {
  31  |   accessToken: string;
  32  |   userRecord: Record<string, unknown>;
  33  |   societyProfile?: Record<string, unknown>;
  34  | }
  35  | 
  36  | export interface ApiClientConfig {
  37  |   apiBaseUrl: string;
  38  | }
  39  | 
  40  | export function resolveApiBaseUrl(): string {
  41  |   return process.env.E2E_API_BASE_URL || "http://127.0.0.1:5002";
  42  | }
  43  | 
  44  | export async function authenticateSuperAdminViaApi(
  45  |   request: APIRequestContext,
  46  |   credentials?: { phone?: string; password?: string }
  47  | ): Promise<AuthenticatedSession> {
  48  |   const apiBaseUrl = resolveApiBaseUrl();
  49  |   const phone =
  50  |     credentials?.phone ||
  51  |     process.env.E2E_SUPER_ADMIN_PHONE ||
  52  |     "9000000000";
  53  |   const password =
  54  |     credentials?.password ||
  55  |     process.env.E2E_SUPER_ADMIN_PASSWORD ||
  56  |     "E2eSuperAdmin@2026!";
  57  | 
  58  |   const loginResponse = await request.post(`${apiBaseUrl}/api/auth/login`, {
  59  |     data: { identifier: phone, password },
  60  |   });
  61  |   expect(loginResponse.ok()).toBeTruthy();
  62  | 
  63  |   const loginBody = await loginResponse.json();
  64  |   return {
  65  |     accessToken: loginBody.data.access_token,
  66  |     userRecord: loginBody.data.user,
  67  |   };
  68  | }
  69  | 
  70  | export async function authenticateSocietyAdminViaApi(
  71  |   request: APIRequestContext,
  72  |   credentials?: { phone?: string; password?: string }
  73  | ): Promise<AuthenticatedSession> {
  74  |   const fallbackState = loadLegacyRunStateFallback();
  75  |   const apiBaseUrl = resolveApiBaseUrl();
  76  |   const phone =
  77  |     credentials?.phone ||
  78  |     process.env.E2E_ADMIN_PHONE ||
  79  |     fallbackState.adminPhone ||
  80  |     "";
  81  |   const password =
  82  |     credentials?.password ||
  83  |     process.env.E2E_ADMIN_PASSWORD ||
  84  |     fallbackState.adminPassword ||
  85  |     "";
  86  | 
  87  |   if (!phone || !password) {
  88  |     throw new Error(
  89  |       "Missing E2E_ADMIN_PHONE or E2E_ADMIN_PASSWORD in tests/e2e/.env"
  90  |     );
  91  |   }
  92  | 
  93  |   const loginResponse = await request.post(`${apiBaseUrl}/api/auth/login`, {
  94  |     data: { identifier: phone, password },
  95  |   });
> 96  |   expect(loginResponse.ok()).toBeTruthy();
      |                              ^ Error: expect(received).toBeTruthy()
  97  | 
  98  |   const loginBody = await loginResponse.json();
  99  |   return {
  100 |     accessToken: loginBody.data.access_token,
  101 |     userRecord: loginBody.data.user,
  102 |     societyProfile: loginBody.data.society,
  103 |   };
  104 | }
  105 | 
  106 | export async function authenticateGuardViaApi(
  107 |   request: APIRequestContext,
  108 |   credentials?: { societyCode?: string; passcode?: string }
  109 | ): Promise<AuthenticatedSession> {
  110 |   const fallbackState = loadLegacyRunStateFallback();
  111 |   const apiBaseUrl = resolveApiBaseUrl();
  112 |   const societyCode =
  113 |     credentials?.societyCode ||
  114 |     process.env.E2E_SOCIETY_CODE ||
  115 |     fallbackState.societyCode ||
  116 |     "";
  117 |   const passcode =
  118 |     credentials?.passcode ||
  119 |     process.env.E2E_GUARD_PASSCODE ||
  120 |     fallbackState.guardPasscode ||
  121 |     "";
  122 | 
  123 |   if (!societyCode || !passcode) {
  124 |     throw new Error(
  125 |       "Missing E2E_SOCIETY_CODE or E2E_GUARD_PASSCODE in tests/e2e/.env"
  126 |     );
  127 |   }
  128 | 
  129 |   const loginResponse = await request.post(
  130 |     `${apiBaseUrl}/api/auth/guard/login-passcode`,
  131 |     {
  132 |       data: { society_code: societyCode, passcode },
  133 |     }
  134 |   );
  135 |   expect(loginResponse.ok()).toBeTruthy();
  136 | 
  137 |   const loginBody = await loginResponse.json();
  138 |   return {
  139 |     accessToken: loginBody.data.access_token,
  140 |     userRecord: loginBody.data.user,
  141 |   };
  142 | }
  143 | 
  144 | export async function authenticateMemberViaOtpApi(
  145 |   request: APIRequestContext,
  146 |   residentPhone?: string
  147 | ): Promise<AuthenticatedSession> {
  148 |   const fallbackState = loadLegacyRunStateFallback();
  149 |   const apiBaseUrl = resolveApiBaseUrl();
  150 |   const targetPhone =
  151 |     residentPhone ||
  152 |     process.env.E2E_RESIDENT_PHONE ||
  153 |     fallbackState.residentPhone ||
  154 |     "";
  155 |   if (!targetPhone) {
  156 |     throw new Error("Missing E2E_RESIDENT_PHONE in tests/e2e/.env");
  157 |   }
  158 | 
  159 |   const otpResponse = await request.post(`${apiBaseUrl}/api/auth/otp/send`, {
  160 |     data: { phone_number: targetPhone, purpose: "MEMBER_LOGIN" },
  161 |   });
  162 |   expect(otpResponse.ok()).toBeTruthy();
  163 |   const otpBody = await otpResponse.json();
  164 |   const debugOtp = otpBody?.data?.debug_otp;
  165 |   expect(debugOtp).toBeTruthy();
  166 | 
  167 |   const loginResponse = await request.post(
  168 |     `${apiBaseUrl}/api/auth/member/login-otp`,
  169 |     {
  170 |       data: { phone_number: targetPhone, otp_code: debugOtp },
  171 |     }
  172 |   );
  173 |   expect(loginResponse.ok()).toBeTruthy();
  174 | 
  175 |   const loginBody = await loginResponse.json();
  176 |   return {
  177 |     accessToken: loginBody.data.access_token,
  178 |     userRecord: loginBody.data.user,
  179 |   };
  180 | }
  181 | 
  182 | export async function injectWebAdminSession(
  183 |   page: Page,
  184 |   session: AuthenticatedSession
  185 | ): Promise<void> {
  186 |   await page.goto("/Society/Admin/login");
  187 |   await page.evaluate((authSession) => {
  188 |     window.localStorage.setItem(
  189 |       "smart_nivas_auth_token",
  190 |       authSession.accessToken
  191 |     );
  192 |     window.localStorage.setItem(
  193 |       "smart_nivas_user_profile",
  194 |       JSON.stringify(authSession.userRecord)
  195 |     );
  196 |     if (authSession.societyProfile) {
```