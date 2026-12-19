import { test, expect } from "@playwright/test";
import { loadRunState, loginAsSocietyAdmin } from "../../fixtures/test-society";

test.describe.serial("10 — Finance: Billing Heads, Invoice Preview, TDS, Vendors & AMC", () => {
  test("10.1 Billing Heads, Tiered Preview & Flat-Level Ledger", async ({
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

    const today = new Date();
    const billingPeriodMonth = `${today.getFullYear()}-${String(
      today.getMonth() + 1
    ).padStart(2, "0")}`;

    const billingResult = await page.evaluate(
      async ({ periodMonth, flatId }) => {
        const token = window.localStorage.getItem("smart_nivas_auth_token");
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        };

        // 1. Create custom billing head
        const headRes = await fetch("/api/admin/billing/heads", {
          method: "POST",
          headers,
          body: JSON.stringify({
            head_name: `E2E Water Charge ${Date.now()}`,
            default_amount_inr: 250,
            is_mandatory: true,
          }),
        });
        const headJson = await headRes.json().catch(() => ({}));

        // 2. Preview invoices before bulk generation
        const previewRes = await fetch("/api/admin/billing/invoices/preview", {
          method: "POST",
          headers,
          body: JSON.stringify({
            billing_period_month: periodMonth,
            billing_period_label: "E2E Preview Cycle",
            billing_cycle: "MONTHLY",
          }),
        });
        const previewJson = await previewRes.json().catch(() => ({}));

        // 3. Check flat-level ledger
        let flatLedgerOk = true;
        if (flatId) {
          const flatLedgerRes = await fetch(
            `/api/admin/billing/ledger/${flatId}`,
            { headers }
          );
          flatLedgerOk = flatLedgerRes.ok;
        }

        return {
          headOk: headRes.ok,
          headId: headJson?.data?.head_id,
          previewOk: previewRes.ok,
          hasPreviewData: Boolean(previewJson?.data),
          flatLedgerOk,
        };
      },
      { periodMonth: billingPeriodMonth, flatId: state.flatId }
    );

    expect(billingResult.headOk).toBeTruthy();
    expect(billingResult.headId).toBeTruthy();
    expect(billingResult.previewOk).toBeTruthy();
    expect(billingResult.hasPreviewData).toBeTruthy();
    expect(billingResult.flatLedgerOk).toBeTruthy();
  });

  test("10.2 Accounts Payable: TDS Tax Config, Vendor Master, AMC Contract & TDS Voucher", async ({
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

    const todayStr = new Date().toISOString().slice(0, 10);
    const nextYearStr = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const apResult = await page.evaluate(
      async ({ startStr, endStr }) => {
        const token = window.localStorage.getItem("smart_nivas_auth_token");
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        };

        // 1. Create TDS Tax Rate (Section 194C - 2%)
        const tdsRes = await fetch("/api/admin/accounts-payable/tds-rates", {
          method: "POST",
          headers,
          body: JSON.stringify({
            section_code: `194C-E2E-${String(Date.now()).slice(-4)}`,
            vendor_type: "Contractor - Company",
            tds_percentage: 2.0,
            description: "E2E Contractor TDS",
          }),
        });
        const tdsJson = await tdsRes.json().catch(() => ({}));
        const tdsConfigId = tdsJson?.tds_config_id ?? tdsJson?.data?.tds_config_id;

        // 2. Fetch or create an Expense Head for AMC
        const headsRes = await fetch(
          "/api/admin/accounts-payable/expense-heads",
          { headers }
        );
        const headsJson = await headsRes.json().catch(() => ({}));
        let expenseHeadId = headsJson?.expense_heads?.[0]?.expense_head_id;
        if (!expenseHeadId) {
          const createHeadRes = await fetch(
            "/api/admin/accounts-payable/expense-heads",
            {
              method: "POST",
              headers,
              body: JSON.stringify({
                head_name: `E2E Lift AMC ${Date.now()}`,
                category_code: "MAINTENANCE",
              }),
            }
          );
          const createHeadJson = await createHeadRes.json().catch(() => ({}));
          expenseHeadId = createHeadJson?.expense_head_id;
        }

        // 3. Create Vendor Master
        const vendorRes = await fetch("/api/admin/accounts-payable/vendors", {
          method: "POST",
          headers,
          body: JSON.stringify({
            vendor_name: `E2E Lift Services ${Date.now()}`,
            contact_phone: "9811223344",
            vendor_type: "Contractor - Company",
            contact_person: "Ramesh Kumar",
            pan_number: "ABCDE1234F",
            default_tds_config_id: tdsConfigId || undefined,
            service_description: "Elevator Maintenance",
          }),
        });
        const vendorJson = await vendorRes.json().catch(() => ({}));
        const vendorId = vendorJson?.vendor_id ?? vendorJson?.data?.vendor_id;

        // 4. Create AMC Contract linked to Vendor + Expense Head
        let amcOk = false;
        let amcId: number | undefined;
        if (vendorId && expenseHeadId) {
          const amcRes = await fetch(
            "/api/admin/accounts-payable/amc-contracts",
            {
              method: "POST",
              headers,
              body: JSON.stringify({
                vendor_id: vendorId,
                expense_head_id: expenseHeadId,
                contract_title: `E2E Annual Lift AMC ${Date.now()}`,
                start_date: startStr,
                end_date: endStr,
                contract_value_inr: 120000,
                billing_frequency: "QUARTERLY",
                notes: "Automated E2E AMC test",
              }),
            }
          );
          const amcJson = await amcRes.json().catch(() => ({}));
          amcOk = amcRes.ok;
          amcId = amcJson?.amc_id ?? amcJson?.data?.amc_id;
        }

        // 5. Record Expense Voucher with 2% TDS deduction
        let voucherOk = false;
        if (vendorId && expenseHeadId) {
          const voucherRes = await fetch(
            "/api/admin/accounts-payable/vouchers",
            {
              method: "POST",
              headers,
              body: JSON.stringify({
                expense_head_id: expenseHeadId,
                vendor_id: vendorId,
                amc_id: amcId || undefined,
                voucher_date: startStr,
                gross_amount_inr: 10000,
                tds_percentage: 2.0,
                payment_mode: "NEFT",
                reference_number: `E2EVCH${Date.now()}`,
                description: "E2E AMC Quarterly Payout with TDS",
              }),
            }
          );
          voucherOk = voucherRes.ok;
        }

        // 6. Verify Vendor Payout, Profit & Loss, and Cashbook Ledger reports
        const payoutRes = vendorId
          ? await fetch(
              `/api/admin/accounts-payable/reports/vendor-payouts?vendor_id=${vendorId}`,
              { headers }
            )
          : null;
        const plRes = await fetch(
          `/api/admin/accounts-payable/reports/profit-loss?start_date=${startStr}&end_date=${endStr}`,
          { headers }
        );
        const cashbookRes = await fetch(
          `/api/admin/accounts-payable/reports/cashbook-ledger?start_date=${startStr}&end_date=${endStr}`,
          { headers }
        );

        return {
          tdsOk: tdsRes.ok,
          vendorOk: vendorRes.ok,
          amcOk,
          voucherOk,
          payoutOk: Boolean(payoutRes?.ok),
          plOk: plRes.ok,
          cashbookOk: cashbookRes.ok,
        };
      },
      { startStr: todayStr, endStr: nextYearStr }
    );

    expect(apResult.tdsOk).toBeTruthy();
    expect(apResult.vendorOk).toBeTruthy();
    expect(apResult.amcOk).toBeTruthy();
    expect(apResult.voucherOk).toBeTruthy();
    expect(apResult.payoutOk).toBeTruthy();
    expect(apResult.plOk).toBeTruthy();
    expect(apResult.cashbookOk).toBeTruthy();
  });
});
