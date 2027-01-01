import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  Users,
  ShieldCheck,
  Megaphone,
  Layers,
  ArrowUpRight,
  UserPlus,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  IndianRupee,
  LifeBuoy,
  UserCheck,
  Receipt,
  FileSpreadsheet,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Activity,
  Calendar,
  Sparkles,
  ChevronRight,
  Check,
  ExternalLink,
  Wallet,
  ArrowDownRight,
  PieChart,
  DollarSign,
  Briefcase,
  Bell,
  Scale,
} from "lucide-react";

export function SocietyDashboardOverviewPage() {
  const [dashboardMetrics, setDashboardMetrics] = useState({
    total_flats_count: 0,
    owner_occupied_count: 0,
    tenant_occupied_count: 0,
    vacant_flats_count: 0,
    total_residents_count: 0,
    total_guards_count: 0,
    total_gates_count: 0,
    active_campus_visitors_count: 0,
    total_notices_count: 0,
    pending_approvals_count: 0,
    open_helpdesk_tickets_count: 0,
    total_active_staff_count: 0,
    staff_on_campus_count: 0,
    total_billed_amount_inr: 0,
    total_collected_amount_inr: 0,
    total_due_amount_inr: 0,
    overdue_invoices_count: 0,
    paid_invoices_count: 0,
    total_invoices_count: 0,
    total_expenses_amount_inr: 0,
    paid_expenses_amount_inr: 0,
    pending_expenses_amount_inr: 0,
    total_expense_vouchers_count: 0,
    top_expense_categories: [],
    recent_expense_vouchers: [],
    top_overdue_invoices: [],
    recent_visitors: [],
    recent_tickets: [],
    recent_notices: [],
  });
  const [isLoadingMetrics, setIsLoadingMetrics] = useState(true);
  const [metricsError, setMetricsError] = useState("");

  // Stored Society Profile
  const storedSocietyProfileString = localStorage.getItem(
    "smart_nivas_society_profile"
  );
  let parsedSocietyProfile = null;
  if (storedSocietyProfileString) {
    try {
      parsedSocietyProfile = JSON.parse(storedSocietyProfileString);
    } catch (parseError) {
      console.warn("Failed to parse society profile.");
    }
  }

  const societyDisplayName =
    parsedSocietyProfile?.society_legal_name || "Shilp Serenity";
  const societyCity = parsedSocietyProfile?.city_name || "Ahmedabad";

  const fetchDashboardMetrics = async () => {
    setIsLoadingMetrics(true);
    setMetricsError("");
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch("/api/admin/dashboard/metrics", {
        headers: { Authorization: `Bearer ${storedAuthToken}` },
      });
      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        setDashboardMetrics(responseJsonData.data);
      } else {
        setMetricsError(responseJsonData.message || "Failed to load society metrics.");
      }
    } catch (networkError) {
      console.error("Failed to fetch dashboard metrics:", networkError);
      setMetricsError("Network error while loading society dashboard metrics.");
    } finally {
      setIsLoadingMetrics(false);
    }
  };

  useEffect(() => {
    fetchDashboardMetrics();
  }, []);

  const totalOccupiedCount =
    (dashboardMetrics.owner_occupied_count || 0) +
    (dashboardMetrics.tenant_occupied_count || 0);
  const occupancyPercentage =
    dashboardMetrics.total_flats_count > 0
      ? Math.round(
          (totalOccupiedCount / dashboardMetrics.total_flats_count) * 100
        )
      : 0;

  const collectionRate =
    dashboardMetrics.total_billed_amount_inr > 0
      ? Math.round(
          (dashboardMetrics.total_collected_amount_inr /
            dashboardMetrics.total_billed_amount_inr) *
            100
        )
      : 0;

  const netCashflowInr =
    (dashboardMetrics.total_collected_amount_inr || 0) -
    (dashboardMetrics.paid_expenses_amount_inr || 0);

  const todayDateFormatted = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="space-y-4 pb-12 relative" data-testid="society-dashboard-overview-page">
      {/* 1. ILLUSTRATED PAGE BANNER */}
      <div
        className="relative bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden"
        data-testid="dashboard-hero-banner"
      >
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
          <rect x="215" y="51" width="7" height="7" rx="1" fill="#EFF6FF" />
          <rect x="230" y="51" width="7" height="7" rx="1" fill="#EFF6FF" />
          <rect x="262" y="44" width="7" height="7" rx="1" fill="#EFF6FF" />
          <rect x="275" y="44" width="7" height="7" rx="1" fill="#EFF6FF" />
          <rect x="262" y="57" width="7" height="7" rx="1" fill="#EFF6FF" />
          <rect x="275" y="57" width="7" height="7" rx="1" fill="#EFF6FF" />
          <circle cx="298" cy="86" r="10" fill="#86EFAC" opacity="0.8" />
          <circle cx="195" cy="92" r="8" fill="#4ADE80" opacity="0.7" />
        </svg>

        <div className="relative px-6 py-4 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-xs shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1
                className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] font-heading"
                data-testid="dashboard-society-name"
              >
                {societyDisplayName}
              </h1>
              <span
                className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80"
                data-testid="dashboard-units-badge"
              >
                {dashboardMetrics.total_flats_count} Units
              </span>
            </div>
            <p
              className="text-xs sm:text-sm text-[#64748B] mt-0.5"
              data-testid="dashboard-society-subtitle"
            >
              {todayDateFormatted} • {societyCity} — Maintenance, payables, occupancy, gate logs &amp; approvals
            </p>
          </div>
        </div>
      </div>

      {/* 2. KPI SUMMARY CARDS (3x2 at 1280px, 6-across on 2xl+) */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3.5"
        data-testid="dashboard-kpi-grid"
      >
        <Link
          to="/Society/Admin/residents?tab=WINGS_AND_FLATS"
          data-testid="kpi-card-apartments"
          className="bg-white border border-[#E2E8F0] hover:border-blue-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-2.5 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Apartments</div>
              <div className="text-xl font-extrabold text-[#0F172A] font-heading leading-tight">
                {dashboardMetrics.total_flats_count}
              </div>
              <div className="text-[11px] text-emerald-600 font-medium truncate">
                {occupancyPercentage}% Occupied
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        <Link
          to="/Society/Admin/residents?tab=MEMBERS_PER_FLAT"
          data-testid="kpi-card-residents"
          className="bg-white border border-[#E2E8F0] hover:border-emerald-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-2.5 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Residents</div>
              <div className="text-xl font-extrabold text-[#0F172A] font-heading leading-tight">
                {dashboardMetrics.total_residents_count}
              </div>
              <div className="text-[11px] text-[#64748B] truncate">
                Active Members
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        <Link
          to="/Society/Admin/billing"
          data-testid="kpi-card-collections"
          className="bg-white border border-[#E2E8F0] hover:border-teal-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-2.5 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-600 shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Collections</div>
              <div className="text-lg font-extrabold text-emerald-700 font-heading leading-tight truncate">
                ₹{dashboardMetrics.total_collected_amount_inr.toLocaleString("en-IN")}
              </div>
              <div className="text-[11px] text-teal-700 font-medium truncate">
                {collectionRate}% • Due ₹{dashboardMetrics.total_due_amount_inr.toLocaleString("en-IN")}
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-teal-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        <Link
          to="/Society/Admin/accounts-payable"
          data-testid="kpi-card-society-spend"
          className="bg-white border border-[#E2E8F0] hover:border-rose-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-2.5 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Society Spend</div>
              <div className="text-lg font-extrabold text-rose-700 font-heading leading-tight truncate">
                ₹{dashboardMetrics.total_expenses_amount_inr.toLocaleString("en-IN")}
              </div>
              <div className="text-[11px] text-[#64748B] truncate">
                {dashboardMetrics.total_expense_vouchers_count} bills recorded
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-rose-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        <Link
          to="/Society/Admin/visitor-logs"
          data-testid="kpi-card-live-visitors"
          className="bg-white border border-[#E2E8F0] hover:border-indigo-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-2.5 group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Live Visitors</div>
              <div className="text-xl font-extrabold text-[#0F172A] font-heading leading-tight">
                {dashboardMetrics.active_campus_visitors_count}
              </div>
              <div className="text-[11px] text-indigo-600 font-medium truncate">
                {dashboardMetrics.total_gates_count} Gates Live
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>

        <Link
          to="/Society/Admin/residents?tab=MOBILE_APP_APPROVAL"
          data-testid="kpi-card-pending-actions"
          className={`bg-white border hover:border-amber-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-2.5 group ${
            dashboardMetrics.pending_approvals_count > 0 || dashboardMetrics.open_helpdesk_tickets_count > 0
              ? "border-amber-200"
              : "border-[#E2E8F0]"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Pending Actions</div>
              <div className="text-xl font-extrabold text-amber-600 font-heading leading-tight">
                {dashboardMetrics.pending_approvals_count + dashboardMetrics.open_helpdesk_tickets_count}
              </div>
              <div className="text-[11px] text-amber-700 font-medium truncate">
                {dashboardMetrics.pending_approvals_count} KYC • {dashboardMetrics.open_helpdesk_tickets_count} Tkts
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </Link>
      </div>

      {/* Quick Actions Bar (below KPI cards, keeping the top banner clean) */}
      <div
        className="bg-white border border-[#E2E8F0] rounded-2xl px-4 py-2.5 shadow-card flex flex-wrap items-center justify-between gap-2"
        data-testid="dashboard-quick-actions-bar"
      >
        <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Quick Actions
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/Society/Admin/billing"
            data-testid="quick-action-generate-invoices"
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-3.5 py-1.5 rounded-xl text-xs shadow-sm transition-all whitespace-nowrap"
          >
            <IndianRupee className="w-3.5 h-3.5" />
            <span>Generate Invoices</span>
          </Link>

          <Link
            to="/Society/Admin/accounts-payable"
            data-testid="quick-action-record-expense"
            className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-[#334155] border border-[#E2E8F0] font-semibold px-3.5 py-1.5 rounded-xl text-xs shadow-xs transition-all whitespace-nowrap"
          >
            <Receipt className="w-3.5 h-3.5 text-rose-600" />
            <span>Record Expense</span>
          </Link>

          <Link
            to="/Society/Admin/residents?tab=MOBILE_APP_APPROVAL"
            data-testid="quick-action-kyc-approvals"
            className="relative flex items-center gap-1.5 bg-white hover:bg-amber-50 text-[#0F172A] border border-amber-200 font-semibold px-3.5 py-1.5 rounded-xl text-xs shadow-xs transition-all whitespace-nowrap"
          >
            <UserCheck className="w-3.5 h-3.5 text-amber-600" />
            <span>KYC Approvals</span>
            {dashboardMetrics.pending_approvals_count > 0 && (
              <span
                className="ml-0.5 bg-amber-600 text-white text-[10px] px-1.5 py-0.5 rounded-full font-extrabold animate-pulse"
                data-testid="quick-action-kyc-badge"
              >
                {dashboardMetrics.pending_approvals_count}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* 3. DEDICATED FINANCIAL GLASS COCKPIT: MAINTENANCE VS EXPENSES */}
      <div className="space-y-4">
        {/* Financial Header with Net Balance Pill */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-slate-200/80">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 font-heading">
                Financial Health & Cashflow Cockpit
              </h2>
              <p className="text-[11px] text-slate-500">
                Live reconciliation of member maintenance inflow versus society operating expenses.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/80 border border-slate-200/80 shadow-xs"
              data-testid="dashboard-net-balance-pill"
            >
              <span className="text-slate-500">Net Society Balance:</span>
              <span
                data-testid="dashboard-net-balance-value"
                className={`font-mono font-bold ${
                netCashflowInr >= 0 ? "text-emerald-700" : "text-rose-700"
              }`}>
                {netCashflowInr >= 0 ? "+" : ""}₹{netCashflowInr.toLocaleString("en-IN")}
              </span>
            </div>

            <Link
              to="/Society/Admin/reports"
              data-testid="financial-full-ledger-link"
              className="flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-blue-600 bg-white/80 hover:bg-white px-3 py-1 rounded-full border border-slate-200/80 shadow-xs transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Full Ledger</span>
            </Link>
          </div>
        </div>

        {/* Dual Bento Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Bento Card 1: Maintenance Invoicing & Collections */}
          <div
            className="bg-white border border-[#E2E8F0] shadow-card rounded-2xl p-6 flex flex-col justify-between space-y-6"
            data-testid="dashboard-maintenance-card"
          >
            <div className="space-y-5">
              {/* Card Top Title */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 font-heading">
                      Maintenance Billing & Recovery
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Monthly member invoices and collections
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    {collectionRate}% Collected
                  </span>
                </div>
              </div>

              {/* Maintenance Metrics Trio Bar */}
              <div className="grid grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-50/70 border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Total Billed
                  </span>
                  <p className="text-base font-extrabold text-slate-900 font-heading mt-0.5">
                    ₹{dashboardMetrics.total_billed_amount_inr.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {dashboardMetrics.total_invoices_count} Invoices
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                    Collected
                  </span>
                  <p className="text-base font-extrabold text-emerald-700 font-heading mt-0.5">
                    ₹{dashboardMetrics.total_collected_amount_inr.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[10px] text-emerald-600 font-medium">
                    {dashboardMetrics.paid_invoices_count} Paid Full
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-rose-600 uppercase tracking-wider">
                    Outstanding
                  </span>
                  <p className="text-base font-extrabold text-rose-700 font-heading mt-0.5">
                    ₹{dashboardMetrics.total_due_amount_inr.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[10px] text-rose-600 font-medium">
                    {dashboardMetrics.overdue_invoices_count} Overdue Flats
                  </p>
                </div>
              </div>

              {/* Overdue Flats List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">
                    Flats with Pending Maintenance Dues
                  </span>
                  <Link
                    to="/Society/Admin/billing"
                    data-testid="maintenance-view-all-link"
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    View All
                  </Link>
                </div>

                <div className="space-y-2" data-testid="maintenance-overdue-list">
                  {dashboardMetrics.top_overdue_invoices &&
                  dashboardMetrics.top_overdue_invoices.length > 0 ? (
                    dashboardMetrics.top_overdue_invoices.map((invItem) => (
                      <div
                        key={invItem.invoice_id}
                        data-testid={`overdue-invoice-row-${invItem.invoice_id}`}
                        className="flex items-center justify-between p-3 rounded-xl bg-white/60 hover:bg-white border border-slate-200/70 shadow-2xs hover:shadow-xs transition-all"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              Wing {invItem.wing_name} - Flat {invItem.flat_number}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                              {invItem.invoice_number}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {invItem.billing_period_label} • Due:{" "}
                            {invItem.due_date ? String(invItem.due_date) : "Immediate"}
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="text-sm font-extrabold text-rose-700 font-heading">
                            ₹{Number(invItem.outstanding_balance_inr || 0).toLocaleString("en-IN")}
                          </span>
                          <p className="text-[10px] font-semibold text-rose-600">
                            {invItem.payment_status}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div
                      className="p-4 text-center text-slate-400 text-xs"
                      data-testid="maintenance-overdue-empty"
                    >
                      All maintenance invoices are fully collected!
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                GST invoicing, automated penalties & receipt printing
              </span>
              <Link
                to="/Society/Admin/billing"
                data-testid="maintenance-billing-center-link"
                className="font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
              >
                <span>Billing Center</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Bento Card 2: Society Expenses & Accounts Payable */}
          <div
            className="bg-white border border-[#E2E8F0] shadow-card rounded-2xl p-6 flex flex-col justify-between space-y-6"
            data-testid="dashboard-expenses-card"
          >
            <div className="space-y-5">
              {/* Card Top Title */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
                    <Wallet className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 font-heading">
                      Expense Management & Payables
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Vendor vouchers, utilities, security & AMC
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs font-bold text-slate-900">
                    ₹{dashboardMetrics.total_expenses_amount_inr.toLocaleString("en-IN")}
                  </span>
                  <p className="text-[10px] text-slate-400">Total Spend</p>
                </div>
              </div>

              {/* Expense Metrics Trio Bar */}
              <div className="grid grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-50/70 border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Gross Spend
                  </span>
                  <p className="text-base font-extrabold text-slate-900 font-heading mt-0.5">
                    ₹{dashboardMetrics.total_expenses_amount_inr.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    {dashboardMetrics.total_expense_vouchers_count} Bills Recorded
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                    Disbursed
                  </span>
                  <p className="text-base font-extrabold text-emerald-700 font-heading mt-0.5">
                    ₹{dashboardMetrics.paid_expenses_amount_inr.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[10px] text-emerald-600 font-medium">
                    Bank / Cheque / UPI
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">
                    Pending
                  </span>
                  <p className="text-base font-extrabold text-amber-700 font-heading mt-0.5">
                    ₹{dashboardMetrics.pending_expenses_amount_inr.toLocaleString("en-IN")}
                  </p>
                  <p className="text-[10px] text-amber-600 font-medium">
                    Awaiting Approval
                  </p>
                </div>
              </div>

              {/* Top Expense Categories Breakdown */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">
                    Major Operating Expenditure Heads
                  </span>
                  <Link
                    to="/Society/Admin/accounts-payable"
                    data-testid="expenses-view-all-link"
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    View All
                  </Link>
                </div>

                <div className="space-y-2.5" data-testid="expenses-categories-list">
                  {dashboardMetrics.top_expense_categories &&
                  dashboardMetrics.top_expense_categories.length > 0 ? (
                    dashboardMetrics.top_expense_categories.map((expCategory, index) => {
                      const totalExpenses = dashboardMetrics.total_expenses_amount_inr || 1;
                      const percentage = Math.round(
                        (Number(expCategory.head_total_inr) / totalExpenses) * 100
                      );
                      return (
                        <div key={index} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800">
                              {expCategory.head_name}
                            </span>
                            <span className="font-mono font-bold text-slate-900">
                              ₹{Number(expCategory.head_total_inr).toLocaleString("en-IN")}{" "}
                              <span className="text-slate-400 font-normal">({percentage}%)</span>
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-indigo-600 h-1.5 rounded-full transition-all duration-500"
                              style={{ width: `${Math.min(percentage, 100)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div
                      className="p-4 text-center text-slate-400 text-xs"
                      data-testid="expenses-categories-empty"
                    >
                      No expense vouchers recorded yet.
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                TDS deductions, GST vendor input & cash book
              </span>
              <Link
                to="/Society/Admin/accounts-payable"
                data-testid="expenses-vouchers-link"
                className="font-bold text-indigo-700 hover:text-indigo-800 flex items-center gap-1"
              >
                <span>Expense Vouchers</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 4. REAL-TIME CAMPUS ACTIVITY, GATES & CIRCULARS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
        {/* Left Column (2 Cols): Live Gate Feed & Helpdesk */}
        <div className="lg:col-span-2 space-y-6">
          {/* Action Center: Pending Approval Banner if any */}
          {dashboardMetrics.pending_approvals_count > 0 && (
            <div
              className="backdrop-blur-md bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/5 border border-amber-300/80 rounded-2xl p-4 shadow-xs flex items-start justify-between gap-4"
              data-testid="dashboard-pending-approvals-banner"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-amber-950 font-heading">
                    {dashboardMetrics.pending_approvals_count} Resident Registration Requests Awaiting Verification
                  </h3>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Residents have submitted Aadhaar cards, Flat Index copies, or Rent Agreements from the mobile app for your review.
                  </p>
                </div>
              </div>
              <Link
                to="/Society/Admin/residents?tab=MOBILE_APP_APPROVAL"
                data-testid="pending-approvals-review-link"
                className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-xs transition-all hover:scale-[1.02]"
              >
                Review Documents
              </Link>
            </div>
          )}

          {/* Real-time Campus Visitor & Gate Activity Feed */}
          <div
            className="bg-white border border-[#E2E8F0] shadow-card rounded-2xl p-6 space-y-4"
            data-testid="dashboard-visitor-feed-card"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-purple-500/20">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-heading">
                    Live Campus Gate & Visitor Activity
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Real-time ingress and egress logs across society security gates
                  </p>
                </div>
              </div>
              <Link
                to="/Society/Admin/visitor-logs"
                data-testid="visitor-feed-full-register-link"
                className="text-xs font-semibold text-purple-700 hover:text-purple-800 flex items-center gap-1 hover:underline"
              >
                <span>Full Gate Register</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-2.5" data-testid="visitor-feed-list">
              {metricsError ? (
                <div
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium"
                  data-testid="dashboard-metrics-error-alert"
                >
                  {metricsError}
                </div>
              ) : isLoadingMetrics ? (
                <div
                  className="py-6 text-center text-xs text-slate-400"
                  data-testid="dashboard-metrics-loading"
                >
                  Loading live gate activity...
                </div>
              ) : dashboardMetrics.recent_visitors && dashboardMetrics.recent_visitors.length > 0 ? (
                dashboardMetrics.recent_visitors.map((visitorItem) => {
                  const isCurrentlyInside =
                    !visitorItem.exit_timestamp &&
                    (visitorItem.approval_status === "APPROVED" ||
                      visitorItem.approval_status === "PASSCODE_VERIFIED");
                  return (
                    <div
                      key={visitorItem.visit_log_id}
                      data-testid={`visitor-feed-row-${visitorItem.visit_log_id}`}
                      className="p-3.5 rounded-2xl bg-white/60 hover:bg-white border border-slate-200/70 shadow-2xs hover:shadow-xs transition-all flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border ${
                            isCurrentlyInside
                              ? "bg-purple-50 text-purple-700 border-purple-200/60"
                              : "bg-slate-100 text-slate-600 border-slate-200/60"
                          }`}
                        >
                          {visitorItem.visitor_category === "DELIVERY" ? (
                            <Briefcase className="w-4 h-4 text-amber-600" />
                          ) : visitorItem.visitor_category === "SERVICE" ? (
                            <UserCheck className="w-4 h-4 text-indigo-600" />
                          ) : (
                            <Users className="w-4 h-4 text-purple-600" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900">
                              {visitorItem.visitor_full_name}
                            </span>
                            {visitorItem.company_brand_name && (
                              <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                                {visitorItem.company_brand_name}
                              </span>
                            )}
                            {visitorItem.vehicle_registration_number && (
                              <span className="text-[10px] font-mono text-slate-500 bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded">
                                {visitorItem.vehicle_registration_number}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Visiting Flat{" "}
                            <span className="font-semibold text-slate-800">
                              {visitorItem.wing_name ? `Wing ${visitorItem.wing_name} - ` : ""}
                              {visitorItem.flat_number || "Campus"}
                            </span>{" "}
                            • Ph: {visitorItem.visitor_phone_number}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        {isCurrentlyInside ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-full border border-purple-200/70 shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />
                            Inside Campus
                          </span>
                        ) : visitorItem.exit_timestamp ? (
                          <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                            Exited
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200/70">
                            {visitorItem.approval_status === "LEAVE_AT_GATE"
                              ? "Leave at Gate"
                              : visitorItem.approval_status === "DENIED"
                                ? "Denied"
                                : "Pending"}
                          </span>
                        )}
                        <p className="text-[10px] text-slate-400 mt-1">
                          {visitorItem.entry_timestamp
                            ? new Date(visitorItem.entry_timestamp).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : ""}
                        </p>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div
                  className="p-8 text-center text-slate-400 text-xs"
                  data-testid="visitor-feed-empty"
                >
                  No visitor check-ins recorded today.
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Tablet PIN gate app integration & delivery vehicle logs
              </span>
              <Link
                to="/Society/Admin/visitor-logs"
                data-testid="visitor-feed-tablet-logs-link"
                className="font-bold text-purple-700 hover:text-purple-800 flex items-center gap-1"
              >
                <span>Live Guard Tablet Logs</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Active Helpdesk & Complaints Priority Queue */}
          <div
            className="bg-white border border-[#E2E8F0] shadow-card rounded-2xl p-6 space-y-4"
            data-testid="dashboard-helpdesk-card"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white flex items-center justify-center shadow-md shadow-rose-500/20">
                  <LifeBuoy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-heading">
                    High Priority Helpdesk & Maintenance Tickets
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Complaints requiring technician dispatch and SLA resolution
                  </p>
                </div>
              </div>
              <Link
                to="/Society/Admin/helpdesk"
                data-testid="helpdesk-portal-link"
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1 hover:underline"
              >
                <span>Helpdesk Portal</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-2.5" data-testid="helpdesk-tickets-list">
              {dashboardMetrics.recent_tickets && dashboardMetrics.recent_tickets.length > 0 ? (
                dashboardMetrics.recent_tickets.map((ticketItem) => {
                  const isCritical = ticketItem.priority === "CRITICAL";
                  const isHigh = ticketItem.priority === "HIGH";
                  return (
                    <div
                      key={ticketItem.ticket_id}
                      data-testid={`helpdesk-ticket-row-${ticketItem.ticket_id}`}
                      className="p-3.5 rounded-2xl bg-white/60 hover:bg-white border border-slate-200/70 shadow-2xs hover:shadow-xs transition-all flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                            {ticketItem.ticket_number}
                          </span>
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                              isCritical
                                ? "bg-rose-100 text-rose-800 border border-rose-200"
                                : isHigh
                                ? "bg-orange-100 text-orange-800"
                                : "bg-blue-100 text-blue-800"
                            }`}
                          >
                            {ticketItem.priority}
                          </span>
                          <span className="text-xs font-bold text-slate-900">
                            {ticketItem.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {ticketItem.wing_name} - Flat {ticketItem.flat_number} • Status:{" "}
                          <span className="font-semibold text-slate-700">
                            {ticketItem.status}
                          </span>
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <Link
                          to="/Society/Admin/helpdesk"
                          data-testid={`helpdesk-ticket-manage-link-${ticketItem.ticket_id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-blue-600 bg-white hover:bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl shadow-2xs transition-all"
                        >
                          <span>Manage</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div
                  className="p-8 text-center text-slate-400 text-xs"
                  data-testid="helpdesk-tickets-empty"
                >
                  No active complaints found. Society operations running smoothly!
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Staff dispatch, photo attachments & resident resolution ratings
              </span>
              <Link
                to="/Society/Admin/helpdesk"
                data-testid="helpdesk-resolution-center-link"
                className="font-bold text-rose-700 hover:text-rose-800 flex items-center gap-1"
              >
                <span>Helpdesk Resolution Center</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Operations Hub & Circulars */}
        <div className="space-y-6">
          {/* Quick Operations Navigation Hub */}
          <div
            className="bg-white border border-[#E2E8F0] shadow-card rounded-2xl p-6 space-y-4"
            data-testid="dashboard-management-hub-card"
          >
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Society Management Hub
            </h3>

            <div className="space-y-2">
              <Link
                to="/Society/Admin/residents?tab=WINGS_AND_FLATS"
                data-testid="hub-link-wings-flats"
                className="flex items-center justify-between p-3.5 rounded-2xl hover:bg-white/90 border border-slate-100 hover:border-blue-200 transition-all group shadow-2xs hover:shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform border border-blue-100">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                      Wings & Flats Stack
                    </h4>
                    <p className="text-[10px] text-slate-500">
                      Floor elevation & apartment occupancy
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-colors" />
              </Link>

              <Link
                to="/Society/Admin/staff"
                data-testid="hub-link-daily-staff"
                className="flex items-center justify-between p-3.5 rounded-2xl hover:bg-white/90 border border-slate-100 hover:border-teal-200 transition-all group shadow-2xs hover:shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center group-hover:scale-105 transition-transform border border-teal-100">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 group-hover:text-teal-700 transition-colors">
                      Daily Staff & Helpers
                    </h4>
                    <p className="text-[10px] text-slate-500">
                      Maids, drivers, cooks & attendance
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-teal-600 transition-colors" />
              </Link>

              <Link
                to="/Society/Admin/gates"
                data-testid="hub-link-security-gates"
                className="flex items-center justify-between p-3.5 rounded-2xl hover:bg-white/90 border border-slate-100 hover:border-purple-200 transition-all group shadow-2xs hover:shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform border border-purple-100">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 group-hover:text-purple-700 transition-colors">
                      Security Gates & Guards
                    </h4>
                    <p className="text-[10px] text-slate-500">
                      Main gates, guard PINs & tablets
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-purple-600 transition-colors" />
              </Link>

              <Link
                to="/Society/Admin/reports"
                data-testid="hub-link-financial-reports"
                className="flex items-center justify-between p-3.5 rounded-2xl hover:bg-white/90 border border-slate-100 hover:border-emerald-200 transition-all group shadow-2xs hover:shadow-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:scale-105 transition-transform border border-emerald-100">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                      Financial Reports
                    </h4>
                    <p className="text-[10px] text-slate-500">
                      Ledger statement, audit & cash book
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 transition-colors" />
              </Link>
            </div>
          </div>

          {/* Active Broadcast Circulars / Notices */}
          <div
            className="bg-white border border-[#E2E8F0] shadow-card rounded-2xl p-6 space-y-4"
            data-testid="dashboard-active-circulars-card"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center border border-cyan-100">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 font-heading">
                    Active Circulars
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Broadcasted to resident mobile apps
                  </p>
                </div>
              </div>
              <Link
                to="/Society/Admin/notices"
                data-testid="circulars-notices-link"
                className="text-xs font-semibold text-cyan-700 hover:underline"
              >
                Notices →
              </Link>
            </div>

            <div className="space-y-2.5" data-testid="circulars-list">
              {dashboardMetrics.recent_notices && dashboardMetrics.recent_notices.length > 0 ? (
                dashboardMetrics.recent_notices.map((noticeItem) => (
                  <div
                    key={noticeItem.notice_id}
                    data-testid={`circular-row-${noticeItem.notice_id}`}
                    className="p-3.5 rounded-2xl bg-white/60 border border-slate-100 space-y-1 hover:bg-white transition-all shadow-2xs hover:shadow-xs"
                  >
                    <h4 className="text-xs font-bold text-slate-900 line-clamp-1">
                      {noticeItem.notice_title}
                    </h4>
                    <p className="text-[11px] text-slate-600 line-clamp-2">
                      {noticeItem.notice_body_content}
                    </p>
                  </div>
                ))
              ) : (
                <div
                  className="text-center py-4 text-slate-400 text-xs"
                  data-testid="circulars-empty"
                >
                  No active notices broadcasted.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}