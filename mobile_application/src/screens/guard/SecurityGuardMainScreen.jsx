import React, { useState, useEffect } from "react";
import { 
  UserPlus, KeyRound, Users, LogOut, CheckCircle, XCircle, 
  Clock, Shield, Car, Camera, AlertTriangle, RefreshCw 
} from "lucide-react";
import { mobileApiRequest } from "../../services/apiClient";

export default function SecurityGuardMainScreen() {
  const [activeTab, setActiveTab] = useState("walkin"); // walkin | passcode | active
  const [flats, setFlats] = useState([]);
  const [activeVisitors, setActiveVisitors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ text: "", type: "" });

  // Walk-in form state
  const [selectedFlatId, setSelectedFlatId] = useState("");
  const [visitorName, setVisitorName] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [visitorCategory, setVisitorCategory] = useState("GUEST");
  const [companyBrand, setCompanyBrand] = useState("");
  const [vehicleReg, setVehicleReg] = useState("");

  // Passcode state
  const [passcodeInput, setPasscodeInput] = useState("");

  // Pending verification monitor
  const [lastLoggedVisit, setLastLoggedVisit] = useState(null);

  useEffect(() => {
    fetchFlats();
    fetchActiveVisitors();
  }, []);

  // Poll status of last logged visit if pending
  useEffect(() => {
    if (!lastLoggedVisit || lastLoggedVisit.approval_status !== "PENDING") return;
    const interval = setInterval(async () => {
      const res = await mobileApiRequest(`/api/guard/visit-status/${lastLoggedVisit.visit_log_id}`);
      if (res.ok && res.data?.data) {
        const updated = res.data.data;
        if (updated.approval_status !== "PENDING") {
          setLastLoggedVisit(updated);
          fetchActiveVisitors();
        }
      }
    }, 2500);
    return () => clearInterval(interval);
  }, [lastLoggedVisit]);

  const fetchFlats = async () => {
    const res = await mobileApiRequest("/api/guard/flats-lookup");
    if (res.ok && res.data?.data) {
      setFlats(res.data.data);
    }
  };

  const fetchActiveVisitors = async () => {
    const res = await mobileApiRequest("/api/guard/active-visitors");
    if (res.ok && res.data?.data) {
      setActiveVisitors(res.data.data);
    }
  };

  const handleWalkinSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFlatId || !visitorName.trim()) {
      setStatusMessage({ text: "Please select a flat and enter visitor name.", type: "error" });
      return;
    }

    setLoading(true);
    setStatusMessage({ text: "", type: "" });

    const res = await mobileApiRequest("/api/guard/walkin-entry", {
      method: "POST",
      body: JSON.stringify({
        flat_id: parseInt(selectedFlatId),
        visitor_full_name: visitorName.trim(),
        visitor_phone_number: visitorPhone.trim(),
        visitor_category: visitorCategory,
        company_brand_name: companyBrand.trim() || undefined,
        vehicle_registration_number: vehicleReg.trim() || undefined,
      }),
    });

    setLoading(false);
    if (res.ok && res.data?.success) {
      setLastLoggedVisit(res.data.data);
      setStatusMessage({ text: "Request sent to resident! Awaiting approval...", type: "info" });
      // Clear form
      setVisitorName("");
      setVisitorPhone("");
      setVehicleReg("");
      setCompanyBrand("");
    } else {
      setStatusMessage({ text: res.data?.message || "Failed to record entry.", type: "error" });
    }
  };

  const handlePasscodeVerify = async (e) => {
    e.preventDefault();
    if (passcodeInput.trim().length !== 6) {
      setStatusMessage({ text: "Enter a valid 6-digit passcode.", type: "error" });
      return;
    }

    setLoading(true);
    const res = await mobileApiRequest("/api/guard/verify-passcode", {
      method: "POST",
      body: JSON.stringify({ passcode: passcodeInput.trim() }),
    });
    setLoading(false);

    if (res.ok && res.data?.success) {
      setStatusMessage({ text: res.data.message, type: "success" });
      setPasscodeInput("");
      fetchActiveVisitors();
    } else {
      setStatusMessage({ text: res.data?.message || "Invalid or expired passcode.", type: "error" });
    }
  };

  const handleCheckout = async (visitLogId) => {
    const res = await mobileApiRequest(`/api/guard/checkout/${visitLogId}`, { method: "POST" });
    if (res.ok) {
      fetchActiveVisitors();
      setStatusMessage({ text: "Visitor checkout recorded.", type: "success" });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("smartnivas_mobile_token");
    localStorage.removeItem("smartnivas_mobile_user");
    window.location.href = "/login";
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col max-w-md mx-auto select-none">
      {/* Top Bar for Security Gate */}
      <header className="p-4 bg-slate-800 border-b border-slate-700 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500 flex items-center justify-center text-emerald-400">
            <Shield size={20} />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight">Smart Nivas Gate</h1>
            <p className="text-[10px] text-emerald-400 font-medium tracking-wide">GATE SECURITY ACTIVE</p>
          </div>
        </div>
        <button 
          onClick={handleLogout}
          className="p-2 text-slate-400 hover:text-red-400 active:scale-95 transition-all"
        >
          <LogOut size={18} />
        </button>
      </header>

      {/* Tabs */}
      <nav className="flex border-b border-slate-800 bg-slate-850 p-1.5 gap-1.5">
        <button
          onClick={() => { setActiveTab("walkin"); setStatusMessage({ text: "", type: "" }); }}
          className={`flex-1 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === "walkin" ? "bg-indigo-600 text-white shadow-lg" : "text-slate-400 hover:bg-slate-800"
          }`}
        >
          <UserPlus size={16} /> Walk-in
        </button>
        <button
          onClick={() => { setActiveTab("passcode"); setStatusMessage({ text: "", type: "" }); }}
          className={`flex-1 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === "passcode" ? "bg-indigo-600 text-white shadow-lg" : "text-slate-400 hover:bg-slate-800"
          }`}
        >
          <KeyRound size={16} /> Passcode
        </button>
        <button
          onClick={() => { setActiveTab("active"); setStatusMessage({ text: "", type: "" }); fetchActiveVisitors(); }}
          className={`flex-1 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === "active" ? "bg-indigo-600 text-white shadow-lg" : "text-slate-400 hover:bg-slate-800"
          }`}
        >
          <Users size={16} /> Inside ({activeVisitors.length})
        </button>
      </nav>

      {/* Status banner */}
      {statusMessage.text && (
        <div className={`p-3 text-xs flex items-center gap-2 ${
          statusMessage.type === "error" ? "bg-red-500/20 text-red-300 border-b border-red-500/30" :
          statusMessage.type === "success" ? "bg-emerald-500/20 text-emerald-300 border-b border-emerald-500/30" :
          "bg-blue-500/20 text-blue-300 border-b border-blue-500/30"
        }`}>
          {statusMessage.type === "error" ? <AlertTriangle size={16} /> : <CheckCircle size={16} />}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Content Area */}
      <main className="flex-1 p-4 overflow-y-auto pb-10">
        {/* Pending visitor notification card if any */}
        {lastLoggedVisit && lastLoggedVisit.approval_status === "PENDING" && (
          <div className="mb-4 p-4 rounded-2xl bg-amber-500/20 border border-amber-500/40 animate-pulse">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wide">Waiting for Resident</span>
              <Clock size={16} className="text-amber-400 animate-spin" />
            </div>
            <p className="text-sm font-semibold">{lastLoggedVisit.visitor_full_name} ({lastLoggedVisit.visitor_category})</p>
            <p className="text-xs text-slate-300 mt-0.5">Calling Flat: {lastLoggedVisit.wing_name}-{lastLoggedVisit.flat_number}</p>
          </div>
        )}

        {lastLoggedVisit && lastLoggedVisit.approval_status === "APPROVED" && (
          <div className="mb-4 p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center gap-3">
            <CheckCircle size={28} className="text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-bold text-emerald-300">ENTRY APPROVED!</p>
              <p className="text-xs text-slate-300">Allow {lastLoggedVisit.visitor_full_name} inside campus.</p>
            </div>
          </div>
        )}

        {lastLoggedVisit && lastLoggedVisit.approval_status === "DENIED" && (
          <div className="mb-4 p-4 rounded-2xl bg-red-500/20 border border-red-500/40 flex items-center gap-3">
            <XCircle size={28} className="text-red-400 shrink-0" />
            <div>
              <p className="text-sm font-bold text-red-300">ENTRY DENIED BY RESIDENT</p>
              <p className="text-xs text-slate-300">Do not permit entry to {lastLoggedVisit.visitor_full_name}.</p>
            </div>
          </div>
        )}

        {/* TAB 1: Walk-in Entry Form */}
        {activeTab === "walkin" && (
          <form onSubmit={handleWalkinSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Select Flat / Destination</label>
              <select
                required
                value={selectedFlatId}
                onChange={(e) => setSelectedFlatId(e.target.value)}
                className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Choose Flat --</option>
                {flats.map((f) => (
                  <option key={f.flat_id} value={f.flat_id}>
                    {f.wing_name} - {f.flat_number} {f.primary_resident_name ? `(${f.primary_resident_name})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Visitor Full Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Ramesh Patel"
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Phone Number</label>
                <input
                  type="tel"
                  placeholder="10-digit number"
                  value={visitorPhone}
                  onChange={(e) => setVisitorPhone(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Category</label>
                <select
                  value={visitorCategory}
                  onChange={(e) => setVisitorCategory(e.target.value)}
                  className="w-full px-3 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="GUEST">Guest</option>
                  <option value="DELIVERY">Delivery</option>
                  <option value="CAB">Cab / Taxi</option>
                  <option value="SERVICE">Service</option>
                </select>
              </div>
            </div>

            {visitorCategory === "DELIVERY" && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Company / App</label>
                <input
                  type="text"
                  placeholder="e.g. Zomato, Swiggy, Amazon"
                  value={companyBrand}
                  onChange={(e) => setCompanyBrand(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Vehicle Number (Optional)</label>
              <div className="relative">
                <Car size={18} className="absolute left-3.5 top-3.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="e.g. GJ01AB1234"
                  value={vehicleReg}
                  onChange={(e) => setVehicleReg(e.target.value.toUpperCase())}
                  className="w-full pl-10 pr-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 uppercase"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold rounded-xl text-base shadow-lg shadow-emerald-900/50 flex items-center justify-center gap-2 transition-all disabled:opacity-50 mt-4"
            >
              {loading ? "Recording..." : "Notify Resident & Request Entry"}
            </button>
          </form>
        )}

        {/* TAB 2: Passcode Verification */}
        {activeTab === "passcode" && (
          <form onSubmit={handlePasscodeVerify} className="space-y-6 pt-4">
            <div className="text-center">
              <KeyRound size={40} className="mx-auto text-indigo-400 mb-2" />
              <h2 className="text-lg font-bold">Enter Pre-Approved Passcode</h2>
              <p className="text-xs text-slate-400">Visitor must provide the 6-digit PIN shared by resident</p>
            </div>

            <div>
              <input
                type="text"
                pattern="[0-9]*"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="• • • • • •"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                className="w-full py-4 bg-slate-800 border border-slate-700 rounded-2xl text-center text-3xl font-extrabold tracking-widest text-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-bold rounded-xl text-base shadow-lg shadow-indigo-900/50 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify Passcode & Grant Entry"}
            </button>
          </form>
        )}

        {/* TAB 3: Active Inside Campus */}
        {activeTab === "active" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-semibold text-slate-400">Visitors Currently Inside</span>
              <button onClick={fetchActiveVisitors} className="text-indigo-400 text-xs flex items-center gap-1">
                <RefreshCw size={12} /> Refresh
              </button>
            </div>

            {activeVisitors.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                No active visitors inside campus.
              </div>
            ) : (
              activeVisitors.map((v) => (
                <div key={v.visit_log_id} className="p-3.5 bg-slate-800 border border-slate-700 rounded-2xl flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-white">{v.visitor_full_name}</p>
                    <p className="text-xs text-indigo-400 font-semibold">{v.wing_name} - {v.flat_number} • <span className="text-slate-400">{v.visitor_category}</span></p>
                    {v.vehicle_registration_number && (
                      <p className="text-[10px] text-slate-400 mt-0.5">Veh: {v.vehicle_registration_number}</p>
                    )}
                  </div>
                  <button
                    onClick={() => handleCheckout(v.visit_log_id)}
                    className="px-3.5 py-2 bg-slate-700 hover:bg-red-600 active:bg-red-700 text-white text-xs font-bold rounded-xl transition-all shrink-0"
                  >
                    Check Out
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}
