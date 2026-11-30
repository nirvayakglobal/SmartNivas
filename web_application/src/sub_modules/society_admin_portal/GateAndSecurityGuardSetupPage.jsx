import React, { useState, useEffect, useRef } from "react";
import {
  ShieldCheck,
  DoorClosed,
  CheckCircle,
  AlertCircle,
  Phone,
  Shield,
  UserX,
  UserCheck,
  Edit2,
  X,
  Lock,
  Eye,
  EyeOff,
  History,
  Calendar,
  Search,
  ArrowRight,
} from "lucide-react";

export function GateAndSecurityGuardSetupPage() {
  const [gatesAndGuardsData, setGatesAndGuardsData] = useState({
    gates: [],
    guards: [],
  });
  const [isLoadingGatesAndGuards, setIsLoadingGatesAndGuards] = useState(true);

  // New Gate State
  const [newGateName, setNewGateName] = useState("");
  const [isSubmittingGate, setIsSubmittingGate] = useState(false);
  const [gateFeedbackMessage, setGateFeedbackMessage] = useState("");
  const [gateErrorMessage, setGateErrorMessage] = useState("");

  // New Guard State
  const [guardFullName, setGuardFullName] = useState("");
  const [guardPhoneNumber, setGuardPhoneNumber] = useState("");
  const [guardFourDigitPin, setGuardFourDigitPin] = useState("");
  const [showGuardPin, setShowGuardPin] = useState(true);
  const [isSubmittingGuard, setIsSubmittingGuard] = useState(false);
  const [guardFeedbackMessage, setGuardFeedbackMessage] = useState("");
  const [guardErrorMessage, setGuardErrorMessage] = useState("");

  // Edit Guard Modal State
  const [editingGuard, setEditingGuard] = useState(null);
  const [editFullName, setEditFullName] = useState("");
  const [editPhoneNumber, setEditPhoneNumber] = useState("");
  const [editPin, setEditPin] = useState("");
  const [showEditPin, setShowEditPin] = useState(true);
  const [isUpdatingGuard, setIsUpdatingGuard] = useState(false);
  const [togglingGuardId, setTogglingGuardId] = useState(null);

  // Guards Search & Section Refs
  const [guardSearchQuery, setGuardSearchQuery] = useState("");
  const [previousGuardSearchQuery, setPreviousGuardSearchQuery] = useState("");
  const activeGuardsSectionRef = useRef(null);
  const previousGuardsSectionRef = useRef(null);

  const fetchGatesAndGuards = async () => {
    setIsLoadingGatesAndGuards(true);
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch("/api/admin/gates", {
        headers: { Authorization: `Bearer ${storedAuthToken}` },
      });
      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        setGatesAndGuardsData(responseJsonData.data);
      }
    } catch (networkError) {
      console.error("Failed to load gates and guards:", networkError);
    } finally {
      setIsLoadingGatesAndGuards(false);
    }
  };

  useEffect(() => {
    fetchGatesAndGuards();
  }, []);

  const handleCreateGateSubmit = async (formSubmitEvent) => {
    formSubmitEvent.preventDefault();
    setIsSubmittingGate(true);
    setGateFeedbackMessage("");
    setGateErrorMessage("");

    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch("/api/admin/gates", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${storedAuthToken}`,
        },
        body: JSON.stringify({ gate_name: newGateName }),
      });

      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        setGateFeedbackMessage(responseJsonData.message);
        setNewGateName("");
        fetchGatesAndGuards();
      } else {
        setGateErrorMessage(responseJsonData.message || "Failed to setup gate.");
      }
    } catch (networkError) {
      setGateErrorMessage("Network error creating gate.");
    } finally {
      setIsSubmittingGate(false);
    }
  };

  const handleCreateGuardSubmit = async (formSubmitEvent) => {
    formSubmitEvent.preventDefault();
    setIsSubmittingGuard(true);
    setGuardFeedbackMessage("");
    setGuardErrorMessage("");

    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch("/api/admin/guards", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${storedAuthToken}`,
        },
        body: JSON.stringify({
          full_name: guardFullName,
          phone_number: guardPhoneNumber,
          pin: guardFourDigitPin,
        }),
      });

      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        setGuardFeedbackMessage(responseJsonData.message);
        setGuardFullName("");
        setGuardPhoneNumber("");
        setGuardFourDigitPin("");
        fetchGatesAndGuards();
      } else {
        setGuardErrorMessage(
          responseJsonData.message || "Failed to create security guard."
        );
      }
    } catch (networkError) {
      setGuardErrorMessage("Network error creating guard.");
    } finally {
      setIsSubmittingGuard(false);
    }
  };

  const handleToggleGuardStatus = async (guardItem) => {
    setTogglingGuardId(guardItem.user_id);
    setGuardFeedbackMessage("");
    setGuardErrorMessage("");

    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const nextStatus = !guardItem.is_active;
      const res = await fetch(`/api/admin/guards/${guardItem.user_id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${storedAuthToken}`,
        },
        body: JSON.stringify({ is_active: nextStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setGuardFeedbackMessage(data.message || `Guard status changed.`);
        fetchGatesAndGuards();
      } else {
        setGuardErrorMessage(data.message || "Failed to update guard status.");
      }
    } catch (err) {
      setGuardErrorMessage("Network error updating guard status.");
    } finally {
      setTogglingGuardId(null);
    }
  };

  const handleStartEditGuard = (guardItem) => {
    setEditingGuard(guardItem);
    setEditFullName(guardItem.full_name);
    setEditPhoneNumber(guardItem.phone_number);
    setEditPin("");
  };

  const handleUpdateGuardSubmit = async (e) => {
    e.preventDefault();
    if (!editingGuard) return;
    setIsUpdatingGuard(true);
    setGuardFeedbackMessage("");
    setGuardErrorMessage("");

    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const payload = {
        full_name: editFullName,
        phone_number: editPhoneNumber,
      };
      if (editPin.trim()) {
        payload.pin = editPin.trim();
      }

      const res = await fetch(`/api/admin/guards/${editingGuard.user_id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${storedAuthToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        setGuardFeedbackMessage(data.message || "Guard updated successfully.");
        setEditingGuard(null);
        fetchGatesAndGuards();
      } else {
        setGuardErrorMessage(data.message || "Failed to update guard.");
      }
    } catch (err) {
      setGuardErrorMessage("Network error updating guard.");
    } finally {
      setIsUpdatingGuard(false);
    }
  };

  const activeGuards = gatesAndGuardsData.guards.filter((g) => !!g.is_active);
  const previousGuards = gatesAndGuardsData.guards.filter((g) => !g.is_active);
  const activeGuardsCount = activeGuards.length;
  const previousGuardsCount = previousGuards.length;

  const filteredActiveGuards = activeGuards.filter((guardItem) => {
    const query = guardSearchQuery.trim().toLowerCase();
    if (!query) return true;
    return (
      guardItem.full_name?.toLowerCase().includes(query) ||
      guardItem.phone_number?.includes(query)
    );
  });

  const filteredPreviousGuards = previousGuards.filter((guardItem) => {
    const query = previousGuardSearchQuery.trim().toLowerCase();
    if (!query) return true;
    return (
      guardItem.full_name?.toLowerCase().includes(query) ||
      guardItem.phone_number?.includes(query)
    );
  });

  const formatEnrolledDate = (dateValue) => {
    if (!dateValue) return "—";
    return new Date(dateValue).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const scrollToSection = (sectionRef) => {
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="space-y-4 pb-10">
      {/* Illustrated Page Banner */}
      <div className="relative bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden">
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

        <div className="relative px-6 py-4 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-xs shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] font-heading">
              Gates &amp; Security Guard Setup
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Configure checkpoint gates within subscription limits and provision guards with 4-digit rapid-entry PINs
            </p>
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <DoorClosed className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Checkpoint Gates</div>
              <div className="text-2xl font-extrabold text-[#0F172A] font-heading leading-tight">
                {gatesAndGuardsData.gates.length}
              </div>
              <div className="text-xs text-[#64748B] truncate">Configured Entry Points</div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => scrollToSection(activeGuardsSectionRef)}
          className="bg-white border border-[#E2E8F0] hover:border-indigo-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Total Guards</div>
              <div className="text-2xl font-extrabold text-[#0F172A] font-heading leading-tight">
                {gatesAndGuardsData.guards.length}
              </div>
              <div className="text-xs text-indigo-600 font-medium truncate">
                Registered Accounts
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => scrollToSection(activeGuardsSectionRef)}
          className="bg-white border border-[#E2E8F0] hover:border-emerald-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Active Guards</div>
              <div className="text-2xl font-extrabold text-emerald-700 font-heading leading-tight">
                {activeGuardsCount}
              </div>
              <div className="text-xs text-emerald-600 font-medium truncate">
                On Duty / Active
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => scrollToSection(previousGuardsSectionRef)}
          className="bg-white border border-[#E2E8F0] hover:border-amber-300 rounded-2xl p-4 shadow-card hover:shadow-floating transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#64748B]">Previously Served</div>
              <div className="text-2xl font-extrabold text-amber-600 font-heading leading-tight">
                {previousGuardsCount}
              </div>
              <div className="text-xs text-amber-600 font-medium truncate">
                Duty Service History
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: Gates Management */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4 shadow-card flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-sm font-bold text-[#0F172A] font-heading flex items-center gap-2">
                <DoorClosed className="w-4 h-4 text-blue-600" />
                Physical Checkpoint Gates
              </h3>
              <span className="text-xs text-[#64748B] font-semibold bg-slate-100 px-2.5 py-0.5 rounded-full">
                {gatesAndGuardsData.gates.length} Gates
              </span>
            </div>

            {gateFeedbackMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                <span>{gateFeedbackMessage}</span>
              </div>
            )}

            {gateErrorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                <span>{gateErrorMessage}</span>
              </div>
            )}

            {/* Existing Gates List */}
            <div className="space-y-2">
              {gatesAndGuardsData.gates.length === 0 ? (
                <div className="text-center py-8 text-xs text-[#94A3B8] italic">
                  No gates configured yet.
                </div>
              ) : (
                gatesAndGuardsData.gates.map((gateItem) => (
                  <div
                    key={gateItem.gate_id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] hover:border-blue-200 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center font-bold text-xs text-blue-700 font-mono">
                        #{gateItem.gate_id}
                      </div>
                      <span className="text-sm font-bold text-[#0F172A] font-heading">
                        {gateItem.gate_name}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      Active Gate
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Add Gate Form */}
          <form
            onSubmit={handleCreateGateSubmit}
            className="pt-4 border-t border-[#E2E8F0] space-y-2.5"
          >
            <label className="text-xs font-semibold text-[#334155] block">
              Provision New Gate (Plan Quota Enforced)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                required
                placeholder="e.g. Main North Gate / Gate 1"
                value={newGateName}
                onChange={(event) => setNewGateName(event.target.value)}
                className="flex-1 bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="submit"
                disabled={isSubmittingGate}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-xl text-xs transition-all shadow-sm active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                {isSubmittingGate ? "Adding..." : "Add Gate"}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Active Security Guards Provisioning */}
        <div
          ref={activeGuardsSectionRef}
          className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4 shadow-card flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E2E8F0] pb-3 gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] font-heading flex items-center gap-2">
                  <Shield className="w-4 h-4 text-blue-600" />
                  Active Security Guard Personnel
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Manage currently active gate personnel with 4-digit rapid-entry PIN access.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-2.5 py-0.5 rounded-full border border-emerald-200">
                  {activeGuardsCount} Active
                </span>
                <button
                  type="button"
                  onClick={() => scrollToSection(previousGuardsSectionRef)}
                  className="text-xs bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold px-2.5 py-0.5 rounded-full border border-amber-200 transition-colors cursor-pointer"
                >
                  {previousGuardsCount} Previous
                </button>
              </div>
            </div>

            {guardFeedbackMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                <span>{guardFeedbackMessage}</span>
              </div>
            )}

            {guardErrorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                <span>{guardErrorMessage}</span>
              </div>
            )}

            {/* Search Bar for Active Guards */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search active guards by name or phone..."
                value={guardSearchQuery}
                onChange={(e) => setGuardSearchQuery(e.target.value)}
                className="w-full bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {/* Active Guards List */}
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {isLoadingGatesAndGuards ? (
                <div className="text-center py-6 text-xs text-[#94A3B8]">
                  Loading guard accounts...
                </div>
              ) : activeGuards.length === 0 ? (
                <div className="text-center py-6 text-xs text-[#94A3B8] italic bg-slate-50 rounded-lg border border-dashed border-slate-200">
                  No active guard accounts. Create a new guard below or reactivate a previously served guard.
                </div>
              ) : filteredActiveGuards.length === 0 ? (
                <div className="text-center py-8 text-xs text-[#94A3B8] italic bg-slate-50 rounded-lg border border-dashed border-slate-200">
                  No active guards match "{guardSearchQuery}".
                </div>
              ) : (
                filteredActiveGuards.map((guardItem) => {
                  const isToggling = togglingGuardId === guardItem.user_id;

                  return (
                    <div
                      key={guardItem.user_id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg border gap-3 transition-all bg-[#F8FAFC] border-[#E2E8F0] shadow-2xs hover:border-slate-300"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shrink-0 bg-blue-100 text-blue-700 border border-blue-200">
                          {guardItem.full_name?.charAt(0)?.toUpperCase() || "G"}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold font-heading text-[#0F172A]">
                              {guardItem.full_name}
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border text-emerald-700 bg-emerald-50 border-emerald-200">
                              Active Duty
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-[#64748B] mt-1 flex-wrap">
                            <div className="flex items-center gap-1 font-mono">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{guardItem.phone_number}</span>
                            </div>
                            {guardItem.created_at && (
                              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                <span>Enrolled: {formatEnrolledDate(guardItem.created_at)}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditGuard(guardItem)}
                          title="Edit Guard Details or Reset PIN"
                          className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-md transition-colors text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span className="text-[11px] font-medium hidden sm:inline">
                            Edit
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleToggleGuardStatus(guardItem)}
                          title="Mark Inactive (Moves guard to Previously Served list below)"
                          className="px-3 py-1 text-xs font-semibold rounded-md border transition-colors flex items-center gap-1.5 text-rose-700 bg-white hover:bg-rose-50 border-rose-200 cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          <span>{isToggling ? "Updating..." : "Mark Inactive"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Add Guard Form */}
          <form
            onSubmit={handleCreateGuardSubmit}
            className="pt-4 border-t border-[#E2E8F0] space-y-3"
          >
            <label className="text-xs font-semibold text-[#334155] block">
              Create Guard Account (4-Digit PIN Access)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                placeholder="Guard Full Name"
                value={guardFullName}
                onChange={(event) => setGuardFullName(event.target.value)}
                className="bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
              <input
                type="tel"
                required
                placeholder="Phone (9825444444)"
                value={guardPhoneNumber}
                onChange={(event) => setGuardPhoneNumber(event.target.value)}
                className="bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
              <div className="relative">
                <input
                  type={showGuardPin ? "text" : "password"}
                  required
                  maxLength={4}
                  pattern="[0-9]{4}"
                  placeholder="4-Digit PIN (e.g. 1234)"
                  value={guardFourDigitPin}
                  onChange={(event) =>
                    setGuardFourDigitPin(event.target.value.replace(/\D/g, ""))
                  }
                  className="w-full bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl pl-3 pr-8 py-2 text-xs text-[#0F172A] font-mono tracking-widest focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="button"
                  onClick={() => setShowGuardPin(!showGuardPin)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer"
                  title={showGuardPin ? "Hide PIN" : "Show PIN"}
                >
                  {showGuardPin ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={isSubmittingGuard}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded-xl text-xs transition-all shadow-sm active:scale-[0.98] cursor-pointer"
            >
              {isSubmittingGuard ? "Registering..." : "Create Guard Account"}
            </button>
          </form>
        </div>
      </div>

      {/* Previously Occupied / Served Guards List (Full-Width Historical Roster) */}
      <div
        ref={previousGuardsSectionRef}
        className="bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8FAFC]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#0F172A] font-heading">
                  Previously Served Security Guards
                </h3>
                <span className="text-xs bg-amber-100 text-amber-800 font-semibold px-2.5 py-0.5 rounded-full border border-amber-200">
                  {previousGuardsCount} {previousGuardsCount === 1 ? "Guard" : "Guards"}
                </span>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                Historical roster of guards who previously served the society. Reactivate any guard to restore gate duty access.
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-72 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search previous guards by name or phone..."
              value={previousGuardSearchQuery}
              onChange={(e) => setPreviousGuardSearchQuery(e.target.value)}
              className="w-full bg-white border border-[#E2E8F0] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {isLoadingGatesAndGuards ? (
          <div className="text-center py-10 text-xs text-[#94A3B8]">
            Loading historical guard records...
          </div>
        ) : previousGuards.length === 0 ? (
          <div className="text-center py-10 px-4 text-xs text-[#94A3B8] italic">
            No previously served guards recorded yet. Marking an active guard as inactive moves them to this list.
          </div>
        ) : filteredPreviousGuards.length === 0 ? (
          <div className="text-center py-10 px-4 text-xs text-[#94A3B8] italic">
            No previously served guards match "{previousGuardSearchQuery}".
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="py-2.5 px-4 w-14">#</th>
                  <th className="py-2.5 px-4">Guard Name</th>
                  <th className="py-2.5 px-4">Phone Number</th>
                  <th className="py-2.5 px-4">Enrolled Date</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {filteredPreviousGuards.map((guardItem, index) => {
                  const isToggling = togglingGuardId === guardItem.user_id;

                  return (
                    <tr
                      key={guardItem.user_id}
                      className="hover:bg-amber-50/30 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-[#64748B]">
                        {index + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center font-bold text-xs shrink-0">
                            {guardItem.full_name?.charAt(0)?.toUpperCase() || "G"}
                          </div>
                          <div>
                            <div className="font-semibold text-[#0F172A] font-heading text-sm">
                              {guardItem.full_name}
                            </div>
                            <div className="text-[11px] text-[#64748B] font-mono">
                              ID #{guardItem.user_id}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#334155]">
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span>{guardItem.phone_number}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#64748B]">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{formatEnrolledDate(guardItem.created_at)}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border text-amber-800 bg-amber-100 border-amber-200">
                          Previously Served
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleStartEditGuard(guardItem)}
                            title="Edit Guard Details or Reset PIN"
                            className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-md transition-colors text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span className="text-[11px] font-medium">Edit</span>
                          </button>

                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => handleToggleGuardStatus(guardItem)}
                            title="Reactivate Guard (Restores active duty & gate app access)"
                            className="px-3 py-1 text-xs font-semibold rounded-md border transition-colors flex items-center gap-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>{isToggling ? "Updating..." : "Reactivate Duty"}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Guard Modal */}
      {editingGuard && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-[#CBD5E1] shadow-xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-600" />
                <h4 className="font-bold text-[#0F172A] text-sm">
                  Edit Guard Personnel Details
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setEditingGuard(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateGuardSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Guard Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full bg-white border border-[#CBD5E1] rounded px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Phone Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={editPhoneNumber}
                  onChange={(e) => setEditPhoneNumber(e.target.value)}
                  className="w-full bg-white border border-[#CBD5E1] rounded px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Reset 4-Digit PIN Passcode</span>
                  <span className="text-[10px] text-slate-400 font-normal">
                    (Leave empty to keep unchanged)
                  </span>
                </label>
                <div className="relative">
                  <input
                    type={showEditPin ? "text" : "password"}
                    maxLength={4}
                    pattern="[0-9]{4}"
                    placeholder="Enter new 4-digit numeric PIN (e.g. 1234)"
                    value={editPin}
                    onChange={(e) => setEditPin(e.target.value.replace(/\D/g, ""))}
                    className="w-full bg-white border border-[#CBD5E1] rounded pl-8 pr-8 py-2 text-xs text-[#0F172A] font-mono tracking-widest focus:outline-none focus:border-blue-600"
                  />
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <button
                    type="button"
                    onClick={() => setShowEditPin(!showEditPin)}
                    className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 focus:outline-none"
                    title={showEditPin ? "Hide PIN" : "Show PIN"}
                  >
                    {showEditPin ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingGuard(null)}
                  className="px-3.5 py-1.5 rounded text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingGuard}
                  className="px-4 py-1.5 rounded text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-sm active:scale-[0.98] disabled:opacity-60"
                >
                  {isUpdatingGuard ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
