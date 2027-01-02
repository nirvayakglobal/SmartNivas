import React, { useState, useEffect } from "react";
import {
  FileText,
  Search,
  LogOut,
  CheckCircle,
  Truck,
  UserCheck,
  DoorClosed,
  RefreshCw,
  ArrowRight,
  Users,
  Clock,
  Phone,
  X,
} from "lucide-react";

export function SocietyVisitorLogRegisterPage() {
  const [visitorLogRecords, setVisitorLogRecords] = useState([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(true);
  const [searchFilterKeyword, setSearchFilterKeyword] = useState("");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("ALL");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("ALL");
  const [checkoutFeedbackMessage, setCheckoutFeedbackMessage] = useState("");
  const [checkingOutId, setCheckingOutId] = useState(null);

  const fetchVisitorLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch("/api/admin/visitor-logs", {
        headers: { Authorization: `Bearer ${storedAuthToken}` },
      });
      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        setVisitorLogRecords(responseJsonData.data);
      }
    } catch (networkError) {
      console.error("Failed to load visitor logs:", networkError);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  useEffect(() => {
    fetchVisitorLogs();
  }, []);

  const handleAdminCheckout = async (visitLogRecord) => {
    setCheckingOutId(visitLogRecord.visit_log_id);
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch(
        `/api/admin/visitor-logs/${visitLogRecord.visit_log_id}/checkout`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${storedAuthToken}`,
          },
        }
      );
      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        setCheckoutFeedbackMessage(
          `Visitor ${visitLogRecord.visitor_full_name} checked out successfully.`
        );
        fetchVisitorLogs();
        setTimeout(() => setCheckoutFeedbackMessage(""), 4000);
      }
    } catch (networkError) {
      console.error("Error during checkout:", networkError);
    } finally {
      setCheckingOutId(null);
    }
  };

  const isEntryOnCampus = (logItem) =>
    !logItem.exit_timestamp &&
    (logItem.approval_status === "APPROVED" ||
      logItem.approval_status === "PASSCODE_VERIFIED");

  const activeCampusCount = visitorLogRecords.filter(isEntryOnCampus).length;
  const checkedOutCount = visitorLogRecords.filter(
    (logItem) => !!logItem.exit_timestamp
  ).length;
  const deliveryCount = visitorLogRecords.filter(
    (logItem) => logItem.visitor_category === "DELIVERY"
  ).length;

  const filteredLogsList = visitorLogRecords.filter((logItem) => {
    const query = searchFilterKeyword.trim().toLowerCase();
    const matchesKeyword =
      !query ||
      `${logItem.visitor_full_name || ""} ${logItem.visitor_phone_number || ""} ${logItem.wing_name || ""} ${logItem.flat_number || ""} ${logItem.company_brand_name || ""} ${logItem.vehicle_registration_number || ""}`
        .toLowerCase()
        .includes(query);

    const matchesStatus =
      selectedStatusFilter === "ALL" ||
      (selectedStatusFilter === "ON_CAMPUS" && isEntryOnCampus(logItem)) ||
      (selectedStatusFilter === "CHECKED_OUT" && !!logItem.exit_timestamp) ||
      logItem.approval_status === selectedStatusFilter;

    const matchesCategory =
      selectedCategoryFilter === "ALL" ||
      logItem.visitor_category === selectedCategoryFilter;

    return matchesKeyword && matchesStatus && matchesCategory;
  });

  const formatTimestamp = (timestampValue) => {
    if (!timestampValue) return "—";
    return new Date(timestampValue).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getCategoryBadgeStyle = (category) => {
    if (category === "DELIVERY") {
      return "bg-amber-50 text-amber-800 border-amber-200";
    }
    if (category === "CAB" || category === "SERVICE") {
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    }
    return "bg-blue-50 text-blue-700 border-blue-200";
  };

  return (
    <div data-testid="visitor-log-register-page" className="space-y-4 pb-10">
      {/* Illustrated Page Banner */}
      <div data-testid="visitor-log-hero-banner" className="relative bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white to-blue-50/80 pointer-events-none" />
        {/* Architectural Gate & Skyline Illustration (Right) */}
        <svg
          className="hidden md:block absolute right-0 bottom-0 h-full w-80 pointer-events-none opacity-90"
          viewBox="0 0 320 110"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path d="M0 110 Q90 65 180 88 T320 68 L320 110 Z" fill="#EFF6FF" />
          <rect x="145" y="45" width="30" height="65" rx="3" fill="#DBEAFE" />
          <rect x="185" y="30" width="38" height="80" rx="4" fill="#BFDBFE" />
          <rect x="232" y="20" width="44" height="90" rx="4" fill="#93C5FD" />
          <rect x="242" y="32" width="8" height="8" rx="1" fill="#EFF6FF" />
          <rect x="258" y="32" width="8" height="8" rx="1" fill="#EFF6FF" />
          <rect x="242" y="48" width="8" height="8" rx="1" fill="#EFF6FF" />
          <rect x="258" y="48" width="8" height="8" rx="1" fill="#EFF6FF" />
          <rect x="195" y="42" width="18" height="22" rx="9" fill="#EFF6FF" />
          <circle cx="294" cy="84" r="10" fill="#86EFAC" opacity="0.8" />
          <circle cx="132" cy="90" r="8" fill="#4ADE80" opacity="0.7" />
        </svg>

        <div className="relative px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-xs shrink-0">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] font-heading">
                Society Visitor Entry Register
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
                Real-time audit log of campus visitor check-ins, delivery couriers, and gate security passes
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {checkoutFeedbackMessage && (
        <div
          data-testid="visitor-log-feedback-banner"
          className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-xs"
        >
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{checkoutFeedbackMessage}</span>
          </div>
          <button
            data-testid="visitor-log-feedback-dismiss-btn"
            type="button"
            onClick={() => setCheckoutFeedbackMessage("")}
            className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          data-testid="visitor-log-kpi-total"
          type="button"
          onClick={() => {
            setSelectedStatusFilter("ALL");
            setSelectedCategoryFilter("ALL");
          }}
          className="bg-white border border-[#E2E8F0] hover:border-indigo-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Total Entries</div>
              <div className="text-2xl font-extrabold text-[#0F172A] font-heading leading-tight">
                {visitorLogRecords.length}
              </div>
              <div className="text-xs text-indigo-600 font-medium truncate">
                Recorded Gate Logs
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="visitor-log-kpi-on-campus"
          type="button"
          onClick={() => {
            setSelectedStatusFilter("ON_CAMPUS");
            setSelectedCategoryFilter("ALL");
          }}
          className="bg-white border border-[#E2E8F0] hover:border-emerald-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">On Campus</div>
              <div className="text-2xl font-extrabold text-emerald-700 font-heading leading-tight">
                {activeCampusCount}
              </div>
              <div className="text-xs text-emerald-600 font-medium truncate flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Currently Inside</span>
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="visitor-log-kpi-checked-out"
          type="button"
          onClick={() => {
            setSelectedStatusFilter("CHECKED_OUT");
            setSelectedCategoryFilter("ALL");
          }}
          className="bg-white border border-[#E2E8F0] hover:border-blue-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Checked Out</div>
              <div className="text-2xl font-extrabold text-[#0F172A] font-heading leading-tight">
                {checkedOutCount}
              </div>
              <div className="text-xs text-blue-600 font-medium truncate">
                Completed Visits
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="visitor-log-kpi-deliveries"
          type="button"
          onClick={() => {
            setSelectedStatusFilter("ALL");
            setSelectedCategoryFilter("DELIVERY");
          }}
          className="bg-white border border-[#E2E8F0] hover:border-amber-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Deliveries</div>
              <div className="text-2xl font-extrabold text-amber-600 font-heading leading-tight">
                {deliveryCount}
              </div>
              <div className="text-xs text-amber-600 font-medium truncate">
                Courier &amp; Parcel Runs
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>
      </div>

      {/* Register Table Card */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-card">
        {/* Compact Single-Line Filters & Search Toolbar */}
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 min-w-0">
            <div className="relative w-full sm:w-56 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                data-testid="visitor-log-search-input"
                type="text"
                placeholder="Search visitor, flat, vehicle..."
                value={searchFilterKeyword}
                onChange={(event) => setSearchFilterKeyword(event.target.value)}
                className="w-full bg-white border border-[#E2E8F0] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {/* Status Pills */}
            <div className="flex items-center gap-1 shrink-0">
              {[
                { key: "ALL", label: `All (${visitorLogRecords.length})` },
                { key: "ON_CAMPUS", label: `On Campus (${activeCampusCount})` },
                { key: "CHECKED_OUT", label: `Checked Out (${checkedOutCount})` },
              ].map((statusPill) => (
                <button
                  data-testid={`visitor-log-status-pill-${statusPill.key.toLowerCase()}`}
                  key={statusPill.key}
                  type="button"
                  onClick={() => setSelectedStatusFilter(statusPill.key)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedStatusFilter === statusPill.key
                      ? "bg-blue-600 text-white"
                      : "bg-white text-slate-600 hover:bg-slate-100 border border-[#E2E8F0]"
                  }`}
                >
                  {statusPill.label}
                </button>
              ))}
            </div>

            {/* Category Dropdown */}
            <select
              data-testid="visitor-log-category-select"
              value={selectedCategoryFilter}
              onChange={(event) => setSelectedCategoryFilter(event.target.value)}
              aria-label="Filter by visitor category"
              className="bg-white border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#334155] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 cursor-pointer shrink-0"
            >
              <option value="ALL">All Categories</option>
              <option value="DELIVERY">Delivery</option>
              <option value="GUEST">Guest</option>
              <option value="CAB">Cab</option>
              <option value="SERVICE">Service</option>
            </select>
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-2 shrink-0">
            <span
              data-testid="visitor-log-entries-count"
              className="text-xs font-semibold text-[#64748B] bg-white border border-[#E2E8F0] px-2.5 py-1 rounded-full whitespace-nowrap"
            >
              {filteredLogsList.length} {filteredLogsList.length === 1 ? "Entry" : "Entries"}
            </span>
            <button
              data-testid="visitor-log-refresh-btn"
              type="button"
              onClick={fetchVisitorLogs}
              disabled={isLoadingLogs}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-slate-50 text-[#334155] border border-[#E2E8F0] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              title="Refresh Visitor Logs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLogs ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Visitor Logs Table */}
        <div className="overflow-x-auto">
          <table data-testid="visitor-log-table" className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[#64748B] font-semibold uppercase text-[11px] tracking-wider border-b border-[#E2E8F0]">
              <tr>
                <th className="px-5 py-3">Visitor Identity</th>
                <th className="px-5 py-3">Destination Flat</th>
                <th className="px-5 py-3">Check-in Gate</th>
                <th className="px-5 py-3">Company / Vehicle</th>
                <th className="px-5 py-3">Status &amp; Time</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-[#334155] font-medium">
              {isLoadingLogs ? (
                <tr data-testid="visitor-log-loading-state">
                  <td colSpan="6" className="text-center py-12 text-[#94A3B8]">
                    Loading visitor logs...
                  </td>
                </tr>
              ) : filteredLogsList.length === 0 ? (
                <tr data-testid="visitor-log-empty-state">
                  <td colSpan="6" className="text-center py-12 text-[#94A3B8] italic">
                    No matching visitor entries recorded yet.
                  </td>
                </tr>
              ) : (
                filteredLogsList.map((logItem) => {
                  const isOnCampus = isEntryOnCampus(logItem);
                  const isCheckingOut = checkingOutId === logItem.visit_log_id;

                  return (
                    <tr
                      data-testid={`visitor-log-row-${logItem.visit_log_id}`}
                      key={logItem.visit_log_id}
                      className="hover:bg-[#F8FAFC] transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${
                              isOnCampus
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-slate-100 text-slate-600 border-slate-200"
                            }`}
                          >
                            {logItem.visitor_full_name?.charAt(0)?.toUpperCase() || "V"}
                          </div>
                          <div>
                            <div className="font-bold text-[#0F172A] font-heading text-sm flex items-center gap-2 flex-wrap">
                              <span>{logItem.visitor_full_name}</span>
                              <span
                                className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border ${getCategoryBadgeStyle(
                                  logItem.visitor_category
                                )}`}
                              >
                                {logItem.visitor_category}
                              </span>
                            </div>
                            <div className="text-xs text-[#64748B] font-mono mt-0.5 flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{logItem.visitor_phone_number}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <span className="font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg text-xs">
                          {logItem.wing_name} - {logItem.flat_number}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 text-xs text-[#334155]">
                        <div className="flex items-center gap-1.5">
                          <DoorClosed className="w-3.5 h-3.5 text-slate-400" />
                          <span>{logItem.gate_name || "Main Gate"}</span>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-xs">
                        {logItem.company_brand_name && (
                          <div className="font-semibold text-[#0F172A]">
                            {logItem.company_brand_name}
                          </div>
                        )}
                        {logItem.vehicle_registration_number ? (
                          <div className="text-[#64748B] font-mono text-[11px]">
                            {logItem.vehicle_registration_number}
                          </div>
                        ) : (
                          <div className="text-slate-400 text-[11px]">Walk-in</div>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            data-testid={`visitor-log-status-badge-${logItem.visit_log_id}`}
                            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                              isOnCampus
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : logItem.exit_timestamp
                                ? "bg-slate-100 text-slate-600 border-slate-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isOnCampus
                                  ? "bg-emerald-500 animate-pulse"
                                  : logItem.exit_timestamp
                                  ? "bg-slate-400"
                                  : "bg-amber-500"
                              }`}
                            />
                            {isOnCampus
                              ? "On Campus"
                              : logItem.exit_timestamp
                              ? "Checked Out"
                              : logItem.approval_status === "LEAVE_AT_GATE"
                              ? "Leave at Gate"
                              : logItem.approval_status === "DENIED"
                              ? "Denied"
                              : "Pending"}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#64748B] font-mono">
                          In: {formatTimestamp(logItem.created_at)}
                          {logItem.exit_timestamp && (
                            <span className="ml-2">
                              • Out: {formatTimestamp(logItem.exit_timestamp)}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        {isOnCampus ? (
                          <button
                            data-testid={`visitor-log-checkout-btn-${logItem.visit_log_id}`}
                            type="button"
                            disabled={isCheckingOut}
                            onClick={() => handleAdminCheckout(logItem)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-rose-50 border border-[#CBD5E1] hover:border-rose-200 text-[#334155] hover:text-rose-700 rounded-xl text-xs font-semibold transition-colors shadow-2xs cursor-pointer disabled:opacity-60"
                            title="Mark Visitor Checked Out"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>{isCheckingOut ? "Checking Out..." : "Check Out"}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#94A3B8] font-medium">
                            Completed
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
    </div>
  );
}
