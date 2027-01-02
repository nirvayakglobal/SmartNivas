import React, { useState, useEffect } from "react";
import {
  Receipt,
  Users,
  ShieldCheck,
  Settings,
  FileSpreadsheet,
  Plus,
  Search,
  Filter,
  IndianRupee,
  FileText,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  ExternalLink,
  ArrowRight,
  X,
} from "lucide-react";

import { ExpenseVoucherFormModal } from "./components/ExpenseVoucherFormModal";
import { VendorDirectoryList } from "./components/VendorDirectoryList";
import { AmcTrackerCards } from "./components/AmcTrackerCards";
import { ChartOfAccountsAndTaxSetup } from "./components/ChartOfAccountsAndTaxSetup";
import { AccountsPayableReportsView } from "./components/AccountsPayableReportsView";

export function ExpenseManagementAndAccountingPage() {
  const [activeTab, setActiveTab] = useState("VOUCHERS"); // VOUCHERS | VENDORS | AMC | SETUP | REPORTS
  const [authToken, setAuthToken] = useState("");

  // Master Data State
  const [expenseHeads, setExpenseHeads] = useState([]);
  const [tdsConfigurations, setTdsConfigurations] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [amcContracts, setAmcContracts] = useState([]);
  const [vouchers, setVouchers] = useState([]);

  // Filter & Search
  const [voucherSearchQuery, setVoucherSearchQuery] = useState("");
  const [selectedHeadFilter, setSelectedHeadFilter] = useState("");
  const [selectedVendorFilter, setSelectedVendorFilter] = useState("");

  // Modals & Feedback
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [selectedVoucherForAttachment, setSelectedVoucherForAttachment] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  // Initialize Auth Token and Load Data
  useEffect(() => {
    const storedToken =
      localStorage.getItem("smart_nivas_auth_token") ||
      localStorage.getItem("smart_nivas_access_token") ||
      sessionStorage.getItem("smart_nivas_auth_token") ||
      "";
    setAuthToken(storedToken);
  }, []);

  const loadAllPayableData = async () => {
    const currentToken =
      authToken ||
      localStorage.getItem("smart_nivas_auth_token") ||
      localStorage.getItem("smart_nivas_access_token") ||
      sessionStorage.getItem("smart_nivas_auth_token");

    if (!currentToken) return;

    try {
      setIsLoading(true);
      const authHeader = { Authorization: `Bearer ${currentToken}` };

      const [headsResponse, tdsResponse, vendorsResponse, amcResponse, vouchersResponse] =
        await Promise.all([
          fetch("/api/admin/accounts-payable/expense-heads", { headers: authHeader }),
          fetch("/api/admin/accounts-payable/tds-rates", { headers: authHeader }),
          fetch("/api/admin/accounts-payable/vendors", { headers: authHeader }),
          fetch("/api/admin/accounts-payable/amc-contracts", { headers: authHeader }),
          fetch("/api/admin/accounts-payable/vouchers", { headers: authHeader }),
        ]);

      const [headsData, tdsData, vendorsData, amcData, vouchersData] = await Promise.all([
        headsResponse.json(),
        tdsResponse.json(),
        vendorsResponse.json(),
        amcResponse.json(),
        vouchersResponse.json(),
      ]);

      if (headsData.success) setExpenseHeads(headsData.expense_heads || []);
      if (tdsData.success) setTdsConfigurations(tdsData.tds_rates || []);
      if (vendorsData.success) setVendors(vendorsData.vendors || []);
      if (amcData.success) setAmcContracts(amcData.amc_contracts || []);
      if (vouchersData.success) setVouchers(vouchersData.vouchers || []);

      setIsLoading(false);
    } catch (loadError) {
      console.error("Failed to load Accounts Payable data:", loadError);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (authToken) {
      loadAllPayableData();
    }
  }, [authToken]);

  // Handle Save Expense Voucher
  const handleSaveVoucher = async (voucherPayload) => {
    const httpResponse = await fetch("/api/admin/accounts-payable/vouchers", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(voucherPayload),
    });
    const responseJson = await httpResponse.json();
    if (!responseJson.success) {
      throw new Error(responseJson.error_message || "Failed to record expense voucher");
    }
    setStatusMessage({
      type: "SUCCESS",
      text: `Voucher ${responseJson.voucher_number} successfully recorded & journal posted!`,
    });
    setTimeout(() => setStatusMessage(null), 5000);
    loadAllPayableData();
  };

  // Handle Save Vendor
  const handleSaveVendor = async (vendorPayload) => {
    const isUpdate = Boolean(vendorPayload.vendor_id);
    const url = isUpdate
      ? `/api/admin/accounts-payable/vendors/${vendorPayload.vendor_id}`
      : "/api/admin/accounts-payable/vendors";
    const method = isUpdate ? "PUT" : "POST";

    const httpResponse = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(vendorPayload),
    });
    const responseJson = await httpResponse.json();
    if (!responseJson.success) {
      throw new Error(responseJson.error_message || "Failed to save vendor details");
    }
    setStatusMessage({
      type: "SUCCESS",
      text: responseJson.message || "Vendor updated successfully!",
    });
    setTimeout(() => setStatusMessage(null), 4000);
    loadAllPayableData();
  };

  // Handle Save AMC
  const handleSaveAmcContract = async (amcPayload) => {
    const isUpdate = Boolean(amcPayload.amc_id);
    const url = isUpdate
      ? `/api/admin/accounts-payable/amc-contracts/${amcPayload.amc_id}`
      : "/api/admin/accounts-payable/amc-contracts";
    const method = isUpdate ? "PUT" : "POST";

    const httpResponse = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(amcPayload),
    });
    const responseJson = await httpResponse.json();
    if (!responseJson.success) {
      throw new Error(responseJson.error_message || "Failed to save AMC contract");
    }
    setStatusMessage({
      type: "SUCCESS",
      text: responseJson.message || "AMC Contract saved successfully!",
    });
    setTimeout(() => setStatusMessage(null), 4000);
    loadAllPayableData();
  };

  // Handle Save Expense Head
  const handleSaveExpenseHead = async (headPayload) => {
    const isUpdate = Boolean(headPayload.expense_head_id);
    const url = isUpdate
      ? `/api/admin/accounts-payable/expense-heads/${headPayload.expense_head_id}`
      : "/api/admin/accounts-payable/expense-heads";
    const method = isUpdate ? "PUT" : "POST";

    const httpResponse = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(headPayload),
    });
    const responseJson = await httpResponse.json();
    if (!responseJson.success) {
      throw new Error(responseJson.error_message || "Failed to save Expense Head");
    }
    setStatusMessage({
      type: "SUCCESS",
      text: responseJson.message || "Expense head saved successfully!",
    });
    setTimeout(() => setStatusMessage(null), 4000);
    loadAllPayableData();
  };

  // Handle Save TDS Rule
  const handleSaveTdsConfiguration = async (tdsPayload) => {
    const isUpdate = Boolean(tdsPayload.tds_config_id);
    const url = isUpdate
      ? `/api/admin/accounts-payable/tds-rates/${tdsPayload.tds_config_id}`
      : "/api/admin/accounts-payable/tds-rates";
    const method = isUpdate ? "PUT" : "POST";

    const httpResponse = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(tdsPayload),
    });
    const responseJson = await httpResponse.json();
    if (!responseJson.success) {
      throw new Error(responseJson.error_message || "Failed to save TDS rule");
    }
    setStatusMessage({
      type: "SUCCESS",
      text: responseJson.message || "TDS rule saved successfully!",
    });
    setTimeout(() => setStatusMessage(null), 4000);
    loadAllPayableData();
  };

  // Filter Vouchers
  const filteredVouchers = vouchers.filter((voucherItem) => {
    const query = voucherSearchQuery.toLowerCase();
    const matchesSearch =
      voucherItem.voucher_number?.toLowerCase().includes(query) ||
      voucherItem.vendor_name?.toLowerCase().includes(query) ||
      voucherItem.expense_head_name?.toLowerCase().includes(query) ||
      voucherItem.invoice_bill_number?.toLowerCase().includes(query) ||
      voucherItem.payment_reference_number?.toLowerCase().includes(query);

    const matchesHead = selectedHeadFilter
      ? String(voucherItem.expense_head_id) === String(selectedHeadFilter)
      : true;

    const matchesVendor = selectedVendorFilter
      ? String(voucherItem.vendor_id) === String(selectedVendorFilter)
      : true;

    return matchesSearch && matchesHead && matchesVendor;
  });

  const totalVouchersGross = filteredVouchers.reduce(
    (sum, v) => sum + parseFloat(v.gross_amount_inr || 0),
    0
  );
  const totalVouchersTds = filteredVouchers.reduce(
    (sum, v) => sum + parseFloat(v.tds_deducted_amount_inr || 0),
    0
  );
  const totalVouchersNet = filteredVouchers.reduce(
    (sum, v) => sum + parseFloat(v.net_payable_amount_inr || 0),
    0
  );

  return (
    <div data-testid="accounts-payable-page" className="space-y-4 pb-10 font-sans">
      {/* Illustrated Page Banner */}
      <div className="relative bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white to-blue-50/80 pointer-events-none" />
        {/* Architectural Skyline Illustration (Right) */}
        <svg
          className="hidden md:block absolute right-0 bottom-0 h-full w-80 pointer-events-none opacity-90"
          viewBox="0 0 320 110"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path d="M0 110 Q90 65 180 88 T320 68 L320 110 Z" fill="#EFF6FF" />
          <rect x="135" y="42" width="26" height="68" rx="3" fill="#DBEAFE" />
          <rect x="168" y="28" width="32" height="82" rx="3" fill="#BFDBFE" />
          <rect x="208" y="16" width="38" height="94" rx="4" fill="#93C5FD" />
          <rect x="254" y="34" width="34" height="76" rx="4" fill="#60A5FA" />
          <rect x="215" y="25" width="7" height="7" rx="1" fill="#EFF6FF" />
          <rect x="230" y="25" width="7" height="7" rx="1" fill="#EFF6FF" />
          <rect x="215" y="38" width="7" height="7" rx="1" fill="#EFF6FF" />
          <rect x="230" y="38" width="7" height="7" rx="1" fill="#EFF6FF" />
          <rect x="262" y="44" width="7" height="7" rx="1" fill="#EFF6FF" />
          <rect x="275" y="44" width="7" height="7" rx="1" fill="#EFF6FF" />
          <circle cx="298" cy="86" r="10" fill="#86EFAC" opacity="0.8" />
          <circle cx="195" cy="92" r="8" fill="#4ADE80" opacity="0.7" />
        </svg>

        <div className="relative px-6 py-4 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-xs shrink-0">
            <Receipt className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] font-heading">
              Expense Management &amp; Accounting (Accounts Payable)
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Vendor payouts, AMC contracts tracking, statutory TDS deductions &amp; audit ledgers
            </p>
          </div>
        </div>
      </div>

      {/* Status Alert Notification */}
      {statusMessage && (
        <div
          data-testid="ap-status-alert"
          className={`p-4 rounded-2xl flex items-center justify-between gap-3 text-xs font-semibold shadow-xs ${
            statusMessage.type === "SUCCESS"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === "SUCCESS" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            data-testid="ap-status-alert-close"
            type="button"
            onClick={() => setStatusMessage(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          data-testid="ap-kpi-gross-vouchers"
          type="button"
          onClick={() => setActiveTab("VOUCHERS")}
          className="bg-white border border-[#E2E8F0] hover:border-blue-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Gross Vouchers</div>
              <div className="text-2xl font-extrabold text-[#0F172A] font-heading leading-tight">
                ₹{totalVouchersGross.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
              </div>
              <div className="text-xs text-[#64748B] truncate">
                {vouchers.length} vouchers posted
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="ap-kpi-tds-withheld"
          type="button"
          onClick={() => setActiveTab("SETUP")}
          className="bg-white border border-[#E2E8F0] hover:border-amber-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
              <IndianRupee className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">TDS Withheld</div>
              <div className="text-2xl font-extrabold text-amber-600 font-heading leading-tight">
                ₹{totalVouchersTds.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
              </div>
              <div className="text-xs text-amber-600 font-medium truncate">
                Statutory Deductions
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="ap-kpi-net-paid"
          type="button"
          onClick={() => setActiveTab("VOUCHERS")}
          className="bg-white border border-[#E2E8F0] hover:border-emerald-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Net Paid Payable</div>
              <div className="text-2xl font-extrabold text-emerald-700 font-heading leading-tight">
                ₹{totalVouchersNet.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
              </div>
              <div className="text-xs text-emerald-600 font-medium truncate">
                Disbursed to Vendors
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="ap-kpi-vendors-amcs"
          type="button"
          onClick={() => setActiveTab("VENDORS")}
          className="bg-white border border-[#E2E8F0] hover:border-indigo-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Vendors &amp; AMCs</div>
              <div className="text-2xl font-extrabold text-[#0F172A] font-heading leading-tight">
                {vendors.length}
              </div>
              <div className="text-xs text-indigo-600 font-medium truncate">
                {amcContracts.length} Active AMC Contracts
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>
      </div>

      {/* Main Tab Navigation + Action Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-2 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: "VOUCHERS", label: "Vouchers", icon: Receipt, count: vouchers.length },
            { id: "VENDORS", label: "Vendors", icon: Users, count: vendors.length },
            { id: "AMC", label: "AMC Tracker", icon: ShieldCheck, count: amcContracts.length },
            { id: "SETUP", label: "Accounts & TDS", icon: Settings, count: null },
            { id: "REPORTS", label: "Reports & P&L", icon: FileSpreadsheet, count: null },
          ].map((tabItem) => {
            const IconComponent = tabItem.icon;
            const isActive = activeTab === tabItem.id;
            return (
              <button
                data-testid={`ap-tab-${tabItem.id.toLowerCase()}`}
                key={tabItem.id}
                type="button"
                onClick={() => setActiveTab(tabItem.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  isActive
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100"
                }`}
              >
                <IconComponent className="w-3.5 h-3.5" />
                <span>{tabItem.label}</span>
                {tabItem.count !== null && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      isActive
                        ? "bg-blue-500 text-white"
                        : "bg-slate-100 text-[#334155]"
                    }`}
                  >
                    {tabItem.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          data-testid="ap-record-voucher-btn"
          type="button"
          onClick={() => setIsVoucherModalOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Record Expense Voucher</span>
        </button>
      </div>

      {/* TAB 1: EXPENSE VOUCHERS JOURNAL */}
      {activeTab === "VOUCHERS" && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-card">
          {/* Single-Line Search & Filter Toolbar */}
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 shrink-0">
              <h3 className="text-sm font-bold text-[#0F172A] font-heading">
                Expense Vouchers Register
              </h3>
              <span className="text-xs bg-white text-[#334155] px-2.5 py-0.5 rounded-full font-semibold border border-[#E2E8F0]">
                {filteredVouchers.length} Vouchers
              </span>
            </div>

            <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
              <div className="relative w-full sm:w-64 shrink-0">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  data-testid="ap-voucher-search-input"
                  type="text"
                  placeholder="Search voucher, vendor, bill no, UTR..."
                  value={voucherSearchQuery}
                  onChange={(event) => setVoucherSearchQuery(event.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-[#E2E8F0] rounded-xl text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <select
                data-testid="ap-voucher-head-filter"
                value={selectedHeadFilter}
                onChange={(event) => setSelectedHeadFilter(event.target.value)}
                aria-label="Filter by expense head"
                className="px-3 py-1.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#334155] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 cursor-pointer shrink-0"
              >
                <option value="">All Expense Heads</option>
                {expenseHeads.map((headItem) => (
                  <option key={headItem.expense_head_id} value={headItem.expense_head_id}>
                    {headItem.head_name}
                  </option>
                ))}
              </select>

              <select
                data-testid="ap-voucher-vendor-filter"
                value={selectedVendorFilter}
                onChange={(event) => setSelectedVendorFilter(event.target.value)}
                aria-label="Filter by vendor"
                className="px-3 py-1.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#334155] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 cursor-pointer shrink-0"
              >
                <option value="">All Vendors</option>
                {vendors.map((vendorItem) => (
                  <option key={vendorItem.vendor_id} value={vendorItem.vendor_id}>
                    {vendorItem.vendor_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Vouchers Table */}
          <div className="overflow-x-auto">
            <table data-testid="ap-vouchers-table" className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E8F0] text-[11px] uppercase font-semibold tracking-wider">
                <tr>
                  <th className="px-5 py-3">Voucher / Date</th>
                  <th className="px-5 py-3">Vendor &amp; Expense Head</th>
                  <th className="px-5 py-3">Invoice / Ref No</th>
                  <th className="px-5 py-3 text-right">Gross (₹)</th>
                  <th className="px-5 py-3 text-right">TDS (₹)</th>
                  <th className="px-5 py-3 text-right">Net Paid (₹)</th>
                  <th className="px-5 py-3 text-center">Attachment</th>
                  <th className="px-5 py-3">Payment Details</th>
                </tr>
              </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredVouchers.length === 0 ? (
                    <tr data-testid="ap-vouchers-empty">
                      <td colSpan="8" className="px-5 py-12 text-center text-slate-400">
                        No expense vouchers recorded. Click "Record Expense Voucher" to post your first journal entry.
                      </td>
                    </tr>
                  ) : (
                    filteredVouchers.map((voucherItem) => (
                      <tr key={voucherItem.voucher_id} className="hover:bg-slate-50/70 transition">
                        <td className="px-5 py-4">
                          <div className="font-mono font-bold text-indigo-600">
                            {voucherItem.voucher_number}
                          </div>
                          <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {voucherItem.voucher_date}
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <div className="font-semibold text-slate-900">
                            {voucherItem.vendor_name || (
                              <span className="text-slate-400 italic">Direct / Petty Cash</span>
                            )}
                          </div>
                          <div className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                            <span className="font-medium text-slate-800">
                              {voucherItem.expense_head_name}
                            </span>
                            {voucherItem.amc_title && (
                              <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px]">
                                AMC
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-4 text-xs font-mono text-slate-600">
                          {voucherItem.invoice_bill_number ? (
                            <div>Bill: {voucherItem.invoice_bill_number}</div>
                          ) : (
                            <span className="text-slate-400">No Bill No</span>
                          )}
                          {voucherItem.remarks && (
                            <div className="text-[11px] text-slate-400 truncate max-w-xs font-sans">
                              {voucherItem.remarks}
                            </div>
                          )}
                        </td>

                        <td className="px-5 py-4 text-right font-mono font-bold text-slate-900">
                          ₹{parseFloat(voucherItem.gross_amount_inr).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>

                        <td className="px-5 py-4 text-right font-mono text-xs text-amber-700">
                          ₹{parseFloat(voucherItem.tds_deducted_amount_inr).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          {voucherItem.tds_percentage > 0 && (
                            <span className="block text-[10px] text-slate-400">
                              ({voucherItem.tds_percentage}%)
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-right font-mono font-bold text-emerald-700">
                          ₹{parseFloat(voucherItem.net_payable_amount_inr).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>

                        <td className="px-5 py-4 text-center">
                          {voucherItem.invoice_attachment_url ? (
                            <button
                              data-testid={`ap-voucher-view-bill-${voucherItem.voucher_id}`}
                              onClick={() => setSelectedVoucherForAttachment(voucherItem)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 text-xs font-semibold transition"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>View Bill</span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">
                            {voucherItem.payment_mode}
                          </span>
                          {voucherItem.payment_reference_number && (
                            <div className="font-mono text-slate-500 text-[11px]">
                              Ref: {voucherItem.payment_reference_number}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
      )}

      {/* TAB 2: VENDOR DIRECTORY */}
      {activeTab === "VENDORS" && (
        <VendorDirectoryList
          vendors={vendors}
          tdsConfigurations={tdsConfigurations}
          onSaveVendor={handleSaveVendor}
        />
      )}

      {/* TAB 3: AMC CONTRACT TRACKER */}
      {activeTab === "AMC" && (
        <AmcTrackerCards
          amcContracts={amcContracts}
          vendors={vendors}
          expenseHeads={expenseHeads}
          onSaveAmcContract={handleSaveAmcContract}
        />
      )}

      {/* TAB 4: CONFIGURATION SETUP */}
      {activeTab === "SETUP" && (
        <ChartOfAccountsAndTaxSetup
          expenseHeads={expenseHeads}
          tdsConfigurations={tdsConfigurations}
          onSaveExpenseHead={handleSaveExpenseHead}
          onSaveTdsConfiguration={handleSaveTdsConfiguration}
        />
      )}

      {/* TAB 5: FINANCIAL AUDITING & REPORTS */}
      {activeTab === "REPORTS" && (
        <AccountsPayableReportsView vendors={vendors} token={authToken} />
      )}

      {/* Expense Voucher Entry Form Modal */}
      <ExpenseVoucherFormModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
        expenseHeads={expenseHeads}
        vendors={vendors}
        tdsConfigurations={tdsConfigurations}
        amcContracts={amcContracts}
        onSaveVoucher={handleSaveVoucher}
      />

      {/* Invoice Attachment Preview Modal */}
      {selectedVoucherForAttachment && (
        <div data-testid="ap-attachment-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Invoice Attachment</h3>
                <p className="text-xs text-slate-400">
                  Voucher: {selectedVoucherForAttachment.voucher_number} • File:{" "}
                  {selectedVoucherForAttachment.invoice_attachment_filename || "Bill Document"}
                </p>
              </div>
              <button
                data-testid="ap-attachment-modal-close"
                onClick={() => setSelectedVoucherForAttachment(null)}
                className="text-slate-400 hover:text-white text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>
            <div className="p-6 max-h-[75vh] overflow-y-auto flex items-center justify-center bg-slate-100">
              {selectedVoucherForAttachment.invoice_attachment_url.startsWith("data:application/pdf") ||
              selectedVoucherForAttachment.invoice_attachment_url.split("?")[0].toLowerCase().endsWith(".pdf") ||
              selectedVoucherForAttachment.invoice_attachment_filename?.toLowerCase().endsWith(".pdf") ? (
                <iframe
                  src={selectedVoucherForAttachment.invoice_attachment_url}
                  className="w-full h-[60vh] rounded-xl border border-slate-300"
                  title="PDF Attachment Viewer"
                />
              ) : (
                <img
                  src={selectedVoucherForAttachment.invoice_attachment_url}
                  alt="Invoice Bill Attachment"
                  className="max-w-full max-h-[65vh] object-contain rounded-xl shadow-sm"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
