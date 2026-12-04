import React, { useState, useEffect, useMemo } from "react";
import {
  ShieldCheck,
  Users,
  UserCheck,
  UserMinus,
  Plus,
  Edit2,
  Trash2,
  Search,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Monitor,
  Crown,
  X,
  Lock,
} from "lucide-react";

export function CommitteeAndRoleAccessPage() {
  const [activeTab, setActiveTab] = useState("MEMBERS"); // MEMBERS | ROLES
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [feedbackBanner, setFeedbackBanner] = useState({ type: "", message: "" });

  // Members bifurcation state
  const [committeeMembers, setCommitteeMembers] = useState([]);
  const [nonCommitteeMembers, setNonCommitteeMembers] = useState([]);
  const [memberSummary, setMemberSummary] = useState({
    committee_count: 0,
    non_committee_count: 0,
    admin_count: 0,
    total_members: 0,
  });
  const [memberSearchQuery, setMemberSearchQuery] = useState("");
  const [bifurcationFilter, setBifurcationFilter] = useState("ALL"); // ALL | COMMITTEE | NON_COMMITTEE

  // Roles & permission catalog state
  const [societyRoles, setSocietyRoles] = useState([]);
  const [webPermissionCatalog, setWebPermissionCatalog] = useState([]);
  const [mobilePermissionCatalog, setMobilePermissionCatalog] = useState([]);
  const [portfolioSuggestions, setPortfolioSuggestions] = useState([]);

  // Assign / Edit Committee Member Modal state
  const [assigningMember, setAssigningMember] = useState(null);
  const [selectedPortfolioTitle, setSelectedPortfolioTitle] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [isSavingAssignment, setIsSavingAssignment] = useState(false);

  // Create / Edit Role Modal state
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [roleNameInput, setRoleNameInput] = useState("");
  const [roleDescriptionInput, setRoleDescriptionInput] = useState("");
  const [isAdminRoleInput, setIsAdminRoleInput] = useState(false);
  const [selectedWebPermissions, setSelectedWebPermissions] = useState([]);
  const [selectedMobilePermissions, setSelectedMobilePermissions] = useState([]);
  const [isSavingRole, setIsSavingRole] = useState(false);

  const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("smart_nivas_auth_token") || ""}`,
  });

  const loadCommitteeAndRolesData = async () => {
    setIsLoadingData(true);
    try {
      const [membersResponse, rolesResponse] = await Promise.all([
        fetch("/api/admin/committee/members", { headers: authHeaders() }),
        fetch("/api/admin/committee/roles", { headers: authHeaders() }),
      ]);

      const membersJson = await membersResponse.json();
      const rolesJson = await rolesResponse.json();

      if (membersJson.success && membersJson.data) {
        setCommitteeMembers(membersJson.data.committee_members || []);
        setNonCommitteeMembers(membersJson.data.non_committee_members || []);
        setMemberSummary(
          membersJson.data.summary || {
            committee_count: 0,
            non_committee_count: 0,
            admin_count: 0,
            total_members: 0,
          }
        );
      }

      if (rolesJson.success && rolesJson.data) {
        setSocietyRoles(rolesJson.data.roles || []);
        setWebPermissionCatalog(rolesJson.data.web_permission_catalog || []);
        setMobilePermissionCatalog(rolesJson.data.mobile_permission_catalog || []);
        setPortfolioSuggestions(rolesJson.data.portfolio_suggestions || []);
      }
    } catch (fetchError) {
      setFeedbackBanner({
        type: "error",
        message: "Failed to load committee members and role permissions.",
      });
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    loadCommitteeAndRolesData();
  }, []);

  const filteredCommitteeMembers = useMemo(() => {
    const normalizedQuery = memberSearchQuery.trim().toLowerCase();
    return committeeMembers.filter((memberItem) => {
      if (!normalizedQuery) return true;
      const searchableText = `${memberItem.full_name} ${memberItem.phone_number} ${memberItem.wing_name} ${memberItem.flat_number} ${memberItem.portfolio_title || ""} ${memberItem.role_name || ""}`.toLowerCase();
      return searchableText.includes(normalizedQuery);
    });
  }, [committeeMembers, memberSearchQuery]);

  const filteredNonCommitteeMembers = useMemo(() => {
    const normalizedQuery = memberSearchQuery.trim().toLowerCase();
    return nonCommitteeMembers.filter((memberItem) => {
      if (!normalizedQuery) return true;
      const searchableText = `${memberItem.full_name} ${memberItem.phone_number} ${memberItem.wing_name} ${memberItem.flat_number}`.toLowerCase();
      return searchableText.includes(normalizedQuery);
    });
  }, [nonCommitteeMembers, memberSearchQuery]);

  const openAssignModal = (memberItem) => {
    setAssigningMember(memberItem);
    setSelectedPortfolioTitle(
      memberItem.portfolio_title || portfolioSuggestions[0] || "Committee Member"
    );
    const defaultRoleId =
      memberItem.role_id || (societyRoles[0] ? societyRoles[0].role_id : "");
    setSelectedRoleId(String(defaultRoleId));
  };

  const handleSaveAssignment = async (submitEvent) => {
    submitEvent.preventDefault();
    if (!assigningMember || !selectedRoleId || !selectedPortfolioTitle.trim()) {
      return;
    }
    setIsSavingAssignment(true);
    try {
      const response = await fetch("/api/admin/committee/members/assign", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          user_id: assigningMember.user_id,
          role_id: Number(selectedRoleId),
          portfolio_title: selectedPortfolioTitle.trim(),
        }),
      });
      const result = await response.json();
      if (result.success) {
        setFeedbackBanner({ type: "success", message: result.message });
        setAssigningMember(null);
        await loadCommitteeAndRolesData();
      } else {
        setFeedbackBanner({
          type: "error",
          message: result.message || "Failed to assign committee role.",
        });
      }
    } catch (networkError) {
      setFeedbackBanner({
        type: "error",
        message: "Network error while saving committee assignment.",
      });
    } finally {
      setIsSavingAssignment(false);
    }
  };

  const handleRemoveFromCommittee = async (memberItem) => {
    try {
      const response = await fetch("/api/admin/committee/members/remove", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ user_id: memberItem.user_id }),
      });
      const result = await response.json();
      if (result.success) {
        setFeedbackBanner({ type: "success", message: result.message });
        await loadCommitteeAndRolesData();
      } else {
        setFeedbackBanner({
          type: "error",
          message: result.message || "Failed to remove committee member.",
        });
      }
    } catch (networkError) {
      setFeedbackBanner({
        type: "error",
        message: "Network error while removing committee member.",
      });
    }
  };

  const openCreateRoleModal = () => {
    setEditingRole(null);
    setRoleNameInput("");
    setRoleDescriptionInput("");
    setIsAdminRoleInput(false);
    setSelectedWebPermissions(["visitor_logs"]);
    setSelectedMobilePermissions([]);
    setIsRoleModalOpen(true);
  };

  const openEditRoleModal = (roleItem) => {
    setEditingRole(roleItem);
    setRoleNameInput(roleItem.role_name);
    setRoleDescriptionInput(roleItem.description || "");
    setIsAdminRoleInput(Boolean(roleItem.is_admin_role));
    setSelectedWebPermissions(roleItem.web_permissions || []);
    setSelectedMobilePermissions(roleItem.mobile_permissions || []);
    setIsRoleModalOpen(true);
  };

  const togglePermissionKey = (permissionKey, currentList, setterFunction) => {
    if (currentList.includes(permissionKey)) {
      setterFunction(currentList.filter((existingKey) => existingKey !== permissionKey));
    } else {
      setterFunction([...currentList, permissionKey]);
    }
  };

  const handleSaveRole = async (submitEvent) => {
    submitEvent.preventDefault();
    if (!roleNameInput.trim()) return;
    setIsSavingRole(true);

    try {
      const targetEndpoint = editingRole
        ? `/api/admin/committee/roles/${editingRole.role_id}`
        : "/api/admin/committee/roles";
      const httpMethod = editingRole ? "PUT" : "POST";

      const response = await fetch(targetEndpoint, {
        method: httpMethod,
        headers: authHeaders(),
        body: JSON.stringify({
          role_name: roleNameInput.trim(),
          description: roleDescriptionInput.trim(),
          is_admin_role: isAdminRoleInput,
          web_permissions: selectedWebPermissions,
          mobile_permissions: selectedMobilePermissions,
        }),
      });
      const result = await response.json();
      if (result.success) {
        setFeedbackBanner({ type: "success", message: result.message });
        setIsRoleModalOpen(false);
        await loadCommitteeAndRolesData();
      } else {
        setFeedbackBanner({
          type: "error",
          message: result.message || "Failed to save role.",
        });
      }
    } catch (networkError) {
      setFeedbackBanner({
        type: "error",
        message: "Network error while saving role.",
      });
    } finally {
      setIsSavingRole(false);
    }
  };

  const handleDeleteRole = async (roleItem) => {
    try {
      const response = await fetch(`/api/admin/committee/roles/${roleItem.role_id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const result = await response.json();
      if (result.success) {
        setFeedbackBanner({ type: "success", message: result.message });
        await loadCommitteeAndRolesData();
      } else {
        setFeedbackBanner({
          type: "error",
          message: result.message || "Failed to delete role.",
        });
      }
    } catch (networkError) {
      setFeedbackBanner({
        type: "error",
        message: "Network error while deleting role.",
      });
    }
  };

  const selectedRolePreview = useMemo(() => {
    return societyRoles.find(
      (roleItem) => String(roleItem.role_id) === String(selectedRoleId)
    );
  }, [societyRoles, selectedRoleId]);

  const permissionLabelForKey = (catalogList, permissionKey) => {
    const matchedItem = catalogList.find((catalogItem) => catalogItem.key === permissionKey);
    return matchedItem ? matchedItem.label : permissionKey;
  };

  return (
    <div className="space-y-4 relative pb-10">
      {/* Illustrated Page Banner (matching Wings, Flats & Residents) */}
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
        <div className="relative px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-xs shrink-0">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] font-heading">
                Committee & Role Access
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
                Finalize committee portfolios, assign access roles, and manage member permissions
              </p>
            </div>
          </div>

          {activeTab === "ROLES" && (
            <button
              type="button"
              onClick={openCreateRoleModal}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Role</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setActiveTab("MEMBERS");
            setBifurcationFilter("ALL");
          }}
          className="text-left bg-white border border-[#E2E8F0] hover:border-blue-300 rounded-2xl p-4 shadow-card transition-all cursor-pointer"
        >
          <div className="text-xs font-semibold text-[#64748B]">Total Society Members</div>
          <div className="text-2xl font-bold text-[#0F172A] font-heading mt-1">
            {memberSummary.total_members}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Approved active residents</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("MEMBERS");
            setBifurcationFilter("COMMITTEE");
          }}
          className="text-left bg-white border border-[#E2E8F0] hover:border-blue-300 rounded-2xl p-4 shadow-card transition-all cursor-pointer"
        >
          <div className="text-xs font-semibold text-blue-600">Committee Members</div>
          <div className="text-2xl font-bold text-[#0F172A] font-heading mt-1">
            {memberSummary.committee_count}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Portfolios &amp; roles assigned</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("ROLES")}
          className="text-left bg-white border border-[#E2E8F0] hover:border-amber-300 rounded-2xl p-4 shadow-card transition-all cursor-pointer"
        >
          <div className="text-xs font-semibold text-amber-600">Admin Role Holders</div>
          <div className="text-2xl font-bold text-[#0F172A] font-heading mt-1">
            {memberSummary.admin_count}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Full web &amp; mobile admin</div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("MEMBERS");
            setBifurcationFilter("NON_COMMITTEE");
          }}
          className="text-left bg-white border border-[#E2E8F0] hover:border-slate-300 rounded-2xl p-4 shadow-card transition-all cursor-pointer"
        >
          <div className="text-xs font-semibold text-[#64748B]">Non-Committee Members</div>
          <div className="text-2xl font-bold text-[#0F172A] font-heading mt-1">
            {memberSummary.non_committee_count}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Basic mobile access only</div>
        </button>
      </div>

      {/* Tab Switcher Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-card">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("MEMBERS")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === "MEMBERS"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Committee &amp; Member Bifurcation</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ROLES")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === "ROLES"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Roles &amp; Access Matrix ({societyRoles.length})</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackBanner.message && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            feedbackBanner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackBanner.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedbackBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner({ type: "", message: "" })}
            className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {isLoadingData ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Loading society members, committee portfolios, and roles...
        </div>
      ) : activeTab === "MEMBERS" ? (
        <div className="space-y-4">
          {/* Search & Bifurcation Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-card">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={memberSearchQuery}
                onChange={(changeEvent) => setMemberSearchQuery(changeEvent.target.value)}
                placeholder="Search by member name, phone, flat, portfolio, or role..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {[
                { key: "ALL", label: "All Members" },
                { key: "COMMITTEE", label: "Committee Members Only" },
                { key: "NON_COMMITTEE", label: "Non-Committee Only" },
              ].map((filterOption) => (
                <button
                  key={filterOption.key}
                  type="button"
                  onClick={() => setBifurcationFilter(filterOption.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    bifurcationFilter === filterOption.key
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {filterOption.label}
                </button>
              ))}
            </div>
          </div>

          {/* 1. COMMITTEE MEMBERS SECTION */}
          {(bifurcationFilter === "ALL" || bifurcationFilter === "COMMITTEE") && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-card">
              <div className="px-4 py-3 border-b border-slate-200 bg-blue-50/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Crown className="w-4 h-4 text-blue-600" />
                  <h2 className="text-sm font-bold text-slate-900 font-heading">
                    Committee Members ({filteredCommitteeMembers.length})
                  </h2>
                </div>
                <span className="text-xs text-slate-500">
                  Assigned portfolios & role-based web/mobile access
                </span>
              </div>

              {filteredCommitteeMembers.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No committee members assigned yet. Promote any resident below to assign a portfolio and role.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-4">Member & Flat</th>
                        <th className="py-2.5 px-4">Portfolio</th>
                        <th className="py-2.5 px-4">Assigned Role</th>
                        <th className="py-2.5 px-4">Web & Mobile Access</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {filteredCommitteeMembers.map((memberItem) => (
                        <tr key={memberItem.user_id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">
                              {memberItem.full_name}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              {memberItem.wing_name ? `Wing ${memberItem.wing_name} · ` : ""}
                              {memberItem.flat_number || "No Flat"} · {memberItem.phone_number}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {memberItem.portfolio_title}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                  memberItem.is_admin_role
                                    ? "bg-amber-50 text-amber-800 border-amber-200"
                                    : "bg-blue-50 text-blue-700 border-blue-200"
                                }`}
                              >
                                {memberItem.role_name}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {memberItem.is_admin_role ? (
                              <span className="text-xs font-semibold text-emerald-700">
                                Full Admin (All Web Modules + Mobile Admin)
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {(memberItem.web_permissions || []).map((permKey) => (
                                  <span
                                    key={permKey}
                                    className="px-2 py-0.5 rounded text-[11px] bg-slate-100 text-slate-700 border border-slate-200"
                                  >
                                    Web: {permissionLabelForKey(webPermissionCatalog, permKey)}
                                  </span>
                                ))}
                                {(memberItem.mobile_permissions || []).map((permKey) => (
                                  <span
                                    key={permKey}
                                    className="px-2 py-0.5 rounded text-[11px] bg-blue-50 text-blue-700 border border-blue-200"
                                  >
                                    App: {permissionLabelForKey(mobilePermissionCatalog, permKey)}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openAssignModal(memberItem)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveFromCommittee(memberItem)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                            >
                              <UserMinus className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 2. NON-COMMITTEE MEMBERS SECTION */}
          {(bifurcationFilter === "ALL" || bifurcationFilter === "NON_COMMITTEE") && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-card">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-slate-600" />
                  <h2 className="text-sm font-bold text-slate-900 font-heading">
                    Non-Committee Members ({filteredNonCommitteeMembers.length})
                  </h2>
                </div>
                <span className="text-xs text-slate-500">
                  Default basic mobile app access only (No admin roles assigned)
                </span>
              </div>

              {filteredNonCommitteeMembers.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No non-committee members match your search.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 px-4">Resident Name</th>
                        <th className="py-2.5 px-4">Wing & Flat</th>
                        <th className="py-2.5 px-4">Type</th>
                        <th className="py-2.5 px-4">Access Level</th>
                        <th className="py-2.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {filteredNonCommitteeMembers.map((memberItem) => (
                        <tr key={memberItem.user_id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-slate-900">
                              {memberItem.full_name}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              {memberItem.phone_number}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-700">
                            {memberItem.wing_name ? `Wing ${memberItem.wing_name} · ` : ""}
                            {memberItem.flat_number || "—"}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                              {memberItem.resident_type}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-500">
                            Basic Mobile App Only (Visitor Approval & Passcode)
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => openAssignModal(memberItem)}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Assign Committee Role</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* ROLES & ACCESS MATRIX TAB */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {societyRoles.map((roleItem) => (
            <div
              key={roleItem.role_id}
              className="bg-white border border-slate-200 rounded-xl p-4 shadow-card flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900 font-heading">
                        {roleItem.role_name}
                      </h3>
                      {roleItem.is_admin_role && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          Full Admin
                        </span>
                      )}
                      {roleItem.is_system_default && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {roleItem.description || "Custom society role"}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditRoleModal(roleItem)}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                      title="Edit Role Permissions"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {!roleItem.is_system_default && (
                      <button
                        type="button"
                        onClick={() => handleDeleteRole(roleItem)}
                        className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete Role"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Web Portal Permissions */}
                <div className="pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Admin Web Portal Access</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {roleItem.is_admin_role ? (
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        All Web Portal Modules Enabled
                      </span>
                    ) : (roleItem.web_permissions || []).length > 0 ? (
                      roleItem.web_permissions.map((permKey) => (
                        <span
                          key={permKey}
                          className="px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200"
                        >
                          {permissionLabelForKey(webPermissionCatalog, permKey)}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">No web portal pages</span>
                    )}
                  </div>
                </div>

                {/* Mobile App Committee Permissions */}
                <div className="pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Mobile App Committee Features</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {roleItem.is_admin_role ? (
                      <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        All Mobile Admin Features Enabled
                      </span>
                    ) : (roleItem.mobile_permissions || []).length > 0 ? (
                      roleItem.mobile_permissions.map((permKey) => (
                        <span
                          key={permKey}
                          className="px-2 py-0.5 rounded-md text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200"
                        >
                          {permissionLabelForKey(mobilePermissionCatalog, permKey)}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">
                        Basic Member Features Only
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ASSIGN / EDIT COMMITTEE MEMBER MODAL */}
      {assigningMember && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-modal w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 font-heading">
                  Assign Committee Portfolio & Role
                </h3>
                <p className="text-xs text-slate-500">
                  {assigningMember.full_name} ·{" "}
                  {assigningMember.wing_name ? `Wing ${assigningMember.wing_name} ` : ""}
                  {assigningMember.flat_number || ""} ({assigningMember.phone_number})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssigningMember(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAssignment} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Committee Portfolio Title
                </label>
                <input
                  type="text"
                  required
                  value={selectedPortfolioTitle}
                  onChange={(changeEvent) =>
                    setSelectedPortfolioTitle(changeEvent.target.value)
                  }
                  placeholder="e.g., President, Secretary, Treasurer"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {portfolioSuggestions.map((suggestedTitle) => (
                    <button
                      key={suggestedTitle}
                      type="button"
                      onClick={() => setSelectedPortfolioTitle(suggestedTitle)}
                      className={`px-2 py-0.5 rounded text-[11px] font-medium border cursor-pointer ${
                        selectedPortfolioTitle === suggestedTitle
                          ? "bg-blue-50 border-blue-300 text-blue-700"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {suggestedTitle}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Access Role
                </label>
                <select
                  required
                  value={selectedRoleId}
                  onChange={(changeEvent) => setSelectedRoleId(changeEvent.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600 bg-white"
                >
                  {societyRoles.map((roleItem) => (
                    <option key={roleItem.role_id} value={roleItem.role_id}>
                      {roleItem.role_name}
                      {roleItem.is_admin_role ? " (Full Admin Access)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              {selectedRolePreview && (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">
                    Effective Access Preview:
                  </div>
                  <div className="text-xs text-slate-600">
                    <span className="font-semibold">Web Portal: </span>
                    {selectedRolePreview.is_admin_role
                      ? "All Society Admin Modules"
                      : (selectedRolePreview.web_permissions || []).length > 0
                      ? selectedRolePreview.web_permissions
                          .map((permKey) =>
                            permissionLabelForKey(webPermissionCatalog, permKey)
                          )
                          .join(", ")
                      : "None"}
                  </div>
                  <div className="text-xs text-slate-600">
                    <span className="font-semibold">Mobile App: </span>
                    {selectedRolePreview.is_admin_role
                      ? "Basic Member + All Committee Admin Features"
                      : (selectedRolePreview.mobile_permissions || []).length > 0
                      ? "Basic Member + " +
                        selectedRolePreview.mobile_permissions
                          .map((permKey) =>
                            permissionLabelForKey(mobilePermissionCatalog, permKey)
                          )
                          .join(", ")
                      : "Basic Member Features Only"}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssigningMember(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAssignment}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60 cursor-pointer"
                >
                  {isSavingAssignment ? "Saving..." : "Confirm Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT ROLE MODAL */}
      {isRoleModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-modal w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-slate-900 font-heading">
                {editingRole ? `Edit Role: ${editingRole.role_name}` : "Create Society Role"}
              </h3>
              <button
                type="button"
                onClick={() => setIsRoleModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveRole}
              className="p-5 space-y-4 overflow-y-auto flex-1"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Role Name
                  </label>
                  <input
                    type="text"
                    required
                    value={roleNameInput}
                    onChange={(changeEvent) => setRoleNameInput(changeEvent.target.value)}
                    placeholder="e.g., Visitor Manager"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={roleDescriptionInput}
                    onChange={(changeEvent) =>
                      setRoleDescriptionInput(changeEvent.target.value)
                    }
                    placeholder="Short summary of access scope"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Admin Role Toggle */}
              <label className="flex items-start gap-3 p-3 rounded-lg border border-amber-200 bg-amber-50/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAdminRoleInput}
                  disabled={editingRole?.role_code === "ADMIN"}
                  onChange={(changeEvent) =>
                    setIsAdminRoleInput(changeEvent.target.checked)
                  }
                  className="mt-0.5 rounded border-slate-300 text-blue-600"
                />
                <div>
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <span>Mark as Full Admin Role</span>
                    {editingRole?.role_code === "ADMIN" && (
                      <Lock className="w-3 h-3 text-amber-700" />
                    )}
                  </div>
                  <p className="text-xs text-slate-600">
                    Grants unrestricted access to all Society Admin Web Portal pages and all Mobile App committee functionalities.
                  </p>
                </div>
              </label>

              {!isAdminRoleInput && (
                <>
                  {/* Web Portal Permissions */}
                  <div>
                    <div className="text-xs font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                      <Monitor className="w-3.5 h-3.5 text-blue-600" />
                      <span>Society Admin Web Portal Pages</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {webPermissionCatalog.map((catalogItem) => {
                        const isChecked = selectedWebPermissions.includes(catalogItem.key);
                        return (
                          <label
                            key={catalogItem.key}
                            className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer ${
                              isChecked
                                ? "bg-blue-50/60 border-blue-300"
                                : "bg-white border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                togglePermissionKey(
                                  catalogItem.key,
                                  selectedWebPermissions,
                                  setSelectedWebPermissions
                                )
                              }
                              className="mt-0.5 rounded border-slate-300 text-blue-600"
                            />
                            <div>
                              <div className="font-semibold text-slate-900">
                                {catalogItem.label}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {catalogItem.description}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mobile App Committee Permissions */}
                  <div>
                    <div className="text-xs font-bold text-slate-800 mb-2 flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-blue-600" />
                      <span>Mobile App Committee Features</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {mobilePermissionCatalog.map((catalogItem) => {
                        const isChecked = selectedMobilePermissions.includes(
                          catalogItem.key
                        );
                        return (
                          <label
                            key={catalogItem.key}
                            className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs cursor-pointer ${
                              isChecked
                                ? "bg-blue-50/60 border-blue-300"
                                : "bg-white border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                togglePermissionKey(
                                  catalogItem.key,
                                  selectedMobilePermissions,
                                  setSelectedMobilePermissions
                                )
                              }
                              className="mt-0.5 rounded border-slate-300 text-blue-600"
                            />
                            <div>
                              <div className="font-semibold text-slate-900">
                                {catalogItem.label}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {catalogItem.description}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsRoleModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingRole}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60 cursor-pointer"
                >
                  {isSavingRole ? "Saving..." : editingRole ? "Update Role" : "Create Role"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
