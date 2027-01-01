import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { KeyRound, ArrowRight, Building2, Home } from "lucide-react";

export function SocietyAdminBootstrapActivationPage() {
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get("token") || "";
  const [bootstrapToken, setBootstrapToken] = useState(tokenFromUrl);
  const [adminFullName, setAdminFullName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [activationContext, setActivationContext] = useState(null);
  const [isActivating, setIsActivating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const navigationController = useNavigate();

  useEffect(() => {
    if (!bootstrapToken || !bootstrapToken.trim()) return;
    let isCancelled = false;

    const loadActivationContext = async () => {
      try {
        const contextResponse = await fetch(
          `/api/auth/activate-society-admin/context?token=${encodeURIComponent(bootstrapToken.trim())}`
        );
        const contextJson = await contextResponse.json();
        if (!isCancelled && contextJson.success && contextJson.data) {
          setActivationContext(contextJson.data);
          if (contextJson.data.full_name) {
            setAdminFullName((previousName) => previousName || contextJson.data.full_name);
          }
        }
      } catch (contextError) {
        console.error("Failed to fetch bootstrap activation context:", contextError);
      }
    };

    loadActivationContext();
    return () => {
      isCancelled = true;
    };
  }, [bootstrapToken]);

  const handleActivationSubmit = async (formSubmitEvent) => {
    formSubmitEvent.preventDefault();
    if (newPassword !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage("Password must be at least 8 characters.");
      return;
    }

    setIsActivating(true);
    setErrorMessage("");

    try {
      const httpApiResponse = await fetch("/api/auth/activate-society-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: bootstrapToken,
          new_password: newPassword,
          full_name: adminFullName || null,
        }),
      });

      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        localStorage.setItem(
          "smart_nivas_auth_token",
          responseJsonData.data.access_token
        );
        localStorage.setItem(
          "smart_nivas_user_profile",
          JSON.stringify(responseJsonData.data.user)
        );
        if (responseJsonData.data.society) {
          localStorage.setItem(
            "smart_nivas_society_profile",
            JSON.stringify(responseJsonData.data.society)
          );
        }
        navigationController("/Society/Admin/dashboard");
      } else {
        setErrorMessage(responseJsonData.message || "Activation failed.");
      }
    } catch (networkError) {
      setErrorMessage("Network error during account activation.");
    } finally {
      setIsActivating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FB] flex flex-col justify-center items-center p-6 text-[#0F172A] bg-dot-pattern-light">
      <div className="w-full max-w-md bg-white border border-[#CBD5E1] rounded-lg p-8 shadow-[0_20px_25px_-5px_rgba(15,23,42,0.08)] space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-lg bg-blue-600 flex items-center justify-center shadow-md shadow-blue-500/20 text-white">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1
            data-testid="activate-page-heading"
            className="text-2xl font-bold tracking-tight text-[#0F172A] font-heading"
          >
            Activate Society Admin
          </h1>
          <p className="text-xs text-blue-600 font-semibold uppercase tracking-wider">
            Zero-Knowledge Security Provisioning
          </p>
        </div>

        {activationContext?.society && (
          <div
            data-testid="activate-context-card"
            className="p-3.5 bg-blue-50 border border-blue-200 rounded-md space-y-1.5 text-xs"
          >
            <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span data-testid="activate-context-society-name">
                {activationContext.society.society_legal_name}
              </span>
            </div>
            <div
              data-testid="activate-context-society-code"
              className="text-blue-700 font-mono text-[11px]"
            >
              Code: {activationContext.society.society_unique_code}
              {[
                activationContext.society.area_name,
                activationContext.society.city_name,
                activationContext.society.pin_code,
              ]
                .filter(Boolean)
                .join(", ") &&
                ` • ${[
                  activationContext.society.area_name,
                  activationContext.society.city_name,
                  activationContext.society.pin_code,
                ]
                  .filter(Boolean)
                  .join(", ")}`}
            </div>
            {activationContext.society.rwa_contact_flat_number && (
              <div
                data-testid="activate-context-flat-sync"
                className="text-[#334155] flex items-center gap-1.5 pt-0.5"
              >
                <Home className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  Flat to sync:{" "}
                  <strong className="font-mono text-[#0F172A]">
                    {activationContext.society.rwa_contact_wing_name
                      ? `${activationContext.society.rwa_contact_wing_name}-${activationContext.society.rwa_contact_flat_number}`
                      : activationContext.society.rwa_contact_flat_number}
                  </strong>
                </span>
              </div>
            )}
          </div>
        )}

        {errorMessage && (
          <div
            data-testid="activate-error-banner"
            className="p-3 bg-rose-50 border border-rose-200 rounded-md text-rose-700 text-xs font-semibold"
          >
            {errorMessage}
          </div>
        )}

        <form
          data-testid="activate-form"
          onSubmit={handleActivationSubmit}
          className="space-y-4"
        >
          <div>
            <label className="text-xs font-semibold text-[#334155] uppercase flex items-center justify-between mb-1">
              <span>Bootstrap Token *</span>
              {Boolean(tokenFromUrl) && (
                <span
                  data-testid="activate-token-autofill-badge"
                  className="text-[10px] text-blue-600 font-semibold normal-case"
                >
                  Auto-filled from activation link
                </span>
              )}
            </label>
            <input
              data-testid="activate-token-input"
              type="text"
              required
              disabled={Boolean(tokenFromUrl)}
              value={bootstrapToken}
              onChange={(inputEvent) => setBootstrapToken(inputEvent.target.value)}
              className={`w-full border border-[#CBD5E1] rounded-sm px-3.5 py-2 text-xs font-mono focus:outline-none ${
                Boolean(tokenFromUrl)
                  ? "bg-slate-100 text-slate-500 cursor-not-allowed"
                  : "bg-white text-[#0F172A] focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              }`}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#334155] uppercase flex items-center justify-between mb-1">
              <span>Registered Mobile Number (Login ID)</span>
              <span className="text-[10px] text-emerald-700 font-semibold normal-case">
                Auto-linked from onboarding
              </span>
            </label>
            <input
              data-testid="activate-mobile-input"
              type="tel"
              disabled
              value={
                activationContext?.phone_number ||
                activationContext?.society?.rwa_contact_phone_number ||
                "Loading..."
              }
              className="w-full bg-slate-100 border border-[#CBD5E1] rounded-sm px-3.5 py-2 text-xs text-slate-700 font-mono cursor-not-allowed"
            />
            <p className="text-[11px] text-[#64748B] mt-1">
              Use this mobile number with your new password to sign in to the Society Admin Portal.
            </p>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
              Your Full Name
            </label>
            <input
              data-testid="activate-fullname-input"
              type="text"
              placeholder="e.g. Ketanbhai Shah"
              value={adminFullName}
              onChange={(event) => setAdminFullName(event.target.value)}
              className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
              Set New Password (Min 8 Characters) *
            </label>
            <input
              data-testid="activate-password-input"
              type="password"
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
              Confirm Password *
            </label>
            <input
              data-testid="activate-confirm-password-input"
              type="password"
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <button
            data-testid="activate-submit-btn"
            type="submit"
            disabled={isActivating}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-sm shadow-sm flex items-center justify-center space-x-2 text-sm transition-all active:scale-[0.98]"
          >
            <span>{isActivating ? "Activating..." : "Complete Setup & Sign In"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
