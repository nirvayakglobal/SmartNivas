import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  authenticateSuperAdminViaApi,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface SwaggerRouteSpec {
  routeName: string;
  method: HttpMethod;
  path: string;
  expectedContentType: string;
}

const ALL_SWAGGER_ROUTES: SwaggerRouteSpec[] = [
  {
    routeName: "GET /api/openapi.json",
    method: "GET",
    path: "/api/openapi.json",
    expectedContentType: "application/json",
  },
  {
    routeName: "GET /api/docs",
    method: "GET",
    path: "/api/docs",
    expectedContentType: "text/html",
  },
  {
    routeName: "GET /api/docs/",
    method: "GET",
    path: "/api/docs/",
    expectedContentType: "text/html",
  },
];

const UNSUPPORTED_METHODS: Array<Exclude<HttpMethod, "GET">> = [
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
];

const PUBLIC_OPENAPI_PATHS = new Set<string>([
  "/api/health",
  "/api/auth/login",
  "/api/auth/activate-society-admin",
]);

const EXPECTED_TAG_PREFIX_RULES: Array<{ prefix: string; tag: string }> = [
  { prefix: "/api/auth", tag: "Auth" },
  { prefix: "/api/central", tag: "Central CRM" },
  { prefix: "/api/admin/billing", tag: "Society Admin - Billing" },
  {
    prefix: "/api/admin/accounts-payable",
    tag: "Society Admin - Accounts Payable",
  },
  { prefix: "/api/admin/helpdesk", tag: "Society Admin - Helpdesk" },
  { prefix: "/api/admin/staff", tag: "Society Admin - Daily Staff" },
  { prefix: "/api/admin", tag: "Society Admin" },
  { prefix: "/api/health", tag: "System" },
];

function expectedTagForPath(pathKey: string): string {
  for (const rule of EXPECTED_TAG_PREFIX_RULES) {
    if (pathKey.startsWith(rule.prefix)) {
      return rule.tag;
    }
  }
  return "API";
}

interface QueryEdgeCase {
  caseName: string;
  endpointPath: string;
  queryString: string;
}

const QUERY_EDGE_CASES: QueryEdgeCase[] = [
  {
    caseName: "GET /api/openapi.json ignores unknown format query param",
    endpointPath: "/api/openapi.json",
    queryString: "?format=yaml",
  },
  {
    caseName: "GET /api/openapi.json ignores version/cache-buster query params",
    endpointPath: "/api/openapi.json",
    queryString: "?v=3.0.3&nocache=1",
  },
  {
    caseName: "GET /api/openapi.json handles special characters in query param",
    endpointPath: "/api/openapi.json",
    queryString: "?filter=%3Cscript%3Ealert(1)%3C%2Fscript%3E",
  },
  {
    caseName: "GET /api/docs ignores Swagger UI deep-link query params",
    endpointPath: "/api/docs",
    queryString: "?urls.primaryName=SmartNivas&filter=auth",
  },
  {
    caseName: "GET /api/docs/ ignores trailing whitespace-encoded query params",
    endpointPath: "/api/docs/",
    queryString: "?q=%20%20test%20%20",
  },
];

interface OpenApiOperation {
  tags?: string[];
  summary?: string;
  description?: string;
  parameters?: Array<{
    name: string;
    in: string;
    required: boolean;
    schema: { type: string };
  }>;
  requestBody?: {
    required: boolean;
    content?: {
      "application/json"?: {
        schema?: {
          type?: string;
          required?: string[];
          additionalProperties?: boolean;
          properties?: Record<string, unknown>;
        };
      };
    };
  };
  responses?: Record<string, { description: string }>;
  security?: Array<Record<string, unknown[]>>;
}

interface OpenApiDocument {
  openapi: string;
  info: {
    title: string;
    version: string;
    description: string;
  };
  servers: Array<{ url: string }>;
  components: {
    securitySchemes: {
      BearerAuth: {
        type: string;
        scheme: string;
        bearerFormat: string;
      };
    };
  };
  paths: Record<string, Record<string, OpenApiOperation>>;
}

/**
 * Helper to fetch /api/openapi.json; returns null when docs are disabled in production (404).
 */
async function fetchOpenApiSpecOrAssertDisabled(
  request: Parameters<typeof resolveApiBaseUrl> extends never ? never : any
): Promise<OpenApiDocument | null> {
  const apiBaseUrl = resolveApiBaseUrl();
  const response = await request.get(`${apiBaseUrl}/api/openapi.json`);

  if (response.status() === 404) {
    const errorBody = await response.json();
    expect(errorBody.success).toBe(false);
    expect(errorBody.message).toBe("API docs are disabled in production.");
    return null;
  }

  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/json");
  return (await response.json()) as OpenApiDocument;
}

test.describe("A-14: Swagger Docs Controller API Contracts", () => {
  test.describe("Route availability, content-type & production gate", () => {
    for (const route of ALL_SWAGGER_ROUTES) {
      test(`${route.routeName} returns 200 with ${route.expectedContentType} or 404 production-disabled JSON`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const response = await request.get(`${apiBaseUrl}${route.path}`);

        expect([200, 404]).toContain(response.status());
        if (response.status() === 404) {
          const body = await response.json();
          expect(body).toEqual({
            success: false,
            message: "API docs are disabled in production.",
          });
        } else {
          expect(response.headers()["content-type"]).toContain(
            route.expectedContentType
          );
        }
      });
    }
  });

  test.describe("Unsupported HTTP methods return 405 Method Not Allowed", () => {
    for (const route of ALL_SWAGGER_ROUTES) {
      for (const method of UNSUPPORTED_METHODS) {
        test(`${method} ${route.path} rejects unsupported method with 405`, async ({
          request,
        }) => {
          const apiBaseUrl = resolveApiBaseUrl();
          const response = await request.fetch(`${apiBaseUrl}${route.path}`, {
            method,
            data: { probe: true },
          });

          expect(response.status()).toBe(405);
        });
      }
    }
  });

  test.describe("Query parameter resilience", () => {
    for (const edgeCase of QUERY_EDGE_CASES) {
      test(edgeCase.caseName, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const response = await request.get(
          `${apiBaseUrl}${edgeCase.endpointPath}${edgeCase.queryString}`
        );
        expect([200, 404]).toContain(response.status());
      });
    }
  });

  test.describe("OpenAPI 3.0.3 schema structure & contract validation", () => {
    test("OpenAPI root metadata, servers & BearerAuth securityScheme match spec", async ({
      request,
    }) => {
      const spec = await fetchOpenApiSpecOrAssertDisabled(request);
      if (!spec) return;

      expect(spec.openapi).toBe("3.0.3");
      expect(spec.info.title).toBe("Smart Nivas API (Niravayak Global)");
      expect(spec.info.version).toBe("1.0.0");
      expect(spec.info.description).toContain("POST /api/auth/login");
      expect(spec.info.description).toContain("Authorize");

      expect(Array.isArray(spec.servers)).toBe(true);
      expect(spec.servers.length).toBeGreaterThan(0);
      expect(spec.servers[0].url).toMatch(/^https?:\/\/.+/);
      expect(spec.servers[0].url.endsWith("/")).toBe(false);

      expect(spec.components.securitySchemes.BearerAuth).toEqual({
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      });

      expect(Object.keys(spec.paths).length).toBeGreaterThan(10);
    });

    test("OpenAPI paths exclude docs routes, start with /api/, and convert Flask <param> syntax", async ({
      request,
    }) => {
      const spec = await fetchOpenApiSpecOrAssertDisabled(request);
      if (!spec) return;

      const pathKeys = Object.keys(spec.paths);
      expect(pathKeys).not.toContain("/api/openapi.json");
      expect(pathKeys).not.toContain("/api/docs");
      expect(pathKeys).not.toContain("/api/docs/");

      for (const pathKey of pathKeys) {
        expect(pathKey.startsWith("/api/")).toBe(true);
        expect(pathKey).not.toMatch(/<[^>]+>/);

        const pathParamMatches = [...pathKey.matchAll(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g)].map(
          (match) => match[1]
        );
        const pathItem = spec.paths[pathKey];
        const methods = Object.keys(pathItem);
        expect(methods.length).toBeGreaterThan(0);

        for (const methodKey of methods) {
          expect(["get", "post", "put", "patch", "delete"]).toContain(
            methodKey
          );
          const operation = pathItem[methodKey];
          if (pathParamMatches.length > 0) {
            expect(Array.isArray(operation.parameters)).toBe(true);
            const declaredParamNames = (operation.parameters || []).map(
              (param) => param.name
            );
            for (const expectedParam of pathParamMatches) {
              expect(declaredParamNames).toContain(expectedParam);
            }
            for (const param of operation.parameters || []) {
              expect(param.in).toBe("path");
              expect(param.required).toBe(true);
              expect(["integer", "string"]).toContain(param.schema.type);
            }
          }
        }
      }
    });

    test("OpenAPI operations have valid tags, summaries, and standard 200/400/401 responses", async ({
      request,
    }) => {
      const spec = await fetchOpenApiSpecOrAssertDisabled(request);
      if (!spec) return;

      for (const [pathKey, pathItem] of Object.entries(spec.paths)) {
        const expectedTag = expectedTagForPath(pathKey);
        for (const [methodKey, operation] of Object.entries(pathItem)) {
          expect(operation.tags).toEqual([expectedTag]);
          expect(typeof operation.summary).toBe("string");
          expect((operation.summary || "").length).toBeGreaterThan(0);
          expect((operation.summary || "").length).toBeLessThanOrEqual(120);

          expect(operation.responses).toMatchObject({
            "200": { description: "Success" },
            "400": { description: "Bad Request" },
            "401": { description: "Unauthorized" },
          });

          if (["post", "put", "patch"].includes(methodKey)) {
            expect(operation.requestBody).toBeDefined();
          } else {
            expect(operation.requestBody).toBeUndefined();
          }
        }
      }
    });

    test("OpenAPI security rules mark public endpoints unauthenticated and protected endpoints with BearerAuth", async ({
      request,
    }) => {
      const spec = await fetchOpenApiSpecOrAssertDisabled(request);
      if (!spec) return;

      expect(spec.paths["/api/health"]?.get).toBeDefined();
      expect(spec.paths["/api/auth/login"]?.post).toBeDefined();

      for (const [pathKey, pathItem] of Object.entries(spec.paths)) {
        for (const operation of Object.values(pathItem)) {
          if (PUBLIC_OPENAPI_PATHS.has(pathKey)) {
            expect(operation.security).toBeUndefined();
          } else {
            expect(operation.security).toEqual([{ BearerAuth: [] }]);
          }
        }
      }
    });

    test("POST /api/auth/login requestBody schema enforces phone_number and password", async ({
      request,
    }) => {
      const spec = await fetchOpenApiSpecOrAssertDisabled(request);
      if (!spec) return;

      const loginOperation = spec.paths["/api/auth/login"]?.post;
      expect(loginOperation).toBeDefined();
      expect(loginOperation?.requestBody?.required).toBe(true);

      const jsonSchema =
        loginOperation?.requestBody?.content?.["application/json"]?.schema;
      expect(jsonSchema?.type).toBe("object");
      expect(jsonSchema?.required).toEqual(["phone_number", "password"]);
      expect(jsonSchema?.properties).toHaveProperty("phone_number");
      expect(jsonSchema?.properties).toHaveProperty("password");
      expect(jsonSchema?.properties).toHaveProperty("society_code");
    });

    test("All TAG_PREFIX_RULES categories are represented in OpenAPI paths", async ({
      request,
    }) => {
      const spec = await fetchOpenApiSpecOrAssertDisabled(request);
      if (!spec) return;

      const observedTags = new Set<string>();
      for (const pathItem of Object.values(spec.paths)) {
        for (const operation of Object.values(pathItem)) {
          for (const tag of operation.tags || []) {
            observedTags.add(tag);
          }
        }
      }

      for (const rule of EXPECTED_TAG_PREFIX_RULES) {
        expect(observedTags.has(rule.tag)).toBe(true);
      }
      expect(observedTags.has("API")).toBe(true);
    });
  });

  test.describe("Swagger UI HTML document verification", () => {
    for (const docsPath of ["/api/docs", "/api/docs/"]) {
      test(`GET ${docsPath} serves valid Swagger UI HTML pointing to /api/openapi.json`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const response = await request.get(`${apiBaseUrl}${docsPath}`);

        if (response.status() === 404) {
          const body = await response.json();
          expect(body.message).toBe("API docs are disabled in production.");
          return;
        }

        expect(response.status()).toBe(200);
        expect(response.headers()["content-type"]).toContain("text/html");

        const html = await response.text();
        expect(html).toContain("<!DOCTYPE html>");
        expect(html).toContain(
          "<title>Smart Nivas — API Docs (Swagger UI)</title>"
        );
        expect(html).toContain('<div id="swagger-ui"></div>');
        expect(html).toContain("swagger-ui-dist@5/swagger-ui.css");
        expect(html).toContain("swagger-ui-dist@5/swagger-ui-bundle.js");
        expect(html).toContain('url: "/api/openapi.json"');
        expect(html).toContain('dom_id: "#swagger-ui"');
        expect(html).toContain("persistAuthorization: true");
      });
    }
  });

  test.describe("Authentication & header compatibility", () => {
    test("GET /api/openapi.json succeeds without auth and with malformed Bearer token", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const unauthResponse = await request.get(`${apiBaseUrl}/api/openapi.json`);
      expect([200, 404]).toContain(unauthResponse.status());

      const malformedAuthResponse = await request.get(
        `${apiBaseUrl}/api/openapi.json`,
        {
          headers: { Authorization: "Bearer malformed.jwt.token" },
        }
      );
      expect([200, 404]).toContain(malformedAuthResponse.status());
    });

    test("Authenticated Super Admin, Society Admin, Member, and Guard tokens can access Swagger endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdmin = await authenticateSuperAdminViaApi(request);
      const societyAdmin = await authenticateSocietyAdminViaApi(request);
      const member = await authenticateMemberViaOtpApi(request);
      const guard = await authenticateGuardViaApi(request);

      const sessions = [
        { role: "SuperAdmin", token: superAdmin.accessToken },
        { role: "SocietyAdmin", token: societyAdmin.accessToken },
        { role: "Member", token: member.accessToken },
        { role: "Guard", token: guard.accessToken },
      ];

      for (const session of sessions) {
        const specResponse = await request.get(
          `${apiBaseUrl}/api/openapi.json`,
          {
            headers: { Authorization: `Bearer ${session.token}` },
          }
        );
        expect([200, 404]).toContain(specResponse.status());

        const docsResponse = await request.get(`${apiBaseUrl}/api/docs`, {
          headers: { Authorization: `Bearer ${session.token}` },
        });
        expect([200, 404]).toContain(docsResponse.status());
      }
    });
  });

  test.describe("Mocked negative API & network error states", () => {
    for (const statusCode of [400, 401, 403, 404, 500]) {
      test(`Handles mocked ${statusCode} response on /api/openapi.json cleanly`, async ({
        page,
      }) => {
        await page.route("**/api/openapi.json", async (route) => {
          await route.fulfill({
            status: statusCode,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: `Mocked error ${statusCode}`,
            }),
          });
        });

        const result = await page.evaluate(async () => {
          const response = await fetch("/api/openapi.json");
          const body = await response.json();
          return { status: response.status, body };
        });

        expect(result.status).toBe(statusCode);
        expect(result.body.success).toBe(false);
        expect(result.body.message).toBe(`Mocked error ${statusCode}`);
      });
    }

    test("Handles mocked network failure on /api/docs cleanly", async ({
      page,
    }) => {
      await page.route("**/api/docs", async (route) => {
        await route.abort("failed");
      });

      const failed = await page.evaluate(async () => {
        try {
          await fetch("/api/docs");
          return false;
        } catch {
          return true;
        }
      });

      expect(failed).toBe(true);
    });
  });
});
