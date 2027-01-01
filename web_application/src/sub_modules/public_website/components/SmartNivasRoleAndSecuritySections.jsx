import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  ShieldCheck,
  UserRound,
  ArrowRight,
  CheckCircle2,
  Building2,
  Crown,
  IndianRupee,
  Receipt,
  FileSpreadsheet,
  BadgeIndianRupee,
  BellRing,
  CreditCard,
  LifeBuoy,
  Car,
  Vote,
  PhoneCall,
  QrCode,
  MapPin,
  UserCheck,
} from "lucide-react";
import {
  ROLE_ECOSYSTEM_CARDS,
  GATE_SECURITY_BULLETS,
  PLATFORM_CAPABILITY_CATEGORIES,
  COMMITTEE_MANAGEMENT_TOOLS,
} from "../data/smartNivasWebsiteContent";

const ROLE_CARD_STYLES = {
  blue: {
    container: "bg-gradient-to-br from-[#F3F8FF] to-[#E2EEFF] border-blue-100",
    iconBox: "bg-blue-100 text-primary",
    link: "text-primary hover:text-primary-hover",
  },
  emerald: {
    container:
      "bg-gradient-to-br from-[#F1FCF6] to-[#DCFCE7]/80 border-emerald-100",
    iconBox: "bg-emerald-100 text-emerald-600",
    link: "text-emerald-700 hover:text-emerald-800",
  },
  indigo: {
    container:
      "bg-gradient-to-br from-[#F5F4FF] to-[#E8E5FF]/85 border-indigo-100",
    iconBox: "bg-indigo-100 text-indigo-600",
    link: "text-indigo-700 hover:text-indigo-800",
  },
};

const ROLE_ICON_MAP = {
  "society-admin": Users,
  "security-guard": ShieldCheck,
  "resident-member": UserRound,
};

const TOOL_ICON_MAP = {
  "wings-flats-csv": Building2,
  "committee-rbac": Crown,
  "maintenance-billing": IndianRupee,
  "expenses-amc": Receipt,
  "financial-reports": FileSpreadsheet,
  "society-ads": BadgeIndianRupee,
  "visitor-approval": BellRing,
  "member-payments": CreditCard,
  "helpdesk-tickets": LifeBuoy,
  "amenities-vehicles": Car,
  "notices-polls-vault": Vote,
  "member-sos-staff": PhoneCall,
  "guard-walkin-qr": QrCode,
  "guard-geofence-inside": MapPin,
  "guard-staff-multilang": UserCheck,
};

const TOOL_ICON_TONE_CLASS = {
  indigo: "bg-indigo-50 text-indigo-600 border-indigo-100",
  emerald: "bg-emerald-50 text-emerald-600 border-emerald-100",
  amber: "bg-amber-50 text-amber-600 border-amber-100",
  blue: "bg-blue-50 text-blue-600 border-blue-100",
  violet: "bg-violet-50 text-violet-600 border-violet-100",
  green: "bg-green-50 text-green-600 border-green-100",
};

function RoleDevicePreview({ deviceVariant }) {
  if (deviceVariant === "laptop") {
    return (
      <div className="w-[136px] flex-shrink-0">
        <div className="rounded-t-lg border-2 border-slate-800 bg-[#F7F9FB] overflow-hidden shadow-floating h-[106px] flex flex-col">
          <div className="bg-slate-900 px-2 py-1 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-0.5">
              <span className="w-1 h-1 rounded-full bg-rose-400" />
              <span className="w-1 h-1 rounded-full bg-amber-400" />
              <span className="w-1 h-1 rounded-full bg-emerald-400" />
            </div>
            <span className="text-[7px] font-mono text-slate-300">
              Admin ERP
            </span>
          </div>
          <div className="p-1.5 space-y-1 flex-1 flex flex-col justify-between">
            <div className="rounded bg-white border border-slate-200 px-1.5 py-0.5 flex items-center justify-between">
              <span className="text-[7px] font-bold text-ink-primary truncate">
                Shilp Serenity
              </span>
              <span className="text-[6px] font-semibold text-blue-700 bg-blue-50 px-1 rounded">
                66
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <div className="rounded bg-white border border-slate-200 py-1 text-center">
                <div className="text-[5px] text-ink-muted">Flats</div>
                <div className="text-[8px] font-bold text-ink-primary">66</div>
              </div>
              <div className="rounded bg-white border border-slate-200 py-1 text-center">
                <div className="text-[5px] text-ink-muted">Paid</div>
                <div className="text-[8px] font-bold text-emerald-700">93%</div>
              </div>
              <div className="rounded bg-white border border-slate-200 py-1 text-center">
                <div className="text-[5px] text-ink-muted">Inside</div>
                <div className="text-[8px] font-bold text-primary">14</div>
              </div>
            </div>
            <div className="rounded bg-white border border-slate-200 px-1.5 py-0.5 flex items-center justify-between text-[6px]">
              <span className="font-medium text-ink-secondary">
                Visitor Log
              </span>
              <span className="text-emerald-600 font-semibold">Live</span>
            </div>
          </div>
        </div>
        <div className="h-1.5 bg-slate-300 rounded-b-md mx-auto w-[108%] -ml-[4%]" />
      </div>
    );
  }

  if (deviceVariant === "phone-guard") {
    return (
      <div className="w-[104px] flex-shrink-0">
        <div className="rounded-xl border-2 border-slate-800 bg-[#F7F9FB] overflow-hidden shadow-floating h-[112px] flex flex-col">
          <div className="bg-slate-900 px-2 py-1 text-white flex-shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-[7px] font-bold text-emerald-400">
                Main Gate
              </span>
              <span className="text-[5px] bg-blue-600 px-1 rounded font-bold">
                EN|HI|GU
              </span>
            </div>
          </div>
          <div className="p-1.5 space-y-1 flex-1 flex flex-col justify-between">
            <div className="rounded bg-emerald-50 border border-emerald-200 px-1 py-0.5 text-[6px] font-semibold text-emerald-700 text-center">
              GPS Verified
            </div>
            <div className="grid grid-cols-3 gap-0.5 bg-slate-200/70 p-0.5 rounded text-[5px] font-bold text-center">
              <span className="bg-white text-primary rounded py-0.5">Walk</span>
              <span className="text-ink-muted py-0.5">PIN</span>
              <span className="text-ink-muted py-0.5">In(14)</span>
            </div>
            <div className="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[6px] flex items-center justify-between">
              <span className="text-ink-muted">Flat</span>
              <span className="font-bold text-ink-primary">A-402</span>
            </div>
            <div className="rounded bg-primary text-white text-[6px] font-semibold text-center py-0.5">
              Verify QR
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-[104px] flex-shrink-0">
      <div className="rounded-2xl border-2 border-slate-800 bg-[#F7F9FB] overflow-hidden shadow-floating h-[112px] flex flex-col">
        <div className="bg-white px-2 py-1 border-b border-slate-200 flex items-center justify-between flex-shrink-0">
          <span className="text-[7px] font-bold text-ink-primary leading-none">
            Wing A • 402
          </span>
          <span className="px-1 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-600 text-[5px] font-bold">
            SOS
          </span>
        </div>
        <div className="p-1.5 space-y-1 flex-1 flex flex-col justify-between">
          <div className="rounded bg-white border border-blue-100 px-1.5 py-0.5 flex items-center justify-between">
            <span className="text-[7px] font-bold text-ink-primary">₹3,500</span>
            <span className="px-1 py-0.5 rounded bg-primary text-white text-[5px] font-semibold">
              Pay
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            <div className="h-4 rounded bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[5px] font-bold text-blue-700">
              Bills
            </div>
            <div className="h-4 rounded bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center text-[5px] font-bold text-red-700">
              Help
            </div>
            <div className="h-4 rounded bg-[#F3E8FF] border border-[#E9D5FF] flex items-center justify-center text-[5px] font-bold text-violet-700">
              Club
            </div>
            <div className="h-4 rounded bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center text-[5px] font-bold text-emerald-700">
              Staff
            </div>
            <div className="h-4 rounded bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center text-[5px] font-bold text-amber-700">
              News
            </div>
            <div className="h-4 rounded bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center text-[5px] font-bold text-sky-700">
              Cars
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SmartNivasRoleAndSecuritySections() {
  const [selectedCapabilityCategory, setSelectedCapabilityCategory] =
    useState("ALL");

  const visibleCapabilityCards =
    selectedCapabilityCategory === "ALL"
      ? COMMITTEE_MANAGEMENT_TOOLS
      : COMMITTEE_MANAGEMENT_TOOLS.filter(
          (toolItem) => toolItem.categoryKey === selectedCapabilityCategory
        );

  return (
    <>
      {/* Section 2: Built for Every Role in Your Society */}
      <section id="roles" data-testid="roles-section" className="bg-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-2.5">
            <span className="inline-block px-3.5 py-1 rounded-full bg-primary-tint border border-blue-100 text-primary text-xs font-semibold">
              For Every Role
            </span>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-ink-primary tracking-tight">
              Built for Every Role in Your Society
            </h2>
            <p className="text-ink-secondary text-sm sm:text-base">
              From residents to security staff, Smart Nivas empowers everyone
              with the right tools.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {ROLE_ECOSYSTEM_CARDS.map((roleItem) => {
              const cardTheme = ROLE_CARD_STYLES[roleItem.accentTone];
              const RoleIcon = ROLE_ICON_MAP[roleItem.roleKey];
              return (
                <div
                  key={roleItem.roleKey}
                  data-testid={`role-card-${roleItem.roleKey}`}
                  className={`rounded-2xl border p-6 shadow-card hover:shadow-floating transition-all overflow-hidden flex flex-col justify-between h-full ${cardTheme.container}`}
                >
                  {/* Top Header Row: Uniform Icon + Single-Line Title */}
                  <div className="flex items-center gap-3 mb-4">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${cardTheme.iconBox}`}
                    >
                      <RoleIcon className="w-5 h-5" />
                    </div>
                    <h3 className="font-heading text-lg font-bold text-ink-primary leading-snug">
                      {roleItem.title}
                    </h3>
                  </div>

                  {/* Middle Row: Description + Uniform Device Snapshot */}
                  <div className="flex items-end justify-between gap-3 flex-1">
                    <p className="text-xs sm:text-[13px] text-ink-secondary leading-relaxed flex-1 self-start">
                      {roleItem.description}
                    </p>
                    <RoleDevicePreview deviceVariant={roleItem.deviceVariant} />
                  </div>

                  {/* Bottom Action Row */}
                  <div className="pt-4 mt-4 border-t border-black/5">
                    <a
                      href={roleItem.learnMoreHref}
                      data-testid={`role-learn-more-${roleItem.roleKey}`}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${cardTheme.link}`}
                    >
                      <span>Learn More</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 3: End-to-End Gate Security in Real Time */}
      <section id="security" data-testid="security-section" className="bg-white py-6 lg:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-blue-100 bg-gradient-to-r from-[#EFF6FF] via-[#F4F8FF] to-[#E6F0FF] shadow-card overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-5 p-8 sm:p-10 lg:p-12 space-y-5">
              <span className="inline-block px-3.5 py-1 rounded-full bg-white border border-blue-100 text-primary text-xs font-semibold shadow-sm">
                Advanced Security
              </span>

              <h2 className="font-heading text-3xl sm:text-[34px] font-bold text-ink-primary tracking-tight leading-tight">
                End-to-End Gate Security in Real Time
              </h2>

              <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                Every gate entry syncs between the Security Guard Gate App and
                Society Admin Visitor Register—with GPS geofencing, photo logs,
                and instant resident approval.
              </p>

              <ul className="space-y-2.5 pt-1">
                {GATE_SECURITY_BULLETS.map((bulletText) => (
                  <li
                    key={bulletText}
                    className="flex items-center gap-2.5 text-sm font-medium text-ink-primary"
                  >
                    <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />
                    <span>{bulletText}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Link
                  to="/guard/login"
                  data-testid="security-explore-btn"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0B235A] hover:bg-[#0F3580] text-white text-sm font-semibold shadow-card transition-colors"
                >
                  <span>Explore Security</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Right Gate Photo + Floating Access Granted Card */}
            <div className="lg:col-span-7 relative h-[280px] sm:h-[360px] lg:h-[400px]">
              <img
                src="/gate-security-entrance.jpg"
                alt="Real-time residential society gate security monitoring"
                className="w-full h-full object-cover object-center lg:[clip-path:polygon(10%_0,100%_0,100%_100%,0%_100%)]"
              />

              {/* Floating Access Granted Notification Card */}
              <div className="absolute top-6 right-6 bg-white/95 backdrop-blur-md rounded-2xl border border-white shadow-floating px-4 py-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-500 text-white flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-heading font-bold text-xs sm:text-sm text-ink-primary">
                    Gate Access Granted
                  </div>
                  <div className="text-[11px] font-medium text-ink-muted">
                    Main Gate • Wing A-402 • QR Pass Verified
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Complete Platform Capabilities (Web Portal, Member App & Guard App) */}
      <section id="management-tools" data-testid="capabilities-section" className="bg-surface-base py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-8 space-y-2.5">
            <span className="inline-block px-3.5 py-1 rounded-full bg-white border border-blue-100 text-primary text-xs font-semibold shadow-sm">
              Complete Platform Capabilities
            </span>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-ink-primary tracking-tight">
              Everything Your Committee, Residents &amp; Guards Need
            </h2>
            <p className="text-ink-secondary text-sm sm:text-base">
              Every module across the Society Admin Web Portal, Resident Member
              Mobile App, and Security Guard Gate App.
            </p>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-10">
            {PLATFORM_CAPABILITY_CATEGORIES.map((categoryItem) => {
              const isSelected =
                selectedCapabilityCategory === categoryItem.categoryKey;
              return (
                <button
                  key={categoryItem.categoryKey}
                  type="button"
                  data-testid={`capability-filter-${categoryItem.categoryKey}`}
                  onClick={() =>
                    setSelectedCapabilityCategory(categoryItem.categoryKey)
                  }
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border transition-all ${
                    isSelected
                      ? "bg-primary text-white border-primary shadow-card"
                      : "bg-white text-ink-secondary border-border-subtle hover:border-border-strong hover:text-primary"
                  }`}
                >
                  {categoryItem.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleCapabilityCards.map((toolItem) => {
              const ToolIcon = TOOL_ICON_MAP[toolItem.toolKey];
              const iconToneClass = TOOL_ICON_TONE_CLASS[toolItem.iconTone];
              return (
                <div
                  key={toolItem.toolKey}
                  data-testid={`capability-card-${toolItem.toolKey}`}
                  className="bg-white rounded-2xl border border-border-subtle p-5 shadow-card hover:shadow-floating hover:border-border-strong transition-all flex items-start gap-4"
                >
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center flex-shrink-0 ${iconToneClass}`}
                  >
                    <ToolIcon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                      <h3 className="font-heading text-base font-bold text-ink-primary leading-snug">
                        {toolItem.title}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full bg-surface-base border border-border-subtle text-[10px] font-semibold text-ink-muted flex-shrink-0">
                        {toolItem.moduleBadge}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed">
                      {toolItem.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
