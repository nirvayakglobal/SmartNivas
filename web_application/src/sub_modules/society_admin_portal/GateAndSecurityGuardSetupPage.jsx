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
  Copy,
  RefreshCw,
  KeyRound,
  MapPin,
  Navigation,
  AlertTriangle,
  ExternalLink,
} from "lucide-react";

export function GateAndSecurityGuardSetupPage() {
  const [gatesAndGuardsData, setGatesAndGuardsData] = useState({
    gates: [],
    guards: [],
    society_unique_code: "",
    society_legal_name: "",
  });
  const [isLoadingGatesAndGuards, setIsLoadingGatesAndGuards] = useState(true);
  const [isRegeneratingCode, setIsRegeneratingCode] = useState(false);
  const [copiedSocietyCode, setCopiedSocietyCode] = useState(false);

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

  // Guards Roster Filter, Search & Section Ref
  const [guardFilterStatus, setGuardFilterStatus] = useState("ALL"); // ALL | ACTIVE | PREVIOUS
  const [guardSearchQuery, setGuardSearchQuery] = useState("");
  const guardRosterSectionRef = useRef(null);

  // Society Geofence & Live Guard Tracking State
  const [geofenceDashboard, setGeofenceDashboard] = useState({
    config: null,
    guards: [],
    events: [],
  });
  const [geofenceLatitudeInput, setGeofenceLatitudeInput] = useState("");
  const [geofenceLongitudeInput, setGeofenceLongitudeInput] = useState("");
  const [geofenceRadiusInput, setGeofenceRadiusInput] = useState("100");
  const [geofenceTrackingEnabled, setGeofenceTrackingEnabled] = useState(false);
  const [isLoadingGeofence, setIsLoadingGeofence] = useState(false);
  const [isSavingGeofence, setIsSavingGeofence] = useState(false);
  const [geofenceFeedbackMessage, setGeofenceFeedbackMessage] = useState("");
  const [geofenceErrorMessage, setGeofenceErrorMessage] = useState("");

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

  const fetchGeofenceDashboard = async () => {
    setIsLoadingGeofence(true);
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch("/api/admin/geofence", {
        headers: { Authorization: `Bearer ${storedAuthToken}` },
      });
      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success && responseJsonData.data) {
        const dashboardPayload = responseJsonData.data;
        setGeofenceDashboard(dashboardPayload);
        const loadedConfig = dashboardPayload.config;
        if (loadedConfig) {
          setGeofenceLatitudeInput(
            loadedConfig.geofence_center_latitude != null
              ? String(loadedConfig.geofence_center_latitude)
              : ""
          );
          setGeofenceLongitudeInput(
            loadedConfig.geofence_center_longitude != null
              ? String(loadedConfig.geofence_center_longitude)
              : ""
          );
          setGeofenceRadiusInput(
            String(loadedConfig.geofence_radius_meters || 100)
          );
          setGeofenceTrackingEnabled(
            Boolean(loadedConfig.geofence_tracking_enabled)
          );
        }
      }
    } catch (networkError) {
      console.error("Failed to load geofence dashboard:", networkError);
    } finally {
      setIsLoadingGeofence(false);
    }
  };

  const handleUseCurrentGpsForGeofence = () => {
    setGeofenceErrorMessage("");
    setGeofenceFeedbackMessage("");
    if (!navigator.geolocation) {
      setGeofenceErrorMessage("Browser geolocation is not supported.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (positionResult) => {
        setGeofenceLatitudeInput(
          positionResult.coords.latitude.toFixed(6)
        );
        setGeofenceLongitudeInput(
          positionResult.coords.longitude.toFixed(6)
        );
        setGeofenceFeedbackMessage(
          "Captured current GPS coordinates. Click Save Geofence to apply."
        );
      },
      () => {
        setGeofenceErrorMessage(
          "Unable to read current GPS location. Please allow location access or enter coordinates manually."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveGeofenceConfig = async (formSubmitEvent) => {
    formSubmitEvent.preventDefault();
    setIsSavingGeofence(true);
    setGeofenceFeedbackMessage("");
    setGeofenceErrorMessage("");

    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch("/api/admin/geofence", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${storedAuthToken}`,
        },
        body: JSON.stringify({
          geofence_center_latitude: geofenceLatitudeInput.trim() || null,
          geofence_center_longitude: geofenceLongitudeInput.trim() || null,
          geofence_radius_meters: Number(geofenceRadiusInput || 100),
          geofence_tracking_enabled: geofenceTrackingEnabled,
        }),
      });
      const responseJsonData = await httpApiResponse.json();
      if (httpApiResponse.ok && responseJsonData.success) {
        setGeofenceFeedbackMessage(
          responseJsonData.message || "Society geofence saved."
        );
        fetchGeofenceDashboard();
      } else {
        setGeofenceErrorMessage(
          responseJsonData.message || "Failed to save geofence configuration."
        );
      }
    } catch (networkError) {
      setGeofenceErrorMessage("Network error saving geofence configuration.");
    } finally {
      setIsSavingGeofence(false);
    }
  };

  useEffect(() => {
    fetchGatesAndGuards();
    fetchGeofenceDashboard();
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
    setGuardFeedbackMessage("");
    setGuardErrorMessage("");

    const trimmedPhone = String(guardPhoneNumber || "").trim();
    if (!/^\d{10}$/.test(trimmedPhone)) {
      setGuardErrorMessage("Phone number must be exactly 10 digits (numbers only).");
      return;
    }

    setIsSubmittingGuard(true);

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
    setGuardFeedbackMessage("");
    setGuardErrorMessage("");

    const trimmedPhone = String(editPhoneNumber || "").trim();
    if (!/^\d{10}$/.test(trimmedPhone)) {
      setGuardErrorMessage("Phone number must be exactly 10 digits (numbers only).");
      return;
    }

    setIsUpdatingGuard(true);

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

  const activeGuardsCount = gatesAndGuardsData.guards.filter((g) => !!g.is_active).length;
  const previousGuardsCount = gatesAndGuardsData.guards.filter((g) => !g.is_active).length;

  const filteredGuards = gatesAndGuardsData.guards.filter((guardItem) => {
    const query = guardSearchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      guardItem.full_name?.toLowerCase().includes(query) ||
      guardItem.phone_number?.includes(query);

    if (!matchesSearch) return false;
    if (guardFilterStatus === "ACTIVE") return !!guardItem.is_active;
    if (guardFilterStatus === "PREVIOUS") return !guardItem.is_active;
    return true;
  });

  const formatEnrolledDate = (dateValue) => {
    if (!dateValue) return "—";
    return new Date(dateValue).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const handleJumpToRoster = (statusFilter) => {
    setGuardFilterStatus(statusFilter);
    guardRosterSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleCopySocietyCode = () => {
    if (!gatesAndGuardsData.society_unique_code) return;
    navigator.clipboard?.writeText(gatesAndGuardsData.society_unique_code);
    setCopiedSocietyCode(true);
    setTimeout(() => setCopiedSocietyCode(false), 2000);
  };

  const handleRegenerateSocietyCode = async () => {
    setIsRegeneratingCode(true);
    setGuardErrorMessage("");
    setGuardFeedbackMessage("");
    try {
      const authenticationToken = localStorage.getItem("smart_nivas_auth_token");
      const httpResponse = await fetch("/api/admin/society-code/regenerate", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authenticationToken}`,
        },
      });
      const responseJsonData = await httpResponse.json();
      if (httpResponse.ok && responseJsonData.success) {
        const updatedCode = responseJsonData.data?.society_unique_code || "";
        setGatesAndGuardsData((previousState) => ({
          ...previousState,
          society_unique_code: updatedCode,
        }));
        setGuardFeedbackMessage(
          `Society Gate Code updated to ${updatedCode}. Share this code with your security guards.`
        );
      } else {
        setGuardErrorMessage(
          responseJsonData.message || "Failed to regenerate society gate code."
        );
      }
    } catch (networkError) {
      setGuardErrorMessage("Network error while regenerating society gate code.");
    } finally {
      setIsRegeneratingCode(false);
    }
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

        <div className="relative px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-4">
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

          <div className="flex items-center gap-3 bg-white/95 border border-[#CBD5E1] rounded-xl px-4 py-2.5 shadow-xs shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Guard Portal Society Code
                </div>
                <div
                  data-testid="society-code-value"
                  className="text-base font-bold font-mono text-[#0F172A] tracking-wide"
                >
                  {gatesAndGuardsData.society_unique_code || "—"}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 pl-2 border-l border-[#E2E8F0]">
              <button
                data-testid="copy-society-code-btn"
                type="button"
                onClick={handleCopySocietyCode}
                disabled={!gatesAndGuardsData.society_unique_code}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#EFF6FF] text-[#1D4ED8] hover:bg-blue-100 border border-[#BFDBFE] transition-colors cursor-pointer disabled:opacity-50"
                title="Copy Society Code"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedSocietyCode ? "Copied" : "Copy"}</span>
              </button>
              <button
                data-testid="regenerate-society-code-btn"
                type="button"
                onClick={handleRegenerateSocietyCode}
                disabled={isRegeneratingCode}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-[#334155] hover:bg-slate-50 border border-[#E2E8F0] transition-colors cursor-pointer disabled:opacity-50"
                title="Generate New Society Code"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRegeneratingCode ? "animate-spin" : ""}`} />
                <span>{isRegeneratingCode ? "Generating..." : "Regenerate"}</span>
              </button>
            </div>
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
              <div
                data-testid="kpi-gates-count"
                className="text-2xl font-extrabold text-[#0F172A] font-heading leading-tight"
              >
                {gatesAndGuardsData.gates.length}
              </div>
              <div className="text-xs text-[#64748B] truncate">Configured Entry Points</div>
            </div>
          </div>
        </div>

        <button
          data-testid="kpi-total-guards-card"
          type="button"
          onClick={() => handleJumpToRoster("ALL")}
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
          data-testid="kpi-active-guards-card"
          type="button"
          onClick={() => handleJumpToRoster("ACTIVE")}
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
          data-testid="kpi-previous-guards-card"
          type="button"
          onClick={() => handleJumpToRoster("PREVIOUS")}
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
              <div
                data-testid="gate-feedback-banner"
                className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-semibold flex items-center gap-2"
              >
                <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                <span>{gateFeedbackMessage}</span>
              </div>
            )}

            {gateErrorMessage && (
              <div
                data-testid="gate-error-banner"
                className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2"
              >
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
                    data-testid={`gate-item-${gateItem.gate_id}`}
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
                data-testid="add-gate-name-input"
                type="text"
                required
                placeholder="e.g. Main North Gate / Gate 1"
                value={newGateName}
                onChange={(event) => setNewGateName(event.target.value)}
                className="flex-1 bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
              <button
                data-testid="add-gate-submit-btn"
                type="submit"
                disabled={isSubmittingGate}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-xl text-xs transition-all shadow-sm active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                {isSubmittingGate ? "Adding..." : "Add Gate"}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Create Guard Account Only */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4 shadow-card flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E2E8F0] pb-3 gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] font-heading flex items-center gap-2">
                  <Shield className="w-4 h-4 text-blue-600" />
                  Create Guard Account
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Provision new security guard personnel with 4-digit rapid-entry PIN access.
                </p>
              </div>
              <span className="text-xs text-[#64748B] font-semibold bg-slate-100 px-2.5 py-0.5 rounded-full self-start sm:self-auto">
                4-Digit PIN Access
              </span>
            </div>

            {guardFeedbackMessage && (
              <div
                data-testid="guard-feedback-banner"
                className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-semibold flex items-center gap-2"
              >
                <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                <span>{guardFeedbackMessage}</span>
              </div>
            )}

            {guardErrorMessage && (
              <div
                data-testid="guard-error-banner"
                className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-semibold flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                <span>{guardErrorMessage}</span>
              </div>
            )}
          </div>

          {/* Add Guard Form */}
          <form
            onSubmit={handleCreateGuardSubmit}
            className="space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-[#334155] block mb-1">
                  Full Name
                </label>
                <input
                  data-testid="create-guard-name-input"
                  type="text"
                  required
                  placeholder="Guard Full Name"
                  value={guardFullName}
                  onChange={(event) => setGuardFullName(event.target.value)}
                  className="w-full bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#334155] block mb-1">
                  Mobile Number
                </label>
                <input
                  data-testid="create-guard-phone-input"
                  type="tel"
                  required
                  placeholder="Phone (9825444444)"
                  inputMode="numeric"
                  maxLength={10}
                  value={guardPhoneNumber}
                  onChange={(event) => setGuardPhoneNumber(event.target.value)}
                  className="w-full bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[#334155]">
                    4-Digit Passcode
                  </label>
                  <button
                    data-testid="create-guard-generate-pin-btn"
                    type="button"
                    onClick={() => {
                      const generatedPasscode = String(
                        Math.floor(1000 + Math.random() * 9000)
                      );
                      setGuardFourDigitPin(generatedPasscode);
                      setShowGuardPin(true);
                    }}
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    Generate
                  </button>
                </div>
                <div className="relative">
                  <input
                    data-testid="create-guard-pin-input"
                    type={showGuardPin ? "text" : "password"}
                    required
                    maxLength={4}
                    pattern="[0-9]{4}"
                    placeholder="e.g. 1234"
                    value={guardFourDigitPin}
                    onChange={(event) =>
                      setGuardFourDigitPin(event.target.value.replace(/\D/g, ""))
                    }
                    className="w-full bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] rounded-xl pl-3 pr-8 py-2 text-xs text-[#0F172A] font-mono tracking-widest focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                  <button
                    data-testid="create-guard-pin-toggle-btn"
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
            </div>
            <button
              data-testid="create-guard-submit-btn"
              type="submit"
              disabled={isSubmittingGuard}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl text-xs transition-all shadow-sm active:scale-[0.98] cursor-pointer"
            >
              {isSubmittingGuard ? "Registering..." : "Create Guard Account"}
            </button>
          </form>
        </div>
      </div>

      {/* Full-Width Security Guard Roster Grid (All Active & Previously Served Guards) */}
      <div
        ref={guardRosterSectionRef}
        className="bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#F8FAFC]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-[#0F172A] font-heading">
                  Security Guard Roster
                </h3>
                <span className="text-xs bg-emerald-50 text-emerald-700 font-semibold px-2.5 py-0.5 rounded-full border border-emerald-200">
                  {activeGuardsCount} Active
                </span>
                <span className="text-xs bg-amber-100 text-amber-800 font-semibold px-2.5 py-0.5 rounded-full border border-amber-200">
                  {previousGuardsCount} Previously Served
                </span>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                Complete list of all active and inactive security guards who serve or previously served the society.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                data-testid="guard-roster-search-input"
                type="text"
                placeholder="Search by guard name or phone..."
                value={guardSearchQuery}
                onChange={(e) => setGuardSearchQuery(e.target.value)}
                className="w-full bg-white border border-[#E2E8F0] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                data-testid="guard-filter-all-btn"
                type="button"
                onClick={() => setGuardFilterStatus("ALL")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                  guardFilterStatus === "ALL"
                    ? "bg-[#0F172A] text-white"
                    : "bg-white text-slate-600 hover:bg-slate-100 border border-[#E2E8F0]"
                }`}
              >
                All ({gatesAndGuardsData.guards.length})
              </button>
              <button
                data-testid="guard-filter-active-btn"
                type="button"
                onClick={() => setGuardFilterStatus("ACTIVE")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                  guardFilterStatus === "ACTIVE"
                    ? "bg-emerald-600 text-white"
                    : "bg-white text-slate-600 hover:bg-slate-100 border border-[#E2E8F0]"
                }`}
              >
                Active ({activeGuardsCount})
              </button>
              <button
                data-testid="guard-filter-inactive-btn"
                type="button"
                onClick={() => setGuardFilterStatus("PREVIOUS")}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1 cursor-pointer ${
                  guardFilterStatus === "PREVIOUS"
                    ? "bg-amber-600 text-white"
                    : "bg-white text-slate-600 hover:bg-slate-100 border border-[#E2E8F0]"
                }`}
              >
                <History className="w-3 h-3" />
                <span>Inactive ({previousGuardsCount})</span>
              </button>
            </div>
          </div>
        </div>

        {isLoadingGatesAndGuards ? (
          <div className="text-center py-10 text-xs text-[#94A3B8]">
            Loading guard records...
          </div>
        ) : gatesAndGuardsData.guards.length === 0 ? (
          <div className="text-center py-10 px-4 text-xs text-[#94A3B8] italic">
            No security guard accounts registered yet. Create one using the form above.
          </div>
        ) : filteredGuards.length === 0 ? (
          <div className="text-center py-10 px-4 text-xs text-[#94A3B8] italic">
            No guards match the selected filter or search query.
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
                {filteredGuards.map((guardItem, index) => {
                  const isActive = !!guardItem.is_active;
                  const isToggling = togglingGuardId === guardItem.user_id;

                  return (
                    <tr
                      key={guardItem.user_id}
                      data-testid={`guard-row-${guardItem.user_id}`}
                      className={`transition-colors ${
                        isActive ? "hover:bg-slate-50/80" : "bg-amber-50/20 hover:bg-amber-50/40"
                      }`}
                    >
                      <td className="py-3 px-4 font-mono text-[#64748B]">
                        {index + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs shrink-0 ${
                              isActive
                                ? "bg-blue-100 text-blue-700 border-blue-200"
                                : "bg-amber-100 text-amber-800 border-amber-200"
                            }`}
                          >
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
                        <span
                          className={`inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                            isActive
                              ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                              : "text-amber-800 bg-amber-100 border-amber-200"
                          }`}
                        >
                          {isActive ? "Active Duty" : "Previously Served / Inactive"}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            data-testid={`edit-guard-btn-${guardItem.user_id}`}
                            type="button"
                            onClick={() => handleStartEditGuard(guardItem)}
                            title="Edit Guard Details or Reset PIN"
                            className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 hover:border-blue-200 rounded-md transition-colors text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span className="text-[11px] font-medium">Edit</span>
                          </button>

                          <button
                            data-testid={`toggle-guard-status-btn-${guardItem.user_id}`}
                            type="button"
                            disabled={isToggling}
                            onClick={() => handleToggleGuardStatus(guardItem)}
                            title={
                              isActive
                                ? "Mark Inactive (Moves to previously served status)"
                                : "Reactivate Guard (Restores active duty & gate app access)"
                            }
                            className={`px-3 py-1 text-xs font-semibold rounded-md border transition-colors flex items-center gap-1.5 cursor-pointer ${
                              isActive
                                ? "text-rose-700 bg-white hover:bg-rose-50 border-rose-200"
                                : "text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200"
                            }`}
                          >
                            {isActive ? (
                              <>
                                <UserX className="w-3.5 h-3.5" />
                                <span>{isToggling ? "Updating..." : "Mark Inactive"}</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>{isToggling ? "Updating..." : "Reactivate Duty"}</span>
                              </>
                            )}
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

      {/* Society Geofence & Guard Location Tracking */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[#F7F9FB]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0F172A] font-heading">
                Guard Geofencing &amp; Perimeter Tracking
              </h2>
              <p className="text-xs text-[#64748B]">
                Define the society center &amp; allowed radius to monitor whether guards remain inside the campus
              </p>
            </div>
          </div>
          <button
            data-testid="geofence-refresh-status-btn"
            type="button"
            onClick={fetchGeofenceDashboard}
            disabled={isLoadingGeofence}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#334155] hover:bg-slate-50 transition-colors self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingGeofence ? "animate-spin" : ""}`} />
            Refresh Live Status
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Geofence Configuration Form */}
          <form onSubmit={handleSaveGeofenceConfig} className="lg:col-span-5 space-y-4">
            {geofenceFeedbackMessage && (
              <div
                data-testid="geofence-feedback-banner"
                className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2"
              >
                <CheckCircle className="w-4 h-4 shrink-0" />
                <span>{geofenceFeedbackMessage}</span>
              </div>
            )}
            {geofenceErrorMessage && (
              <div
                data-testid="geofence-error-banner"
                className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{geofenceErrorMessage}</span>
              </div>
            )}

            <label className="flex items-center justify-between p-3 rounded-xl border border-[#E2E8F0] bg-[#F7F9FB] cursor-pointer">
              <div>
                <div className="text-xs font-bold text-[#0F172A]">
                  Enable Guard Geofence Tracking
                </div>
                <div className="text-[11px] text-[#64748B]">
                  Guard app sends periodic GPS pings and alerts if outside radius
                </div>
              </div>
              <input
                data-testid="geofence-tracking-checkbox"
                type="checkbox"
                checked={geofenceTrackingEnabled}
                onChange={(changeEvent) =>
                  setGeofenceTrackingEnabled(changeEvent.target.checked)
                }
                className="w-4 h-4 accent-blue-600 rounded"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Center Latitude
                </label>
                <input
                  data-testid="geofence-latitude-input"
                  type="text"
                  placeholder="e.g. 23.022505"
                  value={geofenceLatitudeInput}
                  onChange={(changeEvent) =>
                    setGeofenceLatitudeInput(changeEvent.target.value)
                  }
                  className="w-full bg-white border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs font-mono text-[#0F172A] focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Center Longitude
                </label>
                <input
                  data-testid="geofence-longitude-input"
                  type="text"
                  placeholder="e.g. 72.571362"
                  value={geofenceLongitudeInput}
                  onChange={(changeEvent) =>
                    setGeofenceLongitudeInput(changeEvent.target.value)
                  }
                  className="w-full bg-white border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs font-mono text-[#0F172A] focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Allowed Radius (meters, 20 – 5000)
              </label>
              <input
                data-testid="geofence-radius-input"
                type="number"
                min={20}
                max={5000}
                value={geofenceRadiusInput}
                onChange={(changeEvent) =>
                  setGeofenceRadiusInput(changeEvent.target.value)
                }
                className="w-full bg-white border border-[#CBD5E1] rounded-lg px-3 py-2 text-xs font-mono text-[#0F172A] focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                data-testid="geofence-use-gps-btn"
                type="button"
                onClick={handleUseCurrentGpsForGeofence}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#334155] hover:bg-slate-50 transition-colors"
              >
                <Navigation className="w-3.5 h-3.5 text-blue-600" />
                Use Current GPS
              </button>
              {geofenceLatitudeInput && geofenceLongitudeInput && (
                <a
                  data-testid="geofence-preview-map-link"
                  href={`https://www.google.com/maps?q=${encodeURIComponent(
                    `${geofenceLatitudeInput},${geofenceLongitudeInput}`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-blue-600 hover:bg-blue-50 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Preview Map
                </a>
              )}
              <button
                data-testid="geofence-save-btn"
                type="submit"
                disabled={isSavingGeofence}
                className="ml-auto px-4 py-2 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors disabled:opacity-60"
              >
                {isSavingGeofence ? "Saving..." : "Save Geofence"}
              </button>
            </div>
          </form>

          {/* Right: Live Guard Location Status & Recent Breach Events */}
          <div className="lg:col-span-7 space-y-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                Live Guard Perimeter Status ({geofenceDashboard.guards?.length || 0})
              </h3>
              {(!geofenceDashboard.guards || geofenceDashboard.guards.length === 0) ? (
                <div className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F7F9FB] text-xs text-[#64748B]">
                  No active guards found for this society.
                </div>
              ) : (
                <div className="border border-[#E2E8F0] rounded-xl overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F7F9FB] border-b border-[#E2E8F0] text-[11px] font-semibold text-[#64748B] uppercase">
                        <th className="py-2 px-3">Guard</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Distance</th>
                        <th className="py-2 px-3">Last Ping</th>
                        <th className="py-2 px-3 text-right">Map</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] text-xs">
                      {geofenceDashboard.guards.map((guardStatusItem) => {
                        const isOutside = guardStatusItem.geofence_status === "OUTSIDE";
                        const isInside = guardStatusItem.geofence_status === "INSIDE";
                        return (
                          <tr
                            key={guardStatusItem.guard_user_id}
                            data-testid={`geofence-guard-row-${guardStatusItem.guard_user_id}`}
                            className="hover:bg-slate-50/70"
                          >
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-[#0F172A]">
                                {guardStatusItem.guard_full_name}
                              </div>
                              <div className="text-[11px] text-[#64748B] font-mono">
                                {guardStatusItem.guard_phone_number}
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                  isOutside
                                    ? "bg-red-100 text-red-700 border border-red-200"
                                    : isInside
                                    ? "bg-emerald-100 text-emerald-700 border border-emerald-200"
                                    : "bg-slate-100 text-slate-600 border border-slate-200"
                                }`}
                              >
                                {isOutside && <AlertTriangle className="w-3 h-3" />}
                                {guardStatusItem.geofence_status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[#334155]">
                              {guardStatusItem.distance_from_center_meters != null
                                ? `${Math.round(guardStatusItem.distance_from_center_meters)} m`
                                : "—"}
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-[#64748B]">
                              {guardStatusItem.last_ping_at
                                ? new Date(guardStatusItem.last_ping_at).toLocaleString("en-IN", {
                                    day: "numeric",
                                    month: "short",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "No ping yet"}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              {guardStatusItem.latitude != null &&
                              guardStatusItem.longitude != null ? (
                                <a
                                  href={`https://www.google.com/maps?q=${guardStatusItem.latitude},${guardStatusItem.longitude}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  View
                                </a>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {geofenceDashboard.events && geofenceDashboard.events.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                  Recent Boundary Alerts
                </h3>
                <div className="max-h-40 overflow-y-auto border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
                  {geofenceDashboard.events.slice(0, 10).map((geofenceEventItem) => (
                    <div
                      key={geofenceEventItem.event_id}
                      className="px-3 py-2 flex items-center justify-between text-xs bg-white"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            geofenceEventItem.event_type === "EXITED_GEOFENCE"
                              ? "bg-red-100 text-red-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {geofenceEventItem.event_type === "EXITED_GEOFENCE"
                            ? "EXITED"
                            : "RETURNED"}
                        </span>
                        <span className="font-semibold text-[#0F172A]">
                          {geofenceEventItem.guard_full_name}
                        </span>
                        {geofenceEventItem.distance_from_center_meters != null && (
                          <span className="text-[#64748B] font-mono">
                            ({Math.round(geofenceEventItem.distance_from_center_meters)}m)
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#64748B]">
                        {geofenceEventItem.recorded_at
                          ? new Date(geofenceEventItem.recorded_at).toLocaleString("en-IN", {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Guard Modal */}
      {editingGuard && (
        <div
          data-testid="edit-guard-modal"
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-lg border border-[#CBD5E1] shadow-xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-blue-600" />
                <h4 className="font-bold text-[#0F172A] text-sm">
                  Edit Guard Personnel Details
                </h4>
              </div>
              <button
                data-testid="edit-guard-close-btn"
                type="button"
                onClick={() => setEditingGuard(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateGuardSubmit} className="p-5 space-y-4">
              {guardErrorMessage && (
                <div
                  data-testid="edit-guard-error-banner"
                  className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium"
                >
                  {guardErrorMessage}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Guard Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  data-testid="edit-guard-name-input"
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
                  data-testid="edit-guard-phone-input"
                  type="tel"
                  required
                  value={editPhoneNumber}
                  inputMode="numeric"
                  maxLength={10}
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
                    data-testid="edit-guard-pin-input"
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
                    data-testid="edit-guard-pin-toggle-btn"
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
                  data-testid="edit-guard-cancel-btn"
                  type="button"
                  onClick={() => setEditingGuard(null)}
                  className="px-3.5 py-1.5 rounded text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  data-testid="edit-guard-save-btn"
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
