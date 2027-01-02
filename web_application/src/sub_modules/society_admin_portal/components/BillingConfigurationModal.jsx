import React, { useState } from "react";
import {
  Settings,
  ShieldCheck,
  Building,
  QrCode,
  Save,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Percent,
  Layers,
  Sparkles,
  Plus,
  Trash2,
  Tag,
} from "lucide-react";

export function BillingConfigurationModal({
  isOpen,
  onClose,
  initialConfig,
  onConfigSaved,
}) {
  const [activeTab, setActiveTab] = useState("CALCULATION"); // CALCULATION | CYCLE_PENALTY | BANK_UPI
  const [calcMode, setCalcMode] = useState(
    initialConfig?.calculation_mode || "TIERED_FLAT_TYPE"
  );
  const [billingCycle, setBillingCycle] = useState(
    initialConfig?.billing_cycle || "QUARTERLY"
  );
  const [fixedRate, setFixedRate] = useState(
    initialConfig?.fixed_monthly_rate_inr || 2400.0
  );
  const [sqftRate, setSqftRate] = useState(
    initialConfig?.rate_per_sqft_inr || 2.5
  );

  const roundCurrency = (numericValue) => Math.round(numericValue * 100) / 100;

  const normalizeCategoryRates = (rawCategoryRates = {}) => {
    const ownerMonthly = parseFloat(rawCategoryRates.owner_monthly) || 0;
    const tenantMonthly = parseFloat(rawCategoryRates.tenant_monthly) || 0;
    const ownerQuarterly =
      rawCategoryRates.owner_quarterly !== undefined
        ? parseFloat(rawCategoryRates.owner_quarterly) || 0
        : roundCurrency(ownerMonthly * 3);
    const tenantQuarterly =
      rawCategoryRates.tenant_quarterly !== undefined
        ? parseFloat(rawCategoryRates.tenant_quarterly) || 0
        : roundCurrency(tenantMonthly * 3);
    const ownerYearly =
      rawCategoryRates.owner_yearly !== undefined
        ? parseFloat(rawCategoryRates.owner_yearly) || 0
        : roundCurrency(ownerMonthly * 12);
    const tenantYearly =
      rawCategoryRates.tenant_yearly !== undefined
        ? parseFloat(rawCategoryRates.tenant_yearly) || 0
        : roundCurrency(tenantMonthly * 12);

    return {
      owner_monthly: ownerMonthly,
      tenant_monthly: tenantMonthly,
      owner_quarterly: ownerQuarterly,
      tenant_quarterly: tenantQuarterly,
      owner_yearly: ownerYearly,
      tenant_yearly: tenantYearly,
    };
  };

  // Only REGULAR default category is seeded; admin can add custom categories as needed
  const defaultRates = {
    REGULAR: {
      owner_monthly: 2400,
      tenant_monthly: 3000,
      owner_quarterly: 7200,
      tenant_quarterly: 9000,
      owner_yearly: 28800,
      tenant_yearly: 36000,
    },
  };

  const [tieredRates, setTieredRates] = useState(() => {
    let sourceRatesMap = null;
    if (
      initialConfig?.parsed_flat_type_rates &&
      Object.keys(initialConfig.parsed_flat_type_rates).length > 0
    ) {
      sourceRatesMap = initialConfig.parsed_flat_type_rates;
    } else if (initialConfig?.flat_type_rates_json) {
      try {
        const parsedJson = JSON.parse(initialConfig.flat_type_rates_json);
        if (parsedJson && Object.keys(parsedJson).length > 0) {
          sourceRatesMap = parsedJson;
        }
      } catch (parseError) {
        sourceRatesMap = null;
      }
    }

    if (!sourceRatesMap) {
      return defaultRates;
    }

    const normalizedMap = {};
    Object.keys(sourceRatesMap).forEach((categoryKey) => {
      normalizedMap[categoryKey] = normalizeCategoryRates(sourceRatesMap[categoryKey]);
    });
    if (!normalizedMap.REGULAR) {
      normalizedMap.REGULAR = defaultRates.REGULAR;
    }
    return normalizedMap;
  });

  const [dueDay, setDueDay] = useState(
    initialConfig?.due_day_of_month || 10
  );
  const [graceDays, setGraceDays] = useState(
    initialConfig?.grace_period_days || 5
  );
  const [penaltyType, setPenaltyType] = useState(
    initialConfig?.penalty_type || "FLAT_FEE"
  );
  const [penaltyAmountOrRate, setPenaltyAmountOrRate] = useState(
    initialConfig?.penalty_amount_or_rate || 500.0
  );

  // Bank & UPI details
  const [beneficiaryName, setBeneficiaryName] = useState(
    initialConfig?.beneficiary_name || "SHILP SERENITY CO OPERATIVE HOUSING SERVICE SOCIETY LIMITED"
  );
  const [bankName, setBankName] = useState(
    initialConfig?.bank_name || "ICICI Bank"
  );
  const [accountNumber, setAccountNumber] = useState(
    initialConfig?.account_number || ""
  );
  const [ifscCode, setIfscCode] = useState(
    initialConfig?.ifsc_code || ""
  );
  const [upiVpa, setUpiVpa] = useState(
    initialConfig?.upi_vpa || "smartnivas@icici"
  );
  const [enableGst, setEnableGst] = useState(
    Boolean(initialConfig?.enable_gst ?? false)
  );
  const [gstRatePercent, setGstRatePercent] = useState(
    initialConfig?.gst_rate_percent ?? 18.0
  );
  const [gstExemptionLimitInr, setGstExemptionLimitInr] = useState(
    initialConfig?.gst_exemption_limit_inr ?? 7500.0
  );

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [newCategoryName, setNewCategoryName] = useState("");

  if (!isOpen) return null;

  const handleTierRateChange = (flatType, fieldName, rawValue) => {
    const parsedAmount = Math.max(0, parseFloat(rawValue) || 0);
    const occupancyPrefix = fieldName.startsWith("tenant_") ? "tenant" : "owner";
    const monthlyKey = `${occupancyPrefix}_monthly`;
    const quarterlyKey = `${occupancyPrefix}_quarterly`;
    const yearlyKey = `${occupancyPrefix}_yearly`;

    let updatedRatesForOccupancy = {};
    if (fieldName === monthlyKey) {
      updatedRatesForOccupancy = {
        [monthlyKey]: parsedAmount,
        [quarterlyKey]: roundCurrency(parsedAmount * 3),
        [yearlyKey]: roundCurrency(parsedAmount * 12),
      };
    } else if (fieldName === quarterlyKey) {
      updatedRatesForOccupancy = {
        [quarterlyKey]: parsedAmount,
        [monthlyKey]: roundCurrency(parsedAmount / 3),
        [yearlyKey]: roundCurrency(parsedAmount * 4),
      };
    } else {
      updatedRatesForOccupancy = {
        [yearlyKey]: parsedAmount,
        [monthlyKey]: roundCurrency(parsedAmount / 12),
        [quarterlyKey]: roundCurrency(parsedAmount / 4),
      };
    }

    setTieredRates((previousRates) => ({
      ...previousRates,
      [flatType]: {
        ...(previousRates[flatType] || {}),
        ...updatedRatesForOccupancy,
      },
    }));
  };

  const handleAddNewCategory = (submitEvent) => {
    submitEvent?.preventDefault();
    const cleaned = newCategoryName.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "_");
    if (!cleaned) return;
    if (tieredRates[cleaned]) {
      setErrorMessage(`Category '${cleaned}' already exists in matrix.`);
      return;
    }
    setErrorMessage("");
    setTieredRates((previousRates) => ({
      ...previousRates,
      [cleaned]: {
        owner_monthly: 2400,
        tenant_monthly: 3000,
        owner_quarterly: 7200,
        tenant_quarterly: 9000,
        owner_yearly: 28800,
        tenant_yearly: 36000,
      },
    }));
    setNewCategoryName("");
  };

  const handleRemoveCategory = (catKey) => {
    if (catKey === "REGULAR") {
      setErrorMessage("Default 'REGULAR' category cannot be deleted.");
      return;
    }
    const confirmed = window.confirm(`Remove '${catKey}' from the rate matrix?`);
    if (!confirmed) return;
    setTieredRates((prev) => {
      const next = { ...prev };
      delete next[catKey];
      return next;
    });
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const token = localStorage.getItem("smart_nivas_auth_token");
      const payload = {
        calculation_mode: calcMode,
        billing_cycle: billingCycle,
        fixed_monthly_rate_inr: parseFloat(fixedRate),
        rate_per_sqft_inr: parseFloat(sqftRate),
        flat_type_rates_json: JSON.stringify(tieredRates),
        due_day_of_month: parseInt(dueDay),
        grace_period_days: parseInt(graceDays),
        penalty_type: penaltyType,
        penalty_amount_or_rate: parseFloat(penaltyAmountOrRate),
        beneficiary_name: beneficiaryName,
        bank_name: bankName,
        account_number: accountNumber,
        ifsc_code: ifscCode,
        upi_vpa: upiVpa,
        enable_gst: Boolean(enableGst),
        gst_rate_percent: parseFloat(gstRatePercent) || 0,
        gst_exemption_limit_inr: parseFloat(gstExemptionLimitInr) || 0,
      };

      const res = await fetch("/api/admin/billing/configuration", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMessage("Billing rules, tiered flat rates & bank details updated successfully!");
        setTimeout(() => {
          onConfigSaved(data.data);
          onClose();
        }, 1100);
      } else {
        setErrorMessage(data.message || "Failed to update configuration.");
      }
    } catch (err) {
      setErrorMessage("Network error updating configuration.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      data-testid="billing-config-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-8"
      onClick={onClose}
    >
      <div
        data-testid="billing-config-modal"
        className="backdrop-blur-2xl bg-white/95 border border-slate-200/90 rounded-3xl max-w-5xl w-full shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-8 py-5 border-b border-slate-100 flex items-center justify-between bg-white/60">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0 shadow-2xs">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 font-heading tracking-tight">
                Rules & Bank Setup
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure calculation modes, flat-type tiered rates, billing cycles, and bank UPI settings.
              </p>
            </div>
          </div>
          <button
            data-testid="billing-config-close-btn"
            onClick={onClose}
            className="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100/80 transition flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Tab Stepper Navigation */}
        <div className="flex items-center border-b border-slate-200/80 bg-slate-50/70 px-8 pt-3 gap-6">
          <button
            data-testid="billing-config-tab-calculation"
            type="button"
            onClick={() => setActiveTab("CALCULATION")}
            className={`pb-3 px-1 text-xs font-bold border-b-2 transition flex items-center gap-2 cursor-pointer ${
              activeTab === "CALCULATION"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Layers className="w-4 h-4" />
            1. Calculation Mode & Rates
          </button>
          <button
            data-testid="billing-config-tab-cycle"
            type="button"
            onClick={() => setActiveTab("CYCLE_PENALTY")}
            className={`pb-3 px-1 text-xs font-bold border-b-2 transition flex items-center gap-2 cursor-pointer ${
              activeTab === "CYCLE_PENALTY"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            2. Cycle & Late Fee Penalties
          </button>
          <button
            data-testid="billing-config-tab-bank"
            type="button"
            onClick={() => setActiveTab("BANK_UPI")}
            className={`pb-3 px-1 text-xs font-bold border-b-2 transition flex items-center gap-2 cursor-pointer ${
              activeTab === "BANK_UPI"
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <QrCode className="w-4 h-4" />
            3. Bank & UPI QR Setup
          </button>
        </div>

        {/* Alerts */}
        {errorMessage && (
          <div data-testid="billing-config-error-alert" className="mx-8 mt-4 p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
        {successMessage && (
          <div data-testid="billing-config-success-alert" className="mx-8 mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSaveConfig} className="p-8 space-y-7 overflow-y-auto flex-1">
          {/* TAB 1: CALCULATION MODE & RATES */}
          {activeTab === "CALCULATION" && (
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
                  Choose Billing Calculation Engine
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Option 1: Tiered Flat Type & Occupancy */}
                  <label
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition flex flex-col justify-between ${
                      calcMode === "TIERED_FLAT_TYPE"
                        ? "border-blue-600 bg-blue-50/50 shadow-xs"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
                          <input
                            data-testid="billing-config-mode-tiered"
                            type="radio"
                            name="calcMode"
                            checked={calcMode === "TIERED_FLAT_TYPE"}
                            onChange={() => setCalcMode("TIERED_FLAT_TYPE")}
                            className="text-blue-600 w-4 h-4 cursor-pointer"
                          />
                          Flat Type & Occupancy
                        </span>
                        <span className="text-[10px] bg-blue-600 text-white font-bold px-2 py-0.5 rounded-md">
                          Recommended
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">
                        Different rates for Regular Flats vs Penthouses, with Owner vs Tenant occupancy (as per Shilp Serenity notice).
                      </p>
                    </div>
                  </label>

                  {/* Option 2: Fixed Per Flat */}
                  <label
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition flex flex-col justify-between ${
                      calcMode === "FIXED_PER_FLAT"
                        ? "border-blue-600 bg-blue-50/50 shadow-xs"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <input
                          data-testid="billing-config-mode-fixed"
                          type="radio"
                          name="calcMode"
                          checked={calcMode === "FIXED_PER_FLAT"}
                          onChange={() => setCalcMode("FIXED_PER_FLAT")}
                          className="text-blue-600 w-4 h-4 cursor-pointer"
                        />
                        <span className="text-xs font-bold text-slate-900">Fixed Flat Fee</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">
                        Uniform flat fee charged to every flat unit regardless of occupancy or type.
                      </p>
                    </div>
                    {calcMode === "FIXED_PER_FLAT" && (
                      <div className="mt-4 pt-3 border-t border-blue-100">
                        <label className="text-[10px] font-bold text-slate-600 uppercase tracking-wide">
                          Monthly Amount (₹)
                        </label>
                        <input
                          data-testid="billing-config-fixed-rate-input"
                          type="number"
                          step="50"
                          value={fixedRate}
                          onChange={(e) => setFixedRate(e.target.value)}
                          className="w-full mt-1 px-3 py-1.5 text-xs font-bold font-mono border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 bg-white"
                        />
                      </div>
                    )}
                  </label>

                  {/* Option 3: Per Sq.Ft. Area */}
                  <label
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition flex flex-col justify-between ${
                      calcMode === "PER_SQFT_AREA"
                        ? "border-blue-600 bg-blue-50/50 shadow-xs"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <input
                          data-testid="billing-config-mode-sqft"
                          type="radio"
                          name="calcMode"
                          checked={calcMode === "PER_SQFT_AREA"}
                          onChange={() => setCalcMode("PER_SQFT_AREA")}
                          className="text-blue-600 w-4 h-4 cursor-pointer"
                        />
                        <span className="text-xs font-bold text-slate-900">Per Sq. Ft. Area</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">
                        Calculated from flat's super built-up square footage (e.g. ₹2.50 / sq.ft).
                      </p>
                    </div>
                    {calcMode === "PER_SQFT_AREA" && (
                      <div className="mt-4 pt-3 border-t border-blue-100">
                        <label className="text-[10px] font-bold text-slate-600 uppercase tracking-wide">
                          Rate / Sq.Ft. (₹)
                        </label>
                        <input
                          data-testid="billing-config-sqft-rate-input"
                          type="number"
                          step="0.10"
                          value={sqftRate}
                          onChange={(e) => setSqftRate(e.target.value)}
                          className="w-full mt-1 px-3 py-1.5 text-xs font-bold font-mono border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 bg-white"
                        />
                      </div>
                    )}
                  </label>
                </div>
              </div>

              {/* Tiered Flat Type Table Setup */}
              {calcMode === "TIERED_FLAT_TYPE" && (
                <div className="bg-slate-50/90 border border-slate-200/90 rounded-2xl p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 font-heading flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-blue-600" />
                        Flat Type & Occupancy Rate Matrix (₹)
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Editing Monthly, Quarterly, or Yearly automatically recalculates the other two periods for Owner &amp; Tenant.
                      </p>
                    </div>

                    {/* Add Custom Category Inline Input */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        <div className="relative">
                          <Tag className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                          <input
                            data-testid="billing-config-new-category-input"
                            type="text"
                            placeholder="Category Name (e.g. PENTHOUSE, 2BHK)"
                            value={newCategoryName}
                            onChange={(inputEvent) => setNewCategoryName(inputEvent.target.value)}
                            onKeyDown={(keyEvent) => {
                              if (keyEvent.key === "Enter") {
                                keyEvent.preventDefault();
                                handleAddNewCategory();
                              }
                            }}
                            className="pl-8 pr-3 py-2 text-xs bg-white border border-slate-200/90 rounded-xl focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 uppercase font-semibold text-slate-900 w-52 sm:w-64 shadow-2xs"
                          />
                        </div>
                        <button
                          data-testid="billing-config-add-category-btn"
                          type="button"
                          onClick={handleAddNewCategory}
                          disabled={!newCategoryName.trim()}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-40 transition-all shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Category</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-slate-200/80 shadow-2xs bg-white">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-100/90 text-slate-600 font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-3 min-w-[160px]">Flat Category / Type</th>
                          <th className={`py-3 px-3 min-w-[120px] ${billingCycle === "MONTHLY" ? "bg-blue-50/80 text-blue-800" : ""}`}>
                            Owner (Monthly)
                          </th>
                          <th className={`py-3 px-3 min-w-[120px] ${billingCycle === "MONTHLY" ? "bg-blue-50/80 text-blue-800" : ""}`}>
                            Tenant (Monthly)
                          </th>
                          <th className={`py-3 px-3 min-w-[120px] ${billingCycle === "QUARTERLY" ? "bg-blue-50/80 text-blue-800" : ""}`}>
                            Owner (Quarterly)
                          </th>
                          <th className={`py-3 px-3 min-w-[120px] ${billingCycle === "QUARTERLY" ? "bg-blue-50/80 text-blue-800" : ""}`}>
                            Tenant (Quarterly)
                          </th>
                          <th className={`py-3 px-3 min-w-[120px] ${billingCycle === "YEARLY" ? "bg-blue-50/80 text-blue-800" : ""}`}>
                            Owner (Yearly)
                          </th>
                          <th className={`py-3 px-3 min-w-[120px] ${billingCycle === "YEARLY" ? "bg-blue-50/80 text-blue-800" : ""}`}>
                            Tenant (Yearly)
                          </th>
                          <th className="py-3 px-3 w-14 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {Object.keys(tieredRates).map((typeKey) => {
                          const item = tieredRates[typeKey] || {};
                          const isDefaultFixed = typeKey === "REGULAR";
                          return (
                            <tr key={typeKey} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3 px-3 font-bold text-slate-800 whitespace-nowrap">
                                <span className={`inline-block px-2.5 py-1 rounded-lg text-[10px] font-extrabold mr-1.5 tracking-wide ${
                                  typeKey === "PENTHOUSE"
                                    ? "bg-amber-100 text-amber-800"
                                    : typeKey === "REGULAR"
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-slate-100 text-slate-700"
                                }`}>
                                  {typeKey}
                                </span>
                                {typeKey === "REGULAR" && <span className="text-[10px] text-slate-400 font-normal">(Default)</span>}
                              </td>
                              <td className={`py-3 px-3 ${billingCycle === "MONTHLY" ? "bg-blue-50/30" : ""}`}>
                                <div className="relative">
                                  <span className="absolute left-2.5 top-2 text-slate-400 font-bold">₹</span>
                                  <input
                                    type="number"
                                    value={item.owner_monthly ?? 0}
                                    onChange={(inputEvent) => handleTierRateChange(typeKey, "owner_monthly", inputEvent.target.value)}
                                    className="w-full pl-6 pr-2 py-1.5 text-xs font-mono font-bold border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                                  />
                                </div>
                              </td>
                              <td className={`py-3 px-3 ${billingCycle === "MONTHLY" ? "bg-blue-50/30" : ""}`}>
                                <div className="relative">
                                  <span className="absolute left-2.5 top-2 text-slate-400 font-bold">₹</span>
                                  <input
                                    type="number"
                                    value={item.tenant_monthly ?? 0}
                                    onChange={(inputEvent) => handleTierRateChange(typeKey, "tenant_monthly", inputEvent.target.value)}
                                    className="w-full pl-6 pr-2 py-1.5 text-xs font-mono font-bold border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                                  />
                                </div>
                              </td>
                              <td className={`py-3 px-3 ${billingCycle === "QUARTERLY" ? "bg-blue-50/30" : ""}`}>
                                <div className="relative">
                                  <span className="absolute left-2.5 top-2 text-slate-400 font-bold">₹</span>
                                  <input
                                    type="number"
                                    value={item.owner_quarterly ?? 0}
                                    onChange={(inputEvent) => handleTierRateChange(typeKey, "owner_quarterly", inputEvent.target.value)}
                                    className="w-full pl-6 pr-2 py-1.5 text-xs font-mono font-bold border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                                  />
                                </div>
                              </td>
                              <td className={`py-3 px-3 ${billingCycle === "QUARTERLY" ? "bg-blue-50/30" : ""}`}>
                                <div className="relative">
                                  <span className="absolute left-2.5 top-2 text-slate-400 font-bold">₹</span>
                                  <input
                                    type="number"
                                    value={item.tenant_quarterly ?? 0}
                                    onChange={(inputEvent) => handleTierRateChange(typeKey, "tenant_quarterly", inputEvent.target.value)}
                                    className="w-full pl-6 pr-2 py-1.5 text-xs font-mono font-bold border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                                  />
                                </div>
                              </td>
                              <td className={`py-3 px-3 ${billingCycle === "YEARLY" ? "bg-blue-50/30" : ""}`}>
                                <div className="relative">
                                  <span className="absolute left-2.5 top-2 text-slate-400 font-bold">₹</span>
                                  <input
                                    type="number"
                                    value={item.owner_yearly ?? 0}
                                    onChange={(inputEvent) => handleTierRateChange(typeKey, "owner_yearly", inputEvent.target.value)}
                                    className="w-full pl-6 pr-2 py-1.5 text-xs font-mono font-bold border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                                  />
                                </div>
                              </td>
                              <td className={`py-3 px-3 ${billingCycle === "YEARLY" ? "bg-blue-50/30" : ""}`}>
                                <div className="relative">
                                  <span className="absolute left-2.5 top-2 text-slate-400 font-bold">₹</span>
                                  <input
                                    type="number"
                                    value={item.tenant_yearly ?? 0}
                                    onChange={(inputEvent) => handleTierRateChange(typeKey, "tenant_yearly", inputEvent.target.value)}
                                    className="w-full pl-6 pr-2 py-1.5 text-xs font-mono font-bold border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                                  />
                                </div>
                              </td>
                              <td className="py-3 px-3 text-center">
                                {!isDefaultFixed ? (
                                  <button
                                    data-testid={`billing-config-delete-category-${typeKey}`}
                                    type="button"
                                    onClick={() => handleRemoveCategory(typeKey)}
                                    className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition flex items-center justify-center mx-auto cursor-pointer"
                                    title={`Delete '${typeKey}' category`}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-slate-400 font-medium italic">Primary</span>
                                )}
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

          {/* TAB 2: BILLING CYCLE & LATE FEE PENALTIES */}
          {activeTab === "CYCLE_PENALTY" && (
            <div className="space-y-6">
              {/* Billing Cycle Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
                  Default Society Billing Cycle
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label
                    className={`p-5 rounded-2xl border-2 cursor-pointer transition flex items-center justify-between ${
                      billingCycle === "QUARTERLY"
                        ? "border-blue-600 bg-blue-50/50 shadow-xs"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="billingCycle"
                          checked={billingCycle === "QUARTERLY"}
                          onChange={() => setBillingCycle("QUARTERLY")}
                          className="text-blue-600 w-4 h-4"
                        />
                        <span className="text-sm font-bold text-slate-900">Quarterly Billing</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                        Billed every 3 months (Q1, Q2, Q3, Q4) as per standard RWA practice.
                      </p>
                    </div>
                  </label>

                  <label
                    className={`p-5 rounded-2xl border-2 cursor-pointer transition flex items-center justify-between ${
                      billingCycle === "MONTHLY"
                        ? "border-blue-600 bg-blue-50/50 shadow-xs"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="billingCycle"
                          checked={billingCycle === "MONTHLY"}
                          onChange={() => setBillingCycle("MONTHLY")}
                          className="text-blue-600 w-4 h-4"
                        />
                        <span className="text-sm font-bold text-slate-900">Monthly Billing</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                        Billed once every month on the configured due day.
                      </p>
                    </div>
                  </label>

                  <label
                    className={`p-5 rounded-2xl border-2 cursor-pointer transition flex items-center justify-between ${
                      billingCycle === "YEARLY"
                        ? "border-blue-600 bg-blue-50/50 shadow-xs"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="billingCycle"
                          checked={billingCycle === "YEARLY"}
                          onChange={() => setBillingCycle("YEARLY")}
                          className="text-blue-600 w-4 h-4"
                        />
                        <span className="text-sm font-bold text-slate-900">Yearly Billing</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                        Billed annually (12 months) at the start of the financial/calendar year.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Due Date & Grace Period */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Invoice Due Day of Period
                  </label>
                  <div className="relative">
                    <input
                      data-testid="billing-config-due-day-input"
                      type="number"
                      min="1"
                      max="28"
                      value={dueDay}
                      onChange={(e) => setDueDay(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 bg-white"
                    />
                    <span className="absolute inset-y-0 right-4 flex items-center text-xs text-slate-400 font-medium">
                      {billingCycle === "QUARTERLY"
                        ? "th of quarter start month"
                        : billingCycle === "YEARLY"
                        ? "th of billing year start month"
                        : "th of month"}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Grace Period Days
                  </label>
                  <div className="relative">
                    <input
                      data-testid="billing-config-grace-days-input"
                      type="number"
                      min="0"
                      max="30"
                      value={graceDays}
                      onChange={(e) => setGraceDays(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 bg-white"
                    />
                    <span className="absolute inset-y-0 right-4 flex items-center text-xs text-slate-400 font-medium">
                      days past due
                    </span>
                  </div>
                </div>
              </div>

              {/* Late Fee Penalty Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 p-5 bg-slate-50/80 border border-slate-200/90 rounded-2xl">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Late Fee Penalty Structure
                  </label>
                  <select
                    data-testid="billing-config-penalty-type-select"
                    value={penaltyType}
                    onChange={(e) => setPenaltyType(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="FLAT_FEE">Flat ₹ Fixed Late Fee (₹500 / month)</option>
                    <option value="PERCENTAGE_MONTHLY">Monthly % Interest on Arrears</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    {penaltyType === "FLAT_FEE" ? "Flat Penalty Amount (₹)" : "Interest Rate (% per month)"}
                  </label>
                  <input
                    data-testid="billing-config-penalty-amount-input"
                    type="number"
                    step={penaltyType === "FLAT_FEE" ? "50" : "0.25"}
                    value={penaltyAmountOrRate}
                    onChange={(e) => setPenaltyAmountOrRate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-bold font-mono border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 bg-white"
                  />
                </div>
              </div>

              {/* GST Configuration */}
              <div className="p-5 bg-slate-50/80 border border-slate-200/90 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                      GST on Maintenance Bills
                    </label>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Apply GST when monthly maintenance exceeds the statutory exemption threshold.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                    <input
                      data-testid="billing-config-enable-gst-checkbox"
                      type="checkbox"
                      checked={enableGst}
                      onChange={(e) => setEnableGst(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Enable GST</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      GST Rate (%)
                    </label>
                    <input
                      data-testid="billing-config-gst-rate-input"
                      type="number"
                      step="0.5"
                      min="0"
                      max="28"
                      value={gstRatePercent}
                      onChange={(e) => setGstRatePercent(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm font-bold font-mono border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Monthly Exemption Limit (₹)
                    </label>
                    <input
                      data-testid="billing-config-gst-exemption-input"
                      type="number"
                      step="100"
                      min="0"
                      value={gstExemptionLimitInr}
                      onChange={(e) => setGstExemptionLimitInr(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm font-bold font-mono border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: BANK & UPI QR SETUP */}
          {activeTab === "BANK_UPI" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Beneficiary Name (Society Account)
                  </label>
                  <input
                    data-testid="billing-config-beneficiary-input"
                    type="text"
                    value={beneficiaryName}
                    onChange={(e) => setBeneficiaryName(e.target.value)}
                    placeholder="e.g. SHILP SERENITY CO OP HOUSING SERVICE SOC LTD"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Bank Name
                  </label>
                  <input
                    data-testid="billing-config-bank-name-input"
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="e.g. ICICI Bank / State Bank of India"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Account Number
                  </label>
                  <input
                    data-testid="billing-config-account-number-input"
                    type="text"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="e.g. 182905001234"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                    IFSC Code
                  </label>
                  <input
                    data-testid="billing-config-ifsc-input"
                    type="text"
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                    placeholder="e.g. ICIC0001829"
                    className="w-full px-3.5 py-2.5 text-sm font-mono uppercase border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Society UPI ID / VPA (For Dynamic QR Code)</span>
                  <span className="text-xs text-blue-600 font-semibold">GPay / PhonePe / Paytm / BHIM</span>
                </label>
                <div className="relative">
                  <input
                    data-testid="billing-config-upi-vpa-input"
                    type="text"
                    value={upiVpa}
                    onChange={(e) => setUpiVpa(e.target.value.trim().toLowerCase())}
                    placeholder="e.g. shilpserenity@icici"
                    className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-600 bg-white"
                  />
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  When residents scan the QR code from the maintenance circular or invoice, their UPI app auto-fills the society beneficiary and amount.
                </p>
              </div>
            </div>
          )}

          {/* Form Submit & Step controls */}
          <div className="pt-5 border-t border-slate-100 flex items-center justify-between">
            <button
              data-testid="billing-config-cancel-btn"
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              Cancel
            </button>
            <div className="flex items-center gap-3">
              {activeTab !== "BANK_UPI" && (
                <button
                  data-testid="billing-config-next-btn"
                  type="button"
                  onClick={() => {
                    if (activeTab === "CALCULATION") setActiveTab("CYCLE_PENALTY");
                    else if (activeTab === "CYCLE_PENALTY") setActiveTab("BANK_UPI");
                  }}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
                >
                  Next Step →
                </button>
              )}
              <button
                data-testid="billing-config-save-btn"
                type="submit"
                disabled={isSaving}
                className="px-7 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-600/25 flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isSaving ? "Saving Configuration..." : "Save Configuration"}
                <Save className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
