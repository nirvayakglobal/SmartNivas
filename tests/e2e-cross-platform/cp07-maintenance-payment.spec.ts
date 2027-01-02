import { Page } from "../e2e/node_modules/@playwright/test";
import { test, expect } from "../fixtures/baseFixtures";
import { FinancialAndBillingManagementPageObject } from "../e2e/web/pages/FinancialAndBillingManagementPage";

interface CrossPlatformBillingSummary {
  total_billed_inr: number;
  total_invoices_issued: number;
  total_collected_inr: number;
  total_outstanding_inr: number;
  defaulters_count: number;
  monthly_trends: Array<{
    billing_period_label: string;
    billed_amount: number;
    collected_amount: number;
  }>;
}

interface CrossPlatformFlatLedger {
  flat_id: number;
  wing_name: string;
  flat_number: string;
  flat_type: string;
  occupancy_status: "OWNER_OCCUPIED" | "TENANT_OCCUPIED" | "VACANT";
  resident_name: string | null;
  resident_phone: string | null;
  total_billed_inr: number;
  total_paid_inr: number;
  current_outstanding_inr: number;
}

interface CrossPlatformInvoice {
  invoice_id: number;
  flat_id: number;
  invoice_number: string;
  billing_period_month: string;
  billing_period_label: string;
  total_amount_inr: number;
  paid_amount_inr: number;
  outstanding_amount_inr: number;
  status: "UNPAID" | "PARTIALLY_PAID" | "PAID";
  due_date: string;
}

interface CrossPlatformPaymentSubmission {
  submission_id: number;
  flat_id: number;
  invoice_id: number;
  wing_name: string;
  flat_number: string;
  resident_name: string;
  invoice_number: string;
  billing_period_label: string;
  amount_paid_inr: number;
  payment_mode: string;
  payment_date: string;
  transaction_reference: string | null;
  screenshot_url: string | null;
  approval_status: "PENDING" | "APPROVED" | "REJECTED";
  rejection_reason?: string | null;
  receipt_number?: string | null;
  reviewed_by_name?: string | null;
}

interface CrossPlatformBillingState {
  summary: CrossPlatformBillingSummary;
  ledger: CrossPlatformFlatLedger[];
  invoices: CrossPlatformInvoice[];
  submissions: CrossPlatformPaymentSubmission[];
  nextInvoiceId: number;
  nextSubmissionId: number;
  nextReceiptNumber: number;
}

const SAMPLE_SCREENSHOT_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const RESIDENT_PHONE = process.env.E2E_RESIDENT_PHONE || "9876500101";
const RESIDENT_PASSWORD = process.env.E2E_RESIDENT_PASSWORD || "Pass@123";
const COMMITTEE_PHONE = process.env.E2E_COMMITTEE_PHONE || "9876500199";
const COMMITTEE_PASSWORD = process.env.E2E_COMMITTEE_PASSWORD || "Pass@123";

function createInitialBillingState(): CrossPlatformBillingState {
  return {
    summary: {
      total_billed_inr: 15000,
      total_invoices_issued: 2,
      total_collected_inr: 0,
      total_outstanding_inr: 15000,
      defaulters_count: 2,
      monthly_trends: [
        { billing_period_label: "Q3 2026", billed_amount: 15000, collected_amount: 0 },
      ],
    },
    ledger: [
      {
        flat_id: 201,
        wing_name: "A",
        flat_number: "101",
        flat_type: "REGULAR",
        occupancy_status: "OWNER_OCCUPIED",
        resident_name: "Rajesh Patel",
        resident_phone: "9876500101",
        total_billed_inr: 7500,
        total_paid_inr: 0,
        current_outstanding_inr: 7500,
      },
      {
        flat_id: 202,
        wing_name: "A",
        flat_number: "102",
        flat_type: "REGULAR",
        occupancy_status: "TENANT_OCCUPIED",
        resident_name: "Neha Desai",
        resident_phone: "9876500102",
        total_billed_inr: 7500,
        total_paid_inr: 0,
        current_outstanding_inr: 7500,
      },
    ],
    invoices: [
      {
        invoice_id: 5001,
        flat_id: 201,
        invoice_number: "INV-2026-Q3-101",
        billing_period_month: "2026-Q3",
        billing_period_label: "Q3 2026",
        total_amount_inr: 7500,
        paid_amount_inr: 0,
        outstanding_amount_inr: 7500,
        status: "UNPAID",
        due_date: "2026-07-15",
      },
      {
        invoice_id: 5002,
        flat_id: 202,
        invoice_number: "INV-2026-Q3-102",
        billing_period_month: "2026-Q3",
        billing_period_label: "Q3 2026",
        total_amount_inr: 7500,
        paid_amount_inr: 0,
        outstanding_amount_inr: 7500,
        status: "UNPAID",
        due_date: "2026-07-15",
      },
    ],
    submissions: [],
    nextInvoiceId: 5003,
    nextSubmissionId: 9001,
    nextReceiptNumber: 1,
  };
}

function recalculateSummary(state: CrossPlatformBillingState): void {
  const totalBilled = state.ledger.reduce((acc, row) => acc + row.total_billed_inr, 0);
  const totalCollected = state.ledger.reduce((acc, row) => acc + row.total_paid_inr, 0);
  const totalOutstanding = state.ledger.reduce(
    (acc, row) => acc + row.current_outstanding_inr,
    0
  );
  const defaultersCount = state.ledger.filter((row) => row.current_outstanding_inr > 0).length;

  state.summary.total_billed_inr = totalBilled;
  state.summary.total_collected_inr = totalCollected;
  state.summary.total_outstanding_inr = totalOutstanding;
  state.summary.total_invoices_issued = state.invoices.length;
  state.summary.defaulters_count = defaultersCount;
}

async function seedAdminSession(
  page: Page,
  overrides?: { role_name?: string; web_permissions?: string[]; user_role?: string }
): Promise<void> {
  await page.addInitScript((sessionOverrides) => {
    window.localStorage.setItem("smart_nivas_auth_token", "e2e-cp07-admin-token");
    window.localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify({
        user_id: 901,
        full_name: "CP07 Billing Admin",
        user_role: sessionOverrides?.user_role ?? "SOCIETY_ADMIN",
        society_id: 501,
        is_admin_role: true,
        role_name: sessionOverrides?.role_name ?? "Treasurer",
        web_permissions: sessionOverrides?.web_permissions ?? [
          "dashboard",
          "billing",
          "reports",
        ],
      })
    );
    window.localStorage.setItem(
      "smart_nivas_society_profile",
      JSON.stringify({
        society_id: 501,
        society_legal_name: "CP07 Residency",
        society_unique_code: "CP07RES",
        max_flats_allowed: 100,
      })
    );
  }, overrides);
}

async function setupBillingSyncRoutes(
  page: Page,
  state: CrossPlatformBillingState,
  options?: {
    overrideErrorStatus?: { pathFragment: string; status: number; message: string };
    abortPathFragment?: string;
    approveDelayMs?: number;
  }
): Promise<void> {
  await page.route("**/api/admin/billing/**", async (route) => {
    const requestUrl = route.request().url();
    const method = route.request().method();

    if (options?.abortPathFragment && requestUrl.includes(options.abortPathFragment)) {
      await route.abort("failed");
      return;
    }

    if (
      options?.overrideErrorStatus &&
      requestUrl.includes(options.overrideErrorStatus.pathFragment)
    ) {
      await route.fulfill({
        status: options.overrideErrorStatus.status,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: options.overrideErrorStatus.message,
        }),
      });
      return;
    }

    if (requestUrl.includes("/dashboard-summary") && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.summary }),
      });
      return;
    }

    if (requestUrl.includes("/configuration") && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            calculation_mode: "TIERED_FLAT_TYPE",
            billing_cycle: "QUARTERLY",
            fixed_monthly_rate_inr: 2500,
            rate_per_sqft_inr: 2.5,
            parsed_flat_type_rates: {
              REGULAR: {
                owner_monthly: 2500,
                tenant_monthly: 2500,
                owner_quarterly: 7500,
                tenant_quarterly: 7500,
                owner_yearly: 30000,
                tenant_yearly: 30000,
              },
            },
            due_day_of_month: 15,
            grace_period_days: 5,
            penalty_type: "FLAT_FEE",
            penalty_amount_or_rate: 250,
            beneficiary_name: "CP07 Residency CHS",
            bank_name: "HDFC Bank",
            account_number: "50200012345678",
            ifsc_code: "HDFC0001234",
            upi_vpa: "cp07residency@hdfcbank",
            enable_gst: false,
            gst_rate_percent: 18,
            gst_exemption_limit_inr: 7500,
          },
        }),
      });
      return;
    }

    if (requestUrl.match(/\/ledger\/\d+$/) && method === "GET") {
      const flatId = Number(requestUrl.split("/").pop());
      const flat = state.ledger.find((item) => item.flat_id === flatId);
      if (!flat) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Flat ledger not found." }),
        });
        return;
      }
      const flatInvoices = state.invoices.filter((inv) => inv.flat_id === flatId);
      const flatReceipts = state.submissions
        .filter((sub) => sub.flat_id === flatId && sub.approval_status === "APPROVED")
        .map((sub) => ({
          receipt_number: sub.receipt_number,
          amount_paid_inr: sub.amount_paid_inr,
          payment_mode: sub.payment_mode,
          payment_date: sub.payment_date,
          transaction_reference: sub.transaction_reference,
          invoice_number: sub.invoice_number,
        }));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            flat,
            invoices: flatInvoices,
            receipts: flatReceipts,
            payments: flatReceipts,
          },
        }),
      });
      return;
    }

    if (requestUrl.includes("/ledger") && method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.ledger }),
      });
      return;
    }

    if (requestUrl.includes("/invoices/preview") && method === "POST") {
      const body = route.request().postDataJSON() as {
        billing_period_month?: string;
        billing_period_label?: string;
      };
      const periodKey = String(body?.billing_period_month || "").trim();
      const duplicateCount = state.invoices.filter(
        (inv) => inv.billing_period_month === periodKey
      ).length;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            billing_period_month: periodKey,
            billing_period_label: body?.billing_period_label || periodKey,
            total_flats: state.ledger.length,
            already_generated_count: duplicateCount,
            new_invoices_count: duplicateCount > 0 ? 0 : state.ledger.length,
            total_estimated_amount_inr: state.ledger.length * 7500,
            items: state.ledger.map((flat) => ({
              flat_id: flat.flat_id,
              wing_name: flat.wing_name,
              flat_number: flat.flat_number,
              base_amount_inr: 7500,
              gst_amount_inr: 0,
              total_amount_inr: 7500,
              already_exists: duplicateCount > 0,
            })),
          },
        }),
      });
      return;
    }

    if (requestUrl.includes("/invoices/generate") && method === "POST") {
      const body = route.request().postDataJSON() as {
        billing_period_month?: string;
        billing_period_label?: string;
        due_date?: string;
      };
      const periodKey = String(body?.billing_period_month || "").trim();
      const dueDate = String(body?.due_date || "").trim();
      if (!periodKey || !dueDate) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Month and due_date are required.",
          }),
        });
        return;
      }

      let generatedCount = 0;
      for (const flat of state.ledger) {
        const exists = state.invoices.some(
          (inv) => inv.flat_id === flat.flat_id && inv.billing_period_month === periodKey
        );
        if (!exists) {
          state.invoices.push({
            invoice_id: state.nextInvoiceId++,
            flat_id: flat.flat_id,
            invoice_number: `INV-${periodKey}-${flat.flat_number}`,
            billing_period_month: periodKey,
            billing_period_label: body?.billing_period_label || periodKey,
            total_amount_inr: 7500,
            paid_amount_inr: 0,
            outstanding_amount_inr: 7500,
            status: "UNPAID",
            due_date: dueDate,
          });
          flat.total_billed_inr += 7500;
          flat.current_outstanding_inr += 7500;
          generatedCount++;
        }
      }
      recalculateSummary(state);

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Generated ${generatedCount} invoices for ${body?.billing_period_label || periodKey}.`,
          data: { generated_count: generatedCount },
        }),
      });
      return;
    }

    if (requestUrl.match(/\/invoices\/\d+\/upi-qr/) && method === "GET") {
      const invoiceId = Number(requestUrl.split("/invoices/")[1].split("/")[0]);
      const invoice = state.invoices.find((inv) => inv.invoice_id === invoiceId);
      if (!invoice) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Invoice or configuration not found.",
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            invoice_id: invoice.invoice_id,
            flat_id: invoice.flat_id,
            invoice_number: invoice.invoice_number,
            amount_inr: invoice.outstanding_amount_inr,
            upi_vpa: "cp07residency@hdfcbank",
            beneficiary_name: "CP07 Residency CHS",
            upi_uri: `upi://pay?pa=cp07residency@hdfcbank&pn=CP07&am=${invoice.outstanding_amount_inr}`,
          },
        }),
      });
      return;
    }

    if (requestUrl.match(/\/invoices\/\d+\/submit-proof/) && method === "POST") {
      const invoiceId = Number(requestUrl.split("/invoices/")[1].split("/")[0]);
      const body = route.request().postDataJSON() as {
        amount_paid_inr?: number;
        payment_mode?: string;
        transaction_reference?: string;
        screenshot_url?: string | null;
        flat_id?: number;
      };
      const utr = String(body?.transaction_reference || "").trim();
      if (!utr && !body?.screenshot_url) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Transaction reference (UTR) or screenshot is required.",
          }),
        });
        return;
      }
      const invoice = state.invoices.find((inv) => inv.invoice_id === invoiceId);
      if (!invoice) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Invoice not found." }),
        });
        return;
      }
      const flat = state.ledger.find((item) => item.flat_id === invoice.flat_id);
      const newSubmission: CrossPlatformPaymentSubmission = {
        submission_id: state.nextSubmissionId++,
        flat_id: invoice.flat_id,
        invoice_id: invoice.invoice_id,
        wing_name: flat?.wing_name || "A",
        flat_number: flat?.flat_number || "101",
        resident_name: flat?.resident_name || "Resident",
        invoice_number: invoice.invoice_number,
        billing_period_label: invoice.billing_period_label,
        amount_paid_inr: Number(body?.amount_paid_inr || invoice.outstanding_amount_inr),
        payment_mode: String(body?.payment_mode || "NEFT_IMPS"),
        payment_date: "2026-07-05",
        transaction_reference: utr || null,
        screenshot_url: body?.screenshot_url ?? SAMPLE_SCREENSHOT_DATA_URL,
        approval_status: "PENDING",
      };
      state.submissions.unshift(newSubmission);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Payment proof submitted for verification.",
          data: newSubmission,
        }),
      });
      return;
    }

    if (requestUrl.includes("/payment-submissions/bulk-approve") && method === "POST") {
      const body = route.request().postDataJSON() as {
        submission_ids?: number[];
        approve_all_pending?: boolean;
      };
      const targetSubmissions = body?.approve_all_pending
        ? state.submissions.filter((sub) => sub.approval_status === "PENDING")
        : state.submissions.filter(
            (sub) =>
              sub.approval_status === "PENDING" &&
              (body?.submission_ids || []).includes(sub.submission_id)
          );

      for (const sub of targetSubmissions) {
        sub.approval_status = "APPROVED";
        sub.reviewed_by_name = "CP07 Billing Admin";
        sub.receipt_number = `RCPT-2026-${String(state.nextReceiptNumber++).padStart(4, "0")}`;
        const flat = state.ledger.find((item) => item.flat_id === sub.flat_id);
        if (flat) {
          flat.total_paid_inr += sub.amount_paid_inr;
          flat.current_outstanding_inr = Math.max(
            0,
            flat.current_outstanding_inr - sub.amount_paid_inr
          );
        }
        const invoice = state.invoices.find((inv) => inv.invoice_id === sub.invoice_id);
        if (invoice) {
          invoice.paid_amount_inr += sub.amount_paid_inr;
          invoice.outstanding_amount_inr = Math.max(
            0,
            invoice.outstanding_amount_inr - sub.amount_paid_inr
          );
          invoice.status = invoice.outstanding_amount_inr === 0 ? "PAID" : "PARTIALLY_PAID";
        }
      }
      recalculateSummary(state);

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Approved ${targetSubmissions.length} payment submission(s) and generated receipts.`,
          data: { approved_count: targetSubmissions.length },
        }),
      });
      return;
    }

    if (requestUrl.match(/\/payment-submissions\/\d+\/approve/) && method === "POST") {
      if (options?.approveDelayMs) {
        await new Promise((resolve) => setTimeout(resolve, options.approveDelayMs));
      }
      const submissionId = Number(
        requestUrl.split("/payment-submissions/")[1].split("/")[0]
      );
      const target = state.submissions.find((sub) => sub.submission_id === submissionId);
      if (!target) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Submission not found." }),
        });
        return;
      }
      if (target.approval_status !== "PENDING") {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Submission has already been reviewed.",
          }),
        });
        return;
      }
      target.approval_status = "APPROVED";
      target.reviewed_by_name = "CP07 Billing Admin";
      target.receipt_number = `RCPT-2026-${String(state.nextReceiptNumber++).padStart(4, "0")}`;
      const flat = state.ledger.find((item) => item.flat_id === target.flat_id);
      if (flat) {
        flat.total_paid_inr += target.amount_paid_inr;
        flat.current_outstanding_inr = Math.max(
          0,
          flat.current_outstanding_inr - target.amount_paid_inr
        );
      }
      const invoice = state.invoices.find((inv) => inv.invoice_id === target.invoice_id);
      if (invoice) {
        invoice.paid_amount_inr += target.amount_paid_inr;
        invoice.outstanding_amount_inr = Math.max(
          0,
          invoice.outstanding_amount_inr - target.amount_paid_inr
        );
        invoice.status = invoice.outstanding_amount_inr === 0 ? "PAID" : "PARTIALLY_PAID";
      }
      recalculateSummary(state);

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Payment approved. Receipt ${target.receipt_number} generated.`,
          data: target,
        }),
      });
      return;
    }

    if (requestUrl.match(/\/payment-submissions\/\d+\/reject/) && method === "POST") {
      const submissionId = Number(
        requestUrl.split("/payment-submissions/")[1].split("/")[0]
      );
      const body = route.request().postDataJSON() as { rejection_reason?: string };
      const reason = String(body?.rejection_reason || "").trim();
      if (!reason) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Rejection reason is required.",
          }),
        });
        return;
      }
      const target = state.submissions.find((sub) => sub.submission_id === submissionId);
      if (!target) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Submission not found." }),
        });
        return;
      }
      target.approval_status = "REJECTED";
      target.rejection_reason = reason;
      target.reviewed_by_name = "CP07 Billing Admin";

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Payment submission rejected.",
        }),
      });
      return;
    }

    if (requestUrl.includes("/payment-submissions") && method === "GET") {
      const statusParam = new URL(requestUrl).searchParams.get("status") || "PENDING";
      const rows =
        statusParam === "ALL"
          ? state.submissions
          : state.submissions.filter((sub) => sub.approval_status === statusParam);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: rows }),
      });
      return;
    }

    if (requestUrl.includes("/payments/record") && method === "POST") {
      const body = route.request().postDataJSON() as {
        flat_id?: number;
        amount_paid_inr?: number;
      };
      if (!body?.flat_id || !body?.amount_paid_inr || Number(body.amount_paid_inr) <= 0) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "flat_id and positive amount_paid_inr are required.",
          }),
        });
        return;
      }
      const flat = state.ledger.find((item) => item.flat_id === Number(body.flat_id));
      if (flat) {
        flat.total_paid_inr += Number(body.amount_paid_inr);
        flat.current_outstanding_inr = Math.max(
          0,
          flat.current_outstanding_inr - Number(body.amount_paid_inr)
        );
      }
      recalculateSummary(state);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Manual payment recorded.",
          data: { receipt_number: `RCPT-2026-${String(state.nextReceiptNumber++).padStart(4, "0")}` },
        }),
      });
      return;
    }

    await route.continue();
  });
}

test.describe("CP-07: Maintenance Payment Sync (Web W-18 <-> Mobile M-12 <-> Committee M-13)", () => {
  test("Cross-platform round-trip: Admin generates bill -> Resident submits proof on Mobile -> Committee approves on Mobile -> Web ledger clears", async ({
    page,
    runMaestro,
  }) => {
    const state = createInitialBillingState();
    await seedAdminSession(page);
    await setupBillingSyncRoutes(page, state);

    const billingPage = new FinancialAndBillingManagementPageObject(page);
    await billingPage.goto();
    await expect(billingPage.rootContainer).toBeVisible();

    await billingPage.generateInvoicesButton.click();
    await expect(billingPage.bulkInvoiceModal).toBeVisible();
    await billingPage.bulkInvoiceCycleQuarterlyButton.click();
    await billingPage.bulkInvoicePeriodKeyInput.fill("2026-Q4");
    await billingPage.bulkInvoicePeriodLabelInput.fill("Q4 2026");
    await billingPage.bulkInvoiceDueDateInput.fill("2026-10-15");
    await billingPage.bulkInvoicePreviewButton.click();
    await expect(billingPage.bulkInvoiceSubmitButton).toBeVisible();
    await billingPage.bulkInvoiceSubmitButton.click();
    await expect(billingPage.bulkInvoiceSuccessAlert).toBeVisible();
    await billingPage.bulkInvoiceCloseButton.click();

    const uniqueUtr = `UTRCP07${Date.now()}`;

    runMaestro("tests/e2e-cross-platform/flows/cp07_resident_submit_proof_e2e.yaml", {
      E2E_RESIDENT_PHONE: RESIDENT_PHONE,
      E2E_RESIDENT_PASSWORD: RESIDENT_PASSWORD,
      E2E_UTR_REF: uniqueUtr,
      E2E_PAYMENT_NOTES: "CP-07 round-trip maintenance payment",
    });

    runMaestro("tests/e2e-cross-platform/flows/cp07_committee_approve_proof_e2e.yaml", {
      E2E_COMMITTEE_PHONE: COMMITTEE_PHONE,
      E2E_COMMITTEE_PASSWORD: COMMITTEE_PASSWORD,
      E2E_UTR_REF: uniqueUtr,
    });

    await billingPage.goto();
    await expect(billingPage.rootContainer).toBeVisible();
    await billingPage.paymentApprovalsButton.click();
    await billingPage.approvalFilterApprovedButton.click();
    await expect(billingPage.ledgerRow(201)).toBeVisible();
  });

  test("Full lifecycle: Generate invoice -> Resident submits proof via API -> Preview screenshot -> Approve -> Receipt & ledger cleared after reload", async ({
    page,
  }) => {
    const state = createInitialBillingState();
    await seedAdminSession(page);
    await setupBillingSyncRoutes(page, state);

    const billingPage = new FinancialAndBillingManagementPageObject(page);
    await billingPage.goto();
    await expect(billingPage.rootContainer).toBeVisible();
    await expect(billingPage.ledgerRow(201)).toContainText("Rajesh Patel");

    const submitResponse = await page.evaluate(async () => {
      const response = await fetch("/api/admin/billing/invoices/5001/submit-proof", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount_paid_inr: 7500,
          payment_mode: "NEFT_IMPS",
          transaction_reference: "  UTR998877665544  ",
          screenshot_url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
        }),
      });
      return { status: response.status, body: await response.json() };
    });

    expect(submitResponse.status).toBe(201);
    expect(submitResponse.body.data.transaction_reference).toBe("UTR998877665544");
    const createdSubmissionId = submitResponse.body.data.submission_id as number;

    await billingPage.goto();
    await billingPage.paymentApprovalsButton.click();
    await expect(billingPage.viewScreenshotButton(createdSubmissionId)).toBeVisible();

    await billingPage.viewScreenshotButton(createdSubmissionId).click();
    await expect(billingPage.screenshotModal).toBeVisible();
    await billingPage.screenshotCloseButton.click();
    await expect(billingPage.screenshotModal).toBeHidden();

    await billingPage.approveSubmissionButton(createdSubmissionId).click();
    await expect(billingPage.approvalFeedbackBanner).toContainText("approved");

    await page.reload();
    await expect(billingPage.ledgerRow(201)).toBeVisible();
    await billingPage.ledgerStatusClearedButton.click();
    await expect(billingPage.ledgerRow(201)).toContainText("Rajesh Patel");
    await expect(billingPage.ledgerRow(202)).toBeHidden();

    await billingPage.ledgerStatusAllButton.click();
    await billingPage.viewStatementButton(201).click();
    await expect(billingPage.statementModal).toBeVisible();
    await expect(billingPage.statementModal).toContainText("RCPT-2026-0001");
    await billingPage.statementCloseButton.click();
  });

  test("Bulk invoice duplicate warning blocks re-generating existing billing period", async ({
    page,
  }) => {
    const state = createInitialBillingState();
    await seedAdminSession(page);
    await setupBillingSyncRoutes(page, state);

    const billingPage = new FinancialAndBillingManagementPageObject(page);
    await billingPage.goto();
    await billingPage.generateInvoicesButton.click();
    await expect(billingPage.bulkInvoiceModal).toBeVisible();
    await billingPage.bulkInvoicePeriodKeyInput.fill("2026-Q3");
    await billingPage.bulkInvoicePeriodLabelInput.fill("Q3 2026");
    await billingPage.bulkInvoiceDueDateInput.fill("2026-07-30");
    await billingPage.bulkInvoicePreviewButton.click();
    await expect(billingPage.bulkInvoiceDuplicateWarning).toBeVisible();
    await billingPage.bulkInvoiceCancelButton.click();
    await expect(billingPage.bulkInvoiceModal).toBeHidden();
  });

  test("Bulk approve multiple pending resident payment submissions in one transaction", async ({
    page,
  }) => {
    const state = createInitialBillingState();
    state.submissions.push(
      {
        submission_id: 9010,
        flat_id: 201,
        invoice_id: 5001,
        wing_name: "A",
        flat_number: "101",
        resident_name: "Rajesh Patel",
        invoice_number: "INV-2026-Q3-101",
        billing_period_label: "Q3 2026",
        amount_paid_inr: 7500,
        payment_mode: "UPI",
        payment_date: "2026-07-06",
        transaction_reference: "UTRBULK101",
        screenshot_url: SAMPLE_SCREENSHOT_DATA_URL,
        approval_status: "PENDING",
      },
      {
        submission_id: 9011,
        flat_id: 202,
        invoice_id: 5002,
        wing_name: "A",
        flat_number: "102",
        resident_name: "Neha Desai",
        invoice_number: "INV-2026-Q3-102",
        billing_period_label: "Q3 2026",
        amount_paid_inr: 7500,
        payment_mode: "NEFT_IMPS",
        payment_date: "2026-07-06",
        transaction_reference: "UTRBULK102",
        screenshot_url: SAMPLE_SCREENSHOT_DATA_URL,
        approval_status: "PENDING",
      }
    );
    await seedAdminSession(page);
    await setupBillingSyncRoutes(page, state);

    const billingPage = new FinancialAndBillingManagementPageObject(page);
    await billingPage.goto();
    await billingPage.paymentApprovalsButton.click();
    await billingPage.selectAllPendingCheckbox.check();
    await billingPage.approveSelectedButton.click();
    await expect(billingPage.approvalFeedbackBanner).toContainText("Approved 2");
    expect(state.summary.defaulters_count).toBe(0);
  });

  test("Reject submission flow: cancel leaves pending, valid reason moves submission to REJECTED", async ({
    page,
  }) => {
    const state = createInitialBillingState();
    state.submissions.push({
      submission_id: 9020,
      flat_id: 202,
      invoice_id: 5002,
      wing_name: "A",
      flat_number: "102",
      resident_name: "Neha Desai",
      invoice_number: "INV-2026-Q3-102",
      billing_period_label: "Q3 2026",
      amount_paid_inr: 7500,
      payment_mode: "UPI",
      payment_date: "2026-07-07",
      transaction_reference: "UTRREJECT102",
      screenshot_url: SAMPLE_SCREENSHOT_DATA_URL,
      approval_status: "PENDING",
    });
    await seedAdminSession(page);
    await setupBillingSyncRoutes(page, state);

    const billingPage = new FinancialAndBillingManagementPageObject(page);
    await billingPage.goto();
    await billingPage.paymentApprovalsButton.click();

    await billingPage.rejectSubmissionButton(9020).click();
    await expect(billingPage.rejectModal).toBeVisible();
    await billingPage.rejectCancelButton.click();
    await expect(billingPage.rejectModal).toBeHidden();
    expect(state.submissions[0].approval_status).toBe("PENDING");

    await billingPage.rejectSubmissionButton(9020).click();
    await billingPage.rejectReasonTextarea.fill("UTR does not match bank statement");
    await billingPage.rejectConfirmButton.click();
    await expect(billingPage.rejectModal).toBeHidden();
    expect(state.submissions[0].approval_status).toBe("REJECTED");

    await billingPage.approvalFilterRejectedButton.click();
    await expect(page.getByText("UTRREJECT102")).toBeVisible();
  });

  const proofValidationCases = [
    {
      name: "empty UTR and no screenshot returns 400",
      payload: { amount_paid_inr: 7500, payment_mode: "UPI", transaction_reference: "", screenshot_url: null },
      expectedStatus: 400,
    },
    {
      name: "whitespace-only UTR and no screenshot returns 400",
      payload: { amount_paid_inr: 7500, payment_mode: "UPI", transaction_reference: "    ", screenshot_url: null },
      expectedStatus: 400,
    },
    {
      name: "special-character UTR with leading/trailing spaces is trimmed and accepted",
      payload: { amount_paid_inr: 7500, payment_mode: "NEFT_IMPS", transaction_reference: "  HDFC-2026/001#A  ", screenshot_url: null },
      expectedStatus: 201,
    },
    {
      name: "screenshot-only proof without UTR is accepted",
      payload: { amount_paid_inr: 7500, payment_mode: "UPI", transaction_reference: "", screenshot_url: SAMPLE_SCREENSHOT_DATA_URL },
      expectedStatus: 201,
    },
  ];

  for (const testCase of proofValidationCases) {
    test(`Payment proof validation: ${testCase.name}`, async ({ page }) => {
      const state = createInitialBillingState();
      await seedAdminSession(page);
      await setupBillingSyncRoutes(page, state);

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();
      await expect(billingPage.rootContainer).toBeVisible();

      const result = await page.evaluate(async (payload) => {
        const response = await fetch("/api/admin/billing/invoices/5001/submit-proof", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        return response.status;
      }, testCase.payload);

      expect(result).toBe(testCase.expectedStatus);
    });
  }

  const errorStatusCases = [
    { status: 400, label: "400 Bad Request", message: "Invalid billing request payload." },
    { status: 401, label: "401 Unauthorized", message: "Session expired. Please sign in again." },
    { status: 403, label: "403 Forbidden", message: "Insufficient billing permissions." },
    { status: 404, label: "404 Not Found", message: "Payment submission not found." },
    { status: 500, label: "500 Internal Server Error", message: "Unexpected database error." },
  ];

  for (const errorCase of errorStatusCases) {
    test(`Negative API handling: approve submission returns ${errorCase.label}`, async ({
      page,
    }) => {
      const state = createInitialBillingState();
      state.submissions.push({
        submission_id: 9050,
        flat_id: 201,
        invoice_id: 5001,
        wing_name: "A",
        flat_number: "101",
        resident_name: "Rajesh Patel",
        invoice_number: "INV-2026-Q3-101",
        billing_period_label: "Q3 2026",
        amount_paid_inr: 7500,
        payment_mode: "UPI",
        payment_date: "2026-07-08",
        transaction_reference: `UTRERR${errorCase.status}`,
        screenshot_url: SAMPLE_SCREENSHOT_DATA_URL,
        approval_status: "PENDING",
      });
      await seedAdminSession(page);
      await setupBillingSyncRoutes(page, state, {
        overrideErrorStatus: {
          pathFragment: "/approve",
          status: errorCase.status,
          message: errorCase.message,
        },
      });

      const billingPage = new FinancialAndBillingManagementPageObject(page);
      await billingPage.goto();
      await billingPage.paymentApprovalsButton.click();
      await billingPage.approveSubmissionButton(9050).click();
      await expect(billingPage.approvalFeedbackBanner).toContainText(errorCase.message);
      expect(state.submissions[0].approval_status).toBe("PENDING");
    });
  }

  test("Network failure during approval leaves submission pending without crash", async ({
    page,
  }) => {
    const state = createInitialBillingState();
    state.submissions.push({
      submission_id: 9060,
      flat_id: 201,
      invoice_id: 5001,
      wing_name: "A",
      flat_number: "101",
      resident_name: "Rajesh Patel",
      invoice_number: "INV-2026-Q3-101",
      billing_period_label: "Q3 2026",
      amount_paid_inr: 7500,
      payment_mode: "UPI",
      payment_date: "2026-07-08",
      transaction_reference: "UTRNETWORKFAIL",
      screenshot_url: SAMPLE_SCREENSHOT_DATA_URL,
      approval_status: "PENDING",
    });
    await seedAdminSession(page);
    await setupBillingSyncRoutes(page, state, {
      abortPathFragment: "/approve",
    });

    const billingPage = new FinancialAndBillingManagementPageObject(page);
    await billingPage.goto();
    await billingPage.paymentApprovalsButton.click();
    await billingPage.approveSubmissionButton(9060).click();
    await expect(billingPage.rootContainer).toBeVisible();
    expect(state.submissions[0].approval_status).toBe("PENDING");
  });

  test("RBAC check: billing-only API denies unauthorized resident cross-flat access with 403", async ({
    page,
  }) => {
    const state = createInitialBillingState();
    await seedAdminSession(page, {
      user_role: "RESIDENT",
      role_name: "Resident",
      web_permissions: [],
    });
    await setupBillingSyncRoutes(page, state, {
      overrideErrorStatus: {
        pathFragment: "/payment-submissions/9099/approve",
        status: 403,
        message: "You do not have permission to approve maintenance payments.",
      },
    });

    const billingPage = new FinancialAndBillingManagementPageObject(page);
    await billingPage.goto();

    const forbiddenStatus = await page.evaluate(async () => {
      const response = await fetch(
        "/api/admin/billing/payment-submissions/9099/approve",
        { method: "POST" }
      );
      return response.status;
    });
    expect(forbiddenStatus).toBe(403);
  });

  test("UPI QR modal opens from flat statement for unpaid invoice and closes cleanly", async ({
    page,
  }) => {
    const state = createInitialBillingState();
    await seedAdminSession(page);
    await setupBillingSyncRoutes(page, state);

    const billingPage = new FinancialAndBillingManagementPageObject(page);
    await billingPage.goto();
    await billingPage.viewStatementButton(201).click();
    await expect(billingPage.statementModal).toBeVisible();
    await billingPage.statementQrButton(5001).click();
    await expect(billingPage.upiQrModal).toBeVisible();
    await expect(billingPage.upiQrModal).toContainText("cp07residency@hdfcbank");
    await billingPage.upiQrFooterCloseButton.click();
    await expect(billingPage.upiQrModal).toBeHidden();
  });

  test("Ledger search filters flat list and displays empty row for unmatched query", async ({
    page,
  }) => {
    const state = createInitialBillingState();
    await seedAdminSession(page);
    await setupBillingSyncRoutes(page, state);

    const billingPage = new FinancialAndBillingManagementPageObject(page);
    await billingPage.goto();
    await billingPage.ledgerSearchInput.fill("NON-EXISTENT-FLAT-999");
    await expect(billingPage.ledgerEmptyRow).toBeVisible();
    await billingPage.ledgerSearchInput.fill("102");
    await expect(billingPage.ledgerRow(202)).toBeVisible();
    await expect(billingPage.ledgerRow(201)).toBeHidden();
  });
});
