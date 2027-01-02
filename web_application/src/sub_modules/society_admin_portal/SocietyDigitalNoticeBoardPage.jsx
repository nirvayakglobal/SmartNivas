import React, { useState, useEffect, useMemo } from "react";
import {
  Bell,
  PlusCircle,
  Clock,
  User,
  CheckCircle,
  AlertCircle,
  Megaphone,
  X,
  Search,
  RefreshCw,
  Calendar,
  ArrowRight,
  Copy,
  Check,
  Eye,
  LayoutGrid,
  List,
  Paperclip,
  FileText,
  FileImage,
  Trash2,
  Upload,
  Download,
} from "lucide-react";

const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB per file

const formatFileSize = (bytesCount) => {
  if (!bytesCount || bytesCount <= 0) return "";
  if (bytesCount < 1024) return `${bytesCount} B`;
  if (bytesCount < 1024 * 1024) return `${(bytesCount / 1024).toFixed(1)} KB`;
  return `${(bytesCount / (1024 * 1024)).toFixed(2)} MB`;
};

const isImageAttachment = (docItem) => {
  const url = (docItem?.file_path_or_url || "").toLowerCase();
  const mime = (docItem?.file_mime_type || "").toLowerCase();
  const name = (docItem?.file_name || "").toLowerCase();
  return (
    url.startsWith("data:image/") ||
    mime.startsWith("image/") ||
    name.endsWith(".png") ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg")
  );
};

const isPdfAttachment = (docItem) => {
  const url = (docItem?.file_path_or_url || "").toLowerCase();
  const mime = (docItem?.file_mime_type || "").toLowerCase();
  const name = (docItem?.file_name || "").toLowerCase();
  return (
    url.startsWith("data:application/pdf") ||
    mime === "application/pdf" ||
    name.endsWith(".pdf")
  );
};

export function SocietyDigitalNoticeBoardPage() {
  const [societyNoticesList, setSocietyNoticesList] = useState([]);
  const [isLoadingNotices, setIsLoadingNotices] = useState(true);
  const [isPublishingNoticeModalOpen, setIsPublishingNoticeModalOpen] =
    useState(false);

  // Filters & View State
  const [searchKeyword, setSearchKeyword] = useState("");
  const [timeframeFilter, setTimeframeFilter] = useState("ALL"); // ALL, LAST_7_DAYS, THIS_MONTH, OLDER
  const [publisherFilter, setPublisherFilter] = useState("ALL");
  const [viewMode, setViewMode] = useState("GRID"); // GRID | LIST

  // Detail Preview & Copy Feedback
  const [selectedNoticeForPreview, setSelectedNoticeForPreview] =
    useState(null);
  const [previewingDocument, setPreviewingDocument] = useState(null);
  const [copiedNoticeId, setCopiedNoticeId] = useState(null);

  // New Notice State
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBodyContent, setNoticeBodyContent] = useState("");
  const [noticeAttachments, setNoticeAttachments] = useState([]);
  const [isSubmittingNotice, setIsSubmittingNotice] = useState(false);
  const [noticeFeedbackMessage, setNoticeFeedbackMessage] = useState("");
  const [noticeErrorMessage, setNoticeErrorMessage] = useState("");

  const fetchNotices = async () => {
    setIsLoadingNotices(true);
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch("/api/admin/notices", {
        headers: { Authorization: `Bearer ${storedAuthToken}` },
      });
      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        setSocietyNoticesList(responseJsonData.data || []);
      }
    } catch (networkError) {
      console.error("Failed to load notices:", networkError);
    } finally {
      setIsLoadingNotices(false);
    }
  };

  useEffect(() => {
    fetchNotices();
  }, []);

  const handleClosePublishModal = () => {
    setIsPublishingNoticeModalOpen(false);
    setNoticeErrorMessage("");
  };

  const handleNoticeAttachmentsChange = (fileChangeEvent) => {
    const selectedFiles = Array.from(fileChangeEvent.target.files || []);
    if (selectedFiles.length === 0) return;

    setNoticeErrorMessage("");
    const allowedExtensions = [".pdf", ".jpg", ".jpeg", ".png"];
    const allowedMimeTypes = [
      "application/pdf",
      "image/jpeg",
      "image/jpg",
      "image/png",
    ];

    selectedFiles.forEach((selectedFile) => {
      const lowerName = selectedFile.name.toLowerCase();
      const lowerMime = (selectedFile.type || "").toLowerCase();
      const hasValidExt = allowedExtensions.some((ext) =>
        lowerName.endsWith(ext)
      );
      const hasValidMime = allowedMimeTypes.includes(lowerMime);

      if (!hasValidExt && !hasValidMime) {
        setNoticeErrorMessage(
          `Unsupported file "${selectedFile.name}". Only PDF, JPEG, and PNG files are allowed.`
        );
        return;
      }

      if (selectedFile.size > MAX_ATTACHMENT_SIZE_BYTES) {
        setNoticeErrorMessage(
          `File "${selectedFile.name}" exceeds the 5 MB limit.`
        );
        return;
      }

      const fileReader = new FileReader();
      fileReader.onload = () => {
        setNoticeAttachments((existingDocs) => [
          ...existingDocs,
          {
            file_name: selectedFile.name,
            file_mime_type:
              selectedFile.type ||
              (lowerName.endsWith(".pdf") ? "application/pdf" : "image/jpeg"),
            file_path_or_url: fileReader.result,
            file_size_bytes: selectedFile.size,
          },
        ]);
      };
      fileReader.readAsDataURL(selectedFile);
    });

    fileChangeEvent.target.value = "";
  };

  const handlePublishNoticeSubmit = async (formSubmitEvent) => {
    formSubmitEvent.preventDefault();
    setIsSubmittingNotice(true);
    setNoticeFeedbackMessage("");
    setNoticeErrorMessage("");

    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch("/api/admin/notices", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${storedAuthToken}`,
        },
        body: JSON.stringify({
          notice_title: noticeTitle,
          notice_body_content: noticeBodyContent,
          attachments: noticeAttachments,
        }),
      });

      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        setNoticeFeedbackMessage(responseJsonData.message);
        setNoticeTitle("");
        setNoticeBodyContent("");
        setNoticeAttachments([]);
        setIsPublishingNoticeModalOpen(false);
        fetchNotices();
      } else {
        setNoticeErrorMessage(
          responseJsonData.message || "Failed to publish notice."
        );
      }
    } catch (networkError) {
      setNoticeErrorMessage("Network error publishing notice.");
    } finally {
      setIsSubmittingNotice(false);
    }
  };

  const handleCopyNotice = (noticeRecord) => {
    const formattedText = `${noticeRecord.notice_title}\n\n${noticeRecord.notice_body_content}`;
    navigator.clipboard.writeText(formattedText);
    setCopiedNoticeId(noticeRecord.notice_id);
    setTimeout(() => setCopiedNoticeId(null), 2000);
  };

  const formatNoticeDate = (dateValue) => {
    if (!dateValue) return "—";
    return new Date(dateValue).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatNoticeDateTime = (dateValue) => {
    if (!dateValue) return "—";
    return new Date(dateValue).toLocaleString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const isWithinLast7Days = (dateValue) => {
    if (!dateValue) return false;
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    return new Date(dateValue) >= sevenDaysAgo;
  };

  const isInCurrentMonth = (dateValue) => {
    if (!dateValue) return false;
    const dateObj = new Date(dateValue);
    const now = new Date();
    return (
      dateObj.getMonth() === now.getMonth() &&
      dateObj.getFullYear() === now.getFullYear()
    );
  };

  // KPI Metrics
  const totalNoticesCount = societyNoticesList.length;
  const thisMonthNoticesCount = useMemo(
    () => societyNoticesList.filter((n) => isInCurrentMonth(n.created_at)).length,
    [societyNoticesList]
  );
  const last7DaysNoticesCount = useMemo(
    () => societyNoticesList.filter((n) => isWithinLast7Days(n.created_at)).length,
    [societyNoticesList]
  );
  const latestNoticeRecord = societyNoticesList[0] || null;

  // Unique publishers for dropdown filter
  const uniquePublishers = useMemo(() => {
    const names = new Set();
    societyNoticesList.forEach((n) => {
      if (n.publisher_name) names.add(n.publisher_name);
    });
    return Array.from(names).sort();
  }, [societyNoticesList]);

  // Filtered notices
  const filteredNotices = useMemo(() => {
    const normalizedSearch = searchKeyword.trim().toLowerCase();
    return societyNoticesList.filter((noticeRecord) => {
      if (normalizedSearch) {
        const matchesTitle = (noticeRecord.notice_title || "")
          .toLowerCase()
          .includes(normalizedSearch);
        const matchesBody = (noticeRecord.notice_body_content || "")
          .toLowerCase()
          .includes(normalizedSearch);
        const matchesPublisher = (noticeRecord.publisher_name || "")
          .toLowerCase()
          .includes(normalizedSearch);
        if (!matchesTitle && !matchesBody && !matchesPublisher) return false;
      }

      if (
        publisherFilter !== "ALL" &&
        noticeRecord.publisher_name !== publisherFilter
      ) {
        return false;
      }

      if (timeframeFilter === "LAST_7_DAYS") {
        return isWithinLast7Days(noticeRecord.created_at);
      }
      if (timeframeFilter === "THIS_MONTH") {
        return isInCurrentMonth(noticeRecord.created_at);
      }
      if (timeframeFilter === "OLDER") {
        return !isInCurrentMonth(noticeRecord.created_at);
      }

      return true;
    });
  }, [societyNoticesList, searchKeyword, timeframeFilter, publisherFilter]);

  const hasActiveFilters =
    searchKeyword.trim() !== "" ||
    timeframeFilter !== "ALL" ||
    publisherFilter !== "ALL";

  const handleResetFilters = () => {
    setSearchKeyword("");
    setTimeframeFilter("ALL");
    setPublisherFilter("ALL");
  };

  return (
    <div className="space-y-4 relative pb-10">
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
            <Megaphone className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] font-heading">
              Society Digital Notice Board
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Broadcast official circulars, AGM reminders, and maintenance updates with PDF or image attachments
            </p>
          </div>
        </div>
      </div>

      {/* Global Alerts / Feedback */}
      {noticeFeedbackMessage && (
        <div
          data-testid="notice-feedback-banner"
          className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-xs"
        >
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{noticeFeedbackMessage}</span>
          </div>
          <button
            data-testid="notice-feedback-dismiss-btn"
            type="button"
            onClick={() => setNoticeFeedbackMessage("")}
            className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          data-testid="notice-kpi-total-card"
          type="button"
          onClick={() => setTimeframeFilter("ALL")}
          className="bg-white border border-[#E2E8F0] hover:border-blue-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">
                Total Circulars
              </div>
              <div className="text-2xl font-extrabold text-[#0F172A] font-heading leading-tight">
                {totalNoticesCount}
              </div>
              <div className="text-xs text-[#64748B] truncate">
                Official Society Notices
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="notice-kpi-month-card"
          type="button"
          onClick={() => setTimeframeFilter("THIS_MONTH")}
          className="bg-white border border-[#E2E8F0] hover:border-emerald-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">
                This Month
              </div>
              <div className="text-2xl font-extrabold text-emerald-700 font-heading leading-tight">
                {thisMonthNoticesCount}
              </div>
              <div className="text-xs text-emerald-600 font-medium truncate">
                Current Month Broadcasts
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="notice-kpi-7days-card"
          type="button"
          onClick={() => setTimeframeFilter("LAST_7_DAYS")}
          className="bg-white border border-[#E2E8F0] hover:border-indigo-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">
                Last 7 Days
              </div>
              <div className="text-2xl font-extrabold text-indigo-700 font-heading leading-tight">
                {last7DaysNoticesCount}
              </div>
              <div className="text-xs text-indigo-600 font-medium truncate">
                Recent Updates
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          data-testid="notice-kpi-latest-card"
          type="button"
          onClick={() => {
            if (latestNoticeRecord) {
              setSelectedNoticeForPreview(latestNoticeRecord);
            } else {
              setNoticeErrorMessage("");
              setIsPublishingNoticeModalOpen(true);
            }
          }}
          className="bg-white border border-[#E2E8F0] hover:border-amber-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">
                Latest Broadcast
              </div>
              <div className="text-base font-extrabold text-[#0F172A] font-heading leading-tight truncate">
                {latestNoticeRecord
                  ? formatNoticeDate(latestNoticeRecord.created_at)
                  : "None"}
              </div>
              <div className="text-xs text-amber-600 font-medium truncate">
                {latestNoticeRecord
                  ? `By ${latestNoticeRecord.publisher_name}`
                  : "Ready to Broadcast"}
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>
      </div>

      {/* Single-Line Search, Filters, View Switcher, Refresh & Action Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-2.5 shadow-card flex flex-wrap xl:flex-nowrap items-center justify-between gap-2">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
          <div className="relative w-56 sm:w-72 shrink-0">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-2.5" />
            <input
              data-testid="notice-search-input"
              type="text"
              placeholder="Search title, content, or publisher..."
              value={searchKeyword}
              onChange={(event) => setSearchKeyword(event.target.value)}
              className="w-full pl-8 pr-7 py-1.5 text-xs border border-[#E2E8F0] rounded-xl text-[#0F172A] font-medium bg-[#F8FAFC] focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
            {searchKeyword && (
              <button
                data-testid="notice-search-clear-btn"
                type="button"
                onClick={() => setSearchKeyword("")}
                title="Clear search"
                className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            data-testid="notice-timeframe-select"
            value={timeframeFilter}
            onChange={(e) => setTimeframeFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-blue-600 cursor-pointer shrink-0"
          >
            <option value="ALL">Period: All Time</option>
            <option value="LAST_7_DAYS">Last 7 Days</option>
            <option value="THIS_MONTH">This Month</option>
            <option value="OLDER">Older</option>
          </select>

          {uniquePublishers.length > 1 && (
            <select
              data-testid="notice-publisher-select"
              value={publisherFilter}
              onChange={(e) => setPublisherFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-white border border-[#E2E8F0] rounded-xl focus:outline-none focus:border-blue-600 cursor-pointer shrink-0"
            >
              <option value="ALL">Publisher: All</option>
              {uniquePublishers.map((publisherName) => (
                <option key={publisherName} value={publisherName}>
                  {publisherName}
                </option>
              ))}
            </select>
          )}

          <button
            data-testid="notice-refresh-btn"
            type="button"
            onClick={fetchNotices}
            title="Refresh notices"
            className="flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-50 text-[#334155] border border-[#E2E8F0] rounded-xl text-xs font-semibold transition-all shadow-xs cursor-pointer shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoadingNotices ? "animate-spin" : ""}`}
            />
            <span className="hidden 2xl:inline">Refresh</span>
          </button>

          {hasActiveFilters && (
            <button
              data-testid="notice-reset-filters-btn"
              type="button"
              onClick={handleResetFilters}
              className="px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-xl transition-colors cursor-pointer shrink-0"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          {/* View Switcher */}
          <div className="inline-flex items-center bg-[#F1F5F9] p-0.5 rounded-xl border border-[#E2E8F0]">
            <button
              data-testid="notice-view-grid-btn"
              type="button"
              onClick={() => setViewMode("GRID")}
              title="Card grid view"
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === "GRID"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </button>
            <button
              data-testid="notice-view-list-btn"
              type="button"
              onClick={() => setViewMode("LIST")}
              title="Compact list view"
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                viewMode === "LIST"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">List</span>
            </button>
          </div>

          <button
            data-testid="notice-publish-open-btn"
            type="button"
            onClick={() => {
              setNoticeErrorMessage("");
              setIsPublishingNoticeModalOpen(true);
            }}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-3.5 py-1.5 rounded-xl text-xs shadow-sm transition-all cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Publish New Notice</span>
          </button>
        </div>
      </div>

      {/* Notices Feed */}
      {isLoadingNotices ? (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-16 text-center text-[#94A3B8] text-sm shadow-card">
          Loading digital notices...
        </div>
      ) : filteredNotices.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-16 text-center text-[#94A3B8] text-sm space-y-3 shadow-card">
          <Megaphone className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="italic">
            {societyNoticesList.length === 0
              ? 'No notices published yet. Click "Publish New Notice" to broadcast circulars to residents.'
              : "No circulars match your current search or filter."}
          </p>
          {societyNoticesList.length === 0 ? (
            <button
              data-testid="notice-empty-publish-btn"
              type="button"
              onClick={() => {
                setNoticeErrorMessage("");
                setIsPublishingNoticeModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-xl text-xs shadow-sm transition-all cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Publish First Notice</span>
            </button>
          ) : (
            <button
              data-testid="notice-empty-reset-btn"
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 border border-[#E2E8F0] text-[#334155] font-semibold px-4 py-2 rounded-xl text-xs shadow-xs transition-all cursor-pointer"
            >
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      ) : viewMode === "GRID" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredNotices.map((noticeRecord) => {
            const isRecent = isWithinLast7Days(noticeRecord.created_at);
            const isCopied = copiedNoticeId === noticeRecord.notice_id;
            const attachmentsList = noticeRecord.attachments || [];
            return (
              <div
                key={noticeRecord.notice_id}
                data-testid={`notice-card-${noticeRecord.notice_id}`}
                className="bg-white border border-[#E2E8F0] hover:border-blue-300 rounded-2xl p-5 shadow-card hover:shadow-floating transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                        Official Circular
                      </span>
                      <span className="text-[10px] font-mono font-semibold text-[#64748B] bg-[#F1F5F9] border border-[#E2E8F0] px-2 py-0.5 rounded-md">
                        #{noticeRecord.notice_id}
                      </span>
                      {isRecent && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                          Recent
                        </span>
                      )}
                      {attachmentsList.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                          <Paperclip className="w-3 h-3" />
                          <span>
                            {attachmentsList.length}{" "}
                            {attachmentsList.length === 1 ? "File" : "Files"}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 text-xs font-mono text-[#64748B] shrink-0">
                      <Clock className="w-3.5 h-3.5 text-[#94A3B8]" />
                      <span>{formatNoticeDate(noticeRecord.created_at)}</span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-[#0F172A] font-heading leading-snug">
                      {noticeRecord.notice_title}
                    </h3>
                    <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-wrap mt-2 line-clamp-4">
                      {noticeRecord.notice_body_content}
                    </p>
                  </div>

                  {attachmentsList.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {attachmentsList.slice(0, 3).map((docItem, idx) => (
                        <button
                          key={docItem.attachment_id || `att-${idx}`}
                          data-testid={`notice-card-att-${noticeRecord.notice_id}-${idx}`}
                          type="button"
                          onClick={() => setPreviewingDocument(docItem)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAFC] hover:bg-blue-50 border border-[#E2E8F0] hover:border-blue-200 text-xs text-[#334155] hover:text-blue-700 transition-colors cursor-pointer max-w-[200px]"
                          title={`Preview ${docItem.file_name}`}
                        >
                          {isImageAttachment(docItem) ? (
                            <FileImage className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          )}
                          <span className="truncate font-medium">
                            {docItem.file_name}
                          </span>
                        </button>
                      ))}
                      {attachmentsList.length > 3 && (
                        <button
                          data-testid={`notice-card-more-att-${noticeRecord.notice_id}`}
                          type="button"
                          onClick={() =>
                            setSelectedNoticeForPreview(noticeRecord)
                          }
                          className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#334155] cursor-pointer"
                        >
                          +{attachmentsList.length - 3} more
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs text-[#64748B] min-w-0">
                    <User className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                    <span className="truncate">
                      By{" "}
                      <span className="font-semibold text-[#334155]">
                        {noticeRecord.publisher_name}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      data-testid={`notice-copy-btn-${noticeRecord.notice_id}`}
                      type="button"
                      onClick={() => handleCopyNotice(noticeRecord)}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] rounded-lg transition-colors cursor-pointer"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>

                    <button
                      data-testid={`notice-view-btn-${noticeRecord.notice_id}`}
                      type="button"
                      onClick={() => setSelectedNoticeForPreview(noticeRecord)}
                      className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden">
          <div className="divide-y divide-[#E2E8F0]">
            {filteredNotices.map((noticeRecord) => {
              const isRecent = isWithinLast7Days(noticeRecord.created_at);
              const isCopied = copiedNoticeId === noticeRecord.notice_id;
              const attachmentsList = noticeRecord.attachments || [];
              return (
                <div
                  key={noticeRecord.notice_id}
                  data-testid={`notice-row-${noticeRecord.notice_id}`}
                  className="p-4 sm:px-6 hover:bg-[#F8FAFC] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono font-semibold text-[#64748B] bg-[#F1F5F9] border border-[#E2E8F0] px-1.5 py-0.5 rounded">
                        #{noticeRecord.notice_id}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                        Official Circular
                      </span>
                      {isRecent && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                          Recent
                        </span>
                      )}
                      {attachmentsList.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                          <Paperclip className="w-3 h-3" />
                          <span>{attachmentsList.length}</span>
                        </span>
                      )}
                      <span className="text-xs font-mono text-[#64748B]">
                        {formatNoticeDate(noticeRecord.created_at)}
                      </span>
                      <span className="text-xs text-[#64748B]">
                        · By {noticeRecord.publisher_name}
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-[#0F172A] font-heading truncate">
                      {noticeRecord.notice_title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#64748B] line-clamp-1">
                      {noticeRecord.notice_body_content}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      data-testid={`notice-copy-btn-${noticeRecord.notice_id}`}
                      type="button"
                      onClick={() => handleCopyNotice(noticeRecord)}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#334155] bg-white hover:bg-slate-50 border border-[#E2E8F0] rounded-xl transition-colors cursor-pointer"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>

                    <button
                      data-testid={`notice-view-btn-${noticeRecord.notice_id}`}
                      type="button"
                      onClick={() => setSelectedNoticeForPreview(noticeRecord)}
                      className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Read</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Circular Detail Preview Modal */}
      {selectedNoticeForPreview && (
        <div
          data-testid="notice-detail-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-sm p-4"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-2xl w-full max-w-xl p-6 space-y-4 shadow-modal max-h-[90vh] flex flex-col">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                    Official Circular
                  </span>
                  <span className="text-[10px] font-mono font-semibold text-[#64748B] bg-[#F1F5F9] border border-[#E2E8F0] px-2 py-0.5 rounded-md">
                    #{selectedNoticeForPreview.notice_id}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-[#0F172A] font-heading">
                  {selectedNoticeForPreview.notice_title}
                </h3>
              </div>

              <button
                data-testid="notice-detail-close-x-btn"
                type="button"
                onClick={() => setSelectedNoticeForPreview(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5">
              <div className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#94A3B8]" />
                <span>
                  Published by{" "}
                  <span className="font-semibold text-[#0F172A]">
                    {selectedNoticeForPreview.publisher_name}
                  </span>
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-mono">
                <Clock className="w-3.5 h-3.5 text-[#94A3B8]" />
                <span>
                  {formatNoticeDateTime(selectedNoticeForPreview.created_at)}
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              <div className="text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">
                {selectedNoticeForPreview.notice_body_content}
              </div>

              {(selectedNoticeForPreview.attachments || []).length > 0 && (
                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-blue-600" />
                      <span>
                        Attached Documents (
                        {selectedNoticeForPreview.attachments.length})
                      </span>
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {selectedNoticeForPreview.attachments.map(
                      (docItem, idx) => (
                        <div
                          key={docItem.attachment_id || `preview-att-${idx}`}
                          className="flex items-center justify-between gap-2 p-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isImageAttachment(docItem) ? (
                              <FileImage className="w-4 h-4 text-indigo-600 shrink-0" />
                            ) : (
                              <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                            )}
                            <span className="font-semibold text-[#0F172A] truncate">
                              {docItem.file_name}
                            </span>
                            {docItem.file_size_bytes && (
                              <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                                ({formatFileSize(docItem.file_size_bytes)})
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              data-testid={`notice-detail-att-preview-btn-${idx}`}
                              type="button"
                              onClick={() => setPreviewingDocument(docItem)}
                              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Preview</span>
                            </button>
                            <a
                              data-testid={`notice-detail-att-download-link-${idx}`}
                              href={docItem.file_path_or_url}
                              download={docItem.file_name}
                              className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#334155] bg-white hover:bg-slate-100 border border-[#E2E8F0] rounded-lg transition-colors"
                              title="Download file"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                data-testid="notice-detail-copy-btn"
                type="button"
                onClick={() => handleCopyNotice(selectedNoticeForPreview)}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#334155] bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] rounded-xl transition-colors cursor-pointer"
              >
                {copiedNoticeId === selectedNoticeForPreview.notice_id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied Circular</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                    <span>Copy Circular</span>
                  </>
                )}
              </button>
              <button
                data-testid="notice-detail-close-btn"
                type="button"
                onClick={() => setSelectedNoticeForPreview(null)}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-xl text-xs shadow-sm transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Publish Notice Modal */}
      {isPublishingNoticeModalOpen && (
        <div
          data-testid="notice-publish-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-sm p-4"
        >
          <div className="bg-white border border-[#E2E8F0] rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-modal max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#0F172A] font-heading">
                    Publish Digital Notice
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Broadcasts immediately to all resident mobile apps
                  </p>
                </div>
              </div>
              <button
                data-testid="notice-publish-close-x-btn"
                type="button"
                onClick={handleClosePublishModal}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {noticeErrorMessage && (
              <div
                data-testid="notice-publish-error-banner"
                className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{noticeErrorMessage}</span>
              </div>
            )}

            <form
              onSubmit={handlePublishNoticeSubmit}
              className="space-y-4 overflow-y-auto pr-1"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[#334155] uppercase tracking-wider">
                    Notice Headline *
                  </label>
                  <span className="text-[11px] font-mono text-[#94A3B8]">
                    {noticeTitle.length}/200
                  </span>
                </div>
                <input
                  data-testid="notice-title-input"
                  type="text"
                  required
                  maxLength={200}
                  placeholder="e.g. Scheduled Overhead Water Tank Cleaning"
                  value={noticeTitle}
                  onChange={(event) => setNoticeTitle(event.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#334155] uppercase tracking-wider block mb-1">
                  Circular Content &amp; Details *
                </label>
                <textarea
                  data-testid="notice-body-textarea"
                  rows="4"
                  required
                  placeholder="Water supply will be paused between 10:00 AM and 2:00 PM this Sunday..."
                  value={noticeBodyContent}
                  onChange={(event) => setNoticeBodyContent(event.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:bg-white transition-colors"
                ></textarea>
              </div>

              {/* Multi-Document Upload (PDF, JPEG, PNG) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#334155] uppercase tracking-wider flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-blue-600" />
                    <span>Attach Documents (PDF, JPEG, PNG)</span>
                  </label>
                  <span className="text-[11px] text-[#64748B] font-semibold bg-[#F1F5F9] px-2 py-0.5 rounded-full">
                    {noticeAttachments.length} Attached
                  </span>
                </div>

                <div className="p-3.5 bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-2xl space-y-2.5">
                  <label className="flex flex-col items-center justify-center gap-1.5 py-2 cursor-pointer text-center">
                    <div className="w-9 h-9 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                      <Upload className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-semibold text-[#0F172A]">
                      Click to select one or multiple files
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      Supports PDF, JPEG, JPG, and PNG (max 5 MB each)
                    </div>
                    <input
                      data-testid="notice-attachments-input"
                      type="file"
                      multiple
                      accept=".pdf,image/png,image/jpeg,.jpg,.jpeg,.png"
                      onChange={handleNoticeAttachmentsChange}
                      className="sr-only"
                    />
                  </label>

                  {noticeAttachments.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
                      {noticeAttachments.map((docItem, docIndex) => (
                        <div
                          key={`notice-att-${docIndex}`}
                          className="flex items-center justify-between gap-2 p-2 bg-white rounded-xl border border-[#E2E8F0] text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {isImageAttachment(docItem) ? (
                              <FileImage className="w-4 h-4 text-indigo-600 shrink-0" />
                            ) : (
                              <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                            )}
                            <span className="font-semibold text-[#0F172A] truncate">
                              {docItem.file_name}
                            </span>
                            {docItem.file_size_bytes && (
                              <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                                ({formatFileSize(docItem.file_size_bytes)})
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              data-testid={`notice-draft-att-preview-btn-${docIndex}`}
                              type="button"
                              onClick={() => setPreviewingDocument(docItem)}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                              title="Preview file"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              data-testid={`notice-draft-att-remove-btn-${docIndex}`}
                              type="button"
                              onClick={() =>
                                setNoticeAttachments((existingDocs) =>
                                  existingDocs.filter(
                                    (_, filterIndex) => filterIndex !== docIndex
                                  )
                                )
                              }
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                              title="Remove file"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  data-testid="notice-publish-cancel-btn"
                  type="button"
                  onClick={handleClosePublishModal}
                  className="px-4 py-2 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  data-testid="notice-publish-submit-btn"
                  type="submit"
                  disabled={isSubmittingNotice}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-xl text-xs shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingNotice ? "Broadcasting..." : "Broadcast Notice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Document Preview Modal (PDF / JPEG / PNG) */}
      {previewingDocument && (
        <div
          data-testid="notice-doc-preview-modal"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4"
        >
          <div className="bg-white border border-slate-300 rounded-2xl w-full max-w-2xl p-6 space-y-4 max-h-[90vh] flex flex-col shadow-modal">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  {isImageAttachment(previewingDocument) ? (
                    <FileImage className="w-5 h-5" />
                  ) : (
                    <FileText className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[#0F172A] font-heading truncate">
                    {previewingDocument.file_name}
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    {isPdfAttachment(previewingDocument)
                      ? "PDF Document"
                      : "Image Attachment"}
                    {previewingDocument.file_size_bytes
                      ? ` • ${formatFileSize(previewingDocument.file_size_bytes)}`
                      : ""}
                  </p>
                </div>
              </div>
              <button
                data-testid="notice-doc-preview-close-x-btn"
                type="button"
                onClick={() => setPreviewingDocument(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 bg-slate-100 rounded-xl overflow-hidden border border-slate-200 min-h-[350px] max-h-[550px] flex items-center justify-center p-2">
              {isImageAttachment(previewingDocument) ? (
                <div className="w-full h-full flex items-center justify-center p-2 bg-slate-900/5 rounded-lg overflow-auto">
                  <img
                    src={previewingDocument.file_path_or_url}
                    alt={previewingDocument.file_name}
                    className="max-h-[500px] max-w-full object-contain rounded-lg shadow-md border border-slate-200 bg-white"
                  />
                </div>
              ) : isPdfAttachment(previewingDocument) ? (
                <iframe
                  src={previewingDocument.file_path_or_url}
                  title={previewingDocument.file_name}
                  className="w-full h-full rounded-lg border-0 min-h-[450px]"
                />
              ) : (
                <div className="text-center p-8 space-y-3">
                  <FileText className="w-12 h-12 text-slate-400 mx-auto" />
                  <div className="text-sm font-bold text-slate-800">
                    {previewingDocument.file_name}
                  </div>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Preview unavailable for this file. Use the download button below to open it locally.
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
              <a
                data-testid="notice-doc-preview-download-link"
                href={previewingDocument.file_path_or_url}
                download={previewingDocument.file_name}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download File</span>
              </a>
              <button
                data-testid="notice-doc-preview-close-btn"
                type="button"
                onClick={() => setPreviewingDocument(null)}
                className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold rounded-xl text-xs shadow-2xs transition-all cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
