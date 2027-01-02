import React, { useState, useEffect } from "react";
import {
  Users,
  Search,
  Filter,
  ShieldAlert,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserCheck,
  DoorOpen,
  ArrowRightLeft,
  FileSpreadsheet,
  Settings,
  Plus,
  Eye,
  Ban,
  ShieldCheck,
  Calendar,
  Home,
  Phone,
  FileText,
  RefreshCw,
  Download,
  AlertCircle,
  X,
  ArrowRight,
  Upload,
  Trash2,
  FileCheck,
} from "lucide-react";

export function DailyStaffAndHelperManagementPage() {
  const [activeTab, setActiveTab] = useState("ROSTER"); // ROSTER | REPORTS
  const [roster, setRoster] = useState([]);
  const [attendanceReport, setAttendanceReport] = useState([]);
  const [blacklistReport, setBlacklistReport] = useState([]);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Filters for Roster
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Filters for Reports
  const [reportStartDate, setReportStartDate] = useState(
    new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [reportEndDate, setReportEndDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [reportCategory, setReportCategory] = useState("ALL");

  // Modals
  const [selectedStaffForBlacklist, setSelectedStaffForBlacklist] = useState(null);
  const [blacklistReason, setBlacklistReason] = useState("");
  const [isBlacklistSubmitting, setIsBlacklistSubmitting] = useState(false);

  const [viewingStaffDocs, setViewingStaffDocs] = useState(null);
  const [previewingDocument, setPreviewingDocument] = useState(null);
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);
  const [isGateScanModalOpen, setIsGateScanModalOpen] = useState(false);
  const [newStaffDocuments, setNewStaffDocuments] = useState([]);
  const [selectedUploadDocType, setSelectedUploadDocType] = useState("Aadhaar");
  const [uploadedPhotoName, setUploadedPhotoName] = useState("");

  // New Staff Form
  const [newStaffForm, setNewStaffForm] = useState({
    full_name: "",
    phone_number: "",
    role_category: "Maid",
    gender: "Female",
    photo_url: "",
    id_proof_type: "Aadhaar",
    id_proof_number: "",
    id_proof_document_url: "",
    is_id_proof_verified: false,
    police_verification_status: "Pending",
    police_verification_doc_url: "",
    status: "Pending_KYC",
    assigned_flats_raw: "", // comma-separated e.g., "A-101, B-204"
  });

  const roleCategories = [
    "Maid",
    "Cook",
    "Driver",
    "Plumbing",
    "Electrician",
    "Carpenter",
    "Gardener",
    "Cleaner",
    "Car Washer",
    "Nanny / Babysitter",
    "Security",
    "Other",
  ];

  // Convert uploaded image/PDF to compact data URL (compresses images to fit DB TEXT column cleanly)
  const processUploadedFile = (file, maxDim, onResult) => {
    if (!file) return;
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          onResult(canvas.toDataURL("image/jpeg", 0.72));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    } else {
      if (file.size > 48 * 1024) {
        showFeedback("PDF file is too large (max 48 KB). Please upload a JPG/PNG image or smaller PDF.", true);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => onResult(reader.result);
      reader.readAsDataURL(file);
    }
  };

  // Load initial data
  useEffect(() => {
    fetchRoster();
  }, [categoryFilter, statusFilter, searchQuery]);

  useEffect(() => {
    if (activeTab === "REPORTS") {
      fetchAttendanceReport();
      fetchBlacklistReport();
    }
  }, [activeTab, reportStartDate, reportEndDate, reportCategory]);

  const showFeedback = (msg, isError = false) => {
    if (isError) {
      setErrorMessage(msg);
      setTimeout(() => setErrorMessage(""), 6000);
    } else {
      setSuccessMessage(msg);
      setTimeout(() => setSuccessMessage(""), 5000);
    }
  };

  const getAuthHeaders = () => {
    const token =
      localStorage.getItem("smart_nivas_auth_token") ||
      localStorage.getItem("society_admin_token");
    return {
      "Content-Type": "application/json",
      Authorization: token ? `Bearer ${token}` : "",
    };
  };

  // ----------------------------------------------------
  // API Fetch Handlers
  // ----------------------------------------------------
  const fetchRoster = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        category: categoryFilter,
        status: statusFilter,
        search: searchQuery,
      });
      const res = await fetch(`/api/admin/staff?${params.toString()}`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        setRoster(data.data || []);
      } else {
        showFeedback(data.message || "Failed to load staff roster.", true);
      }
    } catch (e) {
      showFeedback("Network error loading staff roster.", true);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAttendanceReport = async () => {
    try {
      const params = new URLSearchParams({
        start_date: reportStartDate,
        end_date: reportEndDate,
        category: reportCategory,
      });
      const res = await fetch(`/api/admin/staff/reports/attendance-log?${params.toString()}`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        setAttendanceReport(data.data || []);
      }
    } catch (e) {
      console.error("Attendance report error:", e);
    }
  };

  const fetchBlacklistReport = async () => {
    try {
      const res = await fetch("/api/admin/staff/reports/blacklist-audit", {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        setBlacklistReport(data.data || []);
      }
    } catch (e) {
      console.error("Blacklist report error:", e);
    }
  };

  // ----------------------------------------------------
  // Action Handlers
  // ----------------------------------------------------
  const handleCreateStaff = async (e) => {
    e.preventDefault();
    if (!newStaffForm.photo_url) {
      showFeedback("Staff photo is compulsory.", true);
      return;
    }
    if (newStaffDocuments.length === 0 && !newStaffForm.id_proof_document_url) {
      showFeedback("At least one identity proof document is compulsory.", true);
      return;
    }
    try {
      const flatList = newStaffForm.assigned_flats_raw
        .split(",")
        .map((f) => f.trim())
        .filter(Boolean)
        .map((fn) => ({ flat_number: fn }));

      const payload = {
        ...newStaffForm,
        id_proof_document_url:
          newStaffDocuments.length > 0
            ? JSON.stringify(newStaffDocuments)
            : newStaffForm.id_proof_document_url,
        assigned_flats: flatList,
      };

      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        showFeedback(`Staff member ${data.data.full_name} registered successfully.`);
        setIsAddStaffModalOpen(false);
        setNewStaffDocuments([]);
        setUploadedPhotoName("");
        setNewStaffForm({
          full_name: "",
          phone_number: "",
          role_category: "Maid",
          gender: "Female",
          photo_url: "",
          id_proof_type: "Aadhaar",
          id_proof_number: "",
          id_proof_document_url: "",
          is_id_proof_verified: false,
          police_verification_status: "Pending",
          police_verification_doc_url: "",
          status: "Pending_KYC",
          assigned_flats_raw: "",
        });
        fetchRoster();
      } else {
        showFeedback(data.message || "Registration failed.", true);
      }
    } catch (e) {
      showFeedback("Network error saving staff.", true);
    }
  };

  const handleExecuteBlacklist = async () => {
    if (!blacklistReason.trim() || blacklistReason.trim().length < 5) {
      showFeedback("A mandatory reason of at least 5 characters is required.", true);
      return;
    }

    setIsBlacklistSubmitting(true);
    try {
      const res = await fetch(
        `/api/admin/staff/${selectedStaffForBlacklist.staff_id}/blacklist`,
        {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({ reason: blacklistReason.trim() }),
        }
      );
      const data = await res.json();
      if (data.success) {
        showFeedback(
          `Staff member ${selectedStaffForBlacklist.full_name} has been blacklisted and society gate access revoked.`
        );
        setSelectedStaffForBlacklist(null);
        setBlacklistReason("");
        fetchRoster();
      } else {
        showFeedback(data.message || "Failed to blacklist staff member.", true);
      }
    } catch (e) {
      showFeedback("Error communicating blacklist action.", true);
    } finally {
      setIsBlacklistSubmitting(false);
    }
  };

  const handleUnblacklist = async (staff) => {
    const reason = window.prompt(
      `Enter reason for lifting the blacklist on ${staff.full_name}:`
    );
    if (!reason || reason.trim().length < 5) {
      alert("A valid reinstatement reason (at least 5 chars) is mandatory.");
      return;
    }

    try {
      const res = await fetch(`/api/admin/staff/${staff.staff_id}/unblacklist`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        showFeedback(`Blacklist lifted for ${staff.full_name}. Profile set to Inactive for KYC check.`);
        fetchRoster();
      } else {
        showFeedback(data.message || "Failed to unblacklist.", true);
      }
    } catch (e) {
      showFeedback("Error unblacklisting staff.", true);
    }
  };

  const handleManualCheckIn = async (staffId) => {
    try {
      const res = await fetch("/api/admin/staff/gate-checkin", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ staff_id: staffId, entry_gate: "Main Gate" }),
      });
      const data = await res.json();
      if (data.success) {
        showFeedback("Gate Check-in recorded.");
        fetchRoster();
      } else {
        showFeedback(data.message || "Check-in failed.", true);
      }
    } catch (e) {
      showFeedback("Error recording gate check-in.", true);
    }
  };

  const handleManualCheckOut = async (staffId) => {
    try {
      const res = await fetch("/api/admin/staff/gate-checkout", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ staff_id: staffId, exit_gate: "Main Gate" }),
      });
      const data = await res.json();
      if (data.success) {
        showFeedback("Gate Check-out recorded.");
        fetchRoster();
      } else {
        showFeedback(data.message || "Check-out failed.", true);
      }
    } catch (e) {
      showFeedback("Error recording gate check-out.", true);
    }
  };

  const handleApproveStaff = async (staffId) => {
    try {
      const res = await fetch(`/api/admin/staff/${staffId}/approve`, {
        method: "POST",
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        showFeedback(data.message || "Staff approved & 4-digit gate code generated.");
        fetchRoster();
      } else {
        showFeedback(data.message || "Approval failed.", true);
      }
    } catch (e) {
      showFeedback("Error approving staff member.", true);
    }
  };

  const handleDownloadCsv = (type) => {
    let url = "";
    if (type === "ATTENDANCE") {
      url = `/api/admin/staff/reports/attendance-log?format=csv&start_date=${reportStartDate}&end_date=${reportEndDate}&category=${reportCategory}`;
    } else {
      url = `/api/admin/staff/reports/blacklist-audit?format=csv`;
    }
    // Fetch with auth then trigger download
    fetch(url, { headers: getAuthHeaders() })
      .then((res) => res.blob())
      .then((blob) => {
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = downloadUrl;
        a.download = type === "ATTENDANCE" ? "daily_staff_attendance_timesheet.csv" : "staff_blacklist_audit.csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
      })
      .catch(() => showFeedback("Failed to download CSV.", true));
  };

  // Counts for Stats banner
  const totalStaffCount = roster.length;
  const currentlyInsideCount = roster.filter((s) => s.is_currently_inside).length;
  const pendingKycCount = roster.filter((s) => s.status === "Pending_KYC").length;
  const blacklistedCount = roster.filter((s) => s.status === "Blacklisted").length;

  return (
    <div data-testid="daily-staff-page" className="space-y-4 relative pb-10">
      {/* Illustrated Page Banner */}
      <div className="relative bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white to-blue-50/80 pointer-events-none" />
        {/* Community & Gate Staff Illustration (Right) */}
        <svg
          className="hidden md:block absolute right-0 bottom-0 h-full w-80 pointer-events-none opacity-90"
          viewBox="0 0 320 110"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path d="M0 110 Q90 65 180 88 T320 68 L320 110 Z" fill="#EFF6FF" />
          <rect x="140" y="44" width="32" height="66" rx="4" fill="#DBEAFE" />
          <rect x="180" y="26" width="40" height="84" rx="5" fill="#BFDBFE" />
          <rect x="228" y="36" width="52" height="74" rx="5" fill="#93C5FD" />
          <circle cx="200" cy="48" r="9" fill="#EFF6FF" />
          <path d="M188 74 C188 65 212 65 212 74 L212 90 L188 90 Z" fill="#EFF6FF" />
          <rect x="238" y="48" width="32" height="6" rx="2" fill="#EFF6FF" />
          <rect x="238" y="60" width="24" height="5" rx="2" fill="#DBEAFE" />
          <rect x="238" y="70" width="28" height="5" rx="2" fill="#DBEAFE" />
          <circle cx="296" cy="84" r="10" fill="#86EFAC" opacity="0.8" />
          <circle cx="164" cy="92" r="8" fill="#4ADE80" opacity="0.7" />
        </svg>

        <div className="relative px-6 py-4 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-xs shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] font-heading">
              Daily Staff &amp; Domestic Helper Management
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Maintain domestic help registry, enforce KYC verification, live gate attendance, and security blacklisting
            </p>
          </div>
        </div>
      </div>

      {/* Global Alerts / Feedback */}
      {successMessage && (
        <div data-testid="staff-success-alert" className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
          <button
            data-testid="staff-success-alert-close"
            type="button"
            onClick={() => setSuccessMessage("")}
            className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div data-testid="staff-error-alert" className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
          <button
            data-testid="staff-error-alert-close"
            type="button"
            onClick={() => setErrorMessage("")}
            className="text-rose-600 hover:text-rose-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          data-testid="staff-kpi-registered"
          type="button"
          onClick={() => {
            setActiveTab("ROSTER");
            setCategoryFilter("ALL");
            setStatusFilter("ALL");
          }}
          className="bg-white border border-[#E2E8F0] hover:border-blue-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Registered Staff</div>
              <div className="text-2xl font-extrabold text-[#0F172A] font-heading leading-tight">
                {totalStaffCount}
              </div>
              <div className="text-xs text-[#64748B] truncate">
                All Domestic Helpers
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="staff-kpi-inside"
          type="button"
          onClick={() => setActiveTab("REPORTS")}
          className="bg-white border border-[#E2E8F0] hover:border-emerald-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <DoorOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Currently Inside</div>
              <div className="text-2xl font-extrabold text-emerald-700 font-heading leading-tight">
                {currentlyInsideCount}
              </div>
              <div className="text-xs text-emerald-600 font-medium truncate">
                On Society Premises
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="staff-kpi-pending-kyc"
          type="button"
          onClick={() => {
            setActiveTab("ROSTER");
            setStatusFilter("Pending_KYC");
          }}
          className="bg-white border border-[#E2E8F0] hover:border-amber-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Pending KYC Proofs</div>
              <div className="text-2xl font-extrabold text-amber-600 font-heading leading-tight">
                {pendingKycCount}
              </div>
              <div className="text-xs text-amber-600 font-medium truncate">
                Awaiting Verification
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="staff-kpi-blacklisted"
          type="button"
          onClick={() => {
            setActiveTab("ROSTER");
            setStatusFilter("Blacklisted");
          }}
          className="bg-white border border-[#E2E8F0] hover:border-rose-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Blacklisted</div>
              <div className="text-2xl font-extrabold text-rose-600 font-heading leading-tight">
                {blacklistedCount}
              </div>
              <div className="text-xs text-rose-600 font-medium truncate">
                Gate Access Revoked
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-rose-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>
      </div>

      {/* Pill Tabs Bar */}
      <div className="flex items-center gap-2 overflow-x-auto py-0.5">
        <button
          data-testid="staff-tab-roster"
          type="button"
          onClick={() => setActiveTab("ROSTER")}
          className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-full flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
            activeTab === "ROSTER"
              ? "bg-blue-600 text-white shadow-sm"
              : "bg-white text-slate-600 border border-[#E2E8F0] hover:text-slate-900 hover:border-slate-300"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Staff Roster ({totalStaffCount})</span>
        </button>

        <button
          data-testid="staff-tab-reports"
          type="button"
          onClick={() => setActiveTab("REPORTS")}
          className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-full flex items-center gap-2 transition-all cursor-pointer shrink-0 ${
            activeTab === "REPORTS"
              ? "bg-blue-600 text-white shadow-sm"
              : "bg-white text-slate-600 border border-[#E2E8F0] hover:text-slate-900 hover:border-slate-300"
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Timesheet &amp; Blacklist Reports</span>
        </button>
      </div>

      {/* ==================================================== */}
      {/* TAB 1: STAFF ROSTER GRID */}
      {/* ==================================================== */}
      {activeTab === "ROSTER" && (
        <div className="space-y-4">
          {/* Single-Line Search, Filters, Refresh & Action Button Bar */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-2.5 shadow-card flex flex-wrap xl:flex-nowrap items-center justify-between gap-2">
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0 flex-1">
              <div className="relative w-full sm:w-64 shrink-0">
                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-2.5" />
                <input
                  data-testid="staff-search-input"
                  type="text"
                  placeholder="Search name, phone, flat..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-[#E2E8F0] rounded-xl text-[#0F172A] placeholder-[#94A3B8] font-medium bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <select
                data-testid="staff-category-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-blue-600 cursor-pointer shrink-0"
              >
                <option value="ALL">All Categories</option>
                {roleCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                data-testid="staff-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-blue-600 cursor-pointer shrink-0"
              >
                <option value="ALL">Status: All</option>
                <option value="Active">Active</option>
                <option value="Pending_KYC">Pending KYC</option>
                <option value="Inactive">Inactive</option>
                <option value="Blacklisted">Blacklisted</option>
              </select>

              <button
                data-testid="staff-refresh-btn"
                type="button"
                onClick={fetchRoster}
                title="Refresh roster"
                className="flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-50 text-[#334155] border border-[#E2E8F0] rounded-xl text-xs font-semibold transition-all shadow-xs cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
                <span className="hidden 2xl:inline">Refresh</span>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                data-testid="staff-register-open-btn"
                type="button"
                onClick={() => setIsAddStaffModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Register New Staff</span>
              </button>
            </div>
          </div>

          {/* Roster Photo-Cards Grid */}
          {isLoading ? (
            <div data-testid="staff-roster-loading" className="bg-white border border-[#E2E8F0] rounded-2xl p-16 text-center text-[#94A3B8] text-sm shadow-card">
              <RefreshCw className="w-7 h-7 animate-spin mx-auto text-blue-600 mb-2" />
              Loading staff roster...
            </div>
          ) : roster.length === 0 ? (
            <div data-testid="staff-roster-empty" className="bg-white border border-[#E2E8F0] rounded-2xl p-16 text-center text-[#94A3B8] text-sm space-y-2 shadow-card">
              <Users className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-semibold text-[#0F172A]">No staff members found</p>
              <p className="text-xs text-[#64748B]">
                Try adjusting your search filters or register a new domestic helper.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden">
              <div className="overflow-x-auto">
                <table data-testid="staff-roster-table" className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      <th className="py-2.5 pl-3 pr-2 w-8">#</th>
                      <th className="py-2.5 px-2.5">Staff Member</th>
                      <th className="py-2.5 px-2.5">Phone</th>
                      <th className="py-2.5 px-2.5">Flats</th>
                      <th className="py-2.5 px-2.5">KYC &amp; Police</th>
                      <th className="py-2.5 px-2.5">Status &amp; Gate</th>
                      <th className="py-2.5 pl-2 pr-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-xs">
                    {roster.map((staff, index) => {
                      const isBlacklisted = staff.status === "Blacklisted";
                      const isInside = staff.is_currently_inside;

                      return (
                        <tr
                          key={staff.staff_id}
                          data-testid={`staff-roster-row-${staff.staff_id}`}
                          className={`transition-colors ${
                            isBlacklisted
                              ? "bg-rose-50/30 hover:bg-rose-50/50"
                              : isInside
                              ? "bg-emerald-50/20 hover:bg-emerald-50/40"
                              : "hover:bg-[#F8FAFC]"
                          }`}
                        >
                          <td className="py-2.5 pl-3 pr-2 font-mono text-[#64748B] text-[11px]">
                            {index + 1}
                          </td>

                          <td className="py-2.5 px-2.5">
                            <div className="flex items-center gap-2 min-w-0">
                              {staff.photo_url ? (
                                <img
                                  src={staff.photo_url}
                                  alt={staff.full_name}
                                  className="w-8 h-8 rounded-lg object-cover border border-[#E2E8F0] shrink-0"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 font-bold flex items-center justify-center text-xs font-heading shrink-0">
                                  {staff.full_name.charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-bold text-[#0F172A] font-heading text-xs sm:text-sm truncate max-w-[140px] xl:max-w-[190px]">
                                  {staff.full_name}
                                </div>
                                <span className="inline-block mt-0.5 px-1.5 py-0.2 text-[10px] font-semibold rounded bg-slate-100 text-[#334155] border border-slate-200">
                                  {staff.role_category}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-2.5 px-2.5 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700 text-[11px] sm:text-xs">
                              <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span>{staff.phone_number}</span>
                            </div>
                          </td>

                          <td className="py-2.5 px-2.5">
                            <div className="flex flex-wrap gap-1 max-w-[120px]">
                              {staff.assigned_flats && staff.assigned_flats.length > 0 ? (
                                staff.assigned_flats.map((f) => (
                                  <span
                                    key={f.assignment_id || f.flat_number}
                                    className="px-1.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-100 font-mono font-bold text-[10px] rounded"
                                  >
                                    {f.flat_number}
                                  </span>
                                ))
                              ) : (
                                <span className="text-[#94A3B8] italic text-[11px]">None</span>
                              )}
                            </div>
                          </td>

                          <td className="py-2.5 px-2.5 whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                                  staff.is_id_proof_verified
                                    ? "text-emerald-700"
                                    : "text-amber-600"
                                }`}
                              >
                                {staff.is_id_proof_verified ? (
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                ) : (
                                  <XCircle className="w-3 h-3 shrink-0" />
                                )}
                                ID: {staff.id_proof_type || "Aadhaar"}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                                  staff.police_verification_status === "Verified"
                                    ? "text-emerald-700"
                                    : "text-[#64748B]"
                                }`}
                              >
                                <ShieldCheck className="w-3 h-3 shrink-0" />
                                Police: {staff.police_verification_status}
                              </span>
                            </div>
                          </td>

                          <td className="py-2.5 px-2.5 whitespace-nowrap">
                            <div className="flex flex-col items-start gap-1">
                              {isBlacklisted ? (
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-rose-100 text-rose-800 border border-rose-200 inline-flex items-center gap-1">
                                  <Ban className="w-3 h-3" />
                                  Blacklisted
                                </span>
                              ) : staff.status === "Active" ? (
                                <>
                                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Active
                                  </span>
                                  {staff.pass_code && (
                                    <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                                      Code: {staff.pass_code}
                                    </span>
                                  )}
                                </>
                              ) : staff.status === "Pending_KYC" ? (
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-200 inline-flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3" />
                                  KYC Pending
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 text-[#334155] border border-slate-200">
                                  Inactive
                                </span>
                              )}

                              {isInside && (
                                <span
                                  title={`Inside (${staff.current_entry_gate})`}
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  Inside
                                  {staff.current_entry_timestamp
                                    ? ` • ${new Date(staff.current_entry_timestamp).toLocaleTimeString([], {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })}`
                                    : ""}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-2.5 pl-2 pr-3 whitespace-nowrap text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              {isInside ? (
                                <button
                                  data-testid={`staff-checkout-btn-${staff.staff_id}`}
                                  type="button"
                                  onClick={() => handleManualCheckOut(staff.staff_id)}
                                  className="px-2 py-1 text-[11px] font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 border border-amber-200 rounded-lg transition cursor-pointer"
                                >
                                  Log Exit
                                </button>
                              ) : !isBlacklisted && staff.status === "Pending_KYC" ? (
                                <button
                                  data-testid={`staff-approve-btn-${staff.staff_id}`}
                                  type="button"
                                  onClick={() => handleApproveStaff(staff.staff_id)}
                                  className="px-2 py-1 text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition cursor-pointer"
                                  title="Approve staff & generate 4-digit gate code"
                                >
                                  Approve & Gen Code
                                </button>
                              ) : !isBlacklisted && staff.status === "Active" ? (
                                <button
                                  data-testid={`staff-checkin-btn-${staff.staff_id}`}
                                  type="button"
                                  onClick={() => handleManualCheckIn(staff.staff_id)}
                                  className="px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 border border-emerald-200 rounded-lg transition cursor-pointer"
                                >
                                  Log Entry
                                </button>
                              ) : null}

                              <button
                                data-testid={`staff-view-docs-btn-${staff.staff_id}`}
                                type="button"
                                onClick={() => setViewingStaffDocs(staff)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#334155] bg-white hover:bg-blue-50 hover:text-blue-700 border border-[#E2E8F0] hover:border-blue-200 rounded-lg transition cursor-pointer"
                                title="View uploaded documents & verify KYC"
                              >
                                <Eye className="w-3 h-3 text-blue-600" />
                                <span>View Docs</span>
                              </button>

                              {isBlacklisted ? (
                                <button
                                  data-testid={`staff-unblacklist-btn-${staff.staff_id}`}
                                  type="button"
                                  onClick={() => handleUnblacklist(staff)}
                                  className="px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition cursor-pointer"
                                >
                                  Revoke Ban
                                </button>
                              ) : (
                                <button
                                  data-testid={`staff-blacklist-btn-${staff.staff_id}`}
                                  type="button"
                                  onClick={() => {
                                    setSelectedStaffForBlacklist(staff);
                                    setBlacklistReason("");
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-600 hover:text-white border border-rose-200 hover:border-rose-600 rounded-lg transition cursor-pointer"
                                  title="Instantly revoke society gate access"
                                >
                                  <Ban className="w-3 h-3" />
                                  <span>Blacklist</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 2: REPORTS (DAILY ATTENDANCE & BLACKLIST AUDIT) */}
      {/* ==================================================== */}
      {activeTab === "REPORTS" && (
        <div className="space-y-4">
          {/* Section 1: Daily Attendance Timesheet Log */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-[#0F172A] font-heading flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                  Daily Attendance Log &amp; Timesheets
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Downloadable timesheet of staff entry/exits for salary dispute resolution and audit.
                </p>
              </div>

              <button
                data-testid="staff-download-attendance-csv-btn"
                type="button"
                onClick={() => handleDownloadCsv("ATTENDANCE")}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl transition cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Timesheet CSV</span>
              </button>
            </div>

            {/* Date Filters */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">From Date</label>
                <input
                  data-testid="staff-report-start-date"
                  type="date"
                  value={reportStartDate}
                  onChange={(e) => setReportStartDate(e.target.value)}
                  className="px-3 py-1.5 border border-[#E2E8F0] rounded-xl text-xs bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">To Date</label>
                <input
                  data-testid="staff-report-end-date"
                  type="date"
                  value={reportEndDate}
                  onChange={(e) => setReportEndDate(e.target.value)}
                  className="px-3 py-1.5 border border-[#E2E8F0] rounded-xl text-xs bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">Category</label>
                <select
                  data-testid="staff-report-category-filter"
                  value={reportCategory}
                  onChange={(e) => setReportCategory(e.target.value)}
                  className="px-3 py-1.5 border border-[#E2E8F0] rounded-xl text-xs bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-blue-600 cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  {roleCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
              <table data-testid="staff-attendance-table" className="min-w-full divide-y divide-[#E2E8F0] text-xs">
                <thead className="bg-[#F8FAFC]">
                  <tr>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Staff Member</th>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Role</th>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Entry Time</th>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Exit Time</th>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Duration</th>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Flats Visited</th>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-white">
                  {attendanceReport.length === 0 ? (
                    <tr data-testid="staff-attendance-empty">
                      <td colSpan="7" className="text-center py-8 text-[#94A3B8]">
                        No attendance records found for selected period.
                      </td>
                    </tr>
                  ) : (
                    attendanceReport.map((row) => (
                      <tr key={row.log_id} data-testid={`staff-attendance-row-${row.log_id}`} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                          {row.staff_name}
                          <span className="block text-[11px] text-[#64748B] font-mono font-normal">
                            {row.phone_number}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-[#334155]">{row.role_category}</td>
                        <td className="px-4 py-2.5 text-[#334155] font-mono">
                          {new Date(row.entry_timestamp).toLocaleString([], {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </td>
                        <td className="px-4 py-2.5 text-[#334155] font-mono">
                          {row.exit_timestamp
                            ? new Date(row.exit_timestamp).toLocaleString([], {
                                dateStyle: "short",
                                timeStyle: "short",
                              })
                            : "-"}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                          {Math.floor(row.total_minutes_logged / 60)}h {row.total_minutes_logged % 60}m
                        </td>
                        <td className="px-4 py-2.5 text-[#334155] font-mono">
                          {row.flats_visited || "N/A"}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              row.status_label === "Inside Society"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-100 text-[#334155]"
                            }`}
                          >
                            {row.status_label}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2: Blacklist Audit Report */}
          <div className="bg-white rounded-2xl border border-rose-200 shadow-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-rose-900 font-heading flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-600" />
                  Blacklist Audit Registry
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Audited historical log of all banned individuals and the mandatory reasons recorded by administrators.
                </p>
              </div>

              <button
                data-testid="staff-download-blacklist-csv-btn"
                type="button"
                onClick={() => handleDownloadCsv("BLACKLIST")}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Blacklist CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
              <table data-testid="staff-blacklist-audit-table" className="min-w-full divide-y divide-[#E2E8F0] text-xs">
                <thead className="bg-rose-50/50">
                  <tr>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Timestamp</th>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Individual</th>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Role</th>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Action</th>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Mandatory Reason</th>
                    <th className="px-4 py-3 text-left font-bold text-[#64748B] uppercase tracking-wider text-[11px]">Enforced By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-white">
                  {blacklistReport.length === 0 ? (
                    <tr data-testid="staff-blacklist-audit-empty">
                      <td colSpan="6" className="text-center py-8 text-[#94A3B8]">
                        No blacklist audit events recorded.
                      </td>
                    </tr>
                  ) : (
                    blacklistReport.map((audit) => (
                      <tr key={audit.audit_id} data-testid={`staff-blacklist-audit-row-${audit.audit_id}`} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="px-4 py-2.5 text-[#64748B] font-mono">
                          {new Date(audit.action_timestamp).toLocaleString([], {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                          {audit.staff_name}
                          <span className="block text-[11px] text-[#64748B] font-mono font-normal">
                            {audit.phone_number}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-[#334155]">{audit.role_category}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                              audit.action_type === "Blacklist"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            {audit.action_type}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-rose-700 font-medium max-w-xs">
                          {audit.reason}
                        </td>
                        <td className="px-4 py-2.5 text-[#334155]">
                          {audit.reported_by_admin_name}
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

      {/* ==================================================== */}
      {/* MODAL 1: HIGH VISIBILITY BLACKLIST CONFIRMATION */}
      {/* ==================================================== */}
      {selectedStaffForBlacklist && (
        <div data-testid="staff-blacklist-modal" className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-modal border-2 border-rose-500">
            {/* Red Alert Header */}
            <div className="bg-rose-600 text-white p-5 flex items-start gap-4">
              <div className="p-2.5 bg-rose-700 rounded-xl shrink-0">
                <Ban className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-base font-bold font-heading">
                  Revoke Society Access &amp; Blacklist
                </h3>
                <p className="text-xs text-rose-100 mt-1">
                  This action immediately prevents this person from passing any society gate, logs a permanent audit entry, and terminates active visits.
                </p>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4">
              <div className="bg-rose-50 p-4 rounded-xl border border-rose-200">
                <p className="text-[11px] font-bold text-rose-800 uppercase tracking-wider">
                  Staff Member Details
                </p>
                <p className="text-sm font-bold text-[#0F172A] mt-1 font-heading">
                  {selectedStaffForBlacklist.full_name} ({selectedStaffForBlacklist.role_category})
                </p>
                <p className="text-xs text-[#64748B] font-mono mt-0.5">
                  Phone: {selectedStaffForBlacklist.phone_number}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0F172A] uppercase tracking-wider mb-1.5">
                  Reason for Blacklisting (Mandatory) *
                </label>
                <textarea
                  data-testid="staff-blacklist-reason-textarea"
                  rows="4"
                  value={blacklistReason}
                  onChange={(e) => setBlacklistReason(e.target.value)}
                  placeholder="Provide explicit reason (e.g., theft, misconduct, trespass, fake KYC credentials)..."
                  className="w-full px-3 py-2 border border-rose-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-200 focus:border-rose-500"
                  required
                />
                <span className="text-[11px] text-[#64748B] mt-1 block">
                  Minimum 5 characters required for administrative audit registry.
                </span>
              </div>
            </div>

            {/* Buttons */}
            <div className="bg-[#F8FAFC] px-6 py-4 border-t border-[#E2E8F0] flex items-center justify-end gap-2.5">
              <button
                data-testid="staff-blacklist-cancel-btn"
                type="button"
                onClick={() => setSelectedStaffForBlacklist(null)}
                className="px-4 py-2 text-xs font-semibold text-[#334155] bg-white hover:bg-slate-100 border border-[#E2E8F0] rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                data-testid="staff-blacklist-confirm-btn"
                type="button"
                disabled={isBlacklistSubmitting}
                onClick={handleExecuteBlacklist}
                className="px-5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition disabled:opacity-50 cursor-pointer"
              >
                {isBlacklistSubmitting ? "Enforcing Ban..." : "Confirm & Blacklist"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 2: REGISTER NEW STAFF */}
      {/* ==================================================== */}
      {isAddStaffModalOpen && (
        <div data-testid="staff-register-modal" className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-modal border border-[#E2E8F0] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0]">
              <h3 className="text-base font-bold text-[#0F172A] font-heading flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                  <Plus className="w-4 h-4" />
                </div>
                <span>Register New Daily Staff &amp; Helper</span>
              </h3>
              <button
                data-testid="staff-register-close-btn"
                type="button"
                onClick={() => setIsAddStaffModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStaff} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Full Name *
                  </label>
                  <input
                    data-testid="staff-register-name-input"
                    type="text"
                    required
                    value={newStaffForm.full_name}
                    onChange={(e) =>
                      setNewStaffForm({ ...newStaffForm, full_name: e.target.value })
                    }
                    placeholder="e.g. Meena Devi"
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-xl text-sm bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Phone Number *
                  </label>
                  <input
                    data-testid="staff-register-phone-input"
                    type="tel"
                    required
                    value={newStaffForm.phone_number}
                    onChange={(e) =>
                      setNewStaffForm({ ...newStaffForm, phone_number: e.target.value })
                    }
                    placeholder="10 digit mobile"
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-xl text-sm bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Category *
                  </label>
                  <select
                    data-testid="staff-register-category-select"
                    value={newStaffForm.role_category}
                    onChange={(e) =>
                      setNewStaffForm({ ...newStaffForm, role_category: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-xl text-sm bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-blue-600"
                  >
                    {roleCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Gender
                  </label>
                  <select
                    data-testid="staff-register-gender-select"
                    value={newStaffForm.gender}
                    onChange={(e) =>
                      setNewStaffForm({ ...newStaffForm, gender: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E2E8F0] rounded-xl text-sm bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* Photo Upload */}
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  Staff Photo *
                </label>
                <div className="flex items-center gap-3 p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl">
                  {newStaffForm.photo_url ? (
                    <img
                      src={newStaffForm.photo_url}
                      alt="Staff preview"
                      className="w-12 h-12 rounded-xl object-cover border border-[#E2E8F0] shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                      <Upload className="w-5 h-5" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <input
                      data-testid="staff-register-photo-input"
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadedPhotoName(file.name);
                        processUploadedFile(file, 360, (dataUrl) => {
                          setNewStaffForm((prev) => ({ ...prev, photo_url: dataUrl }));
                        });
                        e.target.value = "";
                      }}
                      className="w-full text-xs text-slate-500 file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                    />
                    {uploadedPhotoName && (
                      <p className="text-[11px] text-emerald-700 font-medium mt-1 truncate">
                        Attached: {uploadedPhotoName}
                      </p>
                    )}
                  </div>
                  {newStaffForm.photo_url && (
                    <button
                      data-testid="staff-register-photo-remove-btn"
                      type="button"
                      onClick={() => {
                        setNewStaffForm((prev) => ({ ...prev, photo_url: "" }));
                        setUploadedPhotoName("");
                      }}
                      className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer shrink-0"
                      title="Remove photo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Assigned Flats (Comma Separated)
                </label>
                <input
                  data-testid="staff-register-flats-input"
                  type="text"
                  value={newStaffForm.assigned_flats_raw}
                  onChange={(e) =>
                    setNewStaffForm({ ...newStaffForm, assigned_flats_raw: e.target.value })
                  }
                  placeholder="e.g. A-101, B-204, C-502"
                  className="w-full px-3 py-2 border border-[#E2E8F0] rounded-xl text-sm bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* KYC Details Section */}
              <div className="bg-[#F8FAFC] p-4 rounded-xl border border-[#E2E8F0] space-y-3">
                <h4 className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                  Identification &amp; Document Upload
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                      Identification Type *
                    </label>
                    <select
                      data-testid="staff-register-id-type-select"
                      value={newStaffForm.id_proof_type}
                      onChange={(e) =>
                        setNewStaffForm({ ...newStaffForm, id_proof_type: e.target.value })
                      }
                      className="w-full px-3 py-1.5 border border-[#E2E8F0] rounded-lg text-xs bg-white focus:outline-none focus:border-blue-600"
                    >
                      <option value="Aadhaar">Aadhaar Card</option>
                      <option value="Driving License">Driving License</option>
                      <option value="Voter ID">Voter ID</option>
                      <option value="PAN Card">PAN Card</option>
                      <option value="Passport">Passport</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                      ID Document Number
                    </label>
                    <input
                      data-testid="staff-register-id-number-input"
                      type="text"
                      value={newStaffForm.id_proof_number}
                      onChange={(e) =>
                        setNewStaffForm({ ...newStaffForm, id_proof_number: e.target.value })
                      }
                      placeholder="e.g. 5432-xxxx-xxxx"
                      className="w-full px-3 py-1.5 border border-[#E2E8F0] rounded-lg text-xs bg-white focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                {/* Upload Multiple Identification & KYC Documents */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-semibold text-[#334155]">
                      Upload Identity Proof Documents * (Aadhaar, Driving License, Police Verification, etc.)
                    </label>
                    <span className="text-[10px] font-bold text-[#64748B] bg-slate-200/70 px-2 py-0.5 rounded-full">
                      {newStaffDocuments.length} Attached
                    </span>
                  </div>

                  <div className="bg-white border border-[#E2E8F0] rounded-xl p-2.5 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        data-testid="staff-register-doc-type-select"
                        value={selectedUploadDocType}
                        onChange={(e) => setSelectedUploadDocType(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-[#E2E8F0] rounded-lg text-xs bg-[#F8FAFC] focus:outline-none focus:border-blue-600"
                      >
                        <option value="Aadhaar">Aadhaar Card</option>
                        <option value="Driving License">Driving License</option>
                        <option value="Police Verification">Police Verification</option>
                        <option value="Voter ID">Voter ID</option>
                        <option value="PAN Card">PAN Card</option>
                        <option value="Passport">Passport</option>
                        <option value="Other">Other Document</option>
                      </select>

                      <input
                        data-testid="staff-register-doc-input"
                        type="file"
                        accept=".pdf,image/png,image/jpeg,image/jpg,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const docType = selectedUploadDocType;
                          processUploadedFile(file, 540, (dataUrl) => {
                            setNewStaffDocuments((prev) => [
                              ...prev,
                              {
                                document_id: `doc-${Date.now()}-${prev.length}`,
                                document_title: docType,
                                document_type: docType,
                                file_name: file.name,
                                file_path_or_url: dataUrl,
                              },
                            ]);
                          });
                          e.target.value = "";
                        }}
                        className="w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                      />
                    </div>

                    {newStaffDocuments.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {newStaffDocuments.map((docItem, idx) => (
                          <div
                            key={docItem.document_id}
                            className="flex items-center justify-between p-2 bg-emerald-50/70 border border-emerald-200 rounded-lg text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <FileCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span className="font-bold text-emerald-950 shrink-0">
                                {docItem.document_title}:
                              </span>
                              <span className="text-emerald-800 truncate">{docItem.file_name}</span>
                            </div>
                            <button
                              data-testid={`staff-register-doc-remove-btn-${idx}`}
                              type="button"
                              onClick={() =>
                                setNewStaffDocuments((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-rose-500 hover:text-rose-700 p-1 hover:bg-rose-50 rounded cursor-pointer shrink-0"
                              title="Remove document"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    data-testid="staff-register-id-verified-checkbox"
                    type="checkbox"
                    id="id_verified_chk"
                    checked={newStaffForm.is_id_proof_verified}
                    onChange={(e) =>
                      setNewStaffForm({
                        ...newStaffForm,
                        is_id_proof_verified: e.target.checked,
                      })
                    }
                    className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
                  />
                  <label htmlFor="id_verified_chk" className="text-xs text-[#334155] font-medium cursor-pointer">
                    Mark ID proof as verified (Physical document checked)
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-end gap-2.5">
                <button
                  data-testid="staff-register-cancel-btn"
                  type="button"
                  onClick={() => setIsAddStaffModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#334155] bg-white hover:bg-slate-100 border border-[#E2E8F0] rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  data-testid="staff-register-submit-btn"
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs cursor-pointer"
                >
                  Register Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 3: VERIFICATION DOCUMENTS & CHECKLIST (Same as Wings, Flats & Residents) */}
      {/* ==================================================== */}
      {viewingStaffDocs && (
        <div data-testid="staff-docs-modal" className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded-2xl w-full max-w-xl p-6 space-y-4 max-h-[85vh] flex flex-col shadow-modal">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0F172A] font-heading flex items-center gap-2">
                  <FileCheck className="w-5 h-5 text-blue-600" />
                  <span>Verification Documents &amp; Checklist</span>
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Staff: <strong className="text-[#0F172A]">{viewingStaffDocs.full_name}</strong> ({viewingStaffDocs.role_category}) •{" "}
                  <span className="font-mono text-emerald-700 font-semibold">{viewingStaffDocs.phone_number}</span>
                </p>
              </div>
              <button
                data-testid="staff-docs-close-btn"
                type="button"
                onClick={() => setViewingStaffDocs(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* List of Uploaded Documents */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {(() => {
                let parsedUploadedDocs = [];
                const rawDocVal = viewingStaffDocs.id_proof_document_url;
                if (rawDocVal) {
                  if (typeof rawDocVal === "string" && rawDocVal.trim().startsWith("[")) {
                    try {
                      const arr = JSON.parse(rawDocVal);
                      if (Array.isArray(arr)) {
                        parsedUploadedDocs = arr;
                      }
                    } catch {
                      parsedUploadedDocs = [];
                    }
                  } else {
                    parsedUploadedDocs = [
                      {
                        document_id: "id-doc",
                        document_title: `${viewingStaffDocs.id_proof_type || "Aadhaar"} Card`,
                        document_type: viewingStaffDocs.id_proof_type || "ID_PROOF",
                        file_name: viewingStaffDocs.id_proof_number
                          ? `${viewingStaffDocs.id_proof_type || "ID"}_${viewingStaffDocs.id_proof_number}`
                          : `${viewingStaffDocs.full_name}_ID_Proof`,
                        file_path_or_url: rawDocVal,
                      },
                    ];
                  }
                }

                const staffDocsList = [
                  ...parsedUploadedDocs,
                  viewingStaffDocs.photo_url
                    ? {
                        document_id: "photo-doc",
                        document_title: "Staff Photograph",
                        document_type: "STAFF_PHOTO",
                        file_name: `${viewingStaffDocs.full_name}_Photo`,
                        file_path_or_url: viewingStaffDocs.photo_url,
                      }
                    : null,
                  viewingStaffDocs.police_verification_doc_url
                    ? {
                        document_id: "police-doc",
                        document_title: "Police Verification Certificate",
                        document_type: "POLICE_VERIFICATION",
                        file_name: `${viewingStaffDocs.full_name}_Police_Verification`,
                        file_path_or_url: viewingStaffDocs.police_verification_doc_url,
                      }
                    : null,
                ].filter(Boolean);

                if (staffDocsList.length === 0) {
                  return (
                    <div data-testid="staff-docs-empty" className="py-12 text-center text-slate-400 italic text-xs space-y-2">
                      <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                      <p>No verification documents uploaded for this staff member yet.</p>
                    </div>
                  );
                }

                return staffDocsList.map((docRecord) => (
                  <div
                    key={docRecord.document_id}
                    data-testid={`staff-docs-item-${docRecord.document_id}`}
                    className="p-3 bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-xl flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-600 shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {docRecord.document_title}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2">
                          <span className="font-mono">{docRecord.document_type}</span>
                          <span>• {docRecord.file_name}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        data-testid={`staff-docs-preview-btn-${docRecord.document_id}`}
                        type="button"
                        onClick={() => setPreviewingDocument(docRecord)}
                        className="px-2.5 py-1.5 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold shadow-2xs transition-all cursor-pointer flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                    </div>
                  </div>
                ));
              })()}
            </div>

            {/* Modal Footer with quick KYC verify/activate actions */}
            <div className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
              <div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-md border ${
                    viewingStaffDocs.status === "Active"
                      ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                      : viewingStaffDocs.status === "Blacklisted"
                      ? "text-rose-700 bg-rose-50 border-rose-200"
                      : "text-amber-700 bg-amber-50 border-amber-200"
                  }`}
                >
                  Status: {viewingStaffDocs.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!viewingStaffDocs.is_id_proof_verified && (
                  <button
                    data-testid="staff-docs-verify-id-btn"
                    type="button"
                    onClick={async () => {
                      const res = await fetch(`/api/admin/staff/${viewingStaffDocs.staff_id}`, {
                        method: "PUT",
                        headers: getAuthHeaders(),
                        body: JSON.stringify({ is_id_proof_verified: true }),
                      });
                      if (res.ok) {
                        showFeedback("ID Proof verified.");
                        setViewingStaffDocs((prev) => (prev ? { ...prev, is_id_proof_verified: true } : null));
                        fetchRoster();
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer"
                  >
                    Verify ID Proof
                  </button>
                )}

                {viewingStaffDocs.police_verification_status !== "Verified" && (
                  <button
                    data-testid="staff-docs-verify-police-btn"
                    type="button"
                    onClick={async () => {
                      const res = await fetch(`/api/admin/staff/${viewingStaffDocs.staff_id}`, {
                        method: "PUT",
                        headers: getAuthHeaders(),
                        body: JSON.stringify({ police_verification_status: "Verified" }),
                      });
                      if (res.ok) {
                        showFeedback("Police Verification verified.");
                        setViewingStaffDocs((prev) =>
                          prev ? { ...prev, police_verification_status: "Verified" } : null
                        );
                        fetchRoster();
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                  >
                    Verify Police Doc
                  </button>
                )}

                {viewingStaffDocs.status !== "Active" && viewingStaffDocs.status !== "Blacklisted" && (
                  <button
                    data-testid="staff-docs-activate-btn"
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await fetch(`/api/admin/staff/${viewingStaffDocs.staff_id}`, {
                          method: "PUT",
                          headers: getAuthHeaders(),
                          body: JSON.stringify({ status: "Active" }),
                        });
                        const data = await res.json();
                        if (data.success) {
                          showFeedback("Profile activated.");
                          setViewingStaffDocs(null);
                          fetchRoster();
                        } else {
                          showFeedback(data.message, true);
                        }
                      } catch (e) {
                        showFeedback("Activation error.", true);
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-bold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
                  >
                    Activate Profile
                  </button>
                )}

                <button
                  data-testid="staff-docs-footer-close-btn"
                  type="button"
                  onClick={() => setViewingStaffDocs(null)}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold rounded-lg text-xs shadow-2xs transition-all cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL 5: DOCUMENT PREVIEW MODAL (Same as Wings, Flats & Residents) */}
      {/* ==================================================== */}
      {previewingDocument && (
        <div data-testid="staff-doc-preview-modal" className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded-2xl w-full max-w-2xl p-6 space-y-4 max-h-[90vh] flex flex-col shadow-modal">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A] font-heading">
                    {previewingDocument.document_title || previewingDocument.file_name}
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Type: <span className="font-mono font-semibold text-blue-700">{previewingDocument.document_type}</span> • File: {previewingDocument.file_name}
                  </p>
                </div>
              </div>
              <button
                data-testid="staff-doc-preview-close-btn"
                type="button"
                onClick={() => setPreviewingDocument(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Document Viewer Frame */}
            <div className="flex-1 bg-slate-100 rounded-xl overflow-hidden border border-slate-200 min-h-[350px] max-h-[550px] flex items-center justify-center p-2">
              {(() => {
                const docUrl = previewingDocument.file_path_or_url || "";
                const fileNameLower = (previewingDocument.file_name || "").toLowerCase();
                const isImage =
                  docUrl.startsWith("data:image/") ||
                  fileNameLower.endsWith(".png") ||
                  fileNameLower.endsWith(".jpg") ||
                  fileNameLower.endsWith(".jpeg") ||
                  fileNameLower.endsWith(".webp") ||
                  fileNameLower.endsWith(".svg");
                const isPdf =
                  docUrl.startsWith("data:application/pdf") ||
                  fileNameLower.endsWith(".pdf");

                if (isImage) {
                  return (
                    <div className="w-full h-full flex items-center justify-center p-2 bg-slate-900/5 rounded-lg overflow-auto">
                      <img
                        src={docUrl}
                        alt={previewingDocument.document_title}
                        className="max-h-[500px] max-w-full object-contain rounded-lg shadow-md border border-slate-200 bg-white"
                      />
                    </div>
                  );
                }

                if (isPdf) {
                  return (
                    <iframe
                      src={docUrl}
                      title={previewingDocument.document_title}
                      className="w-full h-full rounded-lg border-0 min-h-[450px]"
                    />
                  );
                }

                return (
                  <div className="text-center p-8 space-y-3">
                    <FileText className="w-12 h-12 text-slate-400 mx-auto" />
                    <div className="text-sm font-bold text-slate-800">
                      {previewingDocument.file_name}
                    </div>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      Document ready for verification (PDF / Image). You can view or download the attachment file.
                    </p>
                    {docUrl && (
                      <a
                        href={docUrl}
                        download={previewingDocument.file_name}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download File</span>
                      </a>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
              <span className="text-xs text-slate-500">
                Audit record maintained in compliance with society bylaws.
              </span>
              <div className="flex items-center gap-2">
                {previewingDocument.file_path_or_url && (
                  <a
                    data-testid="staff-doc-preview-download-link"
                    href={previewingDocument.file_path_or_url}
                    download={previewingDocument.file_name}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                )}
                <button
                  data-testid="staff-doc-preview-footer-close-btn"
                  type="button"
                  onClick={() => setPreviewingDocument(null)}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold rounded-lg text-xs shadow-2xs transition-all cursor-pointer"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
