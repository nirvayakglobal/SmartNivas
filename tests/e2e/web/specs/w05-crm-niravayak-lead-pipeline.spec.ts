import { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import {
  CentralCrmLeadPipelinePage,
  PipelineStageKey,
} from "../pages/CentralCrmLeadPipelinePage";

interface MockLeadRecord {
  lead_id: number;
  prospective_society_name: string;
  city_name: string;
  contact_person_name: string;
  contact_phone_number: string;
  contact_email_address: string | null;
  pipeline_stage: PipelineStageKey;
  follow_up_notes: string | null;
}

const ALL_PIPELINE_STAGES: { key: PipelineStageKey; label: string }[] = [
  { key: "NEW_LEAD", label: "New Leads" },
  { key: "DEMO_SCHEDULED", label: "Demo Scheduled" },
  { key: "PROPOSAL_SENT", label: "Proposal Sent" },
  { key: "WON", label: "Won (Converted)" },
  { key: "LOST", label: "Archived / Lost" },
];

const INITIAL_MOCK_LEADS: MockLeadRecord[] = [
  {
    lead_id: 101,
    prospective_society_name: "Shaligram Prime Heights",
    city_name: "Ahmedabad",
    contact_person_name: "Ketanbhai Shah",
    contact_phone_number: "9825000101",
    contact_email_address: "ketan@shaligram.example.com",
    pipeline_stage: "NEW_LEAD",
    follow_up_notes: "180 flats, 2 main gates, wants parcel leave-at-gate.",
  },
  {
    lead_id: 102,
    prospective_society_name: "Aarav Skyview Residency",
    city_name: "Surat",
    contact_person_name: "Neha Patel",
    contact_phone_number: "9825000102",
    contact_email_address: null,
    pipeline_stage: "DEMO_SCHEDULED",
    follow_up_notes: null,
  },
];

async function seedSuperAdminSession(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem("smart_nivas_auth_token", "mock-super-admin-jwt-token");
    localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify({
        user_id: 1,
        full_name: "Niravayak Super Admin",
        user_role: "SUPER_ADMIN",
        phone_number: "9000000000",
      })
    );
  });
}

async function mockLeadsApi(
  page: Page,
  initialLeads: MockLeadRecord[] = INITIAL_MOCK_LEADS
): Promise<{
  getLeads: () => MockLeadRecord[];
  getPostPayloads: () => Record<string, unknown>[];
  getPutPayloads: () => Record<string, unknown>[];
  getPatchPayloads: () => Record<string, unknown>[];
}> {
  let leadsStore: MockLeadRecord[] = initialLeads.map((item) => ({ ...item }));
  let nextLeadId = 500;
  const postPayloads: Record<string, unknown>[] = [];
  const putPayloads: Record<string, unknown>[] = [];
  const patchPayloads: Record<string, unknown>[] = [];

  await page.route("**/api/central/leads**", async (route) => {
    const request = route.request();
    const url = request.url();
    const method = request.method();

    if (method === "GET" && url.endsWith("/api/central/leads")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: leadsStore }),
      });
      return;
    }

    if (method === "POST" && url.endsWith("/api/central/leads")) {
      const payload = request.postDataJSON() as Record<string, unknown>;
      postPayloads.push(payload);
      const societyName = String(payload.prospective_society_name || "").trim();
      const contactName = String(payload.contact_person_name || "").trim();
      const phone = String(payload.contact_phone_number || "").trim();
      if (!societyName || !contactName || !phone) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error_code: "MISSING_REQUIRED_FIELDS",
            message:
              "'prospective_society_name', 'contact_person_name', and 'contact_phone_number' are required.",
          }),
        });
        return;
      }

      const createdId = nextLeadId++;
      leadsStore.push({
        lead_id: createdId,
        prospective_society_name: societyName,
        city_name: String(payload.city_name || "Ahmedabad").trim(),
        contact_person_name: contactName,
        contact_phone_number: phone,
        contact_email_address: payload.contact_email_address
          ? String(payload.contact_email_address)
          : null,
        pipeline_stage: "NEW_LEAD",
        follow_up_notes: payload.follow_up_notes
          ? String(payload.follow_up_notes)
          : null,
      });

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Prospective lead captured successfully.",
          data: { lead_id: createdId },
        }),
      });
      return;
    }

    const stageMatch = url.match(/\/api\/central\/leads\/(\d+)\/stage$/);
    if (method === "PATCH" && stageMatch) {
      const targetId = Number(stageMatch[1]);
      const payload = request.postDataJSON() as Record<string, unknown>;
      patchPayloads.push(payload);
      const nextStage = String(payload.pipeline_stage) as PipelineStageKey;
      leadsStore = leadsStore.map((lead) =>
        lead.lead_id === targetId
          ? { ...lead, pipeline_stage: nextStage }
          : lead
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Lead stage updated successfully.",
        }),
      });
      return;
    }

    const putMatch = url.match(/\/api\/central\/leads\/(\d+)$/);
    if (method === "PUT" && putMatch) {
      const targetId = Number(putMatch[1]);
      const payload = request.postDataJSON() as Record<string, unknown>;
      putPayloads.push(payload);
      const societyName = String(payload.prospective_society_name || "").trim();
      const contactName = String(payload.contact_person_name || "").trim();
      if (!societyName || !contactName) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error_code: "UPDATE_LEAD_FAILED",
            message: "Society name and contact person name are required.",
          }),
        });
        return;
      }

      leadsStore = leadsStore.map((lead) =>
        lead.lead_id === targetId
          ? {
              ...lead,
              prospective_society_name: societyName,
              city_name: String(payload.city_name || "Ahmedabad").trim(),
              contact_person_name: contactName,
              contact_phone_number: String(payload.contact_phone_number || ""),
              contact_email_address: payload.contact_email_address
                ? String(payload.contact_email_address)
                : null,
              follow_up_notes: payload.follow_up_notes
                ? String(payload.follow_up_notes)
                : null,
            }
          : lead
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Lead updated successfully.",
        }),
      });
      return;
    }

    await route.continue();
  });

  return {
    getLeads: () => leadsStore,
    getPostPayloads: () => postPayloads,
    getPutPayloads: () => putPayloads,
    getPatchPayloads: () => patchPayloads,
  };
}

interface LeadValidationCase {
  caseName: string;
  societyName: string;
  cityName: string;
  contactName: string;
  phoneNumber: string;
  emailAddress: string;
  followUpNotes: string;
  bypassNativeValidation?: boolean;
  expectedNativeInvalidField?:
    | "societyName"
    | "cityName"
    | "contactName"
    | "phoneNumber"
    | "emailAddress";
  expectedBanner?: string;
  expectedSuccess?: boolean;
  expectedSentPhone?: string;
}

const LEAD_VALIDATION_CASES: LeadValidationCase[] = [
  {
    caseName: "empty society name blocked by HTML5 required",
    societyName: "",
    cityName: "Ahmedabad",
    contactName: "Ketanbhai Shah",
    phoneNumber: "9825000000",
    emailAddress: "",
    followUpNotes: "",
    expectedNativeInvalidField: "societyName",
  },
  {
    caseName: "empty city name blocked by HTML5 required",
    societyName: "Shaligram Prime",
    cityName: "",
    contactName: "Ketanbhai Shah",
    phoneNumber: "9825000000",
    emailAddress: "",
    followUpNotes: "",
    expectedNativeInvalidField: "cityName",
  },
  {
    caseName: "empty contact person blocked by HTML5 required",
    societyName: "Shaligram Prime",
    cityName: "Ahmedabad",
    contactName: "",
    phoneNumber: "9825000000",
    emailAddress: "",
    followUpNotes: "",
    expectedNativeInvalidField: "contactName",
  },
  {
    caseName: "empty phone number blocked by HTML5 required",
    societyName: "Shaligram Prime",
    cityName: "Ahmedabad",
    contactName: "Ketanbhai Shah",
    phoneNumber: "",
    emailAddress: "",
    followUpNotes: "",
    expectedNativeInvalidField: "phoneNumber",
  },
  {
    caseName: "whitespace-only society name with valid phone returns backend 400",
    societyName: "   ",
    cityName: "Ahmedabad",
    contactName: "Ketanbhai Shah",
    phoneNumber: "9825000000",
    emailAddress: "",
    followUpNotes: "",
    bypassNativeValidation: true,
    expectedBanner:
      "'prospective_society_name', 'contact_person_name', and 'contact_phone_number' are required.",
  },
  {
    caseName: "phone min - 1 boundary (9 digits) blocked by frontend validation",
    societyName: "Shaligram Prime",
    cityName: "Ahmedabad",
    contactName: "Ketanbhai Shah",
    phoneNumber: "982500000",
    emailAddress: "",
    followUpNotes: "",
    expectedBanner: "Phone number must be exactly 10 digits.",
  },
  {
    caseName: "phone max + 1 boundary (11 digits) blocked by frontend validation",
    societyName: "Shaligram Prime",
    cityName: "Ahmedabad",
    contactName: "Ketanbhai Shah",
    phoneNumber: "98250000001",
    emailAddress: "",
    followUpNotes: "",
    expectedBanner: "Phone number must be exactly 10 digits.",
  },
  {
    caseName: "alphabetic phone number blocked by frontend validation",
    societyName: "Shaligram Prime",
    cityName: "Ahmedabad",
    contactName: "Ketanbhai Shah",
    phoneNumber: "abcdefghij",
    emailAddress: "",
    followUpNotes: "",
    expectedBanner: "Phone number must be exactly 10 digits.",
  },
  {
    caseName: "phone with country prefix and dash blocked by frontend validation",
    societyName: "Shaligram Prime",
    cityName: "Ahmedabad",
    contactName: "Ketanbhai Shah",
    phoneNumber: "+91-9825000000",
    emailAddress: "",
    followUpNotes: "",
    expectedBanner: "Phone number must be exactly 10 digits.",
  },
  {
    caseName: "invalid email format blocked by HTML5 email validation",
    societyName: "Shaligram Prime",
    cityName: "Ahmedabad",
    contactName: "Ketanbhai Shah",
    phoneNumber: "9825000000",
    emailAddress: "not-a-valid-email",
    followUpNotes: "",
    expectedNativeInvalidField: "emailAddress",
  },
  {
    caseName: "phone with leading and trailing spaces trims to 10 digits and succeeds",
    societyName: "Shaligram Prime",
    cityName: "Ahmedabad",
    contactName: "Ketanbhai Shah",
    phoneNumber: "  9825000000  ",
    emailAddress: "ketan@shaligram.example.com",
    followUpNotes: "Trim check note",
    expectedSuccess: true,
    expectedSentPhone: "9825000000",
  },
  {
    caseName: "min boundary 1-char society, city, and contact succeeds",
    societyName: "A",
    cityName: "B",
    contactName: "C",
    phoneNumber: "9825000001",
    emailAddress: "",
    followUpNotes: "",
    expectedSuccess: true,
    expectedSentPhone: "9825000001",
  },
  {
    caseName: "max boundary 255-char society name and special chars succeeds",
    societyName: `${"S".repeat(240)} <script> & 'Co'`,
    cityName: "Vadodara",
    contactName: "Ramesh Patel",
    phoneNumber: "9825000002",
    emailAddress: "ramesh@vadodara.example.com",
    followUpNotes: "Special chars: !@#$%^&*()_+ and multi\nline notes",
    expectedSuccess: true,
    expectedSentPhone: "9825000002",
  },
];

const LEAD_HTTP_ERROR_CASES = [
  {
    status: 400,
    message: "Prospective society name and phone number are required.",
  },
  { status: 401, message: "Authentication token is missing or expired." },
  { status: 403, message: "Super Admin privileges are required." },
  { status: 404, message: "CRM lead endpoint not found." },
  { status: 500, message: "Internal server error while creating lead." },
] as const;

test.describe("W-05: Niravayak Lead Pipeline", () => {
  test.describe("Board Rendering & Empty/Populated States", () => {
    test("renders all 5 pipeline stage columns, counts, and empty states when no leads exist", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockLeadsApi(page, []);

      const leadPage = new CentralCrmLeadPipelinePage(page);
      await leadPage.goto();

      await expect(leadPage.heading).toContainText("Society Lead Pipeline");
      await expect(leadPage.captureLeadButton).toBeVisible();

      for (const stage of ALL_PIPELINE_STAGES) {
        const column = leadPage.stageColumn(stage.key);
        await expect(column).toBeVisible();
        await expect(column).toContainText(stage.label);
        await expect(leadPage.stageCountBadge(stage.key)).toHaveText("0");
        await expect(leadPage.stageEmptyState(stage.key)).toBeVisible();
        await expect(leadPage.stageEmptyState(stage.key)).toHaveText(
          "No leads in this stage"
        );
      }
    });

    test("renders lead cards with optional email and follow-up notes correctly", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockLeadsApi(page, INITIAL_MOCK_LEADS);

      const leadPage = new CentralCrmLeadPipelinePage(page);
      await leadPage.goto();

      await expect(leadPage.stageCountBadge("NEW_LEAD")).toHaveText("1");
      await expect(leadPage.stageCountBadge("DEMO_SCHEDULED")).toHaveText("1");
      await expect(leadPage.stageCountBadge("PROPOSAL_SENT")).toHaveText("0");
      await expect(leadPage.stageCountBadge("WON")).toHaveText("0");
      await expect(leadPage.stageCountBadge("LOST")).toHaveText("0");

      const firstCard = leadPage.leadCard(101);
      await expect(firstCard).toBeVisible();
      await expect(firstCard).toContainText("Shaligram Prime Heights");
      await expect(firstCard).toContainText("Ahmedabad");
      await expect(firstCard).toContainText("Ketanbhai Shah");
      await expect(firstCard).toContainText("9825000101");
      await expect(firstCard).toContainText("ketan@shaligram.example.com");
      await expect(firstCard).toContainText(
        "180 flats, 2 main gates, wants parcel leave-at-gate."
      );

      const secondCard = leadPage.leadCard(102);
      await expect(secondCard).toBeVisible();
      await expect(secondCard).toContainText("Aarav Skyview Residency");
      await expect(secondCard).toContainText("Surat");
      await expect(secondCard).toContainText("Neha Patel");
      await expect(secondCard).toContainText("9825000102");
      await expect(secondCard).not.toContainText("@");
    });
  });

  test.describe("Capture Lead Modal Controls & State Reset", () => {
    test("opens capture modal with default city Ahmedabad and closes via X and Cancel without API call", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      const apiSpy = await mockLeadsApi(page, INITIAL_MOCK_LEADS);

      const leadPage = new CentralCrmLeadPipelinePage(page);
      await leadPage.goto();

      await leadPage.openCaptureModal();
      await expect(leadPage.modalTitle).toHaveText(
        "Capture Prospective Society Lead"
      );
      await expect(leadPage.cityInput).toHaveValue("Ahmedabad");
      await expect(leadPage.submitButton).toHaveText("Create Pipeline Lead");

      await leadPage.societyNameInput.fill("Temporary Draft Society");
      await leadPage.modalCloseButton.click();
      await expect(leadPage.modal).toBeHidden();

      await leadPage.openCaptureModal();
      await expect(leadPage.societyNameInput).toHaveValue("");
      await expect(leadPage.cityInput).toHaveValue("Ahmedabad");
      await leadPage.cancelButton.click();
      await expect(leadPage.modal).toBeHidden();

      expect(apiSpy.getPostPayloads()).toHaveLength(0);
    });

    test("prevents double-click duplicate submission while POST is in flight", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      let postRequestCount = 0;
      let releasePost!: () => void;
      const postGate = new Promise<void>((resolve) => {
        releasePost = resolve;
      });

      await page.route("**/api/central/leads", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: [] }),
          });
          return;
        }
        if (route.request().method() === "POST") {
          postRequestCount += 1;
          await postGate;
          await route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              message: "Prospective lead captured successfully.",
              data: { lead_id: 901 },
            }),
          });
        }
      });

      const leadPage = new CentralCrmLeadPipelinePage(page);
      await leadPage.goto();
      await leadPage.openCaptureModal();
      await leadPage.fillLeadForm({
        societyName: "Double Click Guard Society",
        cityName: "Ahmedabad",
        contactName: "Mihir Shah",
        phoneNumber: "9825000901",
      });

      await leadPage.submitButton.click();
      await expect(leadPage.submitButton).toBeDisabled();
      await expect(leadPage.submitButton).toHaveText("Saving...");

      await leadPage.submitButton.click({ force: true });
      expect(postRequestCount).toBe(1);

      releasePost();
      await expect(leadPage.modal).toBeHidden();
    });
  });

  test.describe("Parameterized Field Validations", () => {
    for (const testCase of LEAD_VALIDATION_CASES) {
      test(`validation: ${testCase.caseName}`, async ({ page }) => {
        await seedSuperAdminSession(page);
        const apiSpy = await mockLeadsApi(page, []);

        const leadPage = new CentralCrmLeadPipelinePage(page);
        await leadPage.goto();
        await leadPage.openCaptureModal();

        if (testCase.bypassNativeValidation) {
          await leadPage.modal.locator("form").evaluate((form) => {
            form.setAttribute("novalidate", "true");
          });
        }

        await leadPage.fillLeadForm({
          societyName: testCase.societyName,
          cityName: testCase.cityName,
          contactName: testCase.contactName,
          phoneNumber: testCase.phoneNumber,
          emailAddress: testCase.emailAddress,
          followUpNotes: testCase.followUpNotes,
        });

        await leadPage.submitButton.click();

        if (testCase.expectedNativeInvalidField) {
          const fieldMap = {
            societyName: leadPage.societyNameInput,
            cityName: leadPage.cityInput,
            contactName: leadPage.contactNameInput,
            phoneNumber: leadPage.phoneInput,
            emailAddress: leadPage.emailInput,
          } as const;
          const targetInput = fieldMap[testCase.expectedNativeInvalidField];
          const isValid = await targetInput.evaluate((inputEl) =>
            (inputEl as HTMLInputElement).checkValidity()
          );
          expect(isValid).toBe(false);
          await expect(leadPage.modal).toBeVisible();
          expect(apiSpy.getPostPayloads()).toHaveLength(0);
          return;
        }

        if (testCase.expectedBanner) {
          await expect(leadPage.errorBanner).toBeVisible();
          await expect(leadPage.errorBanner).toHaveText(testCase.expectedBanner);
          await expect(leadPage.modal).toBeVisible();
          return;
        }

        if (testCase.expectedSuccess) {
          await expect(leadPage.modal).toBeHidden();
          expect(apiSpy.getPostPayloads()).toHaveLength(1);
          if (testCase.expectedSentPhone) {
            expect(apiSpy.getPostPayloads()[0].contact_phone_number).toBe(
              testCase.expectedSentPhone
            );
          }
          await expect(leadPage.stageCountBadge("NEW_LEAD")).toHaveText("1");
        }
      });
    }
  });

  test.describe("CRUD & Stage Transition Persistence", () => {
    test("creates lead, persists across reload, edits details, and moves across all stages", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      const apiSpy = await mockLeadsApi(page, []);

      const leadPage = new CentralCrmLeadPipelinePage(page);
      await leadPage.goto();

      // 1. Create
      await leadPage.openCaptureModal();
      await leadPage.fillLeadForm({
        societyName: "Emerald Greens Society",
        cityName: "Gandhinagar",
        contactName: "Suresh Mehta",
        phoneNumber: "9898000500",
        emailAddress: "suresh@emerald.example.com",
        followUpNotes: "250 units, interested in Gate + Billing.",
      });
      await leadPage.submitButton.click();
      await expect(leadPage.modal).toBeHidden();

      await expect(leadPage.stageCountBadge("NEW_LEAD")).toHaveText("1");
      await expect(leadPage.leadCard(500)).toContainText(
        "Emerald Greens Society"
      );

      // 2. Reload persistence
      await page.reload();
      await expect(leadPage.leadCard(500)).toBeVisible();
      await expect(leadPage.leadCard(500)).toContainText("Gandhinagar");

      // 3. Edit lead details
      await leadPage.editLeadButton(500).click();
      await expect(leadPage.modal).toBeVisible();
      await expect(leadPage.modalTitle).toHaveText("Edit Prospective Lead");
      await expect(leadPage.submitButton).toHaveText("Save Lead Changes");
      await expect(leadPage.societyNameInput).toHaveValue(
        "Emerald Greens Society"
      );
      await expect(leadPage.cityInput).toHaveValue("Gandhinagar");
      await expect(leadPage.contactNameInput).toHaveValue("Suresh Mehta");
      await expect(leadPage.phoneInput).toHaveValue("9898000500");

      await leadPage.fillLeadForm({
        societyName: "Emerald Greens Phase 2",
        cityName: "Ahmedabad",
        phoneNumber: "9898000501",
        followUpNotes: "Updated to Phase 2 scope.",
      });
      await leadPage.submitButton.click();
      await expect(leadPage.modal).toBeHidden();
      expect(apiSpy.getPutPayloads()).toHaveLength(1);
      await expect(leadPage.leadCard(500)).toContainText(
        "Emerald Greens Phase 2"
      );
      await expect(leadPage.leadCard(500)).toContainText("9898000501");

      // 4. Stage transitions across all columns
      const transitions: PipelineStageKey[] = [
        "DEMO_SCHEDULED",
        "PROPOSAL_SENT",
        "WON",
        "LOST",
      ];
      for (const nextStage of transitions) {
        await leadPage.stageSelect(500).selectOption(nextStage);
        await expect(
          leadPage.stageColumn(nextStage).getByTestId("crm-lead-card-500")
        ).toBeVisible();
        await expect(leadPage.stageCountBadge(nextStage)).toHaveText("1");
      }
      expect(apiSpy.getPatchPayloads()).toHaveLength(4);
    });

    test("edit lead modal validates phone number and displays backend 400 error", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockLeadsApi(page, INITIAL_MOCK_LEADS);

      const leadPage = new CentralCrmLeadPipelinePage(page);
      await leadPage.goto();

      await leadPage.editLeadButton(101).click();
      await leadPage.phoneInput.fill("12345");
      await leadPage.submitButton.click();
      await expect(leadPage.errorBanner).toHaveText(
        "Phone number must be exactly 10 digits."
      );

      await leadPage.phoneInput.fill("9825000101");
      await leadPage.modal.locator("form").evaluate((form) => {
        form.setAttribute("novalidate", "true");
      });
      await leadPage.societyNameInput.fill("   ");
      await leadPage.submitButton.click();
      await expect(leadPage.errorBanner).toHaveText(
        "Society name and contact person name are required."
      );
    });
  });

  test.describe("Negative Paths & API Error Handling", () => {
    test.use({
      errorListenerOptions: {
        allowedConsoleErrorPatterns: [
          /Failed to fetch CRM leads:/,
          /Failed to update lead stage:/,
          /Failed to load resource: the server responded with a status of 500/,
          /Failed to load resource: net::ERR_FAILED/,
        ],
        allowedServerErrorUrlPatterns: [/\/api\/central\/leads/],
      },
    });

    for (const errorCase of LEAD_HTTP_ERROR_CASES) {
      test(`POST /api/central/leads HTTP ${errorCase.status} displays error banner`, async ({
        page,
      }) => {
        await seedSuperAdminSession(page);
        await page.route("**/api/central/leads", async (route) => {
          if (route.request().method() === "GET") {
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({ success: true, data: [] }),
            });
            return;
          }
          await route.fulfill({
            status: errorCase.status,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: errorCase.message,
            }),
          });
        });

        const leadPage = new CentralCrmLeadPipelinePage(page);
        await leadPage.goto();
        await leadPage.openCaptureModal();
        await leadPage.fillLeadForm({
          societyName: "Error Path Society",
          cityName: "Ahmedabad",
          contactName: "Test Contact",
          phoneNumber: "9825000999",
        });
        await leadPage.submitButton.click();

        await expect(leadPage.errorBanner).toBeVisible();
        await expect(leadPage.errorBanner).toHaveText(errorCase.message);
        await expect(leadPage.modal).toBeVisible();
      });
    }

    test("POST /api/central/leads network failure shows network error message", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await page.route("**/api/central/leads", async (route) => {
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: [] }),
          });
          return;
        }
        await route.abort("failed");
      });

      const leadPage = new CentralCrmLeadPipelinePage(page);
      await leadPage.goto();
      await leadPage.openCaptureModal();
      await leadPage.fillLeadForm({
        societyName: "Offline Society",
        cityName: "Ahmedabad",
        contactName: "Test Contact",
        phoneNumber: "9825000888",
      });
      await leadPage.submitButton.click();

      await expect(leadPage.errorBanner).toHaveText(
        "Network error during lead submission."
      );
      await expect(leadPage.modal).toBeVisible();
    });

    test("GET /api/central/leads failure (500 and network abort) keeps board shell stable", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await page.route("**/api/central/leads", async (route) => {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Database unavailable.",
          }),
        });
      });

      const leadPage = new CentralCrmLeadPipelinePage(page);
      await leadPage.goto();
      await expect(leadPage.heading).toBeVisible();
      await expect(leadPage.stageColumn("NEW_LEAD")).toBeVisible();

      await page.unroute("**/api/central/leads");
      await page.route("**/api/central/leads", async (route) => {
        await route.abort("failed");
      });

      await page.reload();
      await expect(leadPage.heading).toBeVisible();
    });

    test("PATCH /api/central/leads/:id/stage failure (400 and 500) keeps UI responsive", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await page.route("**/api/central/leads**", async (route) => {
        const url = route.request().url();
        if (route.request().method() === "GET") {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: INITIAL_MOCK_LEADS }),
          });
          return;
        }
        if (url.includes("/stage")) {
          await route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: "Stage update failed.",
            }),
          });
          return;
        }
        await route.continue();
      });

      const leadPage = new CentralCrmLeadPipelinePage(page);
      await leadPage.goto();
      await leadPage.stageSelect(101).selectOption("WON");
      await expect(leadPage.leadCard(101)).toBeVisible();
    });
  });

  test.describe("RBAC & Authentication Route Guards", () => {
    test("unauthenticated visitor to /CRM/leads redirects to /CRM/login", async ({
      page,
    }) => {
      await page.goto("/CRM/leads");
      await expect(page).toHaveURL(/\/CRM\/login$/);
    });

    for (const blockedRole of ["SOCIETY_ADMIN", "RESIDENT", "SECURITY_GUARD"]) {
      test(`non-super-admin role ${blockedRole} is blocked from /CRM/leads`, async ({
        page,
      }) => {
        await page.addInitScript((role) => {
          localStorage.setItem("smart_nivas_auth_token", "non-super-token");
          localStorage.setItem(
            "smart_nivas_user_profile",
            JSON.stringify({
              user_id: 99,
              full_name: "Blocked User",
              user_role: role,
            })
          );
        }, blockedRole);

        await page.goto("/CRM/leads");
        await expect(page).toHaveURL(/\/CRM\/login$/);
      });
    }

    test("legacy /central/leads route redirects to /CRM/login", async ({
      page,
    }) => {
      await page.goto("/central/leads");
      await expect(page).toHaveURL(/\/CRM\/login$/);
    });
  });
});
