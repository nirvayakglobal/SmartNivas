import { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import { CentralCrmClientsPage } from "../pages/CentralCrmClientsPage";

interface MockPlanRecord {
  plan_id: number;
  plan_name: string;
  billing_cycle: "MONTHLY" | "QUARTERLY" | "YEARLY";
  pricing_model: "FIXED" | "PER_FLAT";
  base_price_inr: number;
  per_flat_monthly_price_inr: number;
  max_flats_allowed: number;
  max_gates_allowed: number;
  photo_retention_days: number;
}

interface MockDocumentRecord {
  document_id: number;
  society_id: number;
  document_type: string;
  document_title: string;
  file_name: string;
  file_path_or_url: string;
  file_size_bytes: number;
}

interface MockSocietyClientRecord {
  society_id: number;
  society_legal_name: string;
  society_unique_code: string;
  area_name: string | null;
  pin_code: string | null;
  city_name: string;
  state_name: string;
  rwa_contact_person_name: string;
  rwa_contact_phone_number: string;
  rwa_contact_wing_name: string | null;
  rwa_contact_flat_number: string | null;
  subscribed_plan_id: number;
  plan_name: string;
  max_gates_allowed: number;
  photo_retention_days: number;
  billable_flats_count: number;
  enable_walkin_approval: boolean;
  enable_preapproval_passcode: boolean;
  enable_visitor_photo: boolean;
  enable_leave_at_gate: boolean;
  enable_notice_board: boolean;
  license_status: "ACTIVE" | "TRIAL" | "GRACE_PERIOD" | "SUSPENDED";
  subscription_expiry_date: string;
  is_bootstrap_pending: boolean;
  bootstrap_activation_token: string | null;
  onboarding_documents_count: number;
}

const MOCK_PLANS: MockPlanRecord[] = [
  {
    plan_id: 1,
    plan_name: "Smart Gate Pro",
    billing_cycle: "YEARLY",
    pricing_model: "FIXED",
    base_price_inr: 24000,
    per_flat_monthly_price_inr: 0,
    max_flats_allowed: 150,
    max_gates_allowed: 3,
    photo_retention_days: 60,
  },
  {
    plan_id: 2,
    plan_name: "Enterprise Per-Flat",
    billing_cycle: "MONTHLY",
    pricing_model: "PER_FLAT",
    base_price_inr: 0,
    per_flat_monthly_price_inr: 25,
    max_flats_allowed: 500,
    max_gates_allowed: 6,
    photo_retention_days: 90,
  },
  {
    plan_id: 3,
    plan_name: "Quarterly Per-Flat",
    billing_cycle: "QUARTERLY",
    pricing_model: "PER_FLAT",
    base_price_inr: 0,
    per_flat_monthly_price_inr: 20,
    max_flats_allowed: 400,
    max_gates_allowed: 4,
    photo_retention_days: 45,
  },
];

const INITIAL_MOCK_CLIENTS: MockSocietyClientRecord[] = [
  {
    society_id: 101,
    society_legal_name: "Shaligram Prime RWA",
    society_unique_code: "SHALIGRAM-BOP-380058",
    area_name: "Bopal",
    pin_code: "380058",
    city_name: "Ahmedabad",
    state_name: "Gujarat",
    rwa_contact_person_name: "Ketanbhai Shah",
    rwa_contact_phone_number: "9825000101",
    rwa_contact_wing_name: "A",
    rwa_contact_flat_number: "402",
    subscribed_plan_id: 1,
    plan_name: "Smart Gate Pro",
    max_gates_allowed: 3,
    photo_retention_days: 60,
    billable_flats_count: 120,
    enable_walkin_approval: true,
    enable_preapproval_passcode: true,
    enable_visitor_photo: true,
    enable_leave_at_gate: false,
    enable_notice_board: true,
    license_status: "ACTIVE",
    subscription_expiry_date: "2028-12-31",
    is_bootstrap_pending: true,
    bootstrap_activation_token: "boot-tok-101-xyz",
    onboarding_documents_count: 1,
  },
  {
    society_id: 102,
    society_legal_name: "Aarav Skyview Residency",
    society_unique_code: "AARAV-VESU-395007",
    area_name: "Vesu",
    pin_code: "395007",
    city_name: "Surat",
    state_name: "Gujarat",
    rwa_contact_person_name: "Neha Patel",
    rwa_contact_phone_number: "9825000102",
    rwa_contact_wing_name: null,
    rwa_contact_flat_number: null,
    subscribed_plan_id: 2,
    plan_name: "Enterprise Per-Flat",
    max_gates_allowed: 4,
    photo_retention_days: 90,
    billable_flats_count: 200,
    enable_walkin_approval: true,
    enable_preapproval_passcode: false,
    enable_visitor_photo: false,
    enable_leave_at_gate: true,
    enable_notice_board: false,
    license_status: "TRIAL",
    subscription_expiry_date: "2028-06-30",
    is_bootstrap_pending: false,
    bootstrap_activation_token: null,
    onboarding_documents_count: 0,
  },
];

const INITIAL_MOCK_DOCUMENTS: Record<number, MockDocumentRecord[]> = {
  101: [
    {
      document_id: 501,
      society_id: 101,
      document_type: "SIGNED_CONTRACT",
      document_title: "Master Service Agreement 2027",
      file_name: "msa_shaligram.pdf",
      file_path_or_url: "/uploads/onboarding_contracts/msa_shaligram.pdf",
      file_size_bytes: 102400,
    },
  ],
  102: [],
};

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

async function mockClientsAndPlansApi(
  page: Page,
  options?: {
    initialClients?: MockSocietyClientRecord[];
    initialPlans?: MockPlanRecord[];
    initialDocuments?: Record<number, MockDocumentRecord[]>;
  }
): Promise<{
  getClients: () => MockSocietyClientRecord[];
  getOnboardPayloads: () => Record<string, unknown>[];
  getEntitlementPayloads: () => Record<string, unknown>[];
  getDocumentUploadPayloads: () => Record<string, unknown>[];
}> {
  let clientsStore: MockSocietyClientRecord[] = (
    options?.initialClients ?? INITIAL_MOCK_CLIENTS
  ).map((record) => ({ ...record }));
  const plansStore: MockPlanRecord[] = (
    options?.initialPlans ?? MOCK_PLANS
  ).map((record) => ({ ...record }));
  const documentsStore: Record<number, MockDocumentRecord[]> = {};
  for (const [key, value] of Object.entries(
    options?.initialDocuments ?? INITIAL_MOCK_DOCUMENTS
  )) {
    documentsStore[Number(key)] = value.map((doc) => ({ ...doc }));
  }

  let nextSocietyId = 200;
  let nextDocumentId = 600;
  const onboardPayloads: Record<string, unknown>[] = [];
  const entitlementPayloads: Record<string, unknown>[] = [];
  const documentUploadPayloads: Record<string, unknown>[] = [];

  await page.route("**/api/central/plans**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: plansStore }),
    });
  });

  await page.route("**/api/central/clients**", async (route) => {
    const request = route.request();
    const url = request.url();
    const method = request.method();

    if (method === "POST" && url.endsWith("/api/central/clients/preview-code")) {
      const payload = request.postDataJSON() as Record<string, unknown>;
      const namePart = String(payload.society_legal_name || "")
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "")
        .slice(0, 8);
      const pinPart = String(payload.pin_code || "380001").trim().slice(0, 6);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            society_unique_code: namePart ? `${namePart}-${pinPart}` : "",
          },
        }),
      });
      return;
    }

    const docsMatch = url.match(/\/api\/central\/clients\/(\d+)\/documents(?:\/(\d+))?$/);
    if (docsMatch) {
      const societyId = Number(docsMatch[1]);
      const documentId = docsMatch[2] ? Number(docsMatch[2]) : null;

      if (method === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            data: documentsStore[societyId] ?? [],
          }),
        });
        return;
      }

      if (method === "POST") {
        const payload = request.postDataJSON() as Record<string, unknown>;
        documentUploadPayloads.push(payload);
        const createdDoc: MockDocumentRecord = {
          document_id: nextDocumentId++,
          society_id: societyId,
          document_type: String(payload.document_type || "SIGNED_CONTRACT"),
          document_title: String(payload.document_title || payload.file_name || "Document"),
          file_name: String(payload.file_name || "document.pdf"),
          file_path_or_url: `/uploads/onboarding_contracts/${String(
            payload.file_name || "document.pdf"
          )}`,
          file_size_bytes: Number(payload.file_size_bytes || 128),
        };
        documentsStore[societyId] = [createdDoc, ...(documentsStore[societyId] ?? [])];
        clientsStore = clientsStore.map((client) =>
          client.society_id === societyId
            ? {
                ...client,
                onboarding_documents_count: documentsStore[societyId].length,
              }
            : client
        );
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Onboarding document uploaded successfully.",
            data: createdDoc,
          }),
        });
        return;
      }

      if (method === "DELETE" && documentId !== null) {
        const existingDocs = documentsStore[societyId] ?? [];
        const filteredDocs = existingDocs.filter(
          (doc) => doc.document_id !== documentId
        );
        if (filteredDocs.length === existingDocs.length) {
          await route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({ success: false, message: "Document not found." }),
          });
          return;
        }
        documentsStore[societyId] = filteredDocs;
        clientsStore = clientsStore.map((client) =>
          client.society_id === societyId
            ? { ...client, onboarding_documents_count: filteredDocs.length }
            : client
        );
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            success: true,
            message: "Onboarding document deleted successfully.",
          }),
        });
        return;
      }
    }

    const entitlementsMatch = url.match(/\/api\/central\/clients\/(\d+)\/entitlements$/);
    if (method === "PUT" && entitlementsMatch) {
      const societyId = Number(entitlementsMatch[1]);
      const payload = request.postDataJSON() as Record<string, unknown>;
      entitlementPayloads.push(payload);
      clientsStore = clientsStore.map((client) =>
        client.society_id === societyId
          ? {
              ...client,
              max_gates_allowed: Number(payload.max_gates_allowed),
              photo_retention_days: Number(payload.photo_retention_days),
              billable_flats_count: Number(payload.billable_flats_count ?? 0),
              enable_walkin_approval: Boolean(payload.enable_walkin_approval),
              enable_preapproval_passcode: Boolean(payload.enable_preapproval_passcode),
              enable_visitor_photo: Boolean(payload.enable_visitor_photo),
              enable_leave_at_gate: Boolean(payload.enable_leave_at_gate),
              enable_notice_board: Boolean(payload.enable_notice_board),
              license_status: payload.license_status as MockSocietyClientRecord["license_status"],
              subscription_expiry_date: String(payload.subscription_expiry_date),
            }
          : client
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Society entitlements and license updated successfully.",
        }),
      });
      return;
    }

    if (method === "GET" && url.endsWith("/api/central/clients")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: clientsStore }),
      });
      return;
    }

    if (method === "POST" && url.endsWith("/api/central/clients")) {
      const payload = request.postDataJSON() as Record<string, unknown>;
      onboardPayloads.push(payload);
      const createdId = nextSocietyId++;
      const matchedPlan = plansStore.find(
        (plan) => plan.plan_id === Number(payload.subscribed_plan_id)
      );
      const docsArray = Array.isArray(payload.onboarding_documents)
        ? payload.onboarding_documents
        : [];
      const createdClient: MockSocietyClientRecord = {
        society_id: createdId,
        society_legal_name: String(payload.society_legal_name || "").trim(),
        society_unique_code: String(payload.society_unique_code || `SOC-${createdId}`),
        area_name: payload.area_name ? String(payload.area_name) : null,
        pin_code: payload.pin_code ? String(payload.pin_code) : null,
        city_name: String(payload.city_name || "Ahmedabad"),
        state_name: String(payload.state_name || "Gujarat"),
        rwa_contact_person_name: String(payload.rwa_contact_person_name || ""),
        rwa_contact_phone_number: String(payload.rwa_contact_phone_number || ""),
        rwa_contact_wing_name: null,
        rwa_contact_flat_number: null,
        subscribed_plan_id: Number(payload.subscribed_plan_id),
        plan_name: matchedPlan?.plan_name ?? "Smart Gate Pro",
        max_gates_allowed: matchedPlan?.max_gates_allowed ?? 2,
        photo_retention_days: matchedPlan?.photo_retention_days ?? 45,
        billable_flats_count: Number(payload.billable_flats_count || 0),
        enable_walkin_approval: true,
        enable_preapproval_passcode: true,
        enable_visitor_photo: true,
        enable_leave_at_gate: false,
        enable_notice_board: true,
        license_status: "ACTIVE",
        subscription_expiry_date: "2028-12-31",
        is_bootstrap_pending: true,
        bootstrap_activation_token: `boot-tok-${createdId}`,
        onboarding_documents_count: docsArray.length,
      };
      clientsStore.push(createdClient);
      documentsStore[createdId] = docsArray.map((docItem: Record<string, unknown>) => ({
        document_id: nextDocumentId++,
        society_id: createdId,
        document_type: String(docItem.document_type || "SIGNED_CONTRACT"),
        document_title: String(docItem.document_title || docItem.file_name || "Doc"),
        file_name: String(docItem.file_name || "contract.pdf"),
        file_path_or_url: `/uploads/onboarding_contracts/${String(docItem.file_name)}`,
        file_size_bytes: Number(docItem.file_size_bytes || 100),
      }));

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Society client onboarded successfully.",
          data: createdClient,
        }),
      });
      return;
    }

    await route.continue();
  });

  return {
    getClients: () => clientsStore,
    getOnboardPayloads: () => onboardPayloads,
    getEntitlementPayloads: () => entitlementPayloads,
    getDocumentUploadPayloads: () => documentUploadPayloads,
  };
}

test.describe("W-07: Onboarded Society Clients & Feature Entitlements", () => {
  test.describe("Initial Load, Table Rendering & Empty/Loading States", () => {
    test("displays loading indicator while clients API request is in flight", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      let releaseResponse: (() => void) | null = null;
      await page.route("**/api/central/clients", async (route) => {
        await new Promise<void>((resolve) => {
          releaseResponse = resolve;
        });
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: [] }),
        });
      });
      await page.route("**/api/central/plans", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: MOCK_PLANS }),
        });
      });

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();
      await expect(page.getByText("Loading society clients...")).toBeVisible();

      if (releaseResponse) {
        (releaseResponse as () => void)();
      }
      await expect(
        page.getByText(
          'No societies onboarded yet. Click "Onboard New Society Client" to start.'
        )
      ).toBeVisible();
    });

    test("renders empty state when zero societies exist", async ({ page }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page, { initialClients: [] });

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();

      await expect(clientsPage.clientsCountLabel).toHaveText(
        "Active Society Tenants (0)"
      );
      await expect(
        page.getByText(
          'No societies onboarded yet. Click "Onboard New Society Client" to start.'
        )
      ).toBeVisible();
    });

    test("renders society tenant rows with metadata, badges, and action controls", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();

      await expect(clientsPage.clientsCountLabel).toHaveText(
        "Active Society Tenants (2)"
      );

      const firstRow = clientsPage.clientRow(101);
      await expect(firstRow).toContainText("Shaligram Prime RWA");
      await expect(firstRow).toContainText("SHALIGRAM-BOP-380058");
      await expect(firstRow).toContainText("Bopal, Ahmedabad, 380058");
      await expect(firstRow).toContainText("Ketanbhai Shah (9825000101)");
      await expect(firstRow).toContainText("A-402");
      await expect(firstRow).toContainText("Smart Gate Pro");
      await expect(firstRow).toContainText("Max Gates: 3");
      await expect(firstRow).toContainText("Photos: 60 Days");
      await expect(firstRow).toContainText("ACTIVE");
      await expect(clientsPage.copyActivationLinkButton(101)).toBeVisible();
      await expect(clientsPage.clientDocsButton(101)).toContainText("Docs (1)");

      const secondRow = clientsPage.clientRow(102);
      await expect(secondRow).toContainText("Aarav Skyview Residency");
      await expect(secondRow).toContainText("TRIAL");
      await expect(secondRow).toContainText("Activated");
      await expect(clientsPage.copyActivationLinkButton(102)).toBeHidden();
    });

    test("copies bootstrap activation link to clipboard and shows Link Copied feedback", async ({
      page,
      context,
    }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();

      const copyButton = clientsPage.copyActivationLinkButton(101);
      await copyButton.click();
      await expect(copyButton).toContainText("Link Copied!");

      const clipboardText = await page.evaluate(() =>
        navigator.clipboard.readText()
      );
      expect(clipboardText).toContain(
        "/Society/Admin/activate?token=boot-tok-101-xyz"
      );
    });
  });

  test.describe("Onboard Modal Controls, Auto-Code Preview & Plan Pricing Panels", () => {
    test("opens and closes onboard modal via close X and Cancel buttons", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();

      await clientsPage.openOnboardModal();
      await clientsPage.onboardModalCloseButton.click();
      await expect(clientsPage.societyNameInput).toBeHidden();

      await clientsPage.openOnboardModal();
      await clientsPage.onboardModalCancelButton.click();
      await expect(clientsPage.societyNameInput).toBeHidden();
    });

    test("auto-generates unique society code via preview-code API and clears when name emptied", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();
      await clientsPage.openOnboardModal();

      await clientsPage.societyNameInput.fill("Sunstone Heights");
      await clientsPage.areaInput.fill("Prahladnagar");
      await clientsPage.pinCodeInput.fill("380015");

      await expect(clientsPage.societyCodeInput).toHaveValue("SUNSTONE-380015");

      await clientsPage.societyNameInput.fill("   ");
      await expect(clientsPage.societyCodeInput).toHaveValue("");
    });

    test("switches conditional flat limit & GST billing estimate panel based on selected plan pricing model", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();
      await clientsPage.openOnboardModal();

      // Default first plan is FIXED
      await expect(clientsPage.fixedFlatsInput).toBeVisible();
      await expect(clientsPage.billableFlatsInput).toBeHidden();

      // Switch to MONTHLY PER_FLAT plan (plan_id = 2, ₹25/flat/mo)
      await clientsPage.planSelect.selectOption("2");
      await expect(clientsPage.billableFlatsInput).toBeVisible();
      await expect(clientsPage.fixedFlatsInput).toBeHidden();
      await clientsPage.billableFlatsInput.fill("100");
      await expect(page.getByText("Per-Flat Plan Billing Estimate")).toBeVisible();
      await expect(page.getByText("₹2,500")).toBeVisible();
      await expect(page.getByText("₹2,950")).toBeVisible();

      // Switch to QUARTERLY PER_FLAT plan (plan_id = 3, ₹20/flat/mo * 3 = 60/flat)
      await clientsPage.planSelect.selectOption("3");
      await expect(page.getByText("₹6,000")).toBeVisible();
      await expect(page.getByText("₹7,080")).toBeVisible();

      // Clear plan selection -> hides both panels
      await clientsPage.planSelect.selectOption("");
      await expect(clientsPage.fixedFlatsInput).toBeHidden();
      await expect(clientsPage.billableFlatsInput).toBeHidden();
    });

    test("enforces maxLength=10 on pinCode input", async ({ page }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();
      await clientsPage.openOnboardModal();

      await clientsPage.pinCodeInput.fill("123456789012345");
      await expect(clientsPage.pinCodeInput).toHaveValue("1234567890");
    });
  });

  test.describe("Parameterized Input Field Validations", () => {
    interface OnboardingValidationCase {
      name: string;
      societyName: string;
      cityName: string;
      contactName: string;
      contactPhone: string;
      planId: string;
      expectedBanner: string;
    }

    const validationCases: OnboardingValidationCase[] = [
      {
        name: "empty society legal name",
        societyName: "",
        cityName: "Ahmedabad",
        contactName: "Ketanbhai Shah",
        contactPhone: "9825000101",
        planId: "1",
        expectedBanner: "Please fill in all required fields highlighted in red.",
      },
      {
        name: "whitespace-only society legal name",
        societyName: "   ",
        cityName: "Ahmedabad",
        contactName: "Ketanbhai Shah",
        contactPhone: "9825000101",
        planId: "1",
        expectedBanner: "Please fill in all required fields highlighted in red.",
      },
      {
        name: "empty city name",
        societyName: "Greenfield Enclave",
        cityName: "",
        contactName: "Ketanbhai Shah",
        contactPhone: "9825000101",
        planId: "1",
        expectedBanner: "Please fill in all required fields highlighted in red.",
      },
      {
        name: "whitespace-only city name",
        societyName: "Greenfield Enclave",
        cityName: "   ",
        contactName: "Ketanbhai Shah",
        contactPhone: "9825000101",
        planId: "1",
        expectedBanner: "Please fill in all required fields highlighted in red.",
      },
      {
        name: "empty RWA contact person name",
        societyName: "Greenfield Enclave",
        cityName: "Ahmedabad",
        contactName: "",
        contactPhone: "9825000101",
        planId: "1",
        expectedBanner: "Please fill in all required fields highlighted in red.",
      },
      {
        name: "whitespace-only RWA contact person name",
        societyName: "Greenfield Enclave",
        cityName: "Ahmedabad",
        contactName: "   ",
        contactPhone: "9825000101",
        planId: "1",
        expectedBanner: "Please fill in all required fields highlighted in red.",
      },
      {
        name: "empty RWA contact phone number",
        societyName: "Greenfield Enclave",
        cityName: "Ahmedabad",
        contactName: "Ketanbhai Shah",
        contactPhone: "",
        planId: "1",
        expectedBanner: "Please fill in all required fields highlighted in red.",
      },
      {
        name: "9-digit RWA contact phone number (min - 1)",
        societyName: "Greenfield Enclave",
        cityName: "Ahmedabad",
        contactName: "Ketanbhai Shah",
        contactPhone: "982500010",
        planId: "1",
        expectedBanner: "Phone number must be exactly 10 digits.",
      },
      {
        name: "11-digit RWA contact phone number (max + 1)",
        societyName: "Greenfield Enclave",
        cityName: "Ahmedabad",
        contactName: "Ketanbhai Shah",
        contactPhone: "98250001011",
        planId: "1",
        expectedBanner: "Phone number must be exactly 10 digits.",
      },
      {
        name: "non-numeric characters in RWA contact phone number",
        societyName: "Greenfield Enclave",
        cityName: "Ahmedabad",
        contactName: "Ketanbhai Shah",
        contactPhone: "98250abcde",
        planId: "1",
        expectedBanner: "Phone number must be exactly 10 digits.",
      },
      {
        name: "special characters in RWA contact phone number",
        societyName: "Greenfield Enclave",
        cityName: "Ahmedabad",
        contactName: "Ketanbhai Shah",
        contactPhone: "98250-0010",
        planId: "1",
        expectedBanner: "Phone number must be exactly 10 digits.",
      },
      {
        name: "empty subscribed plan selection",
        societyName: "Greenfield Enclave",
        cityName: "Ahmedabad",
        contactName: "Ketanbhai Shah",
        contactPhone: "9825000101",
        planId: "",
        expectedBanner: "Subscribed Plan is required.",
      },
    ];

    for (const testCase of validationCases) {
      test(`rejects onboarding form with ${testCase.name}`, async ({ page }) => {
        await seedSuperAdminSession(page);
        const apiMocks = await mockClientsAndPlansApi(page);

        const clientsPage = new CentralCrmClientsPage(page);
        await clientsPage.goto();
        await clientsPage.openOnboardModal();

        await clientsPage.societyNameInput.fill(testCase.societyName);
        await clientsPage.cityInput.fill(testCase.cityName);
        await clientsPage.contactNameInput.fill(testCase.contactName);
        await clientsPage.contactPhoneInput.fill(testCase.contactPhone);
        await clientsPage.planSelect.selectOption(testCase.planId);

        await clientsPage.onboardModalSubmitButton.click();

        await expect(clientsPage.onboardErrorBanner).toHaveText(
          testCase.expectedBanner
        );
        expect(apiMocks.getOnboardPayloads()).toHaveLength(0);
      });
    }

    test("rejects past subscription expiry date in Entitlements modal", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      const apiMocks = await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();

      await clientsPage.clientEntitlementsButton(101).click();
      await clientsPage.entitlementsExpiryDateInput.fill("2020-01-01");
      await clientsPage.entitlementsModalSubmitButton.click();

      await expect(clientsPage.entitlementsErrorBanner).toHaveText(
        "Subscription expiry date cannot be in the past."
      );
      expect(apiMocks.getEntitlementPayloads()).toHaveLength(0);
    });
  });

  test.describe("Onboarding Document Staging, Full CRUD & Double-Submit Prevention", () => {
    test("stages multiple onboarding documents with custom/default titles and removes staged items", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();
      await clientsPage.openOnboardModal();

      await clientsPage.onboardDocTypeSelect.selectOption("GST_CERTIFICATE");
      await clientsPage.onboardDocTitleInput.fill("Society GST Reg");
      await clientsPage.onboardDocFileInput.setInputFiles({
        name: "gst.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4 mock gst"),
      });

      await expect(clientsPage.stagedDocumentRow(0)).toContainText("Society GST Reg");
      await expect(clientsPage.stagedDocumentRow(0)).toContainText("GST_CERTIFICATE");

      // Attach second file without custom title -> defaults to filename
      await clientsPage.onboardDocTypeSelect.selectOption("PAN_CARD");
      await clientsPage.onboardDocFileInput.setInputFiles({
        name: "society_pan.png",
        mimeType: "image/png",
        buffer: Buffer.from("mock-png-bytes"),
      });

      await expect(clientsPage.stagedDocumentRow(1)).toContainText("society_pan.png");
      await expect(clientsPage.stagedDocumentRow(1)).toContainText("PAN_CARD");

      // Remove first staged document
      await clientsPage.stagedDocumentRemoveButton(0).click();
      await expect(clientsPage.stagedDocumentRow(0)).toContainText("society_pan.png");
      await expect(clientsPage.stagedDocumentRow(1)).toBeHidden();
    });

    test("executes full onboarding lifecycle with staged document and persists across reload", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      const apiMocks = await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();
      await clientsPage.openOnboardModal();

      await clientsPage.societyNameInput.fill("Satyamev Vista RWA");
      await clientsPage.areaInput.fill("Gota");
      await clientsPage.pinCodeInput.fill("382481");
      await clientsPage.cityInput.fill("Ahmedabad");
      await clientsPage.contactNameInput.fill("Rajesh Patel");
      await clientsPage.contactPhoneInput.fill("9825099887");
      await clientsPage.planSelect.selectOption("2");
      await clientsPage.billableFlatsInput.fill("160");

      await clientsPage.onboardDocTypeSelect.selectOption("SIGNED_CONTRACT");
      await clientsPage.onboardDocTitleInput.fill("Signed SLA 2027");
      await clientsPage.onboardDocFileInput.setInputFiles({
        name: "sla_2027.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4 sla"),
      });

      await clientsPage.onboardModalSubmitButton.click();

      await expect(clientsPage.societyNameInput).toBeHidden();
      await expect(clientsPage.clientsCountLabel).toHaveText(
        "Active Society Tenants (3)"
      );
      await expect(clientsPage.clientRow(200)).toContainText("Satyamev Vista RWA");
      await expect(clientsPage.clientDocsButton(200)).toContainText("Docs (1)");

      const payloads = apiMocks.getOnboardPayloads();
      expect(payloads).toHaveLength(1);
      expect(payloads[0].billable_flats_count).toBe(160);
      expect(payloads[0].subscribed_plan_id).toBe(2);

      // Verify persistence across reload using the updated mock store
      await page.unroute("**/api/central/clients**");
      await mockClientsAndPlansApi(page, {
        initialClients: apiMocks.getClients(),
      });
      await page.reload();
      await expect(clientsPage.clientRow(200)).toContainText("Satyamev Vista RWA");
    });

    test("disables submit button while onboarding request is in flight (double-submit prevention)", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      let releaseSubmit: (() => void) | null = null;
      await page.route("**/api/central/clients", async (route) => {
        if (route.request().method() === "POST") {
          await new Promise<void>((resolve) => {
            releaseSubmit = resolve;
          });
          await route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify({
              success: true,
              message: "Onboarded",
              data: { society_id: 205 },
            }),
          });
          return;
        }
        await route.fallback();
      });

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();
      await clientsPage.openOnboardModal();

      await clientsPage.societyNameInput.fill("Double Click Guard Society");
      await clientsPage.contactNameInput.fill("Amit Shah");
      await clientsPage.contactPhoneInput.fill("9825011223");

      await clientsPage.onboardModalSubmitButton.click();
      await expect(clientsPage.onboardModalSubmitButton).toBeDisabled();
      await expect(clientsPage.onboardModalSubmitButton).toHaveText(
        "Onboarding..."
      );

      if (releaseSubmit) {
        (releaseSubmit as () => void)();
      }
      await expect(clientsPage.societyNameInput).toBeHidden();
    });
  });

  test.describe("Contracts & Onboarding Documents Modal", () => {
    test("lists, uploads, views, and deletes society onboarding documents", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      const apiMocks = await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();

      await clientsPage.clientDocsButton(101).click();
      await expect(clientsPage.modalDocumentItem(501)).toContainText(
        "Master Service Agreement 2027"
      );
      await expect(clientsPage.modalDocumentViewLink(501)).toHaveAttribute(
        "href",
        "/uploads/onboarding_contracts/msa_shaligram.pdf"
      );

      // Upload a new document
      await clientsPage.docsModalTypeSelect.selectOption("REGISTRATION_CERTIFICATE");
      await clientsPage.docsModalTitleInput.fill("RWA Registration Cert");
      await clientsPage.docsModalFileInput.setInputFiles({
        name: "rwa_reg.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4 reg"),
      });

      await expect(clientsPage.modalDocumentItem(600)).toContainText(
        "RWA Registration Cert"
      );
      await expect(clientsPage.clientDocsButton(101)).toContainText("Docs (2)");
      expect(apiMocks.getDocumentUploadPayloads()).toHaveLength(1);

      // Delete existing document
      await clientsPage.modalDocumentDeleteButton(501).click();
      await expect(clientsPage.modalDocumentItem(501)).toBeHidden();
      await expect(clientsPage.clientDocsButton(101)).toContainText("Docs (1)");

      await clientsPage.docsModalCloseButton.click();
      await expect(clientsPage.docsModalCloseButton).toBeHidden();
    });

    test("displays empty state in documents modal when society has no documents", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();

      await clientsPage.clientDocsButton(102).click();
      await expect(
        page.getByText(
          "No signed contracts or onboarding documents uploaded yet."
        )
      ).toBeVisible();
    });
  });

  test.describe("Configure Entitlements & License Modal", () => {
    test("opens and closes entitlements modal via close X and Cancel buttons", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();

      await clientsPage.clientEntitlementsButton(101).click();
      await expect(clientsPage.entitlementsMaxGatesInput).toBeVisible();
      await clientsPage.entitlementsModalCloseButton.click();
      await expect(clientsPage.entitlementsMaxGatesInput).toBeHidden();

      await clientsPage.clientEntitlementsButton(101).click();
      await clientsPage.entitlementsModalCancelButton.click();
      await expect(clientsPage.entitlementsMaxGatesInput).toBeHidden();
    });

    test("updates numeric limits, license status, expiry date, and all 5 feature toggles", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      const apiMocks = await mockClientsAndPlansApi(page);

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();

      await clientsPage.clientEntitlementsButton(101).click();
      await clientsPage.entitlementsMaxGatesInput.fill("8");
      await clientsPage.entitlementsMaxFlatsInput.fill("250");
      await clientsPage.entitlementsPhotoRetentionInput.fill("180");
      await clientsPage.entitlementsLicenseStatusSelect.selectOption("GRACE_PERIOD");
      await clientsPage.entitlementsExpiryDateInput.fill("2029-03-31");

      // Toggle all 5 feature flags
      await clientsPage.entitlementToggle("enable_walkin_approval").click();
      await clientsPage.entitlementToggle("enable_preapproval_passcode").click();
      await clientsPage.entitlementToggle("enable_visitor_photo").click();
      await clientsPage.entitlementToggle("enable_leave_at_gate").click();
      await clientsPage.entitlementToggle("enable_notice_board").click();

      await clientsPage.entitlementsModalSubmitButton.click();
      await expect(clientsPage.entitlementsMaxGatesInput).toBeHidden();

      const payloads = apiMocks.getEntitlementPayloads();
      expect(payloads).toHaveLength(1);
      expect(payloads[0]).toMatchObject({
        max_gates_allowed: 8,
        billable_flats_count: 250,
        photo_retention_days: 180,
        license_status: "GRACE_PERIOD",
        subscription_expiry_date: "2029-03-31",
        enable_walkin_approval: false,
        enable_preapproval_passcode: false,
        enable_visitor_photo: false,
        enable_leave_at_gate: true,
        enable_notice_board: false,
      });

      const updatedRow = clientsPage.clientRow(101);
      await expect(updatedRow).toContainText("Max Gates: 8");
      await expect(updatedRow).toContainText("Photos: 180 Days");
      await expect(updatedRow).toContainText("GRACE_PERIOD");
    });
  });

  test.describe("Negative Paths, API Error Handling & RBAC Guards", () => {
    const apiErrorStatuses = [400, 401, 403, 500];

    for (const statusCode of apiErrorStatuses) {
      test(`surfaces API ${statusCode} error message on society onboarding submit`, async ({
        page,
      }) => {
        await seedSuperAdminSession(page);
        await mockClientsAndPlansApi(page);

        await page.route("**/api/central/clients", async (route) => {
          if (route.request().method() === "POST") {
            await route.fulfill({
              status: statusCode,
              contentType: "application/json",
              body: JSON.stringify({
                success: false,
                message: `Server rejected onboarding (${statusCode})`,
              }),
            });
            return;
          }
          await route.fallback();
        });

        const clientsPage = new CentralCrmClientsPage(page);
        await clientsPage.goto();
        await clientsPage.openOnboardModal();

        await clientsPage.societyNameInput.fill("Error Test Society");
        await clientsPage.contactNameInput.fill("Test Person");
        await clientsPage.contactPhoneInput.fill("9825000999");
        await clientsPage.onboardModalSubmitButton.click();

        await expect(clientsPage.onboardErrorBanner).toHaveText(
          `Server rejected onboarding (${statusCode})`
        );
      });
    }

    test("handles network failure gracefully during society onboarding", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      await page.route("**/api/central/clients", async (route) => {
        if (route.request().method() === "POST") {
          await route.abort("failed");
          return;
        }
        await route.fallback();
      });

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();
      await clientsPage.openOnboardModal();

      await clientsPage.societyNameInput.fill("Offline Society");
      await clientsPage.contactNameInput.fill("Offline User");
      await clientsPage.contactPhoneInput.fill("9825000888");
      await clientsPage.onboardModalSubmitButton.click();

      await expect(clientsPage.onboardErrorBanner).toHaveText(
        "Network error during onboarding."
      );
    });

    test("handles API 400 and network failure when updating entitlements", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      await page.route("**/api/central/clients/101/entitlements", async (route) => {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Max gates exceeds plan limit.",
          }),
        });
      });

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();
      await clientsPage.clientEntitlementsButton(101).click();
      await clientsPage.entitlementsModalSubmitButton.click();

      await expect(clientsPage.entitlementsErrorBanner).toHaveText(
        "Max gates exceeds plan limit."
      );

      await page.unroute("**/api/central/clients/101/entitlements");
      await page.route("**/api/central/clients/101/entitlements", async (route) => {
        await route.abort("failed");
      });
      await clientsPage.entitlementsModalSubmitButton.click();
      await expect(clientsPage.entitlementsErrorBanner).toHaveText(
        "Network error updating society entitlements."
      );
    });

    test("handles document fetch, upload 400, and delete 404 errors in Documents modal", async ({
      page,
    }) => {
      await seedSuperAdminSession(page);
      await mockClientsAndPlansApi(page);

      await page.route("**/api/central/clients/101/documents", async (route) => {
        if (route.request().method() === "POST") {
          await route.fulfill({
            status: 400,
            contentType: "application/json",
            body: JSON.stringify({
              success: false,
              message: "Invalid document format.",
            }),
          });
          return;
        }
        await route.fallback();
      });

      await page.route(
        "**/api/central/clients/101/documents/501",
        async (route) => {
          if (route.request().method() === "DELETE") {
            await route.fulfill({
              status: 404,
              contentType: "application/json",
              body: JSON.stringify({
                success: false,
                message: "Document not found.",
              }),
            });
            return;
          }
          await route.fallback();
        }
      );

      const clientsPage = new CentralCrmClientsPage(page);
      await clientsPage.goto();
      await clientsPage.clientDocsButton(101).click();

      await clientsPage.docsModalFileInput.setInputFiles({
        name: "bad.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("bad"),
      });
      await expect(clientsPage.docsModalErrorBanner).toHaveText(
        "Invalid document format."
      );

      await clientsPage.modalDocumentDeleteButton(501).click();
      await expect(clientsPage.docsModalErrorBanner).toHaveText(
        "Document not found."
      );
    });

    test("redirects unauthenticated users away from /CRM/clients", async ({
      page,
    }) => {
      await page.goto("/CRM/clients");
      await expect(page).not.toHaveURL(/\/CRM\/clients$/);
    });

    test("blocks non-SUPER_ADMIN roles from accessing /CRM/clients", async ({
      page,
    }) => {
      await page.addInitScript(() => {
        localStorage.setItem("smart_nivas_auth_token", "mock-society-admin-jwt");
        localStorage.setItem(
          "smart_nivas_user_profile",
          JSON.stringify({
            user_id: 50,
            full_name: "Society Admin User",
            user_role: "SOCIETY_ADMIN",
            society_id: 101,
          })
        );
      });

      await page.goto("/CRM/clients");
      await expect(page).not.toHaveURL(/\/CRM\/clients$/);
    });
  });
});
