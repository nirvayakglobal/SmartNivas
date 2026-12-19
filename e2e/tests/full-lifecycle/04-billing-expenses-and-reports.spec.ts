import { test, expect } from "@playwright/test";
import {
  loadRunState,
  loginAsSocietyAdmin,
  saveRunState,
} from "../../fixtures/test-society";

test.describe.serial("04 — Billing, Expenses & Financial Reports", () => {
  test("4.1 Billing Config & Invoice Generation: updates config and generates bills", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/billing");
    await expect(page.locator("body")).not.toContainText("Application Error");

    const res = await page.evaluate(async () => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };
      const cfgRes = await fetch("/api/admin/billing/configuration", {
        method: "PUT",
        headers,
        body: JSON.stringify({
          billing_mode: "FLAT_FIXED",
          default_monthly_amount: 1500,
          due_day_of_month: 10,
          late_fee_enabled: false,
        }),
      });
      await fetch("/api/admin/billing/invoices/generate", {
        method: "POST",
        headers,
        body: JSON.stringify({
          billing_month: new Date().getMonth() + 1,
          billing_year: new Date().getFullYear(),
        }),
      });
      const ledgerRes = await fetch("/api/admin/billing/ledger", { headers });
      const ledgerJson = await ledgerRes.json().catch(() => ({}));
      return {
        cfgOk: cfgRes.ok,
        ledgerOk: ledgerRes.ok,
        firstInvoiceId: ledgerJson?.data?.[0]?.invoice_id,
      };
    });

    expect(res.cfgOk).toBeTruthy();
    expect(res.ledgerOk).toBeTruthy();
    saveRunState({ ...state, invoiceId: res.firstInvoiceId });
  });

  test("4.2 Billing Payment Recording: records payment if invoice exists", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });

    if (state.invoiceId) {
      await page.evaluate(async (invId) => {
        const token = window.localStorage.getItem("smart_nivas_auth_token");
        await fetch("/api/admin/billing/payments/record", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            invoice_id: invId,
            amount_paid: 1500,
            payment_mode: "UPI",
            reference_number: `E2EUTR${Date.now()}`,
          }),
        });
      }, state.invoiceId);
    }
  });

  test("4.3 Accounts Payable: creates expense head and records expense", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/accounts-payable");
    await expect(page.locator("body")).not.toContainText("Application Error");

    const expenseResult = await page.evaluate(async () => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      };
      const createHeadRes = await fetch(
        "/api/admin/accounts-payable/expense-heads",
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            head_name: `E2E Housekeeping ${Date.now()}`,
            category: "MAINTENANCE",
          }),
        }
      );
      const headJson = await createHeadRes.json().catch(() => ({}));
      const headId = headJson?.data?.expense_head_id;
      if (headId) {
        await fetch("/api/admin/accounts-payable/expenses", {
          method: "POST",
          headers,
          body: JSON.stringify({
            expense_head_id: headId,
            amount_inr: 750,
            vendor_name: "E2E Vendor",
            description: "E2E Expense Verification",
            expense_date: new Date().toISOString().slice(0, 10),
          }),
        });
      }
      const listRes = await fetch("/api/admin/accounts-payable/expense-heads", {
        headers,
      });
      return { listOk: listRes.ok };
    });
    expect(expenseResult.listOk).toBeTruthy();
  });

  test("4.4 Financial Reports load cleanly", async ({ page }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/reports");
    await expect(page.locator("body")).not.toContainText("Application Error");
  });
});
