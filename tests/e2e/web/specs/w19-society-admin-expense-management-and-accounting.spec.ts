import { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import { ExpenseManagementAndAccountingPageObject } from "../pages/ExpenseManagementAndAccountingPage";

interface ExpenseHeadRecord {
  expense_head_id: number;
  category_code: string;
  head_name: string;
  description: string;
  is_active: boolean;
}

interface TdsRateRecord {
  tds_config_id: number;
  section_code: string;
  vendor_type: string;
  tds_percentage: number;
  threshold_limit_inr: number;
  is_active: boolean;
}

interface VendorRecord {
  vendor_id: number;
  vendor_name: string;
  contact_person: string;
  contact_phone: string;
  contact_email: string;
  vendor_type: string;
  gstin: string;
  pan_number: string;
  default_tds_config_id: number | null;
  default_tds_percentage: number | null;
  default_tds_section_code: string | null;
  bank_name: string;
  bank_account_number: string;
  bank_ifsc_code: string;
  upi_id: string;
  service_description: string;
  is_active: boolean;
}

interface AmcContractRecord {
  amc_id: number;
  contract_title: string;
  vendor_id: number;
  vendor_name: string;
  expense_head_id: number;
  expense_head_name: string;
  start_date: string;
  end_date: string;
  contract_value_inr: number;
  billing_frequency: string;
  notes: string;
  status: string;
  days_remaining: number;
  calculated_health_status: "ACTIVE" | "EXPIRING_SOON" | "EXPIRED";
}

interface ExpenseVoucherRecord {
  voucher_id: number;
  voucher_number: string;
  voucher_date: string;
  vendor_id: number | null;
  vendor_name: string | null;
  expense_head_id: number;
  expense_head_name: string;
  amc_id: number | null;
  amc_title: string | null;
  gross_amount_inr: number;
  tds_percentage: number;
  tds_deducted_amount_inr: number;
  net_payable_amount_inr: number;
  payment_mode: string;
  payment_reference_number: string;
  invoice_bill_number: string;
  invoice_attachment_url: string;
  invoice_attachment_filename: string;
  remarks: string;
}

const TINY_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

const TINY_PDF_BUFFER = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"
);

const OVERSIZED_FILE_BUFFER = Buffer.alloc(6 * 1024 * 1024, "A");

const SAMPLE_EXPENSE_HEADS: ExpenseHeadRecord[] = [
  {
    expense_head_id: 1,
    category_code: "REPAIRS_MAINTENANCE",
    head_name: "Lift Maintenance",
    description: "Elevator servicing and breakdown repairs",
    is_active: true,
  },
  {
    expense_head_id: 2,
    category_code: "UTILITIES",
    head_name: "Generator Diesel",
    description: "DG set fuel and oil",
    is_active: true,
  },
  {
    expense_head_id: 3,
    category_code: "SECURITY_SERVICES",
    head_name: "Security Agency",
    description: "Monthly gate guard contract",
    is_active: false,
  },
];

const SAMPLE_TDS_RATES: TdsRateRecord[] = [
  {
    tds_config_id: 11,
    section_code: "194C_COMPANY",
    vendor_type: "Contractor - Company",
    tds_percentage: 2.0,
    threshold_limit_inr: 30000,
    is_active: true,
  },
  {
    tds_config_id: 12,
    section_code: "194J_TECH",
    vendor_type: "Professional / Technical",
    tds_percentage: 10.0,
    threshold_limit_inr: 30000,
    is_active: true,
  },
];

const SAMPLE_VENDORS: VendorRecord[] = [
  {
    vendor_id: 201,
    vendor_name: "Schindler Elevators Pvt Ltd",
    contact_person: "Rajesh Sharma",
    contact_phone: "9825012345",
    contact_email: "service@schindler.com",
    vendor_type: "Contractor - Company",
    gstin: "24AAACS1429B1ZS",
    pan_number: "AAACS1429B",
    default_tds_config_id: 11,
    default_tds_percentage: 2.0,
    default_tds_section_code: "194C_COMPANY",
    bank_name: "HDFC Bank",
    bank_account_number: "50200012345678",
    bank_ifsc_code: "HDFC0000123",
    upi_id: "",
    service_description: "Passenger Elevator AMC",
    is_active: true,
  },
  {
    vendor_id: 202,
    vendor_name: "Bharat Fuel Depot",
    contact_person: "Mahesh Patel",
    contact_phone: "9876501122",
    contact_email: "billing@bharatfuel.in",
    vendor_type: "Supplier / Retailer",
    gstin: "24AAACB9999K1Z1",
    pan_number: "AAACB9999K",
    default_tds_config_id: null,
    default_tds_percentage: 0,
    default_tds_section_code: null,
    bank_name: "",
    bank_account_number: "",
    bank_ifsc_code: "",
    upi_id: "bharatfuel@upi",
    service_description: "DG Set Diesel Supply",
    is_active: false,
  },
];

const SAMPLE_AMC_CONTRACTS: AmcContractRecord[] = [
  {
    amc_id: 301,
    contract_title: "Schindler Lift Comprehensive AMC",
    vendor_id: 201,
    vendor_name: "Schindler Elevators Pvt Ltd",
    expense_head_id: 1,
    expense_head_name: "Lift Maintenance",
    start_date: "2026-04-01",
    end_date: "2027-03-31",
    contract_value_inr: 85000,
    billing_frequency: "QUARTERLY",
    notes: "Quarterly preventive maintenance & 4h SLA",
    status: "ACTIVE",
    days_remaining: 88,
    calculated_health_status: "ACTIVE",
  },
  {
    amc_id: 302,
    contract_title: "DG Set Backup AMC",
    vendor_id: 202,
    vendor_name: "Bharat Fuel Depot",
    expense_head_id: 2,
    expense_head_name: "Generator Diesel",
    start_date: "2026-01-01",
    end_date: "2027-01-15",
    contract_value_inr: 24000,
    billing_frequency: "HALF_YEARLY",
    notes: "Expiring soon",
    status: "ACTIVE",
    days_remaining: 13,
    calculated_health_status: "EXPIRING_SOON",
  },
  {
    amc_id: 303,
    contract_title: "Old Fire Hydrant AMC",
    vendor_id: 201,
    vendor_name: "Schindler Elevators Pvt Ltd",
    expense_head_id: 1,
    expense_head_name: "Lift Maintenance",
    start_date: "2025-01-01",
    end_date: "2025-12-31",
    contract_value_inr: 15000,
    billing_frequency: "ANNUALLY",
    notes: "Needs renewal",
    status: "EXPIRED",
    days_remaining: -10,
    calculated_health_status: "EXPIRED",
  },
];

const SAMPLE_VOUCHERS: ExpenseVoucherRecord[] = [
  {
    voucher_id: 401,
    voucher_number: "VCH-2027-001",
    voucher_date: "2027-01-02",
    vendor_id: 201,
    vendor_name: "Schindler Elevators Pvt Ltd",
    expense_head_id: 1,
    expense_head_name: "Lift Maintenance",
    amc_id: 301,
    amc_title: "Schindler Lift Comprehensive AMC",
    gross_amount_inr: 25000,
    tds_percentage: 2,
    tds_deducted_amount_inr: 500,
    net_payable_amount_inr: 24500,
    payment_mode: "BANK_TRANSFER",
    payment_reference_number: "UTR19827364",
    invoice_bill_number: "INV-2027/089",
    invoice_attachment_url:
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    invoice_attachment_filename: "schindler_bill.png",
    remarks: "Q4 Lift AMC installment",
  },
  {
    voucher_id: 402,
    voucher_number: "VCH-2027-002",
    voucher_date: "2027-01-01",
    vendor_id: 202,
    vendor_name: "Bharat Fuel Depot",
    expense_head_id: 2,
    expense_head_name: "Generator Diesel",
    amc_id: null,
    amc_title: null,
    gross_amount_inr: 10000,
    tds_percentage: 0,
    tds_deducted_amount_inr: 0,
    net_payable_amount_inr: 10000,
    payment_mode: "UPI",
    payment_reference_number: "UPI99887766",
    invoice_bill_number: "FUEL-442",
    invoice_attachment_url: "data:application/pdf;base64,JVBERi0xLjQK",
    invoice_attachment_filename: "diesel_invoice.pdf",
    remarks: "100L diesel refill",
  },
];

const SAMPLE_PNL_REPORT = {
  start_date: "2026-04-01",
  end_date: "2027-03-31",
  total_income_collected: 450000,
  total_income_billed: 500000,
  total_gross_expense: 35000,
  total_tds_withheld: 500,
  total_net_disbursed: 34500,
  net_surplus_or_deficit: 415000,
  is_surplus: true,
  categorized_expenses: [
    {
      category_code: "REPAIRS_MAINTENANCE",
      head_name: "Lift Maintenance",
      voucher_count: 1,
      total_gross_expense: 25000,
      total_tds_deducted: 500,
      total_net_disbursed: 24500,
    },
    {
      category_code: "UTILITIES",
      head_name: "Generator Diesel",
      voucher_count: 1,
      total_gross_expense: 10000,
      total_tds_deducted: 0,
      total_net_disbursed: 10000,
    },
  ],
};

const SAMPLE_CASHBOOK_LEDGER = {
  total_credit_inflow_inr: 450000,
  total_debit_outflow_inr: 34500,
  closing_net_balance_inr: 415500,
  ledger_transactions: [
    {
      transaction_date: "2027-01-01",
      document_identifier: "RCPT-2027-101",
      transaction_mode: "UPI",
      transaction_particulars: "Maintenance Collection - Flat A-101",
      reference_number: "UPI123456",
      transaction_type: "INFLOW_RECEIPT",
      credit_inflow_inr: 5000,
      debit_outflow_inr: 0,
      running_balance_inr: 450000,
    },
    {
      transaction_date: "2027-01-02",
      document_identifier: "VCH-2027-001",
      transaction_mode: "BANK_TRANSFER",
      transaction_particulars: "Schindler Elevators Pvt Ltd - Lift Maintenance",
      reference_number: "UTR19827364",
      transaction_type: "OUTFLOW_VOUCHER",
      credit_inflow_inr: 0,
      debit_outflow_inr: 24500,
      running_balance_inr: 425500,
    },
  ],
};

const SAMPLE_VENDOR_PAYOUT = {
  vendor: SAMPLE_VENDORS[0],
  total_gross_billed_inr: 25000,
  total_tds_deducted_inr: 500,
  total_net_disbursed_inr: 24500,
  total_vouchers_count: 1,
  vouchers: [SAMPLE_VOUCHERS[0]],
};

async function seedAdminSession(
  page: Page,
  options?: {
    token?: string | null;
    userProfile?: Record<string, unknown> | null;
  }
): Promise<void> {
  const authToken =
    options?.token === undefined ? "mock-society-admin-jwt-token" : options.token;
  const userProfile =
    options?.userProfile === undefined
      ? {
          user_id: 1,
          full_name: "Ketanbhai Shah",
          user_role: "SOCIETY_ADMIN",
          is_admin_role: true,
          society_id: 101,
          permissions: ["accounts_payable"],
        }
      : options.userProfile;

  await page.addInitScript(
    ({ tokenValue, userValue }) => {
      if (tokenValue !== null) {
        window.localStorage.setItem("smart_nivas_auth_token", tokenValue);
      } else {
        window.localStorage.removeItem("smart_nivas_auth_token");
      }

      if (userValue !== null) {
        window.localStorage.setItem(
          "smart_nivas_user_profile",
          JSON.stringify(userValue)
        );
      } else {
        window.localStorage.removeItem("smart_nivas_user_profile");
      }
    },
    { tokenValue: authToken, userValue: userProfile }
  );
}

interface MockPayableState {
  expenseHeads: ExpenseHeadRecord[];
  tdsRates: TdsRateRecord[];
  vendors: VendorRecord[];
  amcContracts: AmcContractRecord[];
  vouchers: ExpenseVoucherRecord[];
}

async function mockAllAccountsPayableEndpoints(
  page: Page,
  initialState?: Partial<MockPayableState>
): Promise<MockPayableState> {
  const state: MockPayableState = {
    expenseHeads: [...(initialState?.expenseHeads ?? SAMPLE_EXPENSE_HEADS)],
    tdsRates: [...(initialState?.tdsRates ?? SAMPLE_TDS_RATES)],
    vendors: [...(initialState?.vendors ?? SAMPLE_VENDORS)],
    amcContracts: [...(initialState?.amcContracts ?? SAMPLE_AMC_CONTRACTS)],
    vouchers: [...(initialState?.vouchers ?? SAMPLE_VOUCHERS)],
  };

  await page.route("**/api/admin/accounts-payable/expense-heads*", async (route) => {
    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, expense_heads: state.expenseHeads }),
      });
      return;
    }
    if (method === "POST") {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      const newHead: ExpenseHeadRecord = {
        expense_head_id: state.expenseHeads.length + 10,
        category_code: String(payload.category_code || "OPERATING_EXPENSE"),
        head_name: String(payload.head_name || ""),
        description: String(payload.description || ""),
        is_active: true,
      };
      state.expenseHeads.push(newHead);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Expense head created!",
          expense_head_id: newHead.expense_head_id,
        }),
      });
      return;
    }
    if (method === "PUT") {
      const urlParts = route.request().url().split("/");
      const headId = Number(urlParts[urlParts.length - 1]);
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      state.expenseHeads = state.expenseHeads.map((headItem) =>
        headItem.expense_head_id === headId
          ? {
              ...headItem,
              category_code: String(payload.category_code || headItem.category_code),
              head_name: String(payload.head_name || headItem.head_name),
              description: String(payload.description ?? headItem.description),
            }
          : headItem
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Expense head updated!" }),
      });
      return;
    }
    await route.continue();
  });

  await page.route("**/api/admin/accounts-payable/tds-rates*", async (route) => {
    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, tds_rates: state.tdsRates }),
      });
      return;
    }
    if (method === "POST") {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      const newTds: TdsRateRecord = {
        tds_config_id: state.tdsRates.length + 20,
        section_code: String(payload.section_code || ""),
        vendor_type: String(payload.vendor_type || ""),
        tds_percentage: Number(payload.tds_percentage || 0),
        threshold_limit_inr: Number(payload.threshold_limit_inr || 30000),
        is_active: true,
      };
      state.tdsRates.push(newTds);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "TDS rule created!" }),
      });
      return;
    }
    if (method === "PUT") {
      const urlParts = route.request().url().split("/");
      const tdsId = Number(urlParts[urlParts.length - 1]);
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      state.tdsRates = state.tdsRates.map((tdsItem) =>
        tdsItem.tds_config_id === tdsId
          ? {
              ...tdsItem,
              section_code: String(payload.section_code || tdsItem.section_code),
              vendor_type: String(payload.vendor_type || tdsItem.vendor_type),
              tds_percentage: Number(payload.tds_percentage ?? tdsItem.tds_percentage),
              threshold_limit_inr: Number(
                payload.threshold_limit_inr ?? tdsItem.threshold_limit_inr
              ),
            }
          : tdsItem
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "TDS rule updated!" }),
      });
      return;
    }
    await route.continue();
  });

  await page.route("**/api/admin/accounts-payable/vendors*", async (route) => {
    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, vendors: state.vendors }),
      });
      return;
    }
    if (method === "POST") {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      const matchedTds = state.tdsRates.find(
        (tdsItem) => tdsItem.tds_config_id === Number(payload.default_tds_config_id)
      );
      const newVendor: VendorRecord = {
        vendor_id: state.vendors.length + 250,
        vendor_name: String(payload.vendor_name || ""),
        contact_person: String(payload.contact_person || ""),
        contact_phone: String(payload.contact_phone || ""),
        contact_email: String(payload.contact_email || ""),
        vendor_type: String(payload.vendor_type || "Contractor - Company"),
        gstin: String(payload.gstin || ""),
        pan_number: String(payload.pan_number || ""),
        default_tds_config_id: payload.default_tds_config_id
          ? Number(payload.default_tds_config_id)
          : null,
        default_tds_percentage: matchedTds ? matchedTds.tds_percentage : 0,
        default_tds_section_code: matchedTds ? matchedTds.section_code : null,
        bank_name: String(payload.bank_name || ""),
        bank_account_number: String(payload.bank_account_number || ""),
        bank_ifsc_code: String(payload.bank_ifsc_code || ""),
        upi_id: String(payload.upi_id || ""),
        service_description: String(payload.service_description || ""),
        is_active: Boolean(payload.is_active ?? true),
      };
      state.vendors.push(newVendor);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Vendor created successfully!" }),
      });
      return;
    }
    if (method === "PUT") {
      const urlParts = route.request().url().split("/");
      const vendorId = Number(urlParts[urlParts.length - 1]);
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      state.vendors = state.vendors.map((vendorItem) =>
        vendorItem.vendor_id === vendorId
          ? {
              ...vendorItem,
              vendor_name: String(payload.vendor_name || vendorItem.vendor_name),
              contact_person: String(payload.contact_person ?? vendorItem.contact_person),
              contact_phone: String(payload.contact_phone || vendorItem.contact_phone),
              contact_email: String(payload.contact_email ?? vendorItem.contact_email),
              is_active: Boolean(payload.is_active ?? vendorItem.is_active),
            }
          : vendorItem
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "Vendor updated successfully!" }),
      });
      return;
    }
    await route.continue();
  });

  await page.route("**/api/admin/accounts-payable/amc-contracts*", async (route) => {
    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, amc_contracts: state.amcContracts }),
      });
      return;
    }
    if (method === "POST") {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      const matchedVendor = state.vendors.find(
        (vendorItem) => vendorItem.vendor_id === Number(payload.vendor_id)
      );
      const matchedHead = state.expenseHeads.find(
        (headItem) => headItem.expense_head_id === Number(payload.expense_head_id)
      );
      const newAmc: AmcContractRecord = {
        amc_id: state.amcContracts.length + 350,
        contract_title: String(payload.contract_title || ""),
        vendor_id: Number(payload.vendor_id),
        vendor_name: matchedVendor ? matchedVendor.vendor_name : "Vendor",
        expense_head_id: Number(payload.expense_head_id),
        expense_head_name: matchedHead ? matchedHead.head_name : "Expense Head",
        start_date: String(payload.start_date || "2027-01-01"),
        end_date: String(payload.end_date || "2027-12-31"),
        contract_value_inr: Number(payload.contract_value_inr || 0),
        billing_frequency: String(payload.billing_frequency || "QUARTERLY"),
        notes: String(payload.notes || ""),
        status: "ACTIVE",
        days_remaining: 120,
        calculated_health_status: "ACTIVE",
      };
      state.amcContracts.push(newAmc);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "AMC Contract saved successfully!" }),
      });
      return;
    }
    if (method === "PUT") {
      const urlParts = route.request().url().split("/");
      const amcId = Number(urlParts[urlParts.length - 1]);
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      state.amcContracts = state.amcContracts.map((amcItem) =>
        amcItem.amc_id === amcId
          ? {
              ...amcItem,
              contract_title: String(payload.contract_title || amcItem.contract_title),
              end_date: String(payload.end_date || amcItem.end_date),
              contract_value_inr: Number(
                payload.contract_value_inr ?? amcItem.contract_value_inr
              ),
              status: String(payload.status || amcItem.status),
            }
          : amcItem
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, message: "AMC Contract updated!" }),
      });
      return;
    }
    await route.continue();
  });

  await page.route("**/api/admin/accounts-payable/vouchers*", async (route) => {
    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, vouchers: state.vouchers }),
      });
      return;
    }
    if (method === "POST") {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      const matchedVendor = state.vendors.find(
        (vendorItem) => vendorItem.vendor_id === Number(payload.vendor_id)
      );
      const matchedHead = state.expenseHeads.find(
        (headItem) => headItem.expense_head_id === Number(payload.expense_head_id)
      );
      const voucherNumber = `VCH-2027-${String(state.vouchers.length + 1).padStart(3, "0")}`;
      const newVoucher: ExpenseVoucherRecord = {
        voucher_id: state.vouchers.length + 450,
        voucher_number: voucherNumber,
        voucher_date: String(payload.voucher_date || "2027-01-02"),
        vendor_id: payload.vendor_id ? Number(payload.vendor_id) : null,
        vendor_name: matchedVendor ? matchedVendor.vendor_name : null,
        expense_head_id: Number(payload.expense_head_id),
        expense_head_name: matchedHead ? matchedHead.head_name : "Expense Head",
        amc_id: payload.amc_id ? Number(payload.amc_id) : null,
        amc_title: null,
        gross_amount_inr: Number(payload.gross_amount_inr || 0),
        tds_percentage: Number(payload.tds_percentage || 0),
        tds_deducted_amount_inr: Number(payload.tds_deducted_amount_inr || 0),
        net_payable_amount_inr: Number(payload.net_payable_amount_inr || 0),
        payment_mode: String(payload.payment_mode || "BANK_TRANSFER"),
        payment_reference_number: String(payload.payment_reference_number || ""),
        invoice_bill_number: String(payload.invoice_bill_number || ""),
        invoice_attachment_url: String(payload.invoice_attachment_url || ""),
        invoice_attachment_filename: String(payload.invoice_attachment_filename || ""),
        remarks: String(payload.remarks || ""),
      };
      state.vouchers.unshift(newVoucher);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          voucher_number: voucherNumber,
          voucher_id: newVoucher.voucher_id,
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.route("**/api/admin/accounts-payable/reports/profit-loss*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, report: SAMPLE_PNL_REPORT }),
    });
  });

  await page.route("**/api/admin/accounts-payable/reports/cashbook-ledger*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, ledger: SAMPLE_CASHBOOK_LEDGER }),
    });
  });

  await page.route("**/api/admin/accounts-payable/reports/vendor-payouts*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, payout_summary: SAMPLE_VENDOR_PAYOUT }),
    });
  });

  return state;
}

test.describe("W-19: Expense Management, Vendors, AMC & Accounting", () => {
  test("renders KPI summary cards, tabs, and vouchers table on initial load", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await expect(apPage.rootContainer).toBeVisible();
    await expect(apPage.kpiGrossVouchersCard).toContainText("₹35,000");
    await expect(apPage.kpiTdsWithheldCard).toContainText("₹500");
    await expect(apPage.kpiNetPaidCard).toContainText("₹34,500");
    await expect(apPage.kpiVendorsAmcsCard).toContainText("2");
    await expect(apPage.kpiVendorsAmcsCard).toContainText("3 Active AMC Contracts");

    await expect(apPage.vouchersTable).toContainText("VCH-2027-001");
    await expect(apPage.vouchersTable).toContainText("Schindler Elevators Pvt Ltd");
    await expect(apPage.vouchersTable).toContainText("VCH-2027-002");
  });

  test("clicking KPI cards switches to corresponding tabs", async ({ page }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await apPage.kpiTdsWithheldCard.click();
    await expect(apPage.setupExpenseHeadsSubTab).toBeVisible();

    await apPage.kpiVendorsAmcsCard.click();
    await expect(apPage.vendorsTable).toBeVisible();

    await apPage.kpiGrossVouchersCard.click();
    await expect(apPage.vouchersTable).toBeVisible();

    await apPage.kpiVendorsAmcsCard.click();
    await apPage.kpiNetPaidCard.click();
    await expect(apPage.vouchersTable).toBeVisible();
  });

  test("filters vouchers by search query, expense head, vendor, and shows empty state", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await apPage.voucherSearchInput.fill("UTR19827364");
    await expect(apPage.vouchersTable).toContainText("VCH-2027-001");
    await expect(apPage.vouchersTable).not.toContainText("VCH-2027-002");

    await apPage.voucherSearchInput.fill("");
    await apPage.voucherHeadFilter.selectOption("2");
    await expect(apPage.vouchersTable).toContainText("VCH-2027-002");
    await expect(apPage.vouchersTable).not.toContainText("VCH-2027-001");

    await apPage.voucherHeadFilter.selectOption("");
    await apPage.voucherVendorFilter.selectOption("201");
    await expect(apPage.vouchersTable).toContainText("VCH-2027-001");

    await apPage.voucherSearchInput.fill("NON_EXISTENT_BILL_XYZ");
    await expect(apPage.vouchersEmpty).toBeVisible();
  });

  test("opens and closes invoice attachment preview modal for both image and PDF vouchers", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await apPage.viewBillButton(401).click();
    await expect(apPage.attachmentModal).toBeVisible();
    await expect(apPage.attachmentModal.locator("img")).toBeVisible();
    await apPage.attachmentModalCloseButton.click();
    await expect(apPage.attachmentModal).toBeHidden();

    await apPage.viewBillButton(402).click();
    await expect(apPage.attachmentModal).toBeVisible();
    await expect(apPage.attachmentModal.locator("iframe")).toBeVisible();
    await apPage.attachmentModalCloseButton.click();
    await expect(apPage.attachmentModal).toBeHidden();
  });

  test("voucher modal auto-populates TDS from vendor, computes net payable, and cancels cleanly", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await apPage.recordVoucherButton.click();
    await expect(apPage.voucherModal).toBeVisible();

    await apPage.voucherVendorSelect.selectOption("201");
    await expect(apPage.voucherTdsSelect).toHaveValue("2");

    await apPage.voucherGrossAmountInput.fill("10000");
    await expect(apPage.voucherNetPayableDisplay).toContainText("9,800.00");
    await expect(apPage.voucherNetPayableDisplay).toContainText("200.00");

    await apPage.voucherCancelButton.click();
    await expect(apPage.voucherModal).toBeHidden();

    await apPage.recordVoucherButton.click();
    await expect(apPage.voucherModal).toBeVisible();
    await apPage.voucherModalCloseButton.click();
    await expect(apPage.voucherModal).toBeHidden();
  });

  test("creates expense voucher with attachment, persists across reload, and dismisses status alert", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await apPage.recordVoucherButton.click();
    await apPage.voucherExpenseHeadSelect.selectOption("1");
    await apPage.voucherVendorSelect.selectOption("201");
    await apPage.voucherAmcSelect.selectOption("301");
    await apPage.voucherGrossAmountInput.fill("50000");
    await apPage.voucherPaymentModeSelect.selectOption("CHEQUE");
    await apPage.voucherPaymentRefInput.fill("  CHQ-778899  ");
    await apPage.voucherBillNumberInput.fill("  INV-9001/A#  ");
    await apPage.voucherAttachmentFileInput.setInputFiles({
      name: "lift_bill.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BUFFER,
    });
    await expect(apPage.voucherModal).toContainText("lift_bill.png");
    await apPage.voucherRemarksTextarea.fill("Approved in MC meeting");

    await apPage.voucherSubmitButton.click();
    await expect(apPage.voucherModal).toBeHidden();
    await expect(apPage.statusAlert).toBeVisible();
    await expect(apPage.statusAlert).toContainText("VCH-2027-003");
    await expect(apPage.vouchersTable).toContainText("VCH-2027-003");

    await apPage.statusAlertCloseButton.click();
    await expect(apPage.statusAlert).toBeHidden();

    await page.reload();
    await expect(apPage.vouchersTable).toContainText("VCH-2027-003");
  });

  test("prevents double-click duplicate voucher submission while request is in flight", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    let postCount = 0;
    let releaseRequest!: () => void;
    const requestGate = new Promise<void>((resolve) => {
      releaseRequest = resolve;
    });

    await page.route("**/api/admin/accounts-payable/vouchers", async (route) => {
      if (route.request().method() === "POST") {
        postCount += 1;
        await requestGate;
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ success: true, voucher_number: "VCH-2027-099" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, vouchers: SAMPLE_VOUCHERS }),
      });
    });

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await apPage.recordVoucherButton.click();
    await apPage.voucherExpenseHeadSelect.selectOption("1");
    await apPage.voucherGrossAmountInput.fill("1200");

    await apPage.voucherSubmitButton.click();
    await expect(apPage.voucherSubmitButton).toBeDisabled();
    await expect(apPage.voucherSubmitButton).toContainText("Recording Voucher...");

    await apPage.voucherSubmitButton.click({ force: true });
    expect(postCount).toBe(1);

    releaseRequest();
    await expect(apPage.voucherModal).toBeHidden();
  });

  test("rejects oversized attachment (>5MB) in voucher modal", async ({ page }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await apPage.recordVoucherButton.click();
    await apPage.voucherAttachmentFileInput.setInputFiles({
      name: "huge_invoice.pdf",
      mimeType: "application/pdf",
      buffer: OVERSIZED_FILE_BUFFER,
    });

    await expect(apPage.voucherFormError).toContainText("File size exceeds 5MB limit");
  });

  test("searches vendors, creates new vendor, reloads, and updates existing vendor", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();
    await apPage.vendorsTab.click();

    await expect(apPage.vendorsTable).toContainText("Schindler Elevators Pvt Ltd");
    await apPage.vendorSearchInput.fill("24AAACB9999K1Z1");
    await expect(apPage.vendorsTable).toContainText("Bharat Fuel Depot");
    await expect(apPage.vendorsTable).not.toContainText("Schindler Elevators Pvt Ltd");

    await apPage.vendorSearchInput.fill("NO_MATCH_VENDOR");
    await expect(apPage.vendorsEmpty).toBeVisible();
    await apPage.vendorSearchInput.fill("");

    // Create vendor
    await apPage.vendorAddButton.click();
    await expect(apPage.vendorModal).toBeVisible();
    await apPage.vendorNameInput.fill("Apex Security Services");
    await apPage.vendorTypeSelect.selectOption("Contractor - Company");
    await apPage.vendorContactPersonInput.fill("Vikram Rao");
    await apPage.vendorPhoneInput.fill("9898011223");
    await apPage.vendorEmailInput.fill("ops@apexsec.in");
    await apPage.vendorTdsSelect.selectOption("11");
    await apPage.vendorGstinInput.fill("24aaaaa0000a1z5");
    await apPage.vendorPanInput.fill("aaaaa0000a");
    await apPage.vendorBankNameInput.fill("ICICI Bank");
    await apPage.vendorBankAccountInput.fill("000105009988");
    await apPage.vendorBankIfscInput.fill("icic0000001");
    await apPage.vendorServiceDescInput.fill("24x7 Security Guards");
    await apPage.vendorSubmitButton.click();

    await expect(apPage.vendorModal).toBeHidden();
    await expect(apPage.statusAlert).toContainText("Vendor created successfully!");
    await expect(apPage.vendorsTable).toContainText("Apex Security Services");

    await page.reload();
    await apPage.vendorsTab.click();
    await expect(apPage.vendorsTable).toContainText("Apex Security Services");

    // Update vendor
    await apPage.editVendorButton(201).click();
    await expect(apPage.vendorModal).toBeVisible();
    await apPage.vendorNameInput.fill("Schindler Elevators India Ltd");
    await apPage.vendorActiveCheckbox.uncheck();
    await apPage.vendorSubmitButton.click();

    await expect(apPage.vendorModal).toBeHidden();
    await expect(apPage.vendorsTable).toContainText("Schindler Elevators India Ltd");
    await expect(apPage.vendorsTable).toContainText("Inactive");
  });

  test("manages AMC contracts: renders health badges, creates, reloads, and renews/updates AMC", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();
    await apPage.amcTab.click();

    await expect(apPage.amcCard(301)).toContainText("Active Contract");
    await expect(apPage.amcCard(302)).toContainText("Expiring in 13 Days");
    await expect(apPage.amcCard(303)).toContainText("Expired");

    // Create AMC
    await apPage.amcAddButton.click();
    await expect(apPage.amcModal).toBeVisible();
    await apPage.amcTitleInput.fill("CCTV Surveillance Annual AMC");
    await apPage.amcVendorSelect.selectOption("201");
    await apPage.amcExpenseHeadSelect.selectOption("1");
    await apPage.amcStartDateInput.fill("2027-01-01");
    await apPage.amcEndDateInput.fill("2027-12-31");
    await apPage.amcValueInput.fill("42000");
    await apPage.amcFrequencySelect.selectOption("ANNUALLY");
    await apPage.amcNotesTextarea.fill("Includes NVR and 32 IP cameras");
    await apPage.amcSubmitButton.click();

    await expect(apPage.amcModal).toBeHidden();
    await expect(apPage.amcCardsGrid).toContainText("CCTV Surveillance Annual AMC");

    await page.reload();
    await apPage.amcTab.click();
    await expect(apPage.amcCardsGrid).toContainText("CCTV Surveillance Annual AMC");

    // Update / Renew AMC
    await apPage.editAmcButton(302).click();
    await expect(apPage.amcModal).toBeVisible();
    await apPage.amcTitleInput.fill("DG Set Backup AMC - Renewed");
    await apPage.amcStatusSelect.selectOption("ACTIVE");
    await apPage.amcSubmitButton.click();

    await expect(apPage.amcModal).toBeHidden();
    await expect(apPage.amcCard(302)).toContainText("DG Set Backup AMC - Renewed");
  });

  test("renders empty state when no AMC contracts exist", async ({ page }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page, { amcContracts: [] });

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();
    await apPage.amcTab.click();

    await expect(apPage.amcEmpty).toBeVisible();
  });

  test("manages Chart of Accounts (Expense Heads) and TDS Rules in Accounts & TDS tab", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();
    await apPage.setupTab.click();

    // Add Expense Head
    await apPage.setupAddHeadButton.click();
    await expect(apPage.setupHeadModal).toBeVisible();
    await apPage.setupHeadCategorySelect.selectOption("CLEANING_HOUSEKEEPING");
    await apPage.setupHeadNameInput.fill("Housekeeping Supplies");
    await apPage.setupHeadDescTextarea.fill("Brooms, disinfectants, and garbage bags");
    await apPage.setupHeadSubmitButton.click();

    await expect(apPage.setupHeadModal).toBeHidden();
    await expect(apPage.setupHeadsTable).toContainText("Housekeeping Supplies");

    // Edit Expense Head
    await apPage.editExpenseHeadButton(1).click();
    await expect(apPage.setupHeadModal).toBeVisible();
    await apPage.setupHeadNameInput.fill("Elevator & Lift Maintenance");
    await apPage.setupHeadSubmitButton.click();
    await expect(apPage.setupHeadsTable).toContainText("Elevator & Lift Maintenance");

    // Switch to TDS Rates sub-tab
    await apPage.setupTdsRatesSubTab.click();
    await expect(apPage.setupTdsTable).toContainText("194C_COMPANY");

    // Add TDS Rule
    await apPage.setupAddTdsButton.click();
    await expect(apPage.setupTdsModal).toBeVisible();
    await apPage.setupTdsSectionInput.fill("194h_comm");
    await apPage.setupTdsVendorTypeInput.fill("Brokerage / Commission");
    await apPage.setupTdsPercentageInput.fill("5");
    await apPage.setupTdsThresholdInput.fill("15000");
    await apPage.setupTdsSubmitButton.click();

    await expect(apPage.setupTdsModal).toBeHidden();
    await expect(apPage.setupTdsTable).toContainText("194H_COMM");

    // Edit TDS Rule
    await apPage.editTdsButton(11).click();
    await expect(apPage.setupTdsModal).toBeVisible();
    await apPage.setupTdsPercentageInput.fill("2.5");
    await apPage.setupTdsSubmitButton.click();
    await expect(apPage.setupTdsTable).toContainText("2.5%");
  });

  test("renders P&L Statement (Surplus & Deficit), Cashbook Ledger, and Vendor Payout Summary in Reports tab", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();
    await apPage.reportsTab.click();

    // P&L Surplus
    await expect(apPage.reportsPnlSection).toContainText("Net Operating Surplus");
    await expect(apPage.reportsPnlSection).toContainText("₹4,50,000.00");
    await expect(apPage.reportsPnlSection).toContainText("Lift Maintenance");

    // Date range change refetches P&L with Deficit response
    await page.route("**/api/admin/accounts-payable/reports/profit-loss*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          report: {
            ...SAMPLE_PNL_REPORT,
            is_surplus: false,
            net_surplus_or_deficit: -25000,
            categorized_expenses: [],
          },
        }),
      });
    });
    await apPage.reportsStartDateInput.fill("2026-05-01");
    await expect(apPage.reportsPnlSection).toContainText("Net Operating Deficit");
    await expect(apPage.reportsPnlSection).toContainText(
      "No expenses recorded in this period."
    );

    // Cashbook Ledger
    await apPage.reportsCashbookSubTab.click();
    await expect(apPage.reportsCashbookSection).toContainText("RCPT-2027-101");
    await expect(apPage.reportsCashbookSection).toContainText("VCH-2027-001");

    // Vendor Payout Summary
    await apPage.reportsVendorPayoutSubTab.click();
    await expect(apPage.reportsVendorPayoutSection).toContainText(
      "Schindler Elevators Pvt Ltd"
    );
    await expect(apPage.reportsVendorPayoutSection).toContainText("VCH-2027-001");

    await apPage.reportsVendorSelect.selectOption("202");
    await expect(apPage.reportsVendorPayoutSection).toBeVisible();
  });

  // Parameterized Field Validations
  interface ValidationCase {
    name: string;
    openModal: (apPage: ExpenseManagementAndAccountingPageObject) => Promise<void>;
    prepareAndSubmit: (apPage: ExpenseManagementAndAccountingPageObject) => Promise<void>;
    expectInvalid: (apPage: ExpenseManagementAndAccountingPageObject) => Promise<void>;
  }

  const validationCases: ValidationCase[] = [
    {
      name: "Voucher Modal: empty Expense Head blocks submission",
      openModal: async (apPage) => apPage.recordVoucherButton.click(),
      prepareAndSubmit: async (apPage) => {
        await apPage.voucherGrossAmountInput.fill("1000");
        await apPage.voucherSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.voucherModal).toBeVisible();
      },
    },
    {
      name: "Voucher Modal: empty Gross Amount blocks submission",
      openModal: async (apPage) => apPage.recordVoucherButton.click(),
      prepareAndSubmit: async (apPage) => {
        await apPage.voucherExpenseHeadSelect.selectOption("1");
        await apPage.voucherGrossAmountInput.fill("");
        await apPage.voucherSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.voucherModal).toBeVisible();
      },
    },
    {
      name: "Voucher Modal: Gross Amount 0 (min - 1) blocks submission",
      openModal: async (apPage) => apPage.recordVoucherButton.click(),
      prepareAndSubmit: async (apPage) => {
        await apPage.voucherExpenseHeadSelect.selectOption("1");
        await apPage.voucherGrossAmountInput.fill("0");
        await apPage.voucherSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.voucherModal).toBeVisible();
      },
    },
    {
      name: "Voucher Modal: negative Gross Amount (-500) blocks submission",
      openModal: async (apPage) => apPage.recordVoucherButton.click(),
      prepareAndSubmit: async (apPage) => {
        await apPage.voucherExpenseHeadSelect.selectOption("1");
        await apPage.voucherGrossAmountInput.fill("-500");
        await apPage.voucherSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.voucherModal).toBeVisible();
      },
    },
    {
      name: "Voucher Modal: empty Voucher Date blocks submission",
      openModal: async (apPage) => apPage.recordVoucherButton.click(),
      prepareAndSubmit: async (apPage) => {
        await apPage.voucherDateInput.fill("");
        await apPage.voucherExpenseHeadSelect.selectOption("1");
        await apPage.voucherGrossAmountInput.fill("1000");
        await apPage.voucherSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.voucherModal).toBeVisible();
      },
    },
    {
      name: "Vendor Modal: empty Vendor Name blocks submission",
      openModal: async (apPage) => {
        await apPage.vendorsTab.click();
        await apPage.vendorAddButton.click();
      },
      prepareAndSubmit: async (apPage) => {
        await apPage.vendorPhoneInput.fill("9876543210");
        await apPage.vendorSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.vendorModal).toBeVisible();
      },
    },
    {
      name: "Vendor Modal: empty Contact Phone blocks submission",
      openModal: async (apPage) => {
        await apPage.vendorsTab.click();
        await apPage.vendorAddButton.click();
      },
      prepareAndSubmit: async (apPage) => {
        await apPage.vendorNameInput.fill("Test Vendor");
        await apPage.vendorSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.vendorModal).toBeVisible();
      },
    },
    {
      name: "Vendor Modal: invalid Email format blocks submission",
      openModal: async (apPage) => {
        await apPage.vendorsTab.click();
        await apPage.vendorAddButton.click();
      },
      prepareAndSubmit: async (apPage) => {
        await apPage.vendorNameInput.fill("Test Vendor");
        await apPage.vendorPhoneInput.fill("9876543210");
        await apPage.vendorEmailInput.fill("invalid-email-format");
        await apPage.vendorSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.vendorModal).toBeVisible();
      },
    },
    {
      name: "AMC Modal: empty Contract Title blocks submission",
      openModal: async (apPage) => {
        await apPage.amcTab.click();
        await apPage.amcAddButton.click();
      },
      prepareAndSubmit: async (apPage) => {
        await apPage.amcEndDateInput.fill("2027-12-31");
        await apPage.amcValueInput.fill("10000");
        await apPage.amcSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.amcModal).toBeVisible();
      },
    },
    {
      name: "AMC Modal: empty End Date blocks submission",
      openModal: async (apPage) => {
        await apPage.amcTab.click();
        await apPage.amcAddButton.click();
      },
      prepareAndSubmit: async (apPage) => {
        await apPage.amcTitleInput.fill("Pool AMC");
        await apPage.amcValueInput.fill("10000");
        await apPage.amcSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.amcModal).toBeVisible();
      },
    },
    {
      name: "Setup Head Modal: empty Head Name blocks submission",
      openModal: async (apPage) => {
        await apPage.setupTab.click();
        await apPage.setupAddHeadButton.click();
      },
      prepareAndSubmit: async (apPage) => {
        await apPage.setupHeadSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.setupHeadModal).toBeVisible();
      },
    },
    {
      name: "Setup TDS Modal: TDS percentage > 100 (max + 1) blocks submission",
      openModal: async (apPage) => {
        await apPage.setupTab.click();
        await apPage.setupTdsRatesSubTab.click();
        await apPage.setupAddTdsButton.click();
      },
      prepareAndSubmit: async (apPage) => {
        await apPage.setupTdsPercentageInput.fill("101");
        await apPage.setupTdsSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.setupTdsModal).toBeVisible();
      },
    },
    {
      name: "Setup TDS Modal: TDS percentage < 0 (min - 1) blocks submission",
      openModal: async (apPage) => {
        await apPage.setupTab.click();
        await apPage.setupTdsRatesSubTab.click();
        await apPage.setupAddTdsButton.click();
      },
      prepareAndSubmit: async (apPage) => {
        await apPage.setupTdsPercentageInput.fill("-1");
        await apPage.setupTdsSubmitButton.click();
      },
      expectInvalid: async (apPage) => {
        await expect(apPage.setupTdsModal).toBeVisible();
      },
    },
  ];

  for (const testCase of validationCases) {
    test(`validation: ${testCase.name}`, async ({ page }) => {
      await seedAdminSession(page);
      await mockAllAccountsPayableEndpoints(page);

      const apPage = new ExpenseManagementAndAccountingPageObject(page);
      await apPage.goto();

      await testCase.openModal(apPage);
      await testCase.prepareAndSubmit(apPage);
      await testCase.expectInvalid(apPage);
    });
  }

  // Negative Paths: API Errors (400, 401, 403, 404, 500) & Network Failure
  test("displays error message when voucher POST returns 400 Bad Request", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    await page.route("**/api/admin/accounts-payable/vouchers", async (route) => {
      if (route.request().method() === "POST") {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            error_message: "voucher_date, expense_head_id, and gross_amount_inr are required.",
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, vouchers: SAMPLE_VOUCHERS }),
      });
    });

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await apPage.recordVoucherButton.click();
    await apPage.voucherExpenseHeadSelect.selectOption("1");
    await apPage.voucherGrossAmountInput.fill("1500");
    await apPage.voucherSubmitButton.click();

    await expect(apPage.voucherFormError).toContainText("gross_amount_inr are required");
  });

  test("displays error message when vendor PUT returns 404 Not Found", async ({ page }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    await page.route("**/api/admin/accounts-payable/vendors/*", async (route) => {
      if (route.request().method() === "PUT") {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ success: false, error_message: "Vendor record not found." }),
        });
        return;
      }
      await route.continue();
    });

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();
    await apPage.vendorsTab.click();

    await apPage.editVendorButton(201).click();
    await apPage.vendorSubmitButton.click();

    await expect(apPage.vendorFormError).toContainText("Vendor record not found.");
  });

  test("displays error message when AMC POST returns 500 Internal Server Error", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await mockAllAccountsPayableEndpoints(page);

    await page.route("**/api/admin/accounts-payable/amc-contracts", async (route) => {
      if (route.request().method() === "POST") {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ success: false, error_message: "Database transaction failed" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, amc_contracts: SAMPLE_AMC_CONTRACTS }),
      });
    });

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();
    await apPage.amcTab.click();

    await apPage.amcAddButton.click();
    await apPage.amcTitleInput.fill("Water Pump AMC");
    await apPage.amcEndDateInput.fill("2027-12-31");
    await apPage.amcValueInput.fill("12000");
    await apPage.amcSubmitButton.click();

    await expect(apPage.amcFormError).toContainText("Database transaction failed");
  });

  test("handles 401 and 403 API responses on initial load without crashing", async ({
    page,
  }) => {
    await seedAdminSession(page);

    await page.route("**/api/admin/accounts-payable/**", async (route) => {
      const url = route.request().url();
      const status = url.includes("vendors") ? 403 : 401;
      await route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify({ success: false, error_message: "Unauthorized / Forbidden" }),
      });
    });

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await expect(apPage.rootContainer).toBeVisible();
    await expect(apPage.vouchersEmpty).toBeVisible();
  });

  test("handles network failure gracefully on initial load", async ({ page }) => {
    await seedAdminSession(page);

    await page.route("**/api/admin/accounts-payable/**", async (route) => {
      await route.abort("failed");
    });

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await expect(apPage.rootContainer).toBeVisible();
    await expect(apPage.vouchersEmpty).toBeVisible();
  });

  // RBAC & Auth Redirects
  test("redirects unauthenticated user away from accounts-payable page", async ({
    page,
  }) => {
    await seedAdminSession(page, { token: null, userProfile: null });

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await expect(page).not.toHaveURL(/\/Society\/Admin\/accounts-payable/);
  });

  test("blocks non-admin or missing accounts_payable permission role", async ({
    page,
  }) => {
    await seedAdminSession(page, {
      userProfile: {
        user_id: 99,
        full_name: "Guard User",
        user_role: "SECURITY_GUARD",
        is_admin_role: false,
        society_id: 101,
        permissions: [],
      },
    });

    const apPage = new ExpenseManagementAndAccountingPageObject(page);
    await apPage.goto();

    await expect(apPage.rootContainer).toBeHidden();
  });
});
