import React, { useState, useEffect } from "react";
import {
  LifeBuoy,
  Plus,
  Search,
  Filter,
  Clock,
  AlertTriangle,
  User,
  Building,
  CheckCircle2,
  Calendar,
  Layers,
  BarChart3,
  Settings,
  MessageSquare,
  Paperclip,
  Check,
  ChevronRight,
  ExternalLink,
  ChevronDown,
  ArrowRight,
} from "lucide-react";

import { TicketDetailModal } from "./components/TicketDetailModal";
import { QuickAssignDropdown } from "./components/QuickAssignDropdown";
import { CategoryAndSlaConfiguration } from "./components/CategoryAndSlaConfiguration";
import { TurnaroundTimeAndTrendsReport } from "./components/TurnaroundTimeAndTrendsReport";

export function HelpdeskAndComplaintManagementPage() {
  const [activeTab, setActiveTab] = useState("KANBAN"); // KANBAN | CONFIG | REPORTS
  const [tickets, setTickets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [assignees, setAssignees] = useState({ staff: [], vendors: [] });
  const [tatReport, setTatReport] = useState([]);
  const [trendReport, setTrendReport] = useState(null);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [selectedTicketDetail, setSelectedTicketDetail] = useState(null);

  // Filters
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("ALL");
  const [selectedWingFilter, setSelectedWingFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Create Ticket Modal State
  const [isCreateTicketModalOpen, setIsCreateTicketModalOpen] = useState(false);
  const [newTicketForm, setNewTicketForm] = useState({
    category_id: "",
    wing_name: "Wing A",
    flat_number: "A-101",
    resident_name: "",
    resident_phone: "",
    title: "",
    description: "",
    priority: "MEDIUM",
    attachments: [],
  });

  const token = localStorage.getItem("smart_nivas_auth_token");
  const getAuthHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  });

  // Fetch initial data
  useEffect(() => {
    loadCategories();
    loadAssignees();
    loadTickets();
  }, [selectedCategoryFilter, selectedWingFilter, searchQuery]);

  const loadCategories = async () => {
    try {
      const res = await fetch("/api/admin/helpdesk/categories", {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        setCategories(data.categories || []);
      }
    } catch (e) {
      console.error("Error loading categories", e);
    }
  };

  const loadAssignees = async () => {
    try {
      const res = await fetch("/api/admin/helpdesk/assignees", {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        setAssignees(data.assignees || { staff: [], vendors: [] });
      }
    } catch (e) {
      console.error("Error loading assignees", e);
    }
  };

  const loadTickets = async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const queryParams = new URLSearchParams();
      if (selectedCategoryFilter !== "ALL") {
        queryParams.append("category_id", selectedCategoryFilter);
      }
      if (selectedWingFilter !== "ALL") {
        queryParams.append("wing", selectedWingFilter);
      }
      if (searchQuery.trim()) {
        queryParams.append("search", searchQuery.trim());
      }

      const res = await fetch(
        `/api/admin/helpdesk/tickets?${queryParams.toString()}`,
        {
          headers: getAuthHeaders(),
        }
      );
      const data = await res.json();
      if (data.success) {
        setTickets(data.tickets || []);
      } else {
        setErrorMessage(data.error_message || "Failed to load tickets");
      }
    } catch (e) {
      setErrorMessage("Network error while connecting to Helpdesk API");
    } finally {
      setIsLoading(false);
    }
  };

  const loadReports = async () => {
    try {
      const [resTat, resTrend] = await Promise.all([
        fetch("/api/admin/helpdesk/reports/tat", { headers: getAuthHeaders() }),
        fetch("/api/admin/helpdesk/reports/trends", { headers: getAuthHeaders() }),
      ]);
      const dataTat = await resTat.json();
      const dataTrend = await resTrend.json();
      if (dataTat.success) setTatReport(dataTat.tat_analytics);
      if (dataTrend.success) setTrendReport(dataTrend.trend_analytics);
    } catch (e) {
      console.error("Error loading reports", e);
    }
  };

  const openTicketDetail = async (ticketId) => {
    try {
      setSelectedTicketId(ticketId);
      const res = await fetch(`/api/admin/helpdesk/tickets/${ticketId}`, {
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        setSelectedTicketDetail(data.ticket);
      }
    } catch (e) {
      console.error("Failed to load ticket details", e);
    }
  };

  const handleStatusChange = async (ticketId, newStatus) => {
    try {
      const res = await fetch(`/api/admin/helpdesk/tickets/${ticketId}/status`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setTickets((prev) =>
          prev.map((t) => (t.ticket_id === ticketId ? data.ticket : t))
        );
        if (selectedTicketDetail && selectedTicketDetail.ticket_id === ticketId) {
          setSelectedTicketDetail(data.ticket);
        }
      }
    } catch (e) {
      console.error("Error updating status", e);
    }
  };

  const handleAssignChange = async (ticketId, type, id, name) => {
    try {
      const res = await fetch(`/api/admin/helpdesk/tickets/${ticketId}/assign`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          assigned_to_type: type,
          assigned_to_id: id,
          assigned_to_name: name,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setTickets((prev) =>
          prev.map((t) => (t.ticket_id === ticketId ? data.ticket : t))
        );
        if (selectedTicketDetail && selectedTicketDetail.ticket_id === ticketId) {
          setSelectedTicketDetail(data.ticket);
        }
      }
    } catch (e) {
      console.error("Error updating assignee", e);
    }
  };

  const handleAddNote = async (ticketId, noteText) => {
    try {
      const res = await fetch(`/api/admin/helpdesk/tickets/${ticketId}/notes`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          note_text: noteText,
          author_name: "Society Admin",
          author_role: "ADMIN",
        }),
      });
      const data = await res.json();
      if (data.success && selectedTicketDetail) {
        setSelectedTicketDetail((prev) => ({
          ...prev,
          notes: [...(prev.notes || []), data.note],
        }));
      }
    } catch (e) {
      console.error("Error posting note", e);
    }
  };

  const handleSaveCategory = async (formData) => {
    try {
      const res = await fetch("/api/admin/helpdesk/categories", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.success) {
        loadCategories();
      }
    } catch (e) {
      console.error("Error saving category", e);
    }
  };

  const handleUpdateCategory = async (categoryId, formData) => {
    try {
      const res = await fetch(`/api/admin/helpdesk/categories/${categoryId}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.success) {
        loadCategories();
      }
    } catch (e) {
      console.error("Error updating category", e);
    }
  };

  const handleCreateTicketSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/helpdesk/tickets", {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(newTicketForm),
      });
      const data = await res.json();
      if (data.success) {
        setIsCreateTicketModalOpen(false);
        setNewTicketForm({
          category_id: categories[0]?.category_id || "",
          wing_name: "Wing A",
          flat_number: "A-101",
          resident_name: "",
          resident_phone: "",
          title: "",
          description: "",
          priority: "MEDIUM",
          attachments: [],
        });
        loadTickets();
      } else {
        alert(data.error_message || "Failed to log ticket");
      }
    } catch (e) {
      alert("Error submitting ticket");
    }
  };

  // Kanban Drag and Drop Handlers
  const handleDragStart = (e, ticketId) => {
    e.dataTransfer.setData("text/plain", ticketId);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, targetStatus) => {
    e.preventDefault();
    const draggedTicketId = e.dataTransfer.getData("text/plain");
    if (draggedTicketId) {
      handleStatusChange(draggedTicketId, targetStatus);
    }
  };

  // Kanban Columns
  const kanbanColumns = [
    {
      id: "OPEN",
      title: "Open Tickets",
      badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
      description: "Newly logged complaints awaiting triage",
    },
    {
      id: "ASSIGNED",
      title: "Assigned",
      badgeColor: "bg-blue-100 text-blue-800 border-blue-200",
      description: "Mapped to staff technician or external vendor",
    },
    {
      id: "IN_PROGRESS",
      title: "In Progress",
      badgeColor: "bg-purple-100 text-purple-800 border-purple-200",
      description: "Active diagnosis or spare parts replacement",
    },
    {
      id: "RESOLVED",
      title: "Resolved",
      badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
      description: "Successfully addressed within SLA target",
    },
  ];

  const getPriorityBadge = (priority) => {
    switch (priority) {
      case "CRITICAL":
        return "bg-rose-100 text-rose-700 border-rose-200";
      case "HIGH":
        return "bg-amber-100 text-amber-700 border-amber-200";
      case "MEDIUM":
        return "bg-blue-100 text-blue-700 border-blue-200";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const openCount = tickets.filter((t) => t.status === "OPEN").length;
  const assignedCount = tickets.filter((t) => t.status === "ASSIGNED").length;
  const inProgressCount = tickets.filter((t) => t.status === "IN_PROGRESS").length;
  const resolvedCount = tickets.filter((t) => t.status === "RESOLVED").length;

  return (
    <div className="space-y-4 pb-10 font-sans">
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
            <LifeBuoy className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] font-heading">
              Helpdesk &amp; Complaint Management
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Track resident maintenance complaints, enforce category SLA turnaround times, and manage technician notes
            </p>
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab("KANBAN")}
          className="bg-white border border-[#E2E8F0] hover:border-amber-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Open Tickets</div>
              <div className="text-2xl font-extrabold text-amber-600 font-heading leading-tight">
                {openCount}
              </div>
              <div className="text-xs text-amber-600 font-medium truncate">
                Awaiting Triage
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("KANBAN")}
          className="bg-white border border-[#E2E8F0] hover:border-blue-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Assigned</div>
              <div className="text-2xl font-extrabold text-[#0F172A] font-heading leading-tight">
                {assignedCount}
              </div>
              <div className="text-xs text-blue-600 font-medium truncate">
                Staff / Vendor Mapped
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("KANBAN")}
          className="bg-white border border-[#E2E8F0] hover:border-indigo-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">In Progress</div>
              <div className="text-2xl font-extrabold text-indigo-700 font-heading leading-tight">
                {inProgressCount}
              </div>
              <div className="text-xs text-indigo-600 font-medium truncate">
                Active Diagnosis
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("KANBAN")}
          className="bg-white border border-[#E2E8F0] hover:border-emerald-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Resolved</div>
              <div className="text-2xl font-extrabold text-emerald-700 font-heading leading-tight">
                {resolvedCount}
              </div>
              <div className="text-xs text-emerald-600 font-medium truncate">
                Completed Within SLA
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>
      </div>

      {/* Single-Line Tab Navigation + Log Complaint Action */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-2 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab("KANBAN")}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
              activeTab === "KANBAN"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Kanban Board</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === "KANBAN"
                  ? "bg-blue-500 text-white"
                  : "bg-slate-100 text-[#334155]"
              }`}
            >
              {tickets.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("CONFIG")}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
              activeTab === "CONFIG"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100"
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Categories &amp; SLA Timers</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("REPORTS");
              loadReports();
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
              activeTab === "REPORTS"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100"
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>TAT &amp; Volume Analytics</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (categories.length > 0 && !newTicketForm.category_id) {
              setNewTicketForm((prev) => ({
                ...prev,
                category_id: categories[0].category_id,
              }));
            }
            setIsCreateTicketModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Log New Complaint</span>
        </button>
      </div>

      {/* TAB 1: KANBAN BOARD */}
      {activeTab === "KANBAN" && (
        <div className="space-y-4">
          {/* Single-Line Quick Filters Row */}
          <div className="bg-white px-4 py-3 rounded-2xl border border-[#E2E8F0] shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
              <div className="relative w-full sm:w-64 shrink-0">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search ticket #, title, flat, resident..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs pl-8 pr-3 py-1.5 bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <select
                value={selectedCategoryFilter}
                onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-1.5 text-xs font-semibold text-[#334155] focus:outline-none focus:border-blue-600 cursor-pointer shrink-0"
              >
                <option value="ALL">All Categories</option>
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>
                    {c.category_name}
                  </option>
                ))}
              </select>

              <select
                value={selectedWingFilter}
                onChange={(e) => setSelectedWingFilter(e.target.value)}
                aria-label="Filter by wing"
                className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-1.5 text-xs font-semibold text-[#334155] focus:outline-none focus:border-blue-600 cursor-pointer shrink-0"
              >
                <option value="ALL">All Wings</option>
                <option value="Wing A">Wing A</option>
                <option value="Wing B">Wing B</option>
                <option value="Wing C">Wing C</option>
              </select>
            </div>

            <div className="text-xs text-[#64748B] font-medium whitespace-nowrap">
              Drag &amp; drop cards between columns to update status
            </div>
          </div>

          {/* Kanban Columns Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
            {kanbanColumns.map((col) => {
              const colTickets = tickets.filter((t) => t.status === col.id);

              return (
                <div
                  key={col.id}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, col.id)}
                  className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl p-3 min-h-[540px] flex flex-col"
                >
                  {/* Column Header */}
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#E2E8F0]">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-[#0F172A] font-heading">
                        {col.title}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${col.badgeColor}`}
                      >
                        {colTickets.length}
                      </span>
                    </div>
                  </div>

                  {/* Cards List in Column */}
                  <div className="space-y-2.5 flex-1 overflow-y-auto">
                    {colTickets.length === 0 ? (
                      <div className="h-32 border-2 border-dashed border-[#E2E8F0] rounded-xl flex items-center justify-center text-xs text-[#94A3B8] text-center p-3">
                        Drop tickets here to mark as {col.title}
                      </div>
                    ) : (
                      colTickets.map((ticket) => (
                        <div
                          key={ticket.ticket_id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, ticket.ticket_id)}
                          onClick={() => openTicketDetail(ticket.ticket_id)}
                          className="bg-white rounded-xl p-3 border border-[#E2E8F0] hover:border-blue-400 hover:shadow-card transition cursor-pointer space-y-2 group relative"
                        >
                          {/* Card Top Pill Row */}
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[11px] font-mono font-bold text-[#334155] bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-0.5 rounded-md whitespace-nowrap truncate">
                              {ticket.ticket_number}
                            </span>

                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border whitespace-nowrap shrink-0 ${getPriorityBadge(
                                ticket.priority
                              )}`}
                            >
                              {ticket.priority}
                            </span>
                          </div>

                          {/* Overdue Warning Alert Banner on Card */}
                          {ticket.is_overdue && (
                            <div className="flex items-center gap-1.5 px-2 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-semibold whitespace-nowrap">
                              <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                              <span className="truncate">Overdue by {ticket.hours_delta} hrs!</span>
                            </div>
                          )}

                          {/* Ticket Title */}
                          <h4 className="text-xs font-bold text-[#0F172A] group-hover:text-blue-600 transition leading-snug line-clamp-2">
                            {ticket.title}
                          </h4>

                          {/* Unit & Category Tags */}
                          <div className="flex items-center justify-between gap-2 text-[11px] pt-1.5 border-t border-slate-100">
                            <span className="flex items-center gap-1 font-semibold text-[#334155] whitespace-nowrap shrink-0">
                              <Building className="w-3 h-3 text-blue-600 shrink-0" />
                              <span>{ticket.wing_name} · {ticket.flat_number}</span>
                            </span>
                            <span
                              title={ticket.category_name}
                              className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md text-[10px] font-semibold border border-blue-100 truncate max-w-[115px]"
                            >
                              {ticket.category_name}
                            </span>
                          </div>

                          {/* Card Footer: Quick Assign & SLA Indicator */}
                          <div className="flex items-center justify-between pt-1 gap-2">
                            <div className="min-w-0">
                              <QuickAssignDropdown
                                ticket={ticket}
                                assignees={assignees}
                                onAssignChange={handleAssignChange}
                              />
                            </div>

                            <div
                              className="text-[11px] font-mono text-[#64748B] flex items-center gap-1 whitespace-nowrap shrink-0"
                              title={`Target SLA: ${ticket.sla_resolution_hours} hours`}
                            >
                              <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>
                                {ticket.status === "RESOLVED"
                                  ? `${ticket.turnaround_minutes || 0}m TAT`
                                  : `${ticket.sla_resolution_hours}h SLA`}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORY & SLA CONFIGURATION */}
      {activeTab === "CONFIG" && (
        <CategoryAndSlaConfiguration
          categories={categories}
          onSaveCategory={handleSaveCategory}
          onUpdateCategory={handleUpdateCategory}
        />
      )}

      {/* TAB 3: REPORTS & ANALYTICS */}
      {activeTab === "REPORTS" && (
        <TurnaroundTimeAndTrendsReport
          tatData={tatReport}
          trendData={trendReport}
        />
      )}

      {/* TICKET DETAIL MODAL */}
      {selectedTicketDetail && (
        <TicketDetailModal
          ticket={selectedTicketDetail}
          onClose={() => {
            setSelectedTicketId(null);
            setSelectedTicketDetail(null);
          }}
          onStatusChange={handleStatusChange}
          onAssignChange={handleAssignChange}
          assignees={assignees}
          onAddNote={handleAddNote}
        />
      )}

      {/* CREATE TICKET MODAL */}
      {isCreateTicketModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">
                Log New Resident Complaint
              </h2>
              <button
                onClick={() => setIsCreateTicketModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xs"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleCreateTicketSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Wing *
                  </label>
                  <select
                    value={newTicketForm.wing_name}
                    onChange={(e) =>
                      setNewTicketForm({ ...newTicketForm, wing_name: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="Wing A">Wing A</option>
                    <option value="Wing B">Wing B</option>
                    <option value="Wing C">Wing C</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Flat Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. B-402"
                    value={newTicketForm.flat_number}
                    onChange={(e) =>
                      setNewTicketForm({
                        ...newTicketForm,
                        flat_number: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Resident Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Shah"
                    value={newTicketForm.resident_name}
                    onChange={(e) =>
                      setNewTicketForm({
                        ...newTicketForm,
                        resident_name: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    placeholder="9825100000"
                    value={newTicketForm.resident_phone}
                    onChange={(e) =>
                      setNewTicketForm({
                        ...newTicketForm,
                        resident_phone: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={newTicketForm.category_id}
                    onChange={(e) =>
                      setNewTicketForm({
                        ...newTicketForm,
                        category_id: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.category_id} value={c.category_id}>
                        {c.category_name} ({c.sla_resolution_hours}h SLA)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Priority
                  </label>
                  <select
                    value={newTicketForm.priority}
                    onChange={(e) =>
                      setNewTicketForm({ ...newTicketForm, priority: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Issue Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kitchen ceiling water seepage from upper unit"
                  value={newTicketForm.title}
                  onChange={(e) =>
                    setNewTicketForm({ ...newTicketForm, title: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Description & Context *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Provide details about the issue location, frequency, or urgency..."
                  value={newTicketForm.description}
                  onChange={(e) =>
                    setNewTicketForm({
                      ...newTicketForm,
                      description: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateTicketModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm transition"
                >
                  Submit Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
