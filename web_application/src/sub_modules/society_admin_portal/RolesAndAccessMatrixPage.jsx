import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Monitor,
  X,
  Lock,
} from "lucide-react";

export function RolesAndAccessMatrixPage() {
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [feedbackBanner, setFeedbackBanner] = useState({ type: "", message: "" });

  const [societyRoles, setSocietyRoles] = useState([]);
  const [webPermissionCatalog, setWebPermissionCatalog] = useState([]);
  const [mobilePermissionCatalog, setMobilePermissionCatalog] = useState([]);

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

  const loadRolesData = async () => {
    setIsLoadingData(true);
    try {
      const rolesResponse = await fetch("/api/admin/committee/roles", {
        headers: authHeaders(),
      });
      const rolesJson = await rolesResponse.json();
      if (rolesJson.success && rolesJson.data) {
        setSocietyRoles(rolesJson.data.roles || []);
        setWebPermissionCatalog(rolesJson.data.web_permission_catalog || []);
        setMobilePermissionCatalog(rolesJson.data.mobile_permission_catalog || []);
      }
    } catch (fetchError) {
      setFeedbackBanner({
        type: "error",
        message: "Failed to load society roles and permissions.",
      });
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    loadRolesData();
  }, []);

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
        await loadRolesData();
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
        await loadRolesData();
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

  const permissionLabelForKey = (catalogList, permissionKey) => {
    const matchedItem = catalogList.find((catalogItem) => catalogItem.key === permissionKey);
    return matchedItem ? matchedItem.label : permissionKey;
  };

  return (
    <div data-testid="roles-page" className="space-y-4 relative pb-10">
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
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] font-heading">
              Roles &amp; Access Matrix
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Define society roles and configure web portal &amp; mobile app permissions
            </p>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackBanner.message && (
        <div
          data-testid="role-feedback-banner"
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
            data-testid="role-feedback-dismiss-btn"
            type="button"
            onClick={() => setFeedbackBanner({ type: "", message: "" })}
            className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Action Bar inside the Roles & Access Matrix Page */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-card">
        <div
          data-testid="roles-count-label"
          className="text-sm font-bold text-slate-900 font-heading"
        >
          Configured Society Roles ({societyRoles.length})
        </div>
        <button
          data-testid="role-create-btn"
          type="button"
          onClick={openCreateRoleModal}
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Role</span>
        </button>
      </div>

      {isLoadingData ? (
        <div
          data-testid="roles-loading-state"
          className="bg-white border border-[#E2E8F0] rounded-2xl p-10 text-center text-sm text-slate-500"
        >
          Loading roles and permissions...
        </div>
      ) : (
        <div data-testid="roles-grid" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {societyRoles.map((roleItem) => (
            <div
              key={roleItem.role_id}
              data-testid={`role-card-${roleItem.role_id}`}
              className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-card flex flex-col justify-between space-y-3"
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
                      data-testid={`role-edit-btn-${roleItem.role_id}`}
                      type="button"
                      onClick={() => openEditRoleModal(roleItem)}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                      title="Edit Role Permissions"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {!roleItem.is_system_default && (
                      <button
                        data-testid={`role-delete-btn-${roleItem.role_id}`}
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

      {/* CREATE / EDIT ROLE MODAL */}
      {isRoleModalOpen && (
        <div
          data-testid="role-form-modal"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-modal w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold text-slate-900 font-heading">
                {editingRole ? `Edit Role: ${editingRole.role_name}` : "Create Society Role"}
              </h3>
              <button
                data-testid="role-modal-close-btn"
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
                    data-testid="role-name-input"
                    type="text"
                    required
                    value={roleNameInput}
                    onChange={(changeEvent) => setRoleNameInput(changeEvent.target.value)}
                    placeholder="e.g., Visitor Manager"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description
                  </label>
                  <input
                    data-testid="role-description-input"
                    type="text"
                    value={roleDescriptionInput}
                    onChange={(changeEvent) =>
                      setRoleDescriptionInput(changeEvent.target.value)
                    }
                    placeholder="Short summary of access scope"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <label className="flex items-start gap-3 p-3 rounded-xl border border-amber-200 bg-amber-50/60 cursor-pointer">
                <input
                  data-testid="role-is-admin-checkbox"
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
                            className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer ${
                              isChecked
                                ? "bg-blue-50/60 border-blue-300"
                                : "bg-white border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              data-testid={`role-web-perm-${catalogItem.key}`}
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
                            className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer ${
                              isChecked
                                ? "bg-blue-50/60 border-blue-300"
                                : "bg-white border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              data-testid={`role-mobile-perm-${catalogItem.key}`}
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
                  data-testid="role-modal-cancel-btn"
                  type="button"
                  onClick={() => setIsRoleModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  data-testid="role-modal-submit-btn"
                  type="submit"
                  disabled={isSavingRole}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60 cursor-pointer"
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
