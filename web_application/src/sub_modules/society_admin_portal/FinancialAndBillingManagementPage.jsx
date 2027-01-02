import React, { useState, useEffect } from "react";
import {
  IndianRupee,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowDownLeft,
  Filter,
  Search,
  Plus,
  CreditCard,
  Settings,
  QrCode,
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  TrendingUp,
  Clock,
  ChevronRight,
  FileText,
  Printer,
  Sparkles,
  Building2,
  Edit3,
  ArrowRight,
  CheckSquare,
  XCircle,
  Eye,
  ShieldCheck,
} from "lucide-react";

import { BulkInvoiceGeneratorModal } from "./components/BulkInvoiceGeneratorModal";
import { PaymentReconciliationDrawer } from "./components/PaymentReconciliationDrawer";
import { BillingConfigurationModal } from "./components/BillingConfigurationModal";
import { InvoiceUpiQrModal } from "./components/InvoiceUpiQrModal";
import { MaintenanceNoticeCircularModal } from "./components/MaintenanceNoticeCircularModal";
import { EditFlatClassificationModal } from "./components/EditFlatClassificationModal";

export function FinancialAndBillingManagementPage() {
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [flatsLedger, setFlatsLedger] = useState([]);
  const [billingConfig, setBillingConfig] = useState(null);
  const [billingHeads, setBillingHeads] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL"); // ALL | DEFAULTERS | CLEARED
  const [filterType, setFilterType] = useState("ALL"); // ALL | REGULAR | PENTHOUSE | TENANTS
  const [activeSectionTab, setActiveSectionTab] = useState("LEDGER"); // LEDGER | APPROVALS

  // Resident payment proof submissions & bulk approval state
  const [paymentSubmissions, setPaymentSubmissions] = useState([]);
  const [submissionStatusFilter, setSubmissionStatusFilter] = useState("PENDING");
  const [selectedSubmissionIds, setSelectedSubmissionIds] = useState([]);
  const [isApprovingBulk, setIsApprovingBulk] = useState(false);
  const [approvalFeedback, setApprovalFeedback] = useState(null);
  const [previewScreenshotUrl, setPreviewScreenshotUrl] = useState(null);
  const [submissionToReject, setSubmissionToReject] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");

  // Modal / Drawer states
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isPaymentDrawerOpen, setIsPaymentDrawerOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isCircularModalOpen, setIsCircularModalOpen] = useState(false);
  const [circularData, setCircularData] = useState(null);
  const [selectedFlatForPayment, setSelectedFlatForPayment] = useState(null);
  const [selectedInvoiceForQr, setSelectedInvoiceForQr] = useState(null);
  const [flatToEdit, setFlatToEdit] = useState(null);

  // Flat statement timeline modal
  const [activeFlatStatement, setActiveFlatStatement] = useState(null);
  const [isLoadingStatement, setIsLoadingStatement] = useState(false);

  // Load all initial billing data
  const fetchAllBillingData = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem("smart_nivas_auth_token");
      const headers = { Authorization: `Bearer ${token}` };

      const [resSummary, resLedger, resConfig, resSubmissions] = await Promise.all([
        fetch("/api/admin/billing/dashboard-summary", { headers }),
        fetch("/api/admin/billing/ledger", { headers }),
        fetch("/api/admin/billing/configuration", { headers }),
        fetch("/api/admin/billing/payment-submissions?status=ALL", { headers }),
      ]);

      const [dataSummary, dataLedger, dataConfig, dataSubmissions] = await Promise.all([
        resSummary.json(),
        resLedger.json(),
        resConfig.json(),
        resSubmissions.json(),
      ]);

      if (dataSummary.success) setDashboardSummary(dataSummary.data);
      if (dataLedger.success) setFlatsLedger(dataLedger.data);
      if (dataConfig.success) {
        setBillingConfig(dataConfig.data.configuration);
        setBillingHeads(dataConfig.data.billing_heads);
      }
      if (dataSubmissions.success) {
        setPaymentSubmissions(dataSubmissions.data || []);
        setSelectedSubmissionIds([]);
      }
    } catch (err) {
      console.error("Error loading financial data", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenCircularModal = async () => {
    try {
      const token = localStorage.getItem("smart_nivas_auth_token");
      const res = await fetch("/api/admin/billing/notice-circular", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setCircularData(data.data);
        setIsCircularModalOpen(true);
      }
    } catch (err) {
      console.error("Failed to load notice circular", err);
    }
  };

  useEffect(() => {
    fetchAllBillingData();
  }, []);

  // Filter flats ledger
  const filteredFlats = flatsLedger.filter((flat) => {
    const matchesSearch =
      flat.flat_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      flat.wing_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (flat.resident_name || "").toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    // Status filter
    if (filterStatus === "DEFAULTERS" && parseFloat(flat.current_outstanding_inr || 0) <= 0) {
      return false;
    }
    if (filterStatus === "CLEARED" && parseFloat(flat.current_outstanding_inr || 0) > 0) {
      return false;
    }

    // Type filter
    if (filterType === "TENANTS") {
      if (flat.occupancy_status !== "TENANT_OCCUPIED") return false;
    } else if (filterType !== "ALL" && (flat.flat_type || "REGULAR") !== filterType) {
      return false;
    }

    return true;
  });

  // Open statement drawer for specific flat
  const handleOpenFlatStatement = async (flat) => {
    setIsLoadingStatement(true);
    setActiveFlatStatement({ flat, entries: [], unpaid: [] });
    try {
      const token = localStorage.getItem("smart_nivas_auth_token");
      const res = await fetch(`/api/admin/billing/ledger/${flat.flat_id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setActiveFlatStatement({
          flat,
          entries: data.data.ledger_entries || [],
          unpaid: data.data.unpaid_invoices || [],
        });
      }
    } catch (err) {
      console.error("Failed to load flat statement", err);
    } finally {
      setIsLoadingStatement(false);
    }
  };

  const handleFlatClassificationUpdated = (updatedFlat) => {
    setFlatsLedger((prev) =>
      prev.map((f) => (f.flat_id === updatedFlat.flat_id ? { ...f, ...updatedFlat } : f))
    );
  };

  // Rates overview pill text
  const isTiered = billingConfig?.calculation_mode === "TIERED_FLAT_TYPE";
  const isQuarterly = billingConfig?.billing_cycle === "QUARTERLY";
  const isYearly = billingConfig?.billing_cycle === "YEARLY";
  const pendingSubmissionsCount = paymentSubmissions.filter(
    (s) => s.approval_status === "PENDING"
  ).length;
  const filteredSubmissions = paymentSubmissions.filter((s) =>
    submissionStatusFilter === "ALL" ? true : s.approval_status === submissionStatusFilter
  );
  const pendingInView = filteredSubmissions.filter((s) => s.approval_status === "PENDING");

  const toggleSubmissionSelection = (submissionId) => {
    setSelectedSubmissionIds((prev) =>
      prev.includes(submissionId)
        ? prev.filter((id) => id !== submissionId)
        : [...prev, submissionId]
    );
  };

  const toggleSelectAllPending = () => {
    if (selectedSubmissionIds.length === pendingInView.length && pendingInView.length > 0) {
      setSelectedSubmissionIds([]);
    } else {
      setSelectedSubmissionIds(pendingInView.map((s) => s.submission_id));
    }
  };

  const handleApproveSingleSubmission = async (submissionId) => {
    setIsApprovingBulk(true);
    setApprovalFeedback(null);
    try {
      const token = localStorage.getItem("smart_nivas_auth_token");
      const res = await fetch(`/api/admin/billing/payment-submissions/${submissionId}/approve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      });
      const data = await res.json();
      setApprovalFeedback({ ok: data.success, message: data.message });
      if (data.success) await fetchAllBillingData();
    } catch (err) {
      setApprovalFeedback({ ok: false, message: "Failed to approve payment submission." });
    } finally {
      setIsApprovingBulk(false);
    }
  };

  const handleBulkApproveSubmissions = async (approveAll = false) => {
    setIsApprovingBulk(true);
    setApprovalFeedback(null);
    try {
      const token = localStorage.getItem("smart_nivas_auth_token");
      const res = await fetch("/api/admin/billing/payment-submissions/bulk-approve", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          submission_ids: approveAll ? [] : selectedSubmissionIds,
          approve_all_pending: approveAll,
        }),
      });
      const data = await res.json();
      setApprovalFeedback({ ok: data.success, message: data.message });
      if (data.success) await fetchAllBillingData();
    } catch (err) {
      setApprovalFeedback({ ok: false, message: "Bulk approval failed." });
    } finally {
      setIsApprovingBulk(false);
    }
  };

  const handleRejectSubmission = async () => {
    if (!submissionToReject) return;
    setIsApprovingBulk(true);
    setApprovalFeedback(null);
    try {
      const token = localStorage.getItem("smart_nivas_auth_token");
      const res = await fetch(
        `/api/admin/billing/payment-submissions/${submissionToReject.submission_id}/reject`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ rejection_reason: rejectionReason }),
        }
      );
      const data = await res.json();
      setApprovalFeedback({ ok: data.success, message: data.message });
      setSubmissionToReject(null);
      setRejectionReason("");
      if (data.success) await fetchAllBillingData();
    } catch (err) {
      setApprovalFeedback({ ok: false, message: "Failed to reject submission." });
    } finally {
      setIsApprovingBulk(false);
    }
  };

  return (
    <div data-testid="billing-page" className="space-y-4 pb-10 font-sans">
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
            <IndianRupee className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] font-heading">
              Maintenance &amp; Income
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Accounts receivable ledger, {isQuarterly ? "quarterly" : "monthly"} maintenance billing, and real-time payment reconciliation
            </p>
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          data-testid="billing-kpi-total-invoiced"
          type="button"
          onClick={() => setFilterStatus("ALL")}
          className="bg-white border border-[#E2E8F0] hover:border-blue-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Total Invoiced</div>
              <div className="text-2xl font-extrabold text-[#0F172A] font-heading leading-tight">
                ₹{(dashboardSummary?.total_billed_inr || 0).toLocaleString("en-IN")}
              </div>
              <div className="text-xs text-[#64748B] truncate">
                {dashboardSummary?.total_invoices_issued || 0} bills issued
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="billing-kpi-collected"
          type="button"
          onClick={() => setFilterStatus("CLEARED")}
          className="bg-white border border-[#E2E8F0] hover:border-emerald-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Collected Receipts</div>
              <div className="text-2xl font-extrabold text-emerald-700 font-heading leading-tight">
                ₹{(dashboardSummary?.total_collected_inr || 0).toLocaleString("en-IN")}
              </div>
              <div className="text-xs text-emerald-600 font-medium truncate">
                Credited &amp; Reconciled
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="billing-kpi-outstanding"
          type="button"
          onClick={() => setFilterStatus("DEFAULTERS")}
          className="bg-white border border-[#E2E8F0] hover:border-rose-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Outstanding Dues</div>
              <div className="text-2xl font-extrabold text-rose-600 font-heading leading-tight">
                ₹{(dashboardSummary?.total_outstanding_inr || 0).toLocaleString("en-IN")}
              </div>
              <div className="text-xs text-rose-600 font-medium truncate">
                {dashboardSummary?.defaulters_count || 0} Defaulter flats
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-rose-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="billing-kpi-registered-flats"
          type="button"
          onClick={() => {
            setFilterStatus("ALL");
            setFilterType("ALL");
          }}
          className="bg-white border border-[#E2E8F0] hover:border-indigo-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Registered Flats</div>
              <div className="text-2xl font-extrabold text-[#0F172A] font-heading leading-tight">
                {flatsLedger.length}
              </div>
              <div className="text-xs text-indigo-600 font-medium truncate">
                {isYearly ? "Yearly Cycle" : isQuarterly ? "Quarterly Cycle" : "Monthly Cycle"}
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>
      </div>

      {/* Pricing Engine & Financial Performance Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Active Pricing Engine & Settlement Info */}
        <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-card flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A] font-heading">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Active Pricing Engine
              </span>
              <button
                data-testid="billing-modify-rates-btn"
                type="button"
                onClick={() => setIsConfigModalOpen(true)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#F8FAFC] hover:bg-slate-100 text-[#334155] border border-[#E2E8F0] transition-colors cursor-pointer"
              >
                Modify Rates
              </button>
            </div>

            <div className="text-xs font-bold text-blue-700 bg-blue-50 border border-blue-100 rounded-xl px-3 py-2">
              {isTiered
                ? `Flat-Type & Occupancy Matrix (${isQuarterly ? "Quarterly" : "Monthly"})`
                : billingConfig?.calculation_mode === "PER_SQFT_AREA"
                ? `₹${billingConfig?.rate_per_sqft_inr}/sq.ft. Area`
                : `Uniform ₹${billingConfig?.fixed_monthly_rate_inr}/flat`}
            </div>

            <div className="text-xs text-[#64748B] leading-relaxed space-y-0.5">
              {Object.entries(
                billingConfig?.parsed_flat_type_rates || {
                  REGULAR: {
                    owner_monthly: 2400,
                    tenant_monthly: 3000,
                    owner_quarterly: 7200,
                    tenant_quarterly: 9000,
                    owner_yearly: 28800,
                    tenant_yearly: 36000,
                  },
                }
              ).map(([categoryName, categoryRates]) => {
                const activeCycle = billingConfig?.billing_cycle || "MONTHLY";
                const ownerAmount =
                  activeCycle === "YEARLY"
                    ? categoryRates.owner_yearly ?? (categoryRates.owner_monthly || 2400) * 12
                    : activeCycle === "QUARTERLY"
                    ? categoryRates.owner_quarterly ?? (categoryRates.owner_monthly || 2400) * 3
                    : categoryRates.owner_monthly ?? 2400;
                const tenantAmount =
                  activeCycle === "YEARLY"
                    ? categoryRates.tenant_yearly ?? (categoryRates.tenant_monthly || 3000) * 12
                    : activeCycle === "QUARTERLY"
                    ? categoryRates.tenant_quarterly ?? (categoryRates.tenant_monthly || 3000) * 3
                    : categoryRates.tenant_monthly ?? 3000;
                return (
                  <div key={categoryName}>
                    {categoryName}:{" "}
                    <span className="font-semibold text-[#0F172A]">
                      ₹{Number(ownerAmount).toLocaleString("en-IN")} (Owner) / ₹
                      {Number(tenantAmount).toLocaleString("en-IN")} (Tenant)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Late Payment Fine</span>
              <span className="font-bold text-amber-600 font-mono">
                ₹{billingConfig?.penalty_amount_or_rate || 500} / mo
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Due Date</span>
              <span className="font-semibold text-[#0F172A]">
                {billingConfig?.due_day_of_month || 10}th (+{billingConfig?.grace_period_days || 5}d grace)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Settlement Bank</span>
              <span className="font-semibold text-[#0F172A] truncate max-w-[160px]">
                {billingConfig?.bank_name || "Configured"}
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Monthly Invoicing vs Collection Bar Chart */}
        <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] font-heading">
                  Financial Performance (Billed vs Collected)
                </h3>
                <p className="text-xs text-[#64748B]">
                  Real-time collection velocity across maintenance billing periods
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-blue-600" />
                  <span className="text-[#334155]">Billed</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-emerald-500" />
                  <span className="text-[#334155]">Collected</span>
                </div>
              </div>
            </div>

            {/* Visual Bar Chart */}
            {dashboardSummary?.monthly_trends && dashboardSummary.monthly_trends.length > 0 ? (
              <div className="h-44 flex items-end justify-between gap-3 pt-4 px-2">
                {dashboardSummary.monthly_trends.map((item, idx) => {
                  const maxVal = Math.max(
                    ...dashboardSummary.monthly_trends.map((m) =>
                      Math.max(m.billed_amount, m.collected_amount)
                    ),
                    1
                  );
                  const billedHeight = Math.max((item.billed_amount / maxVal) * 100, 6);
                  const collectedHeight = Math.max((item.collected_amount / maxVal) * 100, 4);

                  return (
                    <div
                      key={idx}
                      className="flex-1 flex flex-col items-center gap-2 h-full justify-end group"
                    >
                      <div className="w-full flex items-end justify-center gap-1.5 h-36">
                        <div
                          style={{ height: `${billedHeight}%` }}
                          className="w-1/2 max-w-[28px] bg-blue-600/85 group-hover:bg-blue-600 rounded-t-lg transition-all shadow-2xs"
                          title={`Billed: ₹${item.billed_amount}`}
                        />
                        <div
                          style={{ height: `${collectedHeight}%` }}
                          className="w-1/2 max-w-[28px] bg-emerald-500/85 group-hover:bg-emerald-500 rounded-t-lg transition-all shadow-2xs"
                          title={`Collected: ₹${item.collected_amount}`}
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-[#64748B] truncate max-w-full">
                        {item.billing_period_label.split(" ")[0]}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div data-testid="billing-empty-trends" className="h-44 flex flex-col items-center justify-center text-[#94A3B8] text-xs">
                <FileSpreadsheet className="w-8 h-8 text-slate-300 mb-2" />
                <p>No billing cycles generated yet.</p>
                <button
                  data-testid="billing-generate-first-batch-btn"
                  type="button"
                  onClick={() => setIsInvoiceModalOpen(true)}
                  className="mt-2 text-blue-600 font-bold hover:underline cursor-pointer"
                >
                  Generate First Invoice Batch
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compact Billing Operations Toolbar */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl px-4 py-2.5 shadow-card flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-semibold text-[#64748B]">
          Billing &amp; Collection Actions
        </span>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            data-testid="billing-payment-approvals-btn"
            type="button"
            onClick={() => setActiveSectionTab(activeSectionTab === "APPROVALS" ? "LEDGER" : "APPROVALS")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              activeSectionTab === "APPROVALS"
                ? "bg-amber-50 border-amber-300 text-amber-800"
                : "text-[#334155] bg-[#F8FAFC] hover:bg-slate-100 border-[#E2E8F0]"
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-amber-600" />
            <span>Payment Approvals</span>
            {pendingSubmissionsCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-600 text-white">
                {pendingSubmissionsCount}
              </span>
            )}
          </button>

          <button
            data-testid="billing-rules-setup-btn"
            type="button"
            onClick={() => setIsConfigModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 text-slate-500" />
            <span>Rules &amp; Bank Setup</span>
          </button>

          <button
            data-testid="billing-record-payment-btn"
            type="button"
            onClick={() => {
              setSelectedFlatForPayment(null);
              setIsPaymentDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] transition-colors cursor-pointer"
          >
            <CreditCard className="w-4 h-4 text-emerald-600" />
            <span>Record Payment</span>
          </button>

          <button
            data-testid="billing-generate-invoices-btn"
            type="button"
            onClick={() => setIsInvoiceModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Generate Invoices</span>
          </button>
        </div>
      </div>

      {activeSectionTab === "APPROVALS" ? (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-sm font-bold text-[#0F172A] font-heading">
                Resident Payment Proof Approvals
              </h3>
              <span className="text-xs bg-amber-50 text-amber-700 px-2.5 py-0.5 rounded-full font-semibold border border-amber-200">
                {pendingSubmissionsCount} Pending
              </span>
              {["PENDING", "APPROVED", "REJECTED", "ALL"].map((st) => (
                <button
                  data-testid={`billing-approval-filter-${st.toLowerCase()}`}
                  key={st}
                  type="button"
                  onClick={() => setSubmissionStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                    submissionStatusFilter === st
                      ? "bg-blue-600 text-white"
                      : "bg-white text-[#64748B] border border-[#E2E8F0] hover:text-[#0F172A]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {selectedSubmissionIds.length > 0 && (
                <button
                  data-testid="billing-approve-selected-btn"
                  type="button"
                  disabled={isApprovingBulk}
                  onClick={() => handleBulkApproveSubmissions(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Approve Selected ({selectedSubmissionIds.length})</span>
                </button>
              )}
              {pendingSubmissionsCount > 0 && (
                <button
                  data-testid="billing-approve-all-btn"
                  type="button"
                  disabled={isApprovingBulk}
                  onClick={() => handleBulkApproveSubmissions(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Approve All Pending ({pendingSubmissionsCount})</span>
                </button>
              )}
            </div>
          </div>

          {approvalFeedback && (
            <div
              data-testid="billing-approval-feedback"
              className={`mx-5 mt-3 px-4 py-2.5 rounded-xl text-xs font-semibold border ${
                approvalFeedback.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              {approvalFeedback.message}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  <th className="py-3 px-4 w-10">
                    <input
                      data-testid="billing-select-all-pending-checkbox"
                      type="checkbox"
                      aria-label="Select all pending submissions"
                      checked={
                        pendingInView.length > 0 &&
                        selectedSubmissionIds.length === pendingInView.length
                      }
                      onChange={toggleSelectAllPending}
                      className="rounded border-slate-300 text-blue-600 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4">Flat / Resident</th>
                  <th className="py-3 px-4">Invoice / Period</th>
                  <th className="py-3 px-4">Amount &amp; Mode</th>
                  <th className="py-3 px-4">UTR / Ref &amp; Proof</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                      No {submissionStatusFilter.toLowerCase()} payment submissions found.
                    </td>
                  </tr>
                ) : (
                  filteredSubmissions.map((sub) => {
                    const isPending = sub.approval_status === "PENDING";
                    return (
                      <tr key={sub.submission_id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          {isPending && (
                            <input
                              data-testid={`billing-submission-checkbox-${sub.submission_id}`}
                              type="checkbox"
                              checked={selectedSubmissionIds.includes(sub.submission_id)}
                              onChange={() => toggleSubmissionSelection(sub.submission_id)}
                              className="rounded border-slate-300 text-blue-600 cursor-pointer"
                            />
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#0F172A] font-mono text-xs">
                            {sub.wing_name}-{sub.flat_number}
                          </div>
                          <div className="text-xs text-[#64748B]">{sub.resident_name || "Resident"}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-xs text-[#0F172A]">{sub.invoice_number}</div>
                          <div className="text-[11px] text-[#64748B]">{sub.billing_period_label}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#0F172A]">
                            ₹{Number(sub.amount_paid_inr || 0).toLocaleString("en-IN")}
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {sub.payment_mode} · {sub.payment_date}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono text-xs text-[#334155]">
                            {sub.transaction_reference || "—"}
                          </div>
                          {sub.screenshot_url && (
                            <button
                              data-testid={`billing-view-screenshot-${sub.submission_id}`}
                              type="button"
                              onClick={() => setPreviewScreenshotUrl(sub.screenshot_url)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline mt-0.5 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              View Screenshot
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              sub.approval_status === "APPROVED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : sub.approval_status === "REJECTED"
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {sub.approval_status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {isPending ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                data-testid={`billing-approve-submission-${sub.submission_id}`}
                                type="button"
                                disabled={isApprovingBulk}
                                onClick={() => handleApproveSingleSubmission(sub.submission_id)}
                                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                data-testid={`billing-reject-submission-${sub.submission_id}`}
                                type="button"
                                disabled={isApprovingBulk}
                                onClick={() => setSubmissionToReject(sub)}
                                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {sub.reviewed_by_name ? `By ${sub.reviewed_by_name}` : "Reviewed"}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
      /* Flat-by-Flat Accounts Receivable Ledger */
      <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden">
        {/* Single-Line Table Controls */}
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <h3 className="text-sm font-bold text-[#0F172A] font-heading">
              Flat-by-Flat Accounts Receivable Ledger
            </h3>
            <span className="text-xs bg-white text-[#334155] px-2.5 py-0.5 rounded-full font-semibold border border-[#E2E8F0]">
              {filteredFlats.length} Flats
            </span>
          </div>

          <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
            {/* Search Input */}
            <div className="relative w-full sm:w-52 shrink-0">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                data-testid="billing-ledger-search-input"
                type="text"
                placeholder="Search flat, resident..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-[#E2E8F0] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {/* Category Dropdown */}
            <select
              data-testid="billing-ledger-type-select"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              aria-label="Filter by flat category"
              className="bg-white border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#334155] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 cursor-pointer shrink-0"
            >
              <option value="ALL">All Types</option>
              {Object.keys(
                billingConfig?.parsed_flat_type_rates || { REGULAR: {} }
              ).map((categoryKey) => (
                <option key={categoryKey} value={categoryKey}>
                  {categoryKey === "REGULAR" ? "Regular" : categoryKey}
                </option>
              ))}
              <option value="TENANTS">Tenants</option>
            </select>

            {/* Status Filter Pills */}
            <div className="flex items-center gap-1 shrink-0">
              {[
                { key: "ALL", label: "All Dues" },
                { key: "DEFAULTERS", label: "Defaulters" },
                { key: "CLEARED", label: "Cleared" },
              ].map((pill) => (
                <button
                  data-testid={`billing-ledger-status-${pill.key.toLowerCase()}`}
                  key={pill.key}
                  type="button"
                  onClick={() => setFilterStatus(pill.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    filterStatus === pill.key
                      ? pill.key === "DEFAULTERS"
                        ? "bg-rose-600 text-white"
                        : pill.key === "CLEARED"
                        ? "bg-emerald-600 text-white"
                        : "bg-blue-600 text-white"
                      : "bg-white text-slate-600 hover:bg-slate-100 border border-[#E2E8F0]"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] font-semibold uppercase text-[11px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Flat Unit</th>
                <th className="py-3 px-4">Flat Category & Occupancy</th>
                <th className="py-3 px-4">Primary Resident</th>
                <th className="py-3 px-4 text-right">Total Billed</th>
                <th className="py-3 px-4 text-right">Total Paid</th>
                <th className="py-3 px-4 text-right">Net Balance Due</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr data-testid="billing-ledger-loading">
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Loading flat ledgers...
                  </td>
                </tr>
              ) : filteredFlats.length === 0 ? (
                <tr data-testid="billing-ledger-empty">
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    No flat accounts match the current filter.
                  </td>
                </tr>
              ) : (
                filteredFlats.map((flat) => {
                  const outstanding = parseFloat(flat.current_outstanding_inr || 0);
                  const isDefaulter = outstanding > 0;
                  const isPenthouse = flat.flat_type === "PENTHOUSE";
                  const isTenant = flat.occupancy_status === "TENANT_OCCUPIED";

                  return (
                    <tr
                      key={flat.flat_id}
                      data-testid={`billing-ledger-row-${flat.flat_id}`}
                      className="hover:bg-blue-50/30 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        <span className="w-7 h-7 inline-flex items-center justify-center rounded-lg bg-blue-50 text-blue-700 font-extrabold mr-2 border border-blue-100">
                          {flat.wing_name}
                        </span>
                        {flat.flat_number}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                              isPenthouse
                                ? "bg-amber-100 text-amber-900 border border-amber-200"
                                : "bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                          >
                            {flat.flat_type || "REGULAR"}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              isTenant
                                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {isTenant ? "Tenant" : "Owner/Builder"}
                          </span>
                          <button
                            data-testid={`billing-edit-flat-${flat.flat_id}`}
                            onClick={() => setFlatToEdit(flat)}
                            className="p-1 text-slate-400 hover:text-blue-600 rounded transition cursor-pointer"
                            title="Edit Category or Occupancy"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">
                          {flat.resident_name || "Vacant / No Owner"}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {flat.resident_phone || flat.occupancy_status}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-700">
                        ₹{parseFloat(flat.total_billed_inr || 0).toLocaleString("en-IN")}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-600">
                        ₹{parseFloat(flat.total_paid_inr || 0).toLocaleString("en-IN")}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-extrabold">
                        <span
                          className={
                            isDefaulter ? "text-rose-600 text-sm" : "text-slate-400"
                          }
                        >
                          ₹{outstanding.toLocaleString("en-IN")}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {isDefaulter ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            Dues Pending
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            All Cleared
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {/* Statement button */}
                          <button
                            data-testid={`billing-view-statement-${flat.flat_id}`}
                            onClick={() => handleOpenFlatStatement(flat)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                            title="View Statement & History"
                          >
                            <FileText className="w-4 h-4" />
                          </button>

                          {/* Quick payment record */}
                          <button
                            data-testid={`billing-record-pay-${flat.flat_id}`}
                            onClick={() => {
                              setSelectedFlatForPayment(flat.flat_id);
                              setIsPaymentDrawerOpen(true);
                            }}
                            className="px-2.5 py-1 text-[11px] font-bold text-blue-600 hover:bg-blue-50 border border-blue-200 rounded-lg transition cursor-pointer"
                          >
                            Record Pay
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* =========================================================================
          SECTION 3: FLAT STATEMENT & LEDGER TIMELINE MODAL (Frosted Glass Dialog)
         ========================================================================= */}
      {activeFlatStatement && (
        <div
          data-testid="billing-statement-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={() => setActiveFlatStatement(null)}
        >
          <div
            data-testid="billing-statement-modal"
            className="backdrop-blur-2xl bg-white/95 border border-slate-200/90 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4.5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 font-heading">
                  Statement for Flat {activeFlatStatement.flat.wing_name}-{activeFlatStatement.flat.flat_number}
                </h3>
                <p className="text-xs text-slate-500">
                  {activeFlatStatement.flat.resident_name || "Unassigned"} • {activeFlatStatement.flat.flat_type || "REGULAR"} ({activeFlatStatement.flat.occupancy_status})
                </p>
              </div>
              <button
                data-testid="billing-statement-close-btn"
                onClick={() => setActiveFlatStatement(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-6 max-h-[70vh] overflow-y-auto space-y-6">
              {/* Unpaid Invoices Section */}
              {activeFlatStatement.unpaid?.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-rose-600 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" />
                    Unpaid Pending Invoices
                  </h4>
                  <div className="space-y-2">
                    {activeFlatStatement.unpaid.map((inv) => (
                      <div
                        key={inv.invoice_id}
                        className="p-3.5 bg-rose-50/70 border border-rose-200/90 rounded-2xl flex items-center justify-between"
                      >
                        <div>
                          <span className="text-xs font-bold text-slate-900">
                            {inv.invoice_number}
                          </span>
                          <span className="text-[11px] text-slate-500 ml-2">
                            ({inv.billing_period_label})
                          </span>
                          <div className="text-[10px] text-slate-400">
                            Due Date: {inv.due_date}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-black font-mono text-rose-600">
                            ₹{parseFloat(inv.outstanding_balance_inr).toLocaleString("en-IN")}
                          </span>
                          <button
                            data-testid={`billing-statement-qr-${inv.invoice_id}`}
                            onClick={() => {
                              setSelectedInvoiceForQr(inv.invoice_id);
                            }}
                            className="p-1.5 text-blue-600 hover:bg-blue-100/70 rounded-xl transition cursor-pointer"
                            title="UPI QR Code"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Real-time Ledger Timeline */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Account Ledger Entries (Debits & Credits)
                </h4>
                {activeFlatStatement.entries?.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    No ledger transactions recorded yet.
                  </p>
                ) : (
                  <div className="border border-slate-200/90 rounded-2xl overflow-hidden shadow-2xs">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="p-2.5">Date</th>
                          <th className="p-2.5">Description</th>
                          <th className="p-2.5 text-right text-rose-600">Debit (₹)</th>
                          <th className="p-2.5 text-right text-emerald-600">Credit (₹)</th>
                          <th className="p-2.5 text-right font-bold text-slate-900">Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {activeFlatStatement.entries.map((entry) => (
                          <tr key={entry.entry_id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="p-2.5 text-slate-600 font-sans text-[11px]">
                              {entry.entry_date}
                            </td>
                            <td className="p-2.5 text-slate-800 font-sans text-xs">
                              {entry.description}
                            </td>
                            <td className="p-2.5 text-right text-rose-600">
                              {parseFloat(entry.debit_amount_inr) > 0
                                ? `+₹${parseFloat(entry.debit_amount_inr).toLocaleString("en-IN")}`
                                : "-"}
                            </td>
                            <td className="p-2.5 text-right text-emerald-600">
                              {parseFloat(entry.credit_amount_inr) > 0
                                ? `-₹${parseFloat(entry.credit_amount_inr).toLocaleString("en-IN")}`
                                : "-"}
                            </td>
                            <td className="p-2.5 text-right font-bold text-slate-900">
                              ₹{parseFloat(entry.running_balance_inr).toLocaleString("en-IN")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODALS & DRAWERS
         ========================================================================= */}
      {/* 1. Bulk Invoice Generator Modal */}
      <BulkInvoiceGeneratorModal
        isOpen={isInvoiceModalOpen}
        onClose={() => setIsInvoiceModalOpen(false)}
        billingConfig={billingConfig}
        availableHeads={billingHeads}
        onInvoicesGenerated={fetchAllBillingData}
      />

      {/* 2. Payment Reconciliation Drawer */}
      <PaymentReconciliationDrawer
        isOpen={isPaymentDrawerOpen}
        onClose={() => setIsPaymentDrawerOpen(false)}
        flatsList={flatsLedger}
        preselectedFlatId={selectedFlatForPayment}
        onPaymentRecorded={fetchAllBillingData}
      />

      {/* 3. Billing Rules Configuration Modal */}
      <BillingConfigurationModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        initialConfig={billingConfig}
        onConfigSaved={(updatedCfg) => {
          setBillingConfig(updatedCfg);
          fetchAllBillingData();
        }}
      />

      {/* 4. Invoice UPI QR Modal */}
      <InvoiceUpiQrModal
        isOpen={!!selectedInvoiceForQr}
        invoiceId={selectedInvoiceForQr}
        onClose={() => setSelectedInvoiceForQr(null)}
      />

      {/* 5. Official Society Circular Modal */}
      <MaintenanceNoticeCircularModal
        isOpen={isCircularModalOpen}
        onClose={() => setIsCircularModalOpen(false)}
        noticeData={circularData}
      />

      {/* 6. Edit Flat Classification Modal */}
      <EditFlatClassificationModal
        isOpen={!!flatToEdit}
        onClose={() => setFlatToEdit(null)}
        flat={flatToEdit}
        availableCategories={Object.keys(billingConfig?.parsed_flat_type_rates || {})}
        onSaved={handleFlatClassificationUpdated}
      />

      {/* 7. Payment Screenshot Preview Modal */}
      {previewScreenshotUrl && (
        <div
          data-testid="billing-screenshot-modal-backdrop"
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewScreenshotUrl(null)}
        >
          <div
            data-testid="billing-screenshot-modal"
            className="bg-white rounded-2xl max-w-lg w-full p-4 shadow-modal space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-[#0F172A]">Payment Proof Screenshot</h4>
              <button
                data-testid="billing-screenshot-close-btn"
                type="button"
                onClick={() => setPreviewScreenshotUrl(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <img
              src={previewScreenshotUrl}
              alt="Payment proof"
              className="w-full max-h-[70vh] object-contain rounded-xl border border-slate-200"
            />
          </div>
        </div>
      )}

      {/* 8. Reject Payment Proof Modal */}
      {submissionToReject && (
        <div data-testid="billing-reject-modal-backdrop" className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div data-testid="billing-reject-modal" className="bg-white rounded-2xl max-w-md w-full p-5 shadow-modal space-y-4">
            <h4 className="text-sm font-bold text-[#0F172A]">
              Reject Payment Proof ({submissionToReject.wing_name}-{submissionToReject.flat_number})
            </h4>
            <textarea
              data-testid="billing-reject-reason-textarea"
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter reason (e.g., UTR not matched in bank statement)"
              className="w-full border border-[#E2E8F0] rounded-xl p-3 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600"
            />
            <div className="flex justify-end gap-2">
              <button
                data-testid="billing-reject-cancel-btn"
                type="button"
                onClick={() => {
                  setSubmissionToReject(null);
                  setRejectionReason("");
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                data-testid="billing-reject-confirm-btn"
                type="button"
                disabled={isApprovingBulk}
                onClick={handleRejectSubmission}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 cursor-pointer"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
