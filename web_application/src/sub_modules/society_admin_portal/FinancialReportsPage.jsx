import React, { useState, useEffect } from "react";
import {
  FileText,
  Clock,
  ArrowDownLeft,
  Receipt,
  Download,
  Calendar,
  Filter,
  Search,
  AlertCircle,
  CheckCircle2,
  PieChart,
  TrendingUp,
  CreditCard,
  Building,
  User,
  ShieldCheck,
  ChevronRight,
  ExternalLink,
  BadgeIndianRupee,
} from "lucide-react";

export function FinancialReportsPage() {
  const [activeReportTab, setActiveReportTab] = useState("DEFAULTERS"); // DEFAULTERS | COLLECTIONS | GST | AD_REVENUE

  // Date filters
  const today = new Date().toISOString().split("T")[0];
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0];
  const [startDate, setStartDate] = useState(firstDayOfMonth);
  const [endDate, setEndDate] = useState(today);
  const [asOfDate, setAsOfDate] = useState(today);
  const [groupBy, setGroupBy] = useState("DAILY"); // DAILY | MONTHLY

  // Report datasets
  const [defaultersData, setDefaultersData] = useState(null);
  const [collectionData, setCollectionData] = useState(null);
  const [gstData, setGstData] = useState(null);
  const [adRevenueData, setAdRevenueData] = useState(null);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [searchFilter, setSearchFilter] = useState("");

  const token = localStorage.getItem("smart_nivas_auth_token");
  const headers = { Authorization: `Bearer ${token}` };

  // Fetch report data
  const loadActiveReport = async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      if (activeReportTab === "DEFAULTERS") {
        const res = await fetch(`/api/admin/billing/reports/defaulters-aging?as_of_date=${asOfDate}`, { headers });
        const json = await res.json();
        if (json.success) setDefaultersData(json.data);
        else setErrorMessage(json.message);
      } else if (activeReportTab === "COLLECTIONS") {
        const res = await fetch(`/api/admin/billing/reports/collections?start_date=${startDate}&end_date=${endDate}&group_by=${groupBy}`, { headers });
        const json = await res.json();
        if (json.success) setCollectionData(json.data);
        else setErrorMessage(json.message);
      } else if (activeReportTab === "GST") {
        const res = await fetch(`/api/admin/billing/reports/tax-gst-output?start_date=${startDate}&end_date=${endDate}`, { headers });
        const json = await res.json();
        if (json.success) setGstData(json.data);
        else setErrorMessage(json.message);
      } else if (activeReportTab === "AD_REVENUE") {
        const adReportResponse = await fetch(`/api/admin/ads/reports/revenue?start_date=${startDate}&end_date=${endDate}`, { headers });
        const adReportJson = await adReportResponse.json();
        if (adReportJson.success) setAdRevenueData(adReportJson.data);
        else setErrorMessage(adReportJson.message);
      }
    } catch (err) {
      setErrorMessage("Network error fetching report data.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadActiveReport();
  }, [activeReportTab, asOfDate, startDate, endDate, groupBy]);

  // CSV Exporter Helper
  const exportToCSV = (filename, rows) => {
    if (!rows || !rows.length) return;
    const separator = ",";
    const keys = Object.keys(rows[0]);
    const csvContent =
      keys.join(separator) +
      "\n" +
      rows
        .map((row) =>
          keys
            .map((k) => {
              let cell = row[k] === null || row[k] === undefined ? "" : row[k];
              cell = cell instanceof Date ? cell.toLocaleString() : cell.toString().replace(/"/g, '""');
              if (cell.search(/("|,|\n)/g) >= 0) cell = `"${cell}"`;
              return cell;
            })
            .join(separator)
        )
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `${filename}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 antialiased pb-10 font-sans">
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
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] font-heading">
              Financial &amp; Statutory Reports
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Defaulters aging analysis (30/60/90+ days), collection register by payment mode &amp; GST output filing statement
            </p>
          </div>
        </div>
      </div>

      {/* Single-Line Report Switcher Tabs + Export Action */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-2 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: "DEFAULTERS", label: "Defaulters & Aging", icon: Clock },
            { id: "COLLECTIONS", label: "Collection Register", icon: ArrowDownLeft },
            { id: "GST", label: "GST Output Statement", icon: Receipt },
            { id: "AD_REVENUE", label: "Ad Revenue", icon: BadgeIndianRupee },
          ].map((tabItem) => {
            const IconComponent = tabItem.icon;
            const isActive = activeReportTab === tabItem.id;
            return (
              <button
                data-testid={`report-tab-${tabItem.id.toLowerCase()}`}
                key={tabItem.id}
                type="button"
                onClick={() => setActiveReportTab(tabItem.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  isActive
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100"
                }`}
              >
                <IconComponent className="w-3.5 h-3.5" />
                <span>{tabItem.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-end shrink-0">
          {activeReportTab === "DEFAULTERS" && defaultersData?.defaulters?.length > 0 && (
            <button
              data-testid="report-export-csv"
              type="button"
              onClick={() => exportToCSV("defaulters_aging_report", defaultersData.defaulters)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>Download Aging CSV</span>
            </button>
          )}

          {activeReportTab === "COLLECTIONS" && collectionData?.receipts?.length > 0 && (
            <button
              data-testid="report-export-csv"
              type="button"
              onClick={() => exportToCSV("collection_receipts_report", collectionData.receipts)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Download Receipts CSV</span>
            </button>
          )}

          {activeReportTab === "GST" && gstData?.invoice_register?.length > 0 && (
            <button
              data-testid="report-export-csv"
              type="button"
              onClick={() => exportToCSV("gst_output_register", gstData.invoice_register)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600" />
              <span>Download GSTR-1 Register CSV</span>
            </button>
          )}

          {activeReportTab === "AD_REVENUE" && adRevenueData?.rows?.length > 0 && (
            <button
              data-testid="report-export-csv"
              type="button"
              onClick={() => exportToCSV("society_ad_revenue_report", adRevenueData.rows)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Download Ad Revenue CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Single-Line Date Filter & Search Bar */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-[#E2E8F0] shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        {activeReportTab === "DEFAULTERS" ? (
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[#64748B] flex items-center gap-1.5 whitespace-nowrap">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              Aging As of Date:
            </span>
            <input
              data-testid="report-as-of-date"
              type="date"
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
              className="px-3 py-1.5 text-xs font-mono bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        ) : (
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-xs font-semibold text-[#64748B] flex items-center gap-1.5 whitespace-nowrap">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              Period:
            </span>
            <div className="flex items-center gap-2">
              <input
                data-testid="report-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
              <span className="text-xs text-[#94A3B8]">to</span>
              <input
                data-testid="report-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-1.5 text-xs font-mono bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {activeReportTab === "COLLECTIONS" && (
              <div className="flex items-center gap-1">
                <button
                  data-testid="report-groupby-daily"
                  type="button"
                  onClick={() => setGroupBy("DAILY")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    groupBy === "DAILY"
                      ? "bg-blue-600 text-white"
                      : "bg-[#F8FAFC] text-[#64748B] hover:bg-slate-100 border border-[#E2E8F0]"
                  }`}
                >
                  Daily
                </button>
                <button
                  data-testid="report-groupby-monthly"
                  type="button"
                  onClick={() => setGroupBy("MONTHLY")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    groupBy === "MONTHLY"
                      ? "bg-blue-600 text-white"
                      : "bg-[#F8FAFC] text-[#64748B] hover:bg-slate-100 border border-[#E2E8F0]"
                  }`}
                >
                  Monthly
                </button>
              </div>
            )}
          </div>
        )}

        {/* Search Input for filtering table rows */}
        <div className="relative w-full lg:w-64 shrink-0">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
          <input
            data-testid="report-search-input"
            type="text"
            placeholder="Search within report..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </div>

      {/* Error alert */}
      {errorMessage && (
        <div
          data-testid="report-error-banner"
          className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* =========================================================================
          REPORT TAB 1: DEFAULTERS & AGING REPORT (30 / 60 / 90+ DAYS)
         ========================================================================= */}
      {activeReportTab === "DEFAULTERS" && (
        <div className="space-y-6">
          {/* 4 Aging Buckets Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div data-testid="defaulters-bucket-0-30" className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                Current (0 - 30 Days)
              </span>
              <p className="text-xl font-extrabold text-slate-900 font-heading mt-1">
                ₹{(defaultersData?.summary_buckets?.bucket_0_to_30_inr || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-400">Recently past due</span>
            </div>

            <div data-testid="defaulters-bucket-31-60" className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600">
                31 - 60 Days Overdue
              </span>
              <p className="text-xl font-extrabold text-slate-900 font-heading mt-1">
                ₹{(defaultersData?.summary_buckets?.bucket_31_to_60_inr || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-400">Second reminder issued</span>
            </div>

            <div data-testid="defaulters-bucket-61-90" className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                61 - 90 Days Overdue
              </span>
              <p className="text-xl font-extrabold text-slate-900 font-heading mt-1">
                ₹{(defaultersData?.summary_buckets?.bucket_61_to_90_inr || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-400">Escalated to committee</span>
            </div>

            <div data-testid="defaulters-bucket-90-plus" className="p-4 bg-rose-50/60 border border-rose-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                90+ Days Critical
              </span>
              <p className="text-xl font-extrabold text-rose-700 font-heading mt-1">
                ₹{(defaultersData?.summary_buckets?.bucket_90_plus_inr || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-rose-600 font-semibold">Legal Notice Eligible</span>
            </div>
          </div>

          {/* Aging Breakdown Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 font-heading">
                  Defaulters Aging Breakdown by Resident Flat
                </h3>
                <p className="text-xs text-slate-400">
                  {defaultersData?.defaulter_units_count || 0} flat accounts with pending dues as of {asOfDate}.
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500">Total Arrears: </span>
                <span data-testid="defaulters-total-arrears" className="text-sm font-bold font-mono text-rose-600">
                  ₹{(defaultersData?.summary_buckets?.grand_total_overdue_inr || 0).toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table data-testid="defaulters-table" className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Flat Unit</th>
                    <th className="py-3 px-4">Resident</th>
                    <th className="py-3 px-4 text-center">Overdue Days</th>
                    <th className="py-3 px-4 text-right">0 - 30 Days (₹)</th>
                    <th className="py-3 px-4 text-right">31 - 60 Days (₹)</th>
                    <th className="py-3 px-4 text-right">61 - 90 Days (₹)</th>
                    <th className="py-3 px-4 text-right">90+ Days (₹)</th>
                    <th className="py-3 px-4 text-right font-bold text-slate-900">Total Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan="8" className="py-12 text-center text-slate-400">
                        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Analyzing aging buckets...
                      </td>
                    </tr>
                  ) : defaultersData?.defaulters?.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-12 text-center text-slate-400">
                        <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                        <span className="font-semibold text-slate-700">Excellent! Zero Defaulters.</span>
                        <p className="text-xs text-slate-400">All registered flats have cleared their dues on time.</p>
                      </td>
                    </tr>
                  ) : (
                    defaultersData?.defaulters
                      ?.filter(
                        (d) =>
                          d.flat_number.toLowerCase().includes(searchFilter.toLowerCase()) ||
                          d.wing_name.toLowerCase().includes(searchFilter.toLowerCase()) ||
                          (d.resident_name || "").toLowerCase().includes(searchFilter.toLowerCase())
                      )
                      .map((d) => (
                        <tr key={d.flat_id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-bold text-slate-900">
                            {d.wing_name}-{d.flat_number}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800">{d.resident_name || "Vacant"}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{d.resident_phone || d.occupancy_status}</div>
                          </td>
                          <td className="py-3 px-4 text-center font-mono">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                d.max_days_overdue > 90
                                  ? "bg-rose-100 text-rose-800"
                                  : d.max_days_overdue > 60
                                  ? "bg-orange-100 text-orange-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {d.max_days_overdue} days
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-600">
                            {parseFloat(d.bucket_0_to_30_inr) > 0 ? `₹${parseFloat(d.bucket_0_to_30_inr).toLocaleString("en-IN")}` : "—"}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-600">
                            {parseFloat(d.bucket_31_to_60_inr) > 0 ? `₹${parseFloat(d.bucket_31_to_60_inr).toLocaleString("en-IN")}` : "—"}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-600">
                            {parseFloat(d.bucket_61_to_90_inr) > 0 ? `₹${parseFloat(d.bucket_61_to_90_inr).toLocaleString("en-IN")}` : "—"}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-rose-600">
                            {parseFloat(d.bucket_90_plus_inr) > 0 ? `₹${parseFloat(d.bucket_90_plus_inr).toLocaleString("en-IN")}` : "—"}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-extrabold text-slate-900 text-sm">
                            ₹{parseFloat(d.total_overdue_balance_inr).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          REPORT TAB 2: COLLECTION REPORT (BY PAYMENT MODE: UPI, CASH, CHEQUE, NEFT)
         ========================================================================= */}
      {activeReportTab === "COLLECTIONS" && (
        <div className="space-y-6">
          {/* Summary Split by Payment Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div data-testid="collections-total" className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Gross Collections
              </span>
              <p className="text-xl font-extrabold text-slate-900 font-heading mt-1">
                ₹{(collectionData?.summary?.total_collected_inr || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-500">
                {collectionData?.summary?.total_transactions_count || 0} Total Receipts
              </span>
            </div>

            <div data-testid="collections-upi" className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                UPI / Dynamic QR
              </span>
              <p className="text-xl font-extrabold text-blue-600 font-heading mt-1">
                ₹{(collectionData?.summary?.total_upi_inr || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-400">Instant settlements</span>
            </div>

            <div data-testid="collections-cheque" className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-purple-600">
                Bank Cheques
              </span>
              <p className="text-xl font-extrabold text-purple-600 font-heading mt-1">
                ₹{(collectionData?.summary?.total_cheque_inr || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-400">Physical bank deposits</span>
            </div>

            <div data-testid="collections-neft" className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                NEFT / RTGS / IMPS
              </span>
              <p className="text-xl font-extrabold text-indigo-600 font-heading mt-1">
                ₹{(collectionData?.summary?.total_neft_inr || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-400">Direct wire transfers</span>
            </div>

            <div data-testid="collections-cash" className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                Cash Deposits
              </span>
              <p className="text-xl font-extrabold text-emerald-600 font-heading mt-1">
                ₹{(collectionData?.summary?.total_cash_inr || 0).toLocaleString("en-IN")}
              </p>
              <span className="text-[11px] text-slate-400">Office desk cash</span>
            </div>
          </div>

          {/* Receipts Journal Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 font-heading">
                  Itemized Payment Collection Journal
                </h3>
                <p className="text-xs text-slate-400">
                  Transactions received between {startDate} and {endDate}.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table data-testid="collections-table" className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Receipt #</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Flat Unit</th>
                    <th className="py-3 px-4">Payer Resident</th>
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4">Reference / Cheque Details</th>
                    <th className="py-3 px-4 text-right font-bold text-slate-900">Amount Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-400">
                        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Loading collection receipts...
                      </td>
                    </tr>
                  ) : collectionData?.receipts?.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-12 text-center text-slate-400">
                        No payments received during this selected timeframe.
                      </td>
                    </tr>
                  ) : (
                    collectionData?.receipts
                      ?.filter(
                        (r) =>
                          r.receipt_number.toLowerCase().includes(searchFilter.toLowerCase()) ||
                          r.flat_number.toLowerCase().includes(searchFilter.toLowerCase()) ||
                          (r.resident_name || "").toLowerCase().includes(searchFilter.toLowerCase()) ||
                          (r.transaction_reference || "").toLowerCase().includes(searchFilter.toLowerCase()) ||
                          (r.cheque_number || "").toLowerCase().includes(searchFilter.toLowerCase())
                      )
                      .map((r) => (
                        <tr key={r.payment_id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono font-bold text-blue-600">
                            {r.receipt_number}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {r.payment_date}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">
                            {r.wing_name}-{r.flat_number}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-800">
                            {r.resident_name || "N/A"}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                r.payment_mode === "UPI"
                                  ? "bg-blue-50 text-blue-700 border border-blue-200"
                                  : r.payment_mode === "CHEQUE"
                                  ? "bg-purple-50 text-purple-700 border border-purple-200"
                                  : r.payment_mode === "CASH"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                              }`}
                            >
                              {r.payment_mode}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-500">
                            {r.cheque_number ? `Cheque #${r.cheque_number} (${r.bank_name || "Bank"})` : r.transaction_reference || "—"}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-extrabold text-emerald-600 text-sm">
                            ₹{parseFloat(r.amount_paid_inr).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          REPORT TAB 3: TAX / GST OUTPUT STATEMENT (CA FILING READY)
         ========================================================================= */}
      {activeReportTab === "GST" && (
        <div className="space-y-6">
          {/* Statutory GST Filing Summary Card */}
          <div className="p-6 bg-white border border-slate-200 rounded-2xl shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-4 gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 font-heading flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-indigo-600" />
                  Statutory GST Output Filing Statement
                </h3>
                <p className="text-xs text-slate-500">
                  Legal compliance under Indian GST Act for Cooperative Housing Societies / RWAs.
                </p>
              </div>
              <div data-testid="gst-society-gstin" className="bg-slate-50 px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-mono">
                <span className="text-slate-400">Society GSTIN: </span>
                <strong className="text-slate-800">{gstData?.society?.gstin || "NOT CONFIGURED"}</strong>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
              <div data-testid="gst-gross-billed" className="p-3 bg-slate-50 rounded-xl">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Gross Billed</span>
                <p className="text-base font-extrabold text-slate-900 font-heading mt-0.5">
                  ₹{(gstData?.summary?.total_gross_invoiced_inr || 0).toLocaleString("en-IN")}
                </p>
              </div>

              <div data-testid="gst-exempt" className="p-3 bg-emerald-50/60 rounded-xl">
                <span className="text-[10px] font-bold text-emerald-700 uppercase">Exempt Under ₹7.5k</span>
                <p className="text-base font-extrabold text-emerald-700 font-heading mt-0.5">
                  ₹{(gstData?.summary?.total_exempt_inr || 0).toLocaleString("en-IN")}
                </p>
              </div>

              <div data-testid="gst-taxable" className="p-3 bg-blue-50/60 rounded-xl">
                <span className="text-[10px] font-bold text-blue-700 uppercase">Taxable Value</span>
                <p className="text-base font-extrabold text-blue-700 font-heading mt-0.5">
                  ₹{(gstData?.summary?.total_taxable_inr || 0).toLocaleString("en-IN")}
                </p>
              </div>

              <div data-testid="gst-cgst" className="p-3 bg-indigo-50/60 rounded-xl">
                <span className="text-[10px] font-bold text-indigo-700 uppercase">CGST (9%)</span>
                <p className="text-base font-extrabold text-indigo-700 font-heading mt-0.5">
                  ₹{(gstData?.summary?.total_cgst_inr || 0).toLocaleString("en-IN")}
                </p>
              </div>

              <div data-testid="gst-sgst" className="p-3 bg-indigo-50/60 rounded-xl">
                <span className="text-[10px] font-bold text-indigo-700 uppercase">SGST (9%)</span>
                <p className="text-base font-extrabold text-indigo-700 font-heading mt-0.5">
                  ₹{(gstData?.summary?.total_sgst_inr || 0).toLocaleString("en-IN")}
                </p>
              </div>

              <div data-testid="gst-total-output" className="p-3 bg-indigo-100/70 rounded-xl">
                <span className="text-[10px] font-bold text-indigo-800 uppercase">Total GST Output</span>
                <p className="text-base font-extrabold text-indigo-900 font-heading mt-0.5">
                  ₹{(gstData?.summary?.total_gst_inr || 0).toLocaleString("en-IN")}
                </p>
              </div>
            </div>
          </div>

          {/* GSTR-1 Outward Supply Invoice Register */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 font-heading">
                  GSTR-1 Outward Maintenance Supplies Register
                </h3>
                <p className="text-xs text-slate-400">
                  Itemized invoice-by-invoice tax schedule for submission to Chartered Accountant.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table data-testid="gst-table" className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Issue Date</th>
                    <th className="py-3 px-4">Flat Unit</th>
                    <th className="py-3 px-4 text-right">Taxable Val (₹)</th>
                    <th className="py-3 px-4 text-center">Rate</th>
                    <th className="py-3 px-4 text-right">CGST (₹)</th>
                    <th className="py-3 px-4 text-right">SGST (₹)</th>
                    <th className="py-3 px-4 text-right">Total GST (₹)</th>
                    <th className="py-3 px-4 text-right font-bold text-slate-900">Total Invoice (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan="9" className="py-12 text-center text-slate-400">
                        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Generating GSTR-1 register...
                      </td>
                    </tr>
                  ) : gstData?.invoice_register?.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="py-12 text-center text-slate-400">
                        No invoices found for the selected period.
                      </td>
                    </tr>
                  ) : (
                    gstData?.invoice_register
                      ?.filter(
                        (i) =>
                          i.invoice_number.toLowerCase().includes(searchFilter.toLowerCase()) ||
                          i.flat_number.toLowerCase().includes(searchFilter.toLowerCase()) ||
                          i.wing_name.toLowerCase().includes(searchFilter.toLowerCase()) ||
                          (i.resident_name || "").toLowerCase().includes(searchFilter.toLowerCase())
                      )
                      .map((i) => (
                        <tr key={i.invoice_id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono font-bold text-blue-600">
                            {i.invoice_number}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {i.issue_date}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">
                            {i.wing_name}-{i.flat_number}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-700">
                            ₹{parseFloat(i.taxable_amount_inr).toLocaleString("en-IN")}
                          </td>
                          <td className="py-3 px-4 text-center font-mono">
                            {parseFloat(i.gst_rate_percent) > 0 ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">
                                {i.gst_rate_percent}%
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                                Exempt
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-600">
                            {parseFloat(i.cgst_inr) > 0 ? `₹${i.cgst_inr}` : "—"}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-600">
                            {parseFloat(i.sgst_inr) > 0 ? `₹${i.sgst_inr}` : "—"}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-indigo-600">
                            {parseFloat(i.gst_amount_inr) > 0 ? `₹${i.gst_amount_inr}` : "₹0.00"}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-extrabold text-slate-900 text-sm">
                            ₹{parseFloat(i.total_invoice_amount_inr).toLocaleString("en-IN")}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: ADVERTISEMENT REVENUE REPORT                                   */}
      {/* ===================================================================== */}
      {activeReportTab === "AD_REVENUE" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div data-testid="ad-rev-total" className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Total Ad Earnings
              </span>
              <p className="text-xl font-bold text-[#0F172A] font-heading mt-1">
                ₹{Number(adRevenueData?.summary?.total_earning_inr || 0).toLocaleString("en-IN")}
              </p>
            </div>
            <div data-testid="ad-rev-received" className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Received Amount
              </span>
              <p className="text-xl font-bold text-emerald-700 font-heading mt-1">
                ₹{Number(adRevenueData?.summary?.received_earning_inr || 0).toLocaleString("en-IN")}
              </p>
            </div>
            <div data-testid="ad-rev-pending" className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Pending / Partial
              </span>
              <p className="text-xl font-bold text-amber-700 font-heading mt-1">
                ₹{Number(adRevenueData?.summary?.pending_earning_inr || 0).toLocaleString("en-IN")}
              </p>
            </div>
            <div data-testid="ad-rev-count" className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-card">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Campaigns in Period
              </span>
              <p className="text-xl font-bold text-[#2563EB] font-heading mt-1">
                {adRevenueData?.summary?.total_ads_count || 0}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table data-testid="ad-rev-table" className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F9FB] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    <th className="py-3 px-4">Sponsor / Advertiser</th>
                    <th className="py-3 px-4">Campaign Title</th>
                    <th className="py-3 px-4">Schedule</th>
                    <th className="py-3 px-4">Payment Status</th>
                    <th className="py-3 px-4">Reference / Date</th>
                    <th className="py-3 px-4 text-right">Received (₹)</th>
                    <th className="py-3 px-4 text-right">Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-xs">
                  {isLoading ? (
                    <tr>
                      <td colSpan="7" className="py-10 text-center text-[#64748B]">
                        Loading ad revenue report...
                      </td>
                    </tr>
                  ) : !adRevenueData?.rows?.length ? (
                    <tr>
                      <td colSpan="7" className="py-10 text-center text-[#64748B]">
                        No advertisements found in this date range.
                      </td>
                    </tr>
                  ) : (
                    adRevenueData.rows
                      .filter((adRow) => {
                        const normalizedFilter = searchFilter.trim().toLowerCase();
                        if (!normalizedFilter) return true;
                        return (
                          (adRow.advertiser_name || "").toLowerCase().includes(normalizedFilter) ||
                          (adRow.ad_title || "").toLowerCase().includes(normalizedFilter)
                        );
                      })
                      .map((adRow) => {
                        const resolvedReceivedInr =
                          adRow.payment_status === "RECEIVED"
                            ? Number(adRow.earning_amount_inr || 0)
                            : adRow.payment_status === "PARTIAL"
                            ? Number(adRow.received_amount_inr || 0)
                            : 0;
                        return (
                          <tr key={adRow.ad_id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-semibold text-[#0F172A]">
                              <div>{adRow.advertiser_name}</div>
                              {adRow.contact_email && (
                                <div className="text-[11px] font-normal text-[#64748B]">
                                  {adRow.contact_email}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-[#334155]">{adRow.ad_title}</td>
                            <td className="py-3 px-4 font-mono text-[#64748B]">
                              {adRow.start_date} → {adRow.end_date}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  adRow.payment_status === "RECEIVED"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : adRow.payment_status === "PARTIAL"
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-rose-50 text-rose-700"
                                }`}
                              >
                                {adRow.payment_status}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-[#64748B]">
                              {adRow.payment_reference || "—"}
                              {adRow.payment_received_date ? ` (${adRow.payment_received_date})` : ""}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700">
                              ₹{resolvedReceivedInr.toLocaleString("en-IN")}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold text-[#0F172A]">
                              ₹{Number(adRow.earning_amount_inr || 0).toLocaleString("en-IN")}
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
