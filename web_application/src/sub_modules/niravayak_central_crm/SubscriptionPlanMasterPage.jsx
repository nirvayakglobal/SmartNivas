import React, { useState, useEffect } from "react";
import {
  CreditCard,
  PlusCircle,
  CheckCircle,
  XCircle,
  Sparkles,
  Pencil,
} from "lucide-react";

export function SubscriptionPlanMasterPage() {
  const [subscriptionPlanRecords, setSubscriptionPlanRecords] = useState([]);
  const [isLoadingSubscriptionPlans, setIsLoadingSubscriptionPlans] =
    useState(true);
  const [isCreatingNewPlanModalOpen, setIsCreatingNewPlanModalOpen] =
    useState(false);
  const [editingPlanId, setEditingPlanId] = useState(null);

  // New Plan Form State
  const [planName, setPlanName] = useState("");
  const [billingCycle, setBillingCycle] = useState("YEARLY");
  const [pricingModel, setPricingModel] = useState("FIXED");
  const [basePriceInr, setBasePriceInr] = useState("19999");
  const [perFlatMonthlyPriceInr, setPerFlatMonthlyPriceInr] = useState("10");
  const [previewSampleFlatsCount, setPreviewSampleFlatsCount] = useState(100);
  const [planFormError, setPlanFormError] = useState("");
  const [maxGatesAllowed, setMaxGatesAllowed] = useState(2);
  const [photoRetentionDays, setPhotoRetentionDays] = useState(60);
  const [enableWalkinApproval, setEnableWalkinApproval] = useState(true);
  const [enablePreapprovalPasscode, setEnablePreapprovalPasscode] = useState(true);
  const [enableVisitorPhoto, setEnableVisitorPhoto] = useState(true);
  const [enableLeaveAtGate, setEnableLeaveAtGate] = useState(true);
  const [enableNoticeBoard, setEnableNoticeBoard] = useState(true);
  const [isSubmittingPlan, setIsSubmittingPlan] = useState(false);

  const fetchSubscriptionPlans = async () => {
    setIsLoadingSubscriptionPlans(true);
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch("/api/central/plans", {
        headers: { Authorization: `Bearer ${storedAuthToken}` },
      });
      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        setSubscriptionPlanRecords(responseJsonData.data);
      }
    } catch (networkFetchError) {
      console.error("Failed to fetch plans:", networkFetchError);
    } finally {
      setIsLoadingSubscriptionPlans(false);
    }
  };

  useEffect(() => {
    fetchSubscriptionPlans();
  }, []);

  const openCreatePlanModal = () => {
    setEditingPlanId(null);
    setPlanName("");
    setBillingCycle("YEARLY");
    setPricingModel("FIXED");
    setBasePriceInr("19999");
    setPerFlatMonthlyPriceInr("10");
    setPreviewSampleFlatsCount(100);
    setPlanFormError("");
    setMaxGatesAllowed(2);
    setPhotoRetentionDays(60);
    setEnableWalkinApproval(true);
    setEnablePreapprovalPasscode(true);
    setEnableVisitorPhoto(true);
    setEnableLeaveAtGate(true);
    setEnableNoticeBoard(true);
    setIsCreatingNewPlanModalOpen(true);
  };

  const openEditPlanModal = (planItem) => {
    setEditingPlanId(planItem.plan_id);
    setPlanName(planItem.plan_name || "");
    setBillingCycle(planItem.billing_cycle || "YEARLY");
    setPricingModel(planItem.pricing_model || "FIXED");
    setBasePriceInr(String(planItem.base_price_inr ?? "0"));
    setPerFlatMonthlyPriceInr(String(planItem.per_flat_monthly_price_inr ?? "10"));
    setPreviewSampleFlatsCount(100);
    setPlanFormError("");
    setMaxGatesAllowed(planItem.max_gates_allowed ?? 2);
    setPhotoRetentionDays(planItem.photo_retention_days ?? 45);
    setEnableWalkinApproval(Boolean(planItem.enable_walkin_approval));
    setEnablePreapprovalPasscode(Boolean(planItem.enable_preapproval_passcode));
    setEnableVisitorPhoto(Boolean(planItem.enable_visitor_photo));
    setEnableLeaveAtGate(Boolean(planItem.enable_leave_at_gate));
    setEnableNoticeBoard(Boolean(planItem.enable_notice_board));
    setIsCreatingNewPlanModalOpen(true);
  };

  const handleCreatePlanSubmit = async (formSubmitEvent) => {
    formSubmitEvent.preventDefault();
    setIsSubmittingPlan(true);
    setPlanFormError("");

    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const endpointUrl = editingPlanId
        ? `/api/central/plans/${editingPlanId}`
        : "/api/central/plans";
      const httpMethod = editingPlanId ? "PUT" : "POST";
      const httpApiResponse = await fetch(endpointUrl, {
        method: httpMethod,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${storedAuthToken}`,
        },
        body: JSON.stringify({
          plan_name: planName,
          billing_cycle: billingCycle,
          pricing_model: pricingModel,
          base_price_inr: pricingModel === "FIXED" ? parseFloat(basePriceInr || "0") : 0,
          per_flat_monthly_price_inr:
            pricingModel === "PER_FLAT" ? parseFloat(perFlatMonthlyPriceInr || "0") : 0,
          max_gates_allowed: parseInt(maxGatesAllowed),
          photo_retention_days: parseInt(photoRetentionDays),
          enable_walkin_approval: enableWalkinApproval,
          enable_preapproval_passcode: enablePreapprovalPasscode,
          enable_visitor_photo: enableVisitorPhoto,
          enable_leave_at_gate: enableLeaveAtGate,
          enable_notice_board: enableNoticeBoard,
        }),
      });

      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        setIsCreatingNewPlanModalOpen(false);
        setEditingPlanId(null);
        setPlanName("");
        fetchSubscriptionPlans();
      } else {
        setPlanFormError(responseJsonData.message || "Failed to save subscription plan.");
      }
    } catch (createPlanError) {
      console.error("Failed to save plan:", createPlanError);
      setPlanFormError("Network error while saving subscription plan.");
    } finally {
      setIsSubmittingPlan(false);
    }
  };

  const getBillingCycleMonths = (cycleValue) => {
    if (cycleValue === "MONTHLY") return 1;
    if (cycleValue === "QUARTERLY") return 3;
    return 12;
  };

  return (
    <div className="space-y-6" data-testid="subscription-plan-master-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] font-heading flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-blue-600" />
            Subscription Plan Master
          </h2>
          <p className="text-sm text-[#64748B] mt-0.5">
            Define SaaS tier offerings, pricing models, gate quotas, and feature bundle entitlements.
          </p>
        </div>

        <button
          onClick={openCreatePlanModal}
          data-testid="create-plan-btn"
          className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-md shadow-sm transition-all text-sm active:scale-[0.98]"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Create New Plan Tier</span>
        </button>
      </div>

      {/* Plan Cards Grid (Enterprise Light Resting Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6" data-testid="plan-cards-grid">
        {subscriptionPlanRecords.map((planItem) => {
          const isProPlan = planItem.plan_name.toLowerCase().includes("pro");

          return (
            <div
              key={planItem.plan_id}
              data-testid={`plan-card-${planItem.plan_id}`}
              className={`rounded-lg border p-6 flex flex-col justify-between transition-all duration-200 relative bg-white ${
                isProPlan
                  ? "border-blue-500 shadow-[0_10px_15px_-3px_rgba(37,99,235,0.08)] ring-1 ring-blue-500/20"
                  : "border-[#E2E8F0] shadow-[0_1px_3px_0_rgba(15,23,42,0.04)] hover:-translate-y-0.5 hover:shadow-[0_10px_15px_-3px_rgba(15,23,42,0.06)]"
              }`}
            >
              {isProPlan && (
                <div
                  data-testid={`plan-popular-badge-${planItem.plan_id}`}
                  className="absolute -top-3 right-6 bg-blue-600 text-white text-[10px] font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full shadow-sm flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" />
                  Most Popular
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-[#0F172A] font-heading">
                      {planItem.plan_name}
                    </h3>
                    <span
                      data-testid={`plan-pricing-badge-${planItem.plan_id}`}
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                        planItem.pricing_model === "PER_FLAT"
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {planItem.pricing_model === "PER_FLAT" ? "Per-Flat" : "Fixed"}
                    </span>
                  </div>
                  {planItem.pricing_model === "PER_FLAT" ? (
                    <div className="mt-2">
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-extrabold text-[#0F172A] font-heading">
                          ₹{Number(planItem.per_flat_monthly_price_inr || 0).toLocaleString("en-IN")}
                        </span>
                        <span className="text-xs text-[#64748B] font-semibold uppercase">
                          / flat / month • {planItem.billing_cycle}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B] mt-1">
                        e.g. 100 flats = ₹
                        {(
                          Number(planItem.per_flat_monthly_price_inr || 0) *
                          100 *
                          getBillingCycleMonths(planItem.billing_cycle)
                        ).toLocaleString("en-IN")}{" "}
                        / {planItem.billing_cycle.toLowerCase()}
                      </p>
                    </div>
                  ) : (
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold text-[#0F172A] font-heading">
                        ₹{Number(planItem.base_price_inr).toLocaleString("en-IN")}
                      </span>
                      <span className="text-xs text-[#64748B] font-semibold uppercase">
                        / {planItem.billing_cycle}
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-3 bg-[#F8FAFC] rounded-md border border-[#E2E8F0] text-xs space-y-1.5 text-[#334155]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#64748B]">Max Gates Allowed:</span>
                    <span className="font-bold text-[#0F172A]">
                      {planItem.max_gates_allowed} Gate(s)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#64748B]">Photo Retention:</span>
                    <span className="font-bold text-[#0F172A]">
                      {planItem.photo_retention_days} Days
                    </span>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block">
                    Feature Inclusions
                  </span>

                  {[
                    { label: "Walk-In Approvals", active: planItem.enable_walkin_approval },
                    { label: "6-Digit Pre-Approvals", active: planItem.enable_preapproval_passcode },
                    { label: "Visitor Camera Photos", active: planItem.enable_visitor_photo },
                    { label: "Parcel Leave-at-Gate & OTP", active: planItem.enable_leave_at_gate },
                    { label: "Digital Notice Board", active: planItem.enable_notice_board },
                  ].map((featureSpec) => (
                    <div
                      key={featureSpec.label}
                      className="flex items-center space-x-2 text-xs"
                    >
                      {featureSpec.active ? (
                        <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#CBD5E1] flex-shrink-0" />
                      )}
                      <span
                        className={
                          featureSpec.active ? "text-[#334155] font-medium" : "text-[#94A3B8] line-through"
                        }
                      >
                        {featureSpec.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 mt-6 border-t border-[#E2E8F0] flex items-center justify-between">
                <span className="text-[11px] text-[#64748B] font-mono">
                  Plan Master ID: #{planItem.plan_id}
                </span>
                <button
                  type="button"
                  onClick={() => openEditPlanModal(planItem)}
                  data-testid={`edit-plan-${planItem.plan_id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 px-2 py-1 rounded hover:bg-blue-50 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Plan
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Plan Modal */}
      {isCreatingNewPlanModalOpen && (
        <div
          data-testid="plan-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-transparent p-4"
        >
          <div className="bg-white border border-[#CBD5E1] rounded-lg w-full max-w-lg max-h-[90vh] flex flex-col shadow-[0_20px_25px_-5px_rgba(15,23,42,0.08)]">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 pt-5 pb-3 shrink-0">
              <h3 className="text-lg font-bold text-[#0F172A] font-heading flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-blue-600" />
                Define Subscription Plan Tier
              </h3>
              <button
                data-testid="plan-modal-close-btn"
                onClick={() => setIsCreatingNewPlanModalOpen(false)}
                className="text-[#64748B] hover:text-[#0F172A]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreatePlanSubmit} className="overflow-y-auto px-6 py-4 space-y-4">
              {planFormError && (
                <div
                  data-testid="plan-form-error-banner"
                  className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium px-3 py-2 rounded-sm"
                >
                  {planFormError}
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                  Plan Tier Name *
                </label>
                <input
                  data-testid="plan-name-input"
                  type="text"
                  required
                  placeholder="e.g. Per-Flat Standard"
                  value={planName}
                  onChange={(inputEvent) => setPlanName(inputEvent.target.value)}
                  className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#334155] uppercase block mb-1.5">
                  Pricing Model *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: "FIXED", label: "Fixed Society Price", hint: "Flat rate per society" },
                    { value: "PER_FLAT", label: "Per-Flat Monthly Rate", hint: "Scales by flat count" },
                  ].map((modelOption) => {
                    const isSelected = pricingModel === modelOption.value;
                    return (
                      <button
                        data-testid={`plan-pricing-model-${modelOption.value.toLowerCase()}`}
                        key={modelOption.value}
                        type="button"
                        onClick={() => setPricingModel(modelOption.value)}
                        className={`text-left px-3 py-2 rounded-md border transition-all ${
                          isSelected
                            ? "border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-500/30"
                            : "border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]"
                        }`}
                      >
                        <div className="text-xs font-bold">{modelOption.label}</div>
                        <div className="text-[11px] opacity-80">{modelOption.hint}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {pricingModel === "PER_FLAT" ? (
                  <div>
                    <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                      Price / Flat / Month (INR) *
                    </label>
                    <input
                      data-testid="plan-per-flat-price-input"
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={perFlatMonthlyPriceInr}
                      onChange={(inputEvent) => setPerFlatMonthlyPriceInr(inputEvent.target.value)}
                      className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                      Base Price (INR) *
                    </label>
                    <input
                      data-testid="plan-base-price-input"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={basePriceInr}
                      onChange={(inputEvent) => setBasePriceInr(inputEvent.target.value)}
                      className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                )}

                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    Billing Cycle
                  </label>
                  <select
                    data-testid="plan-billing-cycle-select"
                    value={billingCycle}
                    onChange={(inputEvent) => setBillingCycle(inputEvent.target.value)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="YEARLY">YEARLY (12 Months)</option>
                    <option value="QUARTERLY">QUARTERLY (3 Months)</option>
                    <option value="MONTHLY">MONTHLY (1 Month)</option>
                  </select>
                </div>
              </div>

              {pricingModel === "PER_FLAT" && (
                <div
                  data-testid="plan-per-flat-preview"
                  className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#334155] uppercase">
                      Live Per-Flat Calculator Preview
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-[#64748B]">Sample Flats:</span>
                      <input
                        data-testid="plan-sample-flats-input"
                        type="number"
                        min="1"
                        value={previewSampleFlatsCount}
                        onChange={(inputEvent) =>
                          setPreviewSampleFlatsCount(Math.max(1, Number(inputEvent.target.value) || 1))
                        }
                        className="w-20 bg-white border border-[#CBD5E1] rounded-sm px-2 py-0.5 text-xs font-semibold text-[#0F172A]"
                      />
                    </div>
                  </div>
                  <div className="text-xs text-[#334155] flex items-center justify-between">
                    <span>
                      ₹{Number(perFlatMonthlyPriceInr || 0).toLocaleString("en-IN")} × {previewSampleFlatsCount} flats ×{" "}
                      {getBillingCycleMonths(billingCycle)} mo
                    </span>
                    <span
                      data-testid="plan-per-flat-preview-total"
                      className="font-bold text-blue-700"
                    >
                      ₹
                      {(
                        Number(perFlatMonthlyPriceInr || 0) *
                        previewSampleFlatsCount *
                        getBillingCycleMonths(billingCycle)
                      ).toLocaleString("en-IN")}{" "}
                      / {billingCycle.toLowerCase()}
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    Max Gates Allowed
                  </label>
                  <input
                    data-testid="plan-max-gates-input"
                    type="number"
                    min="1"
                    value={maxGatesAllowed}
                    onChange={(inputEvent) => setMaxGatesAllowed(inputEvent.target.value)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    Photo Retention Days
                  </label>
                  <input
                    data-testid="plan-photo-retention-input"
                    type="number"
                    min="15"
                    value={photoRetentionDays}
                    onChange={(inputEvent) => setPhotoRetentionDays(inputEvent.target.value)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3.5 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                <span className="text-xs font-semibold text-[#64748B] uppercase block mb-1">
                  Feature Flags
                </span>
                {[
                  { label: "Walk-In Approval", state: enableWalkinApproval, setter: setEnableWalkinApproval },
                  { label: "Pre-Approval 6-Digit Passcode", state: enablePreapprovalPasscode, setter: setEnablePreapprovalPasscode },
                  { label: "Visitor Camera Snapshot", state: enableVisitorPhoto, setter: setEnableVisitorPhoto },
                  { label: "Parcel Leave-At-Gate", state: enableLeaveAtGate, setter: setEnableLeaveAtGate },
                  { label: "Digital Notice Board", state: enableNoticeBoard, setter: setEnableNoticeBoard },
                ].map((toggleItem) => (
                  <label
                    key={toggleItem.label}
                    className="flex items-center space-x-2 text-xs text-[#334155] cursor-pointer"
                  >
                    <input
                      data-testid={`plan-flag-${toggleItem.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                      type="checkbox"
                      checked={toggleItem.state}
                      onChange={(event) => toggleItem.setter(event.target.checked)}
                      className="rounded border-[#CBD5E1] text-blue-600 focus:ring-blue-500"
                    />
                    <span>{toggleItem.label}</span>
                  </label>
                ))}
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-[#E2E8F0]">
                <button
                  data-testid="plan-modal-cancel-btn"
                  type="button"
                  onClick={() => setIsCreatingNewPlanModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-[#64748B] hover:text-[#0F172A]"
                >
                  Cancel
                </button>
                <button
                  data-testid="plan-modal-submit-btn"
                  type="submit"
                  disabled={isSubmittingPlan}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2 rounded-sm text-sm active:scale-[0.98]"
                >
                  {isSubmittingPlan ? "Saving..." : "Save Plan Tier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
