import React, { useState, useEffect, useMemo } from "react";
import {
  Crown,
  Plus,
  Edit2,
  UserMinus,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  Briefcase,
} from "lucide-react";

const DEFAULT_PORTFOLIOS = [];

export function CommitteeManagementPage() {
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [feedbackBanner, setFeedbackBanner] = useState({ type: "", message: "" });

  const [committeeMembers, setCommitteeMembers] = useState([]);
  const [nonCommitteeMembers, setNonCommitteeMembers] = useState([]);
  const [societyRoles, setSocietyRoles] = useState([]);
  const [webPermissionCatalog, setWebPermissionCatalog] = useState([]);
  const [mobilePermissionCatalog, setMobilePermissionCatalog] = useState([]);
  const [portfolios, setPortfolios] = useState(DEFAULT_PORTFOLIOS);
  const [searchQuery, setSearchQuery] = useState("");

  // Create Portfolio Modal
  const [isPortfolioModalOpen, setIsPortfolioModalOpen] = useState(false);
  const [newPortfolioInput, setNewPortfolioInput] = useState("");

  // Assign / Edit Committee Member Modal
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [memberModalSearchQuery, setMemberModalSearchQuery] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedPortfolioTitle, setSelectedPortfolioTitle] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [isSavingAssignment, setIsSavingAssignment] = useState(false);

  const authHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("smart_nivas_auth_token") || ""}`,
  });

  const loadCommitteeData = async () => {
    setIsLoadingData(true);
    try {
      const [membersResponse, rolesResponse] = await Promise.all([
        fetch("/api/admin/committee/members", { headers: authHeaders() }),
        fetch("/api/admin/committee/roles", { headers: authHeaders() }),
      ]);

      const membersJson = await membersResponse.json();
      const rolesJson = await rolesResponse.json();

      if (membersJson.success && membersJson.data) {
        const activeCommittee = membersJson.data.committee_members || [];
        setCommitteeMembers(activeCommittee);
        setNonCommitteeMembers(membersJson.data.non_committee_members || []);

        // Merge any custom portfolios already assigned in DB
        const existingPortfolios = activeCommittee
          .map((memberItem) => memberItem.portfolio_title)
          .filter(Boolean);
        setPortfolios((prevPortfolios) =>
          Array.from(new Set([...prevPortfolios, ...existingPortfolios]))
        );
      }

      if (rolesJson.success && rolesJson.data) {
        setSocietyRoles(rolesJson.data.roles || []);
        setWebPermissionCatalog(rolesJson.data.web_permission_catalog || []);
        setMobilePermissionCatalog(rolesJson.data.mobile_permission_catalog || []);
      }
    } catch (fetchError) {
      setFeedbackBanner({
        type: "error",
        message: "Failed to load committee members and portfolios.",
      });
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    loadCommitteeData();
  }, []);

  const filteredCommitteeMembers = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return committeeMembers.filter((memberItem) => {
      if (!normalizedQuery) return true;
      const searchableText = `${memberItem.full_name} ${memberItem.phone_number} ${memberItem.wing_name} ${memberItem.flat_number} ${memberItem.portfolio_title || ""} ${memberItem.role_name || ""}`.toLowerCase();
      return searchableText.includes(normalizedQuery);
    });
  }, [committeeMembers, searchQuery]);

  const filteredNonCommitteeForModal = useMemo(() => {
    const normalizedQuery = memberModalSearchQuery.trim().toLowerCase();
    return nonCommitteeMembers.filter((residentItem) => {
      if (!normalizedQuery) return true;
      const searchableText = `${residentItem.full_name} ${residentItem.phone_number} ${residentItem.wing_name} ${residentItem.flat_number} ${residentItem.resident_type || ""}`.toLowerCase();
      return searchableText.includes(normalizedQuery);
    });
  }, [nonCommitteeMembers, memberModalSearchQuery]);

  const openNewAssignmentModal = () => {
    setEditingMember(null);
    setMemberModalSearchQuery("");
    setSelectedUserId("");
    setSelectedPortfolioTitle("");
    setSelectedRoleId("");
    setIsAssignModalOpen(true);
  };

  const openEditAssignmentModal = (memberItem) => {
    setEditingMember(memberItem);
    setSelectedUserId(String(memberItem.user_id));
    const currentPortfolio = memberItem.portfolio_title || portfolios[0] || "Society Admin";
    if (currentPortfolio && !portfolios.includes(currentPortfolio)) {
      setPortfolios((prevList) => [...prevList, currentPortfolio]);
    }
    setSelectedPortfolioTitle(currentPortfolio);
    setSelectedRoleId(
      String(memberItem.role_id || (societyRoles[0] ? societyRoles[0].role_id : ""))
    );
    setIsAssignModalOpen(true);
  };

  const handleCreatePortfolio = (submitEvent) => {
    submitEvent.preventDefault();
    const trimmedName = newPortfolioInput.trim();
    if (!trimmedName) return;
    if (!portfolios.includes(trimmedName)) {
      setPortfolios((prevList) => [...prevList, trimmedName]);
    }
    setFeedbackBanner({
      type: "success",
      message: `Portfolio '${trimmedName}' added and ready for assignment.`,
    });
    setNewPortfolioInput("");
    setIsPortfolioModalOpen(false);
  };

  const handleSaveAssignment = async (submitEvent) => {
    submitEvent.preventDefault();
    if (!selectedUserId || !selectedRoleId || !selectedPortfolioTitle.trim()) return;
    setIsSavingAssignment(true);
    try {
      const response = await fetch("/api/admin/committee/members/assign", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          user_id: Number(selectedUserId),
          role_id: Number(selectedRoleId),
          portfolio_title: selectedPortfolioTitle.trim(),
        }),
      });
      const result = await response.json();
      if (result.success) {
        setFeedbackBanner({ type: "success", message: result.message });
        setIsAssignModalOpen(false);
        await loadCommitteeData();
      } else {
        setFeedbackBanner({
          type: "error",
          message: result.message || "Failed to save committee assignment.",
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
        await loadCommitteeData();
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

  const permissionLabelForKey = (catalogList, permissionKey) => {
    const matchedItem = catalogList.find((catalogItem) => catalogItem.key === permissionKey);
    return matchedItem ? matchedItem.label : permissionKey;
  };

  return (
    <div className="space-y-4 relative pb-10">
      {/* Illustrated Page Banner (matching Wings, Flats & Residents) */}
      <div className="relative bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-white via-white to-blue-50/80 pointer-events-none" />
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
            <Crown className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] font-heading">
              Committee &amp; Portfolios
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Create committee portfolios, finalize committee members, and assign their roles
            </p>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackBanner.message && (
        <div
          data-testid="committee-feedback-banner"
          className={`px-4 py-2.5 rounded-2xl border text-xs font-semibold flex items-center justify-between ${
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
            data-testid="committee-feedback-dismiss-btn"
            type="button"
            onClick={() => setFeedbackBanner({ type: "", message: "" })}
            className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Search & Action Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-card">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            data-testid="committee-search-input"
            type="text"
            value={searchQuery}
            onChange={(changeEvent) => setSearchQuery(changeEvent.target.value)}
            placeholder="Search committee members by name, flat, portfolio, or role..."
            className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            data-testid="committee-create-portfolio-btn"
            type="button"
            onClick={() => setIsPortfolioModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
          >
            <Briefcase className="w-3.5 h-3.5 text-blue-600" />
            <span>Create Portfolio</span>
          </button>
          <button
            data-testid="committee-add-member-btn"
            type="button"
            onClick={openNewAssignmentModal}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Committee Member</span>
          </button>
        </div>
      </div>

      {/* Portfolios Strip */}
      <div
        data-testid="committee-portfolios-strip"
        className="bg-white border border-[#E2E8F0] rounded-2xl px-4 py-3 shadow-card"
      >
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
          Active Committee Portfolios ({portfolios.length})
        </div>
        <div className="flex flex-wrap gap-1.5">
          {portfolios.map((portfolioTitle) => (
            <span
              key={portfolioTitle}
              className="px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200"
            >
              {portfolioTitle}
            </span>
          ))}
        </div>
      </div>

      {/* Committee Members Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-card">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 font-heading">
            Finalized Committee Members ({filteredCommitteeMembers.length})
          </h2>
          <span className="text-xs text-slate-500">
            Only committee members with assigned portfolios &amp; roles are listed here
          </span>
        </div>

        {isLoadingData ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading committee members...
          </div>
        ) : filteredCommitteeMembers.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No committee members finalized yet. Click &ldquo;Add Committee Member&rdquo; above to assign a resident to a portfolio and role.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table
              data-testid="committee-members-table"
              className="w-full text-left border-collapse"
            >
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">Member &amp; Flat</th>
                  <th className="py-2.5 px-4">Portfolio</th>
                  <th className="py-2.5 px-4">Assigned Role</th>
                  <th className="py-2.5 px-4">Web &amp; Mobile Access</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredCommitteeMembers.map((memberItem) => (
                  <tr
                    key={memberItem.user_id}
                    data-testid={`committee-member-row-${memberItem.user_id}`}
                    className="hover:bg-slate-50/70"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {memberItem.full_name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                            memberItem.user_role === "SOCIETY_ADMIN"
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : memberItem.resident_type === "TENANT" ||
                                memberItem.resident_type === "TENANT_FAMILY"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {memberItem.user_role === "SOCIETY_ADMIN"
                            ? "ONBOARDED ADMIN"
                            : memberItem.resident_type || "OWNER"}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">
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
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                          memberItem.is_admin_role
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-blue-50 text-blue-700 border-blue-200"
                        }`}
                      >
                        {memberItem.role_name}
                      </span>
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
                        data-testid={`committee-edit-member-${memberItem.user_id}`}
                        type="button"
                        onClick={() => openEditAssignmentModal(memberItem)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        data-testid={`committee-remove-member-${memberItem.user_id}`}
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

      {/* CREATE PORTFOLIO MODAL */}
      {isPortfolioModalOpen && (
        <div
          data-testid="committee-portfolio-modal"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-modal w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 font-heading">
                Create Committee Portfolio
              </h3>
              <button
                data-testid="committee-portfolio-close-btn"
                type="button"
                onClick={() => setIsPortfolioModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreatePortfolio} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Portfolio Name
                </label>
                <input
                  data-testid="committee-portfolio-name-input"
                  type="text"
                  required
                  value={newPortfolioInput}
                  onChange={(changeEvent) => setNewPortfolioInput(changeEvent.target.value)}
                  placeholder="e.g., Water & Waste Management, Cultural Head"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  data-testid="committee-portfolio-cancel-btn"
                  type="button"
                  onClick={() => setIsPortfolioModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  data-testid="committee-portfolio-submit-btn"
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                >
                  Add Portfolio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ASSIGN / EDIT COMMITTEE MEMBER MODAL */}
      {isAssignModalOpen && (
        <div
          data-testid="committee-assign-modal"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-modal w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 font-heading">
                {editingMember
                  ? `Edit Committee Member: ${editingMember.full_name}`
                  : "Add Committee Member"}
              </h3>
              <button
                data-testid="committee-assign-close-btn"
                type="button"
                onClick={() => setIsAssignModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAssignment} className="p-5 space-y-4">
              {!editingMember && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Select Resident Member
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      data-testid="committee-assign-member-search-input"
                      type="text"
                      value={memberModalSearchQuery}
                      onChange={(changeEvent) => {
                        const nextQuery = changeEvent.target.value;
                        setMemberModalSearchQuery(nextQuery);
                      }}
                      placeholder="Search by name, flat, phone, or Owner/Tenant..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <select
                    data-testid="committee-assign-member-select"
                    required
                    value={selectedUserId}
                    onChange={(changeEvent) => setSelectedUserId(changeEvent.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600 bg-white"
                  >
                    <option value="">Select Resident Member</option>
                    {filteredNonCommitteeForModal.length === 0 ? (
                      <option value="" disabled>
                        No matching residents found
                      </option>
                    ) : (
                      filteredNonCommitteeForModal.map((residentItem) => {
                        const flatWithWing = residentItem.wing_name
                          ? `${residentItem.wing_name}-${residentItem.flat_number || ""}`
                          : residentItem.flat_number || "No Flat";
                        return (
                          <option key={residentItem.user_id} value={residentItem.user_id}>
                            {flatWithWing} | {residentItem.full_name} | {residentItem.resident_type || "OWNER"}
                          </option>
                        );
                      })
                    )}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Portfolio
                </label>
                <select
                  data-testid="committee-assign-portfolio-select"
                  required
                  value={selectedPortfolioTitle}
                  onChange={(changeEvent) =>
                    setSelectedPortfolioTitle(changeEvent.target.value)
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600 bg-white"
                >
                  <option value="">Select Portfolio</option>
                  {portfolios.map((portfolioTitle) => (
                    <option key={portfolioTitle} value={portfolioTitle}>
                      {portfolioTitle}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Access Role
                </label>
                <select
                  data-testid="committee-assign-role-select"
                  required
                  value={selectedRoleId}
                  onChange={(changeEvent) => setSelectedRoleId(changeEvent.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600 bg-white"
                >
                  <option value="">Select Access Role</option>
                  {societyRoles.map((roleItem) => (
                    <option key={roleItem.role_id} value={roleItem.role_id}>
                      {roleItem.role_name}
                      {roleItem.is_admin_role ? " (Full Admin Access)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  data-testid="committee-assign-cancel-btn"
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  data-testid="committee-assign-submit-btn"
                  type="submit"
                  disabled={
                    isSavingAssignment ||
                    !selectedUserId ||
                    !selectedPortfolioTitle ||
                    !selectedRoleId
                  }
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60 cursor-pointer"
                >
                  {isSavingAssignment ? "Saving..." : "Confirm Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
