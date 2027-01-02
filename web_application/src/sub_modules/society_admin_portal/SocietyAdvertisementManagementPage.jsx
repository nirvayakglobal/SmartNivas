import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Eye,
  MousePointerClick,
  ThumbsUp,
  ThumbsDown,
  IndianRupee,
  Calendar,
  Mail,
  Phone,
  Globe,
  Image as ImageIcon,
  X,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
} from "lucide-react";

const INITIAL_AD_FORM_STATE = {
  advertiser_name: "",
  ad_title: "",
  ad_description: "",
  banner_image_url: "",
  cta_label: "Learn More",
  target_url: "",
  contact_phone: "",
  contact_email: "",
  earning_amount_inr: "",
  received_amount_inr: "",
  payment_status: "PENDING",
  payment_reference: "",
  payment_received_date: "",
  start_date: new Date().toISOString().split("T")[0],
  end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0],
  is_active: true,
};

const CAMPAIGN_STATUS_STYLES = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  SCHEDULED: "bg-blue-50 text-blue-700 border-blue-200",
  PAUSED: "bg-amber-50 text-amber-700 border-amber-200",
  EXPIRED: "bg-slate-100 text-slate-600 border-slate-200",
};

const PAYMENT_STATUS_STYLES = {
  RECEIVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PARTIAL: "bg-amber-50 text-amber-700 border-amber-200",
  PENDING: "bg-rose-50 text-rose-700 border-rose-200",
};

export function SocietyAdvertisementManagementPage() {
  const [advertisementsList, setAdvertisementsList] = useState([]);
  const [revenueSummary, setRevenueSummary] = useState({
    total_ads_count: 0,
    active_ads_count: 0,
    total_earning_inr: 0,
    received_earning_inr: 0,
    pending_earning_inr: 0,
    total_impressions: 0,
    total_clicks: 0,
    total_useful_votes: 0,
    total_not_useful_votes: 0,
  });
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [toastMessage, setToastMessage] = useState("");

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingAdId, setEditingAdId] = useState(null);
  const [adFormState, setAdFormState] = useState(INITIAL_AD_FORM_STATE);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrorMessage, setFormErrorMessage] = useState("");
  const latestFetchIdRef = useRef(0);
  const activeFetchControllerRef = useRef(null);

  const authToken = localStorage.getItem("smart_nivas_auth_token");

  const showSuccessToast = (messageText) => {
    setToastMessage(messageText);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const fetchAdvertisements = useCallback(async () => {
    const fetchId = ++latestFetchIdRef.current;
    if (activeFetchControllerRef.current) {
      activeFetchControllerRef.current.abort();
    }
    const abortController = new AbortController();
    activeFetchControllerRef.current = abortController;

    setIsLoading(true);
    setErrorMessage("");
    try {
      const queryParams = new URLSearchParams();
      if (statusFilter !== "ALL") queryParams.set("status", statusFilter);
      if (searchQuery.trim()) queryParams.set("search", searchQuery.trim());

      const httpResponse = await fetch(`/api/admin/ads?${queryParams.toString()}`, {
        headers: { Authorization: `Bearer ${authToken}` },
        signal: abortController.signal,
      });
      const responsePayload = await httpResponse.json();
      if (fetchId !== latestFetchIdRef.current) return;
      if (responsePayload.success) {
        setAdvertisementsList(responsePayload.data?.advertisements || []);
        setRevenueSummary(responsePayload.data?.summary || {});
      } else {
        setErrorMessage(
          responsePayload.message || "Failed to load advertisements."
        );
      }
    } catch (networkError) {
      if (
        networkError?.name === "AbortError" ||
        fetchId !== latestFetchIdRef.current
      ) {
        return;
      }
      setErrorMessage("Network error while fetching advertisements.");
    } finally {
      if (fetchId === latestFetchIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [authToken, statusFilter, searchQuery]);

  useEffect(() => {
    fetchAdvertisements();
    return () => {
      if (activeFetchControllerRef.current) {
        activeFetchControllerRef.current.abort();
      }
    };
  }, [fetchAdvertisements]);

  const openCreateModal = () => {
    setEditingAdId(null);
    setAdFormState(INITIAL_AD_FORM_STATE);
    setFormErrorMessage("");
    setIsFormModalOpen(true);
  };

  const openEditModal = (adRecord) => {
    setEditingAdId(adRecord.ad_id);
    setAdFormState({
      advertiser_name: adRecord.advertiser_name || "",
      ad_title: adRecord.ad_title || "",
      ad_description: adRecord.ad_description || "",
      banner_image_url: adRecord.banner_image_url || "",
      cta_label: adRecord.cta_label || "Learn More",
      target_url: adRecord.target_url || "",
      contact_phone: adRecord.contact_phone || "",
      contact_email: adRecord.contact_email || "",
      earning_amount_inr: String(adRecord.earning_amount_inr ?? ""),
      received_amount_inr: String(adRecord.received_amount_inr ?? ""),
      payment_status: adRecord.payment_status || "PENDING",
      payment_reference: adRecord.payment_reference || "",
      payment_received_date: adRecord.payment_received_date || "",
      start_date: adRecord.start_date || "",
      end_date: adRecord.end_date || "",
      is_active: Boolean(adRecord.is_active),
    });
    setFormErrorMessage("");
    setIsFormModalOpen(true);
  };

  const handleBannerFileChange = (changeEvent) => {
    const selectedFile = changeEvent.target.files?.[0];
    if (!selectedFile) return;
    if (selectedFile.size > 4 * 1024 * 1024) {
      setFormErrorMessage("Banner image must be under 4 MB.");
      return;
    }
    const fileReader = new FileReader();
    fileReader.onload = () => {
      setAdFormState((previousState) => ({
        ...previousState,
        banner_image_url: String(fileReader.result || ""),
      }));
    };
    fileReader.readAsDataURL(selectedFile);
  };

  const handleSaveAdvertisement = async (submitEvent) => {
    submitEvent.preventDefault();
    setFormErrorMessage("");
    setIsSubmitting(true);

    try {
      const targetEndpoint = editingAdId
        ? `/api/admin/ads/${editingAdId}`
        : "/api/admin/ads";
      const requestMethod = editingAdId ? "PUT" : "POST";

      const httpResponse = await fetch(targetEndpoint, {
        method: requestMethod,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          ...adFormState,
          earning_amount_inr: Number(adFormState.earning_amount_inr || 0),
          received_amount_inr:
            adFormState.payment_status === "PARTIAL"
              ? Number(adFormState.received_amount_inr || 0)
              : adFormState.payment_status === "RECEIVED"
              ? Number(adFormState.earning_amount_inr || 0)
              : 0,
        }),
      });
      const responsePayload = await httpResponse.json();
      if (!responsePayload.success) {
        setFormErrorMessage(
          responsePayload.message || "Could not save advertisement."
        );
        return;
      }

      setIsFormModalOpen(false);
      showSuccessToast(
        editingAdId
          ? "Advertisement updated successfully."
          : "Advertisement published successfully."
      );
      fetchAdvertisements();
    } catch (networkError) {
      setFormErrorMessage("Network error saving advertisement.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActiveStatus = async (adRecord) => {
    try {
      const httpResponse = await fetch(
        `/api/admin/ads/${adRecord.ad_id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ is_active: !adRecord.is_active }),
        }
      );
      const responsePayload = await httpResponse.json();
      if (responsePayload.success) {
        showSuccessToast(
          adRecord.is_active ? "Advertisement paused." : "Advertisement resumed."
        );
        fetchAdvertisements();
      }
    } catch (networkError) {
      setErrorMessage("Failed to update advertisement status.");
    }
  };

  const handleDeleteAdvertisement = async (adRecord) => {
    if (
      !window.confirm(
        `Delete advertisement "${adRecord.ad_title}" by ${adRecord.advertiser_name}?`
      )
    ) {
      return;
    }
    try {
      const httpResponse = await fetch(`/api/admin/ads/${adRecord.ad_id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const responsePayload = await httpResponse.json();
      if (responsePayload.success) {
        showSuccessToast("Advertisement deleted.");
        fetchAdvertisements();
      } else {
        setErrorMessage(
          responsePayload.message || "Failed to delete advertisement."
        );
      }
    } catch (networkError) {
      setErrorMessage("Network error deleting advertisement.");
    }
  };

  return (
    <div className="space-y-4 antialiased pb-10 font-sans">
      {toastMessage && (
        <div
          data-testid="ad-toast-banner"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 bg-[#0F172A] text-white px-4 py-2.5 rounded-xl shadow-modal text-xs font-semibold"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Compact Action-Ready Top Toolbar */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { key: "ALL", label: "All Ads" },
            { key: "ACTIVE", label: "Active" },
            { key: "SCHEDULED", label: "Scheduled" },
            { key: "PAUSED", label: "Paused" },
            { key: "EXPIRED", label: "Expired" },
          ].map((filterTab) => {
            const isTabSelected = statusFilter === filterTab.key;
            return (
              <button
                data-testid={`ad-status-tab-${filterTab.key.toLowerCase()}`}
                key={filterTab.key}
                type="button"
                onClick={() => setStatusFilter(filterTab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  isTabSelected
                    ? "bg-[#2563EB] text-white shadow-sm"
                    : "text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]"
                }`}
              >
                {filterTab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              data-testid="ad-search-input"
              type="text"
              value={searchQuery}
              onChange={(changeEvent) => setSearchQuery(changeEvent.target.value)}
              placeholder="Search advertiser, title, email..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#F7F9FB] border border-[#CBD5E1] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <button
            data-testid="add-advertisement-btn"
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Advertisement</span>
          </button>
        </div>
      </div>

      {/* Compact Revenue & Engagement Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div
          data-testid="ad-summary-total-revenue"
          className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 shadow-card"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Total Ad Revenue
          </span>
          <div className="mt-1 flex items-center gap-1 text-lg font-bold text-[#0F172A] font-heading">
            <IndianRupee className="w-4 h-4 text-[#2563EB]" />
            <span>
              {Number(revenueSummary.total_earning_inr || 0).toLocaleString(
                "en-IN"
              )}
            </span>
          </div>
        </div>

        <div
          data-testid="ad-summary-received"
          className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 shadow-card"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Received
          </span>
          <div className="mt-1 text-lg font-bold text-emerald-700 font-heading">
            ₹
            {Number(revenueSummary.received_earning_inr || 0).toLocaleString(
              "en-IN"
            )}
          </div>
        </div>

        <div
          data-testid="ad-summary-pending"
          className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 shadow-card"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Pending / Partial
          </span>
          <div className="mt-1 text-lg font-bold text-amber-700 font-heading">
            ₹
            {Number(revenueSummary.pending_earning_inr || 0).toLocaleString(
              "en-IN"
            )}
          </div>
        </div>

        <div
          data-testid="ad-summary-active-campaigns"
          className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 shadow-card"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Active Campaigns
          </span>
          <div className="mt-1 text-lg font-bold text-[#0F172A] font-heading">
            {revenueSummary.active_ads_count || 0}{" "}
            <span className="text-xs font-medium text-[#64748B]">
              / {revenueSummary.total_ads_count || 0} total
            </span>
          </div>
        </div>

        <div
          data-testid="ad-summary-feedback"
          className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 shadow-card col-span-2 lg:col-span-1"
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Member Feedback
          </span>
          <div className="mt-1.5 flex items-center gap-3 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 text-emerald-700">
              <ThumbsUp className="w-3.5 h-3.5" />
              {revenueSummary.total_useful_votes || 0}
            </span>
            <span className="inline-flex items-center gap-1 text-rose-600">
              <ThumbsDown className="w-3.5 h-3.5" />
              {revenueSummary.total_not_useful_votes || 0}
            </span>
            <span className="inline-flex items-center gap-1 text-[#64748B]">
              <MousePointerClick className="w-3.5 h-3.5" />
              {revenueSummary.total_clicks || 0}
            </span>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          data-testid="ad-error-banner"
          className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-xs font-medium"
        >
          {errorMessage}
        </div>
      )}

      {/* Advertisements Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F9FB] border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-4">Advertisement</th>
                <th className="py-3 px-4">Contact Details</th>
                <th className="py-3 px-4">Schedule &amp; Status</th>
                <th className="py-3 px-4 text-right">Earning (₹)</th>
                <th className="py-3 px-4">Engagement</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {isLoading ? (
                <tr data-testid="ad-loading-state">
                  <td
                    colSpan="6"
                    className="py-10 text-center text-[#64748B] font-medium"
                  >
                    Loading advertisements...
                  </td>
                </tr>
              ) : advertisementsList.length === 0 ? (
                <tr data-testid="ad-empty-state">
                  <td colSpan="6" className="py-12 text-center">
                    <ImageIcon className="w-8 h-8 text-[#CBD5E1] mx-auto mb-2" />
                    <p className="text-sm font-semibold text-[#0F172A]">
                      No advertisements found
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      Add a sponsor banner to display in the member mobile app and
                      track society ad revenue.
                    </p>
                  </td>
                </tr>
              ) : (
                advertisementsList.map((adItem) => (
                  <tr
                    data-testid={`ad-row-${adItem.ad_id}`}
                    key={adItem.ad_id}
                    className="hover:bg-[#F7F9FB]/80 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {adItem.banner_image_url ? (
                          <img
                            src={adItem.banner_image_url}
                            alt={adItem.ad_title}
                            className="w-16 h-10 rounded-lg object-cover border border-[#E2E8F0] shrink-0 bg-[#F1F5F9]"
                          />
                        ) : (
                          <div className="w-16 h-10 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F7F9FB] flex items-center justify-center text-[#94A3B8] shrink-0">
                            <ImageIcon className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-[#0F172A] truncate max-w-[220px]">
                            {adItem.ad_title}
                          </div>
                          <div className="text-[11px] text-[#64748B] truncate max-w-[220px]">
                            {adItem.advertiser_name}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 space-y-1 text-[#334155]">
                      {adItem.contact_email && (
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <Mail className="w-3 h-3 text-[#64748B] shrink-0" />
                          <span className="truncate max-w-[170px]">
                            {adItem.contact_email}
                          </span>
                        </div>
                      )}
                      {adItem.contact_phone && (
                        <div className="flex items-center gap-1.5 text-[11px] font-mono">
                          <Phone className="w-3 h-3 text-[#64748B] shrink-0" />
                          <span>{adItem.contact_phone}</span>
                        </div>
                      )}
                      {adItem.target_url && (
                        <div className="flex items-center gap-1.5 text-[11px] text-[#2563EB]">
                          <Globe className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[160px]">
                            {adItem.target_url}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1 text-[11px] font-mono text-[#334155] mb-1">
                        <Calendar className="w-3 h-3 text-[#64748B]" />
                        <span>
                          {adItem.start_date} → {adItem.end_date}
                        </span>
                      </div>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          CAMPAIGN_STATUS_STYLES[adItem.campaign_status] ||
                          CAMPAIGN_STATUS_STYLES.PAUSED
                        }`}
                      >
                        {adItem.campaign_status}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="font-mono font-bold text-[#0F172A] text-sm">
                        ₹
                        {Number(adItem.earning_amount_inr || 0).toLocaleString(
                          "en-IN"
                        )}
                      </div>
                      {adItem.payment_status === "PARTIAL" && (
                        <div className="text-[11px] font-mono text-emerald-700 mt-0.5">
                          Rec: ₹
                          {Number(adItem.received_amount_inr || 0).toLocaleString(
                            "en-IN"
                          )}
                        </div>
                      )}
                      <span
                        className={`inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          PAYMENT_STATUS_STYLES[adItem.payment_status] ||
                          PAYMENT_STATUS_STYLES.PENDING
                        }`}
                      >
                        {adItem.payment_status}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 text-[11px] text-[#334155]">
                        <span
                          title="Impressions"
                          className="inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#64748B]" />
                          {adItem.impression_count}
                        </span>
                        <span
                          title="Clicks"
                          className="inline-flex items-center gap-1"
                        >
                          <MousePointerClick className="w-3.5 h-3.5 text-[#2563EB]" />
                          {adItem.click_count}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] mt-1">
                        <span
                          title="Useful votes"
                          className="inline-flex items-center gap-1 text-emerald-700 font-semibold"
                        >
                          <ThumbsUp className="w-3 h-3" />
                          {adItem.useful_count}
                        </span>
                        <span
                          title="Not Useful votes"
                          className="inline-flex items-center gap-1 text-rose-600 font-semibold"
                        >
                          <ThumbsDown className="w-3 h-3" />
                          {adItem.not_useful_count}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          data-testid={`ad-toggle-status-${adItem.ad_id}`}
                          type="button"
                          onClick={() => handleToggleActiveStatus(adItem)}
                          title={
                            adItem.is_active
                              ? "Pause Advertisement"
                              : "Resume Advertisement"
                          }
                          className="p-1.5 rounded-lg border border-[#E2E8F0] text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          {adItem.is_active ? (
                            <PauseCircle className="w-4 h-4 text-amber-600" />
                          ) : (
                            <PlayCircle className="w-4 h-4 text-emerald-600" />
                          )}
                        </button>
                        <button
                          data-testid={`ad-edit-btn-${adItem.ad_id}`}
                          type="button"
                          onClick={() => openEditModal(adItem)}
                          title="Edit Advertisement"
                          className="p-1.5 rounded-lg border border-[#E2E8F0] text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4 text-[#2563EB]" />
                        </button>
                        <button
                          data-testid={`ad-delete-btn-${adItem.ad_id}`}
                          type="button"
                          onClick={() => handleDeleteAdvertisement(adItem)}
                          title="Delete Advertisement"
                          className="p-1.5 rounded-lg border border-[#E2E8F0] text-[#334155] hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 text-rose-600" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Advertisement Modal */}
      {isFormModalOpen && (
        <div
          data-testid="ad-form-modal"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-[#CBD5E1] shadow-modal w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0F172A] font-heading">
                {editingAdId ? "Edit Advertisement" : "Add New Advertisement"}
              </h2>
              <button
                data-testid="ad-modal-close-btn"
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveAdvertisement}
              className="p-6 overflow-y-auto space-y-4 text-xs"
            >
              {formErrorMessage && (
                <div
                  data-testid="ad-form-error-banner"
                  className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-lg font-medium"
                >
                  {formErrorMessage}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Advertiser / Sponsor Name *
                  </label>
                  <input
                    data-testid="ad-advertiser-name-input"
                    type="text"
                    required
                    value={adFormState.advertiser_name}
                    onChange={(changeEvent) =>
                      setAdFormState({
                        ...adFormState,
                        advertiser_name: changeEvent.target.value,
                      })
                    }
                    placeholder="e.g., FreshMart Superstore"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Advertisement Title *
                  </label>
                  <input
                    data-testid="ad-title-input"
                    type="text"
                    required
                    value={adFormState.ad_title}
                    onChange={(changeEvent) =>
                      setAdFormState({
                        ...adFormState,
                        ad_title: changeEvent.target.value,
                      })
                    }
                    placeholder="e.g., 20% Off Weekend Grocery Delivery"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#334155] mb-1">
                  Description / Offer Details
                </label>
                <textarea
                  data-testid="ad-description-textarea"
                  rows="3"
                  value={adFormState.ad_description}
                  onChange={(changeEvent) =>
                    setAdFormState({
                      ...adFormState,
                      ad_description: changeEvent.target.value,
                    })
                  }
                  placeholder="Full offer details shown when residents tap the ad in the mobile app..."
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              {/* Banner Image Upload */}
              <div>
                <label className="block font-semibold text-[#334155] mb-1">
                  Banner Image
                </label>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-[#F7F9FB] hover:bg-[#F1F5F9] text-[#0F172A] font-semibold cursor-pointer">
                    <ImageIcon className="w-4 h-4 text-[#2563EB]" />
                    <span>Upload Image</span>
                    <input
                      data-testid="ad-banner-file-input"
                      type="file"
                      accept="image/*"
                      onChange={handleBannerFileChange}
                      className="hidden"
                    />
                  </label>
                  <input
                    data-testid="ad-banner-url-input"
                    type="text"
                    value={adFormState.banner_image_url}
                    onChange={(changeEvent) =>
                      setAdFormState({
                        ...adFormState,
                        banner_image_url: changeEvent.target.value,
                      })
                    }
                    placeholder="Or paste image URL..."
                    className="flex-1 w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                {adFormState.banner_image_url && (
                  <div className="mt-2 relative inline-block">
                    <img
                      src={adFormState.banner_image_url}
                      alt="Banner preview"
                      className="h-24 w-48 object-cover rounded-lg border border-[#E2E8F0]"
                    />
                    <button
                      data-testid="ad-banner-clear-btn"
                      type="button"
                      onClick={() =>
                        setAdFormState({ ...adFormState, banner_image_url: "" })
                      }
                      className="absolute -top-2 -right-2 bg-white border border-[#CBD5E1] rounded-full p-0.5 text-[#64748B] hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Contact Email ID
                  </label>
                  <input
                    data-testid="ad-contact-email-input"
                    type="email"
                    value={adFormState.contact_email}
                    onChange={(changeEvent) =>
                      setAdFormState({
                        ...adFormState,
                        contact_email: changeEvent.target.value,
                      })
                    }
                    placeholder="sponsor@example.com"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Contact Phone
                  </label>
                  <input
                    data-testid="ad-contact-phone-input"
                    type="text"
                    value={adFormState.contact_phone}
                    onChange={(changeEvent) =>
                      setAdFormState({
                        ...adFormState,
                        contact_phone: changeEvent.target.value,
                      })
                    }
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    CTA Button Label
                  </label>
                  <input
                    data-testid="ad-cta-label-input"
                    type="text"
                    value={adFormState.cta_label}
                    onChange={(changeEvent) =>
                      setAdFormState({
                        ...adFormState,
                        cta_label: changeEvent.target.value,
                      })
                    }
                    placeholder="Learn More"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#334155] mb-1">
                  Target Website / Offer URL
                </label>
                <input
                  data-testid="ad-target-url-input"
                  type="url"
                  value={adFormState.target_url}
                  onChange={(changeEvent) =>
                    setAdFormState({
                      ...adFormState,
                      target_url: changeEvent.target.value,
                    })
                  }
                  placeholder="https://example.com/offer"
                  className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2E8F0]">
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Total Amount (₹) *
                  </label>
                  <input
                    data-testid="ad-earning-amount-input"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={adFormState.earning_amount_inr}
                    onChange={(changeEvent) =>
                      setAdFormState({
                        ...adFormState,
                        earning_amount_inr: changeEvent.target.value,
                      })
                    }
                    placeholder="5000"
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] font-mono focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Payment Status
                  </label>
                  <select
                    data-testid="ad-payment-status-select"
                    value={adFormState.payment_status}
                    onChange={(changeEvent) => {
                      const nextPaymentStatus = changeEvent.target.value;
                      setAdFormState({
                        ...adFormState,
                        payment_status: nextPaymentStatus,
                        received_amount_inr:
                          nextPaymentStatus === "PENDING"
                            ? ""
                            : nextPaymentStatus === "RECEIVED"
                            ? adFormState.earning_amount_inr
                            : adFormState.received_amount_inr,
                        payment_received_date:
                          nextPaymentStatus === "PENDING"
                            ? ""
                            : adFormState.payment_received_date,
                        payment_reference:
                          nextPaymentStatus === "PENDING"
                            ? ""
                            : adFormState.payment_reference,
                      });
                    }}
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] bg-white focus:outline-none focus:border-[#2563EB]"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="RECEIVED">RECEIVED</option>
                    <option value="PARTIAL">PARTIAL</option>
                  </select>
                </div>

                {adFormState.payment_status === "PARTIAL" && (
                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 bg-amber-50/60 border border-amber-200 rounded-xl p-3">
                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">
                        Received Amount (₹) *
                      </label>
                      <input
                        data-testid="ad-received-amount-input"
                        type="number"
                        min="0"
                        max={adFormState.earning_amount_inr || undefined}
                        step="0.01"
                        required
                        value={adFormState.received_amount_inr}
                        onChange={(changeEvent) =>
                          setAdFormState({
                            ...adFormState,
                            received_amount_inr: changeEvent.target.value,
                          })
                        }
                        placeholder="2000"
                        className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg bg-white text-[#0F172A] font-mono focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                    <div className="flex flex-col justify-center">
                      <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                        Remaining Balance
                      </span>
                      <span
                        data-testid="ad-remaining-balance"
                        className="text-base font-bold font-mono text-amber-700 mt-0.5"
                      >
                        ₹
                        {Math.max(
                          0,
                          Number(adFormState.earning_amount_inr || 0) -
                            Number(adFormState.received_amount_inr || 0)
                        ).toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>
                )}

                {adFormState.payment_status !== "PENDING" && (
                  <>
                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">
                        Payment Reference / UTR
                      </label>
                      <input
                        data-testid="ad-payment-reference-input"
                        type="text"
                        value={adFormState.payment_reference}
                        onChange={(changeEvent) =>
                          setAdFormState({
                            ...adFormState,
                            payment_reference: changeEvent.target.value,
                          })
                        }
                        placeholder="UTR / Cheque / Receipt No."
                        className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-[#334155] mb-1">
                        Payment Received Date
                      </label>
                      <input
                        data-testid="ad-payment-received-date"
                        type="date"
                        value={adFormState.payment_received_date}
                        onChange={(changeEvent) =>
                          setAdFormState({
                            ...adFormState,
                            payment_received_date: changeEvent.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2E8F0]">
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Start Date *
                  </label>
                  <input
                    data-testid="ad-start-date"
                    type="date"
                    required
                    value={adFormState.start_date}
                    onChange={(changeEvent) =>
                      setAdFormState({
                        ...adFormState,
                        start_date: changeEvent.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    End Date *
                  </label>
                  <input
                    data-testid="ad-end-date"
                    type="date"
                    required
                    value={adFormState.end_date}
                    onChange={(changeEvent) =>
                      setAdFormState({
                        ...adFormState,
                        end_date: changeEvent.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  data-testid="ad-is-active-checkbox"
                  type="checkbox"
                  checked={adFormState.is_active}
                  onChange={(changeEvent) =>
                    setAdFormState({
                      ...adFormState,
                      is_active: changeEvent.target.checked,
                    })
                  }
                  className="rounded border-[#CBD5E1] text-[#2563EB]"
                />
                <span className="font-semibold text-[#334155]">
                  Active (visible to residents in mobile app during scheduled
                  dates)
                </span>
              </label>

              <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-end gap-2">
                <button
                  data-testid="ad-modal-cancel-btn"
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-[#0F172A] font-semibold hover:bg-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  data-testid="ad-modal-submit-btn"
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting
                    ? "Saving..."
                    : editingAdId
                    ? "Save Changes"
                    : "Publish Advertisement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
