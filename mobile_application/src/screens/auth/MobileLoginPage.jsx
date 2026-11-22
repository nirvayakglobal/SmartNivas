import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shield, Home, Lock, Phone, AlertCircle, ArrowRight } from "lucide-react";
import { mobileApiRequest } from "../../services/apiClient";

export default function MobileLoginPage() {
  const navigate = useNavigate();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [societyCode, setSocietyCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setLoading(true);

    try {
      const res = await mobileApiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          phone_number: phoneNumber.trim(),
          password: password.trim(),
          society_code: societyCode.trim() || undefined,
        }),
      });

      if (!res.ok || !res.data?.success) {
        setErrorMessage(res.data?.message || "Invalid phone number or password.");
        setLoading(false);
        return;
      }

      // Support both access_token / jwt_token and user / authenticated_user formats
      const token = res.data.data.access_token || res.data.data.jwt_token;
      const user = res.data.data.user || res.data.data.authenticated_user;

      if (!token || !user) {
        setErrorMessage("Invalid response format received from server.");
        setLoading(false);
        return;
      }

      localStorage.setItem("smartnivas_mobile_token", token);
      localStorage.setItem("smartnivas_mobile_user", JSON.stringify(user));

      // Route based on role
      if (user.user_role === "GUARD") {
        navigate("/guard");
      } else {
        navigate("/member");
      }
    } catch (err) {
      console.error("Login catch error:", err);
      setErrorMessage(err?.message || "Network error connecting to Smart Nivas server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-900 via-indigo-800 to-slate-900 flex flex-col justify-between p-6 max-w-md mx-auto">
      <div className="pt-10 flex flex-col items-center">
        <div className="w-16 h-16 rounded-2xl bg-white shadow-xl flex items-center justify-center p-2 mb-4">
          <img src="/assets/smartnivas_icon.png" alt="Smart Nivas" className="w-full h-full object-contain" />
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Smart Nivas</h1>
        <p className="text-indigo-200 text-sm mt-1">Guard & Resident Mobile Portal</p>
      </div>

      <div className="bg-white rounded-3xl p-6 shadow-2xl my-auto">
        <h2 className="text-xl font-bold text-slate-800 mb-1">Welcome Back</h2>
        <p className="text-xs text-slate-500 mb-6">Enter your registered mobile credentials</p>

        {errorMessage && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-red-700 text-xs">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile Number</label>
            <div className="relative">
              <Phone size={18} className="absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="tel"
                required
                placeholder="10-digit phone number"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
            <div className="relative">
              <Lock size={18} className="absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Society Code (Optional)</label>
            <input
              type="text"
              placeholder="e.g. SHILP01"
              value={societyCode}
              onChange={(e) => setSocietyCode(e.target.value.toUpperCase())}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 uppercase"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold rounded-xl text-sm shadow-lg shadow-indigo-200 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign In to Smart Nivas"}
            <ArrowRight size={16} />
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-center gap-4 text-xs text-slate-400">
          <span className="flex items-center gap-1"><Shield size={14} className="text-emerald-500" /> Security Guard</span>
          <span>•</span>
          <span className="flex items-center gap-1"><Home size={14} className="text-indigo-500" /> Resident Member</span>
        </div>
      </div>

      <div className="text-center pb-4 text-xs text-indigo-300">
        Niravayak Global • Smart Nivas v1.0
      </div>
    </div>
  );
}
