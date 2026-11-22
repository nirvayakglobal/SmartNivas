import React, { useState, useEffect } from "react";
import { 
  Bell, Shield, Check, X, Package, Plus, Clock, 
  ChevronRight, LogOut, FileText, User, Home, QrCode, Phone, AlertCircle
} from "lucide-react";
import { mobileApiRequest } from "../../services/apiClient";

export default function ResidentMemberHomeScreen() {
  const [dashboardData, setDashboardData] = useState(null);
  const [pendingVisitors, setPendingVisitors] = useState([]);
  const [history, setHistory] = useState({ visits: [], pre_approvals: [] });
  const [activeTab, setActiveTab] = useState("home"); // home | preapprove | history
  const [loading, setLoading] = useState(true);

  // Pre-approve form
  const [guestName, setGuestName] = useState("");
  const [category, setCategory] = useState("GUEST");
  const [validHours, setValidHours] = useState(12);
  const [createdPass, setCreatedPass] = useState(null);

  useEffect(() => {
    fetchDashboard();
    fetchHistory();
  }, []);

  // Poll for pending visitors every 2.5 seconds for instant gate alerts
  useEffect(() => {
    const interval = setInterval(async () => {
      const res = await mobileApiRequest("/api/member/pending-visitors");
      if (res.ok && res.data?.data) {
        setPendingVisitors(res.data.data);
      }
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  const fetchDashboard = async () => {
    setLoading(true);
    const res = await mobileApiRequest("/api/member/dashboard-summary");
    if (res.ok && res.data?.data) {
      setDashboardData(res.data.data);
      setPendingVisitors(res.data.data.pending_visitors || []);
    }
    setLoading(false);
  };

  const fetchHistory = async () => {
    const res = await mobileApiRequest("/api/member/activity-history");
    if (res.ok && res.data?.data) {
      setHistory(res.data.data);
    }
  };

  const handleDecision = async (visitLogId, decision) => {
    const res = await mobileApiRequest("/api/member/decide-visitor", {
      method: "POST",
      body: JSON.stringify({ visit_log_id: visitLogId, decision }),
    });

    if (res.ok) {
      setPendingVisitors((prev) => prev.filter((v) => v.visit_log_id !== visitLogId));
      fetchHistory();
    }
  };

  const handleCreatePreApproval = async (e) => {
    e.preventDefault();
    if (!guestName.trim()) return;

    const res = await mobileApiRequest("/api/member/pre-approve-guest", {
      method: "POST",
      body: JSON.stringify({
        expected_visitor_name: guestName.trim(),
        visitor_category: category,
        valid_hours: validHours,
      }),
    });

    if (res.ok && res.data?.data) {
      setCreatedPass(res.data.data);
      setGuestName("");
      fetchHistory();
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("smartnivas_mobile_token");
    localStorage.removeItem("smartnivas_mobile_user");
    window.location.href = "/login";
  };

  const user = JSON.parse(localStorage.getItem("smartnivas_mobile_user") || "{}");

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col max-w-md mx-auto select-none">
      {/* Top Header */}
      <header className="p-4 bg-indigo-600 text-white flex items-center justify-between sticky top-0 z-20 shadow-md">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-200">Resident Portal</span>
          <h1 className="text-lg font-extrabold tracking-tight">{user.full_name || "Resident"}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleLogout} className="p-2 text-indigo-200 hover:text-white active:scale-95 transition-all">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      {/* PENDING VISITOR ALERT CARD WITH PHOTO */}
      {pendingVisitors.length > 0 && (
        <section className="p-4 bg-amber-500 text-slate-900 shadow-xl border-b-2 border-amber-600">
          <div className="flex items-center gap-2 font-black text-sm uppercase tracking-wide mb-3 text-amber-950">
            <Bell size={18} className="animate-spin text-amber-950" />
            <span>Visitor at the Gate ({pendingVisitors.length})</span>
          </div>

          {pendingVisitors.map((v) => (
            <div key={v.visit_log_id} className="bg-white rounded-3xl p-4 shadow-lg space-y-3 mb-3 border border-amber-200">
              {/* Photo & Details row */}
              <div className="flex items-center gap-3">
                {v.visitor_photo_url ? (
                  <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-indigo-500 bg-slate-100 shrink-0">
                    <img src={v.visitor_photo_url} alt="Visitor at Gate" className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-indigo-50 text-indigo-400 flex flex-col items-center justify-center shrink-0 border border-indigo-100">
                    <User size={30} />
                    <span className="text-[9px] font-semibold text-slate-400 mt-0.5">No Photo</span>
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-extrabold rounded-full inline-block mb-1">
                    {v.visitor_category}
                  </span>
                  <h3 className="font-extrabold text-base text-slate-900 leading-tight truncate">{v.visitor_full_name}</h3>
                  {v.company_brand_name && (
                    <p className="text-xs font-semibold text-indigo-600">{v.company_brand_name}</p>
                  )}
                  {v.visitor_phone_number && (
                    <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                      <Phone size={10} className="text-slate-400" /> {v.visitor_phone_number}
                    </p>
                  )}
                  {v.vehicle_registration_number && (
                    <p className="text-[11px] text-slate-500">Veh: {v.vehicle_registration_number}</p>
                  )}
                </div>
              </div>

              {/* Action buttons */}
              <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100">
                <button
                  onClick={() => handleDecision(v.visit_log_id, "APPROVED")}
                  className="py-3 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1 shadow-md shadow-emerald-200 transition-all"
                >
                  <Check size={16} /> Allow
                </button>
                <button
                  onClick={() => handleDecision(v.visit_log_id, "LEAVE_AT_GATE")}
                  className="py-3 bg-slate-800 hover:bg-slate-900 active:bg-black text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1 shadow-md shadow-slate-300 transition-all"
                >
                  <Package size={16} /> At Gate
                </button>
                <button
                  onClick={() => handleDecision(v.visit_log_id, "DENIED")}
                  className="py-3 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1 shadow-md shadow-red-200 transition-all"
                >
                  <X size={16} /> Deny
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Main View Area */}
      <main className="flex-1 p-4 pb-24 overflow-y-auto">
        {activeTab === "home" && (
          <div className="space-y-4">
            {/* Quick Actions Card */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setActiveTab("preapprove")}
                className="p-4 bg-white rounded-2xl shadow-sm border border-slate-200 text-left hover:border-indigo-400 transition-all active:scale-95"
              >
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-2">
                  <QrCode size={20} />
                </div>
                <h4 className="font-bold text-sm text-slate-800">Pre-Approve</h4>
                <p className="text-xs text-slate-400 mt-0.5">Invite guest with PIN</p>
              </button>

              <button
                onClick={() => setActiveTab("history")}
                className="p-4 bg-white rounded-2xl shadow-sm border border-slate-200 text-left hover:border-indigo-400 transition-all active:scale-95"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2">
                  <Clock size={20} />
                </div>
                <h4 className="font-bold text-sm text-slate-800">Visitor Logs</h4>
                <p className="text-xs text-slate-400 mt-0.5">Past entries & exits</p>
              </button>
            </div>

            {/* Recent Activity & Visitor Logs on Home Screen */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Recent Visitors at Flat</span>
                <button 
                  onClick={() => setActiveTab("history")} 
                  className="text-[11px] font-bold text-indigo-600 hover:underline"
                >
                  View All
                </button>
              </div>

              {history.visits && history.visits.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {history.visits.slice(0, 4).map((visit) => (
                    <div key={visit.visit_log_id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {visit.visitor_photo_url ? (
                          <img 
                            src={visit.visitor_photo_url} 
                            alt={visit.visitor_full_name} 
                            className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0" 
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                            <User size={18} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-800 truncate">{visit.visitor_full_name}</p>
                          <p className="text-[11px] text-slate-400">
                            {visit.visitor_category} • {new Date(visit.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 text-[10px] font-extrabold rounded-md shrink-0 ${
                        visit.approval_status === "APPROVED" || visit.approval_status === "AUTO_PREAPPROVED"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : visit.approval_status === "DENIED"
                          ? "bg-red-50 text-red-700 border border-red-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}>
                        {visit.approval_status === "APPROVED" ? "✓ ALLOWED" : visit.approval_status === "DENIED" ? "✕ DENIED" : visit.approval_status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-slate-400">
                  No recent visitor activity for this flat.
                </div>
              )}
            </div>

            {/* Society Notices */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Society Notices</span>
                <span className="text-[10px] text-indigo-600 font-bold">Shilp Serenity</span>
              </div>
              <div className="p-3 bg-indigo-50/50 rounded-xl border border-indigo-100">
                <p className="text-xs font-bold text-indigo-900">Annual General Meeting & Lift Maintenance</p>
                <p className="text-[11px] text-slate-600 mt-1">Please ensure maintenance dues are cleared before Friday.</p>
              </div>
            </div>

            {/* Household Staff Status */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">Household Help</span>
              <div className="flex items-center justify-between text-xs py-2 border-b border-slate-100">
                <span className="font-semibold text-slate-700">Maid (Anita Bai)</span>
                <span className="text-emerald-600 font-bold">Entered Gate 08:30 AM</span>
              </div>
              <div className="flex items-center justify-between text-xs py-2">
                <span className="font-semibold text-slate-700">Driver (Suresh)</span>
                <span className="text-slate-400">Not inside today</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Pre-Approve Guest */}
        {activeTab === "preapprove" && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-800">Generate Guest Passcode</h2>

            {createdPass && (
              <div className="p-5 bg-gradient-to-br from-indigo-600 to-indigo-800 text-white rounded-3xl shadow-xl text-center space-y-2">
                <p className="text-xs text-indigo-200 font-semibold uppercase tracking-wider">Share Passcode with {createdPass.visitor_name}</p>
                <div className="text-4xl font-black tracking-widest py-2 text-amber-300">
                  {createdPass.passcode}
                </div>
                <p className="text-[11px] text-indigo-200">Valid until {new Date(createdPass.valid_until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                <button
                  onClick={() => setCreatedPass(null)}
                  className="mt-3 px-4 py-2 bg-white/20 hover:bg-white/30 text-white text-xs font-bold rounded-xl"
                >
                  Create Another
                </button>
              </div>
            )}

            <form onSubmit={handleCreatePreApproval} className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Expected Visitor Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Anand Sharma"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value="GUEST">Guest</option>
                    <option value="DELIVERY">Delivery</option>
                    <option value="CAB">Cab</option>
                    <option value="SERVICE">Service</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Valid For</label>
                  <select
                    value={validHours}
                    onChange={(e) => setValidHours(parseInt(e.target.value))}
                    className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  >
                    <option value={4}>4 Hours</option>
                    <option value={12}>12 Hours</option>
                    <option value={24}>24 Hours</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-sm shadow-lg shadow-indigo-100 flex items-center justify-center gap-2"
              >
                <Plus size={16} /> Generate 6-Digit Passcode
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: History */}
        {activeTab === "history" && (
          <div className="space-y-3">
            <h2 className="text-base font-bold text-slate-800">Visit & Passcode History</h2>
            {history.visits.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">No visitor entries recorded yet.</div>
            ) : (
              history.visits.map((item) => (
                <div key={item.visit_log_id} className="p-3.5 bg-white rounded-2xl shadow-sm border border-slate-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {item.visitor_photo_url ? (
                      <img src={item.visitor_photo_url} alt="Visitor" className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0" />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                        <User size={18} />
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold text-slate-800">{item.visitor_full_name}</p>
                      <p className="text-xs text-slate-500">{item.visitor_category} • {new Date(item.created_at).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 text-[10px] font-bold rounded-full shrink-0 ${
                    item.approval_status === "APPROVED" || item.approval_status === "AUTO_PREAPPROVED" ? "bg-emerald-100 text-emerald-700" :
                    item.approval_status === "DENIED" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                  }`}>
                    {item.approval_status}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white border-t border-slate-200 py-2 px-6 flex justify-around items-center z-20">
        <button
          onClick={() => setActiveTab("home")}
          className={`flex flex-col items-center gap-1 text-xs font-semibold ${
            activeTab === "home" ? "text-indigo-600" : "text-slate-400"
          }`}
        >
          <Home size={20} />
          <span>Home</span>
        </button>

        <button
          onClick={() => setActiveTab("preapprove")}
          className={`flex flex-col items-center gap-1 text-xs font-semibold ${
            activeTab === "preapprove" ? "text-indigo-600" : "text-slate-400"
          }`}
        >
          <QrCode size={20} />
          <span>Passcode</span>
        </button>

        <button
          onClick={() => setActiveTab("history")}
          className={`flex flex-col items-center gap-1 text-xs font-semibold ${
            activeTab === "history" ? "text-indigo-600" : "text-slate-400"
          }`}
        >
          <Clock size={20} />
          <span>History</span>
        </button>
      </nav>
    </div>
  );
}
