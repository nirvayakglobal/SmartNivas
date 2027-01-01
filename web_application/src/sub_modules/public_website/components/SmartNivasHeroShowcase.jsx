import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Play,
  ShieldCheck,
  Radio,
  Users,
  Building2,
  CheckCircle2,
  QrCode,
  MapPin,
  Layers,
  TrendingUp,
  Receipt,
  Clock,
  AlertCircle,
  CreditCard,
  Wrench,
  Calendar,
  Megaphone,
  Car,
} from "lucide-react";
import { HERO_TRUST_HIGHLIGHTS } from "../data/smartNivasWebsiteContent";

const HIGHLIGHT_ICON_MAP = {
  "secure-access": ShieldCheck,
  "real-time": Radio,
  community: Users,
};

export function SmartNivasHeroShowcase({ onOpenDemoModal }) {
  return (
    <section
      data-testid="hero-section"
      className="relative overflow-hidden bg-gradient-to-br from-[#F7FAFF] via-[#EDF4FF] to-[#D8E8FF] border-b border-border-subtle"
    >
      {/* Subtle Decorative Concentric Arcs */}
      <div className="pointer-events-none absolute -top-28 right-[-80px] w-[720px] h-[720px] rounded-full border border-blue-300/35" />
      <div className="pointer-events-none absolute -top-10 right-12 w-[540px] h-[540px] rounded-full border border-blue-300/30" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
          {/* Left Column: Hero Copy, CTAs & Trust Strip */}
          <div className="lg:col-span-6 space-y-6">
            <h1
              data-testid="hero-heading"
              className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-ink-primary leading-[1.16]"
            >
              Run Your Society Smarter.
              <br />
              <span className="text-primary">From Gate to Accounts.</span>
            </h1>

            <p className="text-base sm:text-[17px] text-ink-secondary leading-relaxed max-w-lg">
              Instant visitor approvals, transparent accounting, and effortless
              community management.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                to="/Society/Admin/login"
                data-testid="hero-access-platform-btn"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white font-semibold text-sm shadow-floating transition-all active:scale-[0.98]"
              >
                <span>Access Platform</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <button
                type="button"
                data-testid="hero-watch-demo-btn"
                onClick={onOpenDemoModal}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-white/95 hover:bg-white border border-border-subtle text-ink-primary font-semibold text-sm shadow-card transition-all"
              >
                <span className="w-5 h-5 rounded-full bg-ink-primary text-white flex items-center justify-center">
                  <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                </span>
                <span>Watch Demo</span>
              </button>
            </div>

            {/* Bottom Trust Highlights Strip */}
            <div className="pt-6 border-t border-blue-200/70 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-xl">
              {HERO_TRUST_HIGHLIGHTS.map((highlightItem) => {
                const HighlightIcon =
                  HIGHLIGHT_ICON_MAP[highlightItem.highlightKey];
                return (
                  <div
                    key={highlightItem.highlightKey}
                    data-testid={`hero-trust-highlight-${highlightItem.highlightKey}`}
                    className="flex items-center gap-2.5"
                  >
                    <div className="w-9 h-9 rounded-xl bg-white/95 border border-blue-100 text-primary flex items-center justify-center shadow-card flex-shrink-0">
                      <HighlightIcon className="w-4 h-4" />
                    </div>
                    <div className="leading-tight">
                      <div className="font-heading font-bold text-sm text-ink-primary">
                        {highlightItem.title}
                      </div>
                      <div className="text-[11px] font-medium text-ink-muted">
                        {highlightItem.subtitle}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Animated Laptop (Society Admin) + Both Mobile Apps */}
          <div className="lg:col-span-6 relative pt-4 pb-10 sm:py-6">
            {/* Soft Ambient Glow Behind Devices */}
            <div className="pointer-events-none absolute inset-6 rounded-full bg-blue-400/20 blur-3xl" />

            {/* Center/Back: Laptop Frame — Society Admin Dashboard */}
            <div className="relative mx-auto max-w-[490px] sm:mr-6">
              <div className="rounded-t-2xl border-[3px] border-slate-800 bg-white shadow-modal overflow-hidden">
                {/* Laptop Browser Chrome */}
                <div className="bg-slate-900 px-3.5 py-2 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  </div>
                  <div className="px-3 py-0.5 rounded-full bg-slate-800 text-[10px] font-mono text-slate-300">
                    Society Admin Portal
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Live
                  </span>
                </div>

                {/* Real Society Admin Dashboard Content */}
                <div className="p-3.5 bg-[#F7F9FB] space-y-2.5">
                  {/* Society Header Card */}
                  <div className="rounded-xl bg-white border border-[#E2E8F0] px-3 py-2 flex items-center justify-between shadow-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-heading font-bold text-xs text-[#0F172A] truncate">
                            Shilp Serenity
                          </span>
                          <span className="px-1.5 py-0.5 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-[9px] font-bold">
                            66 Units
                          </span>
                        </div>
                        <div className="text-[9px] text-[#64748B] truncate">
                          Ahmedabad • Maintenance, payables, occupancy &amp; gate logs
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Real 3x2 KPI Summary Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div className="rounded-xl bg-white border border-[#E2E8F0] p-2 shadow-sm flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
                        <Layers className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-semibold text-[#64748B]">
                          Apartments
                        </div>
                        <div className="font-heading font-extrabold text-sm text-[#0F172A] leading-tight">
                          66
                        </div>
                        <div className="text-[8px] font-medium text-emerald-600 truncate">
                          95% Occupied
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white border border-[#E2E8F0] p-2 shadow-sm flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
                        <Users className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-semibold text-[#64748B]">
                          Residents
                        </div>
                        <div className="font-heading font-extrabold text-sm text-[#0F172A] leading-tight">
                          142
                        </div>
                        <div className="text-[8px] text-[#64748B] truncate">
                          Active Members
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white border border-[#E2E8F0] p-2 shadow-sm flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center flex-shrink-0">
                        <TrendingUp className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-semibold text-[#64748B]">
                          Collections
                        </div>
                        <div className="font-heading font-extrabold text-xs text-emerald-700 leading-tight truncate">
                          ₹2,46,000
                        </div>
                        <div className="text-[8px] font-medium text-teal-700 truncate">
                          93% • Due ₹18.4k
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white border border-[#E2E8F0] p-2 shadow-sm flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
                        <Receipt className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-semibold text-[#64748B]">
                          Society Spend
                        </div>
                        <div className="font-heading font-extrabold text-xs text-rose-700 leading-tight truncate">
                          ₹84,500
                        </div>
                        <div className="text-[8px] text-[#64748B] truncate">
                          12 bills recorded
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white border border-[#E2E8F0] p-2 shadow-sm flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center flex-shrink-0">
                        <Clock className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-semibold text-[#64748B]">
                          Live Visitors
                        </div>
                        <div className="font-heading font-extrabold text-sm text-[#0F172A] leading-tight">
                          14
                        </div>
                        <div className="text-[8px] font-medium text-indigo-600 truncate">
                          2 Gates Live
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white border border-amber-200 p-2 shadow-sm flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center flex-shrink-0">
                        <AlertCircle className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[9px] font-semibold text-[#64748B]">
                          Approvals
                        </div>
                        <div className="font-heading font-extrabold text-sm text-[#0F172A] leading-tight">
                          3
                        </div>
                        <div className="text-[8px] font-medium text-amber-700 truncate">
                          Pending Review
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              {/* Laptop Base */}
              <div className="h-3 bg-gradient-to-b from-slate-300 to-slate-400 rounded-b-xl mx-auto w-[106%] -ml-[3%] shadow-md" />
            </div>

            {/* Bottom-Left Floating Phone: iOS 18 (Resident Member App) */}
            <div className="hidden sm:block absolute -bottom-6 -left-3 w-[166px] rounded-[32px] bg-slate-900 p-[5px] ring-1 ring-slate-600/40 shadow-[0_24px_48px_-12px_rgba(15,23,42,0.4)] animate-float-gentle z-20">
              {/* Side Hardware Buttons */}
              <span className="absolute -left-[2px] top-16 w-[2px] h-5 bg-slate-700 rounded-l" />
              <span className="absolute -left-[2px] top-24 w-[2px] h-7 bg-slate-700 rounded-l" />
              <span className="absolute -right-[2px] top-20 w-[2px] h-9 bg-slate-700 rounded-r" />

              <div className="rounded-[27px] bg-[#F7F9FB] overflow-hidden flex flex-col min-h-[308px]">
                {/* iOS 18 Status Bar + Dynamic Island */}
                <div className="bg-white px-3 pt-2 pb-2 border-b border-border-subtle">
                  <div className="flex items-center justify-between text-[8px] font-semibold text-ink-primary mb-2">
                    <span>9:41</span>
                    <span className="w-12 h-3.5 rounded-full bg-black inline-flex items-center justify-end pr-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-800" />
                    </span>
                    <span>5G</span>
                  </div>
                  {/* Active Unit + SOS Strip */}
                  <div className="flex items-center justify-between gap-1">
                    <div>
                      <div className="text-[7px] font-bold uppercase text-ink-muted">
                        ACTIVE UNIT
                      </div>
                      <div className="font-heading font-bold text-[11px] text-ink-primary leading-tight">
                        Wing A • A-402
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-600 text-[8px] font-bold">
                      SOS
                    </span>
                  </div>
                </div>

                {/* Screen Body: Real Resident Dashboard */}
                <div className="p-2.5 space-y-2 flex-1">
                  {/* Maintenance Due Card */}
                  <div className="rounded-xl bg-white border border-blue-100 p-2 shadow-sm flex items-center justify-between">
                    <div>
                      <div className="text-[8px] text-ink-muted font-medium">
                        Maintenance Due
                      </div>
                      <div className="font-heading font-bold text-xs text-ink-primary">
                        ₹3,500
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-primary text-white text-[8px] font-semibold">
                      Pay Now
                    </span>
                  </div>

                  {/* Quick Actions 3x2 Grid */}
                  <div>
                    <div className="text-[7px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                      Quick Actions
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <div className="rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] p-1.5 flex flex-col items-center gap-0.5">
                        <CreditCard className="w-3 h-3 text-[#2563EB]" />
                        <span className="text-[7px] font-semibold text-ink-primary">
                          Bills
                        </span>
                      </div>
                      <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] p-1.5 flex flex-col items-center gap-0.5">
                        <Wrench className="w-3 h-3 text-[#DC2626]" />
                        <span className="text-[7px] font-semibold text-ink-primary">
                          Helpdesk
                        </span>
                      </div>
                      <div className="rounded-lg bg-[#F3E8FF] border border-[#E9D5FF] p-1.5 flex flex-col items-center gap-0.5">
                        <Calendar className="w-3 h-3 text-[#7C3AED]" />
                        <span className="text-[7px] font-semibold text-ink-primary">
                          Amenity
                        </span>
                      </div>
                      <div className="rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-1.5 flex flex-col items-center gap-0.5">
                        <Users className="w-3 h-3 text-[#059669]" />
                        <span className="text-[7px] font-semibold text-ink-primary">
                          Staff
                        </span>
                      </div>
                      <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] p-1.5 flex flex-col items-center gap-0.5">
                        <Megaphone className="w-3 h-3 text-[#D97706]" />
                        <span className="text-[7px] font-semibold text-ink-primary">
                          Notices
                        </span>
                      </div>
                      <div className="rounded-lg bg-[#E0F2FE] border border-[#BAE6FD] p-1.5 flex flex-col items-center gap-0.5">
                        <Car className="w-3 h-3 text-[#0284C7]" />
                        <span className="text-[7px] font-semibold text-ink-primary">
                          Vehicles
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Recent Gate Visit */}
                  <div className="rounded-xl bg-white border border-border-subtle px-2 py-1.5 flex items-center justify-between text-[8px]">
                    <div>
                      <div className="font-bold text-ink-primary">
                        Ramesh Patel
                      </div>
                      <div className="text-ink-muted">Delivery • Main Gate</div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                      Approved
                    </span>
                  </div>
                </div>

                {/* iOS Home Indicator */}
                <div className="pb-1.5 pt-1 flex justify-center bg-[#F7F9FB]">
                  <span className="w-12 h-1 rounded-full bg-slate-400/80" />
                </div>
              </div>
            </div>

            {/* Bottom-Right Floating Phone: Samsung Galaxy S24 Ultra (Guard Gate App) */}
            <div className="hidden sm:block absolute -bottom-4 -right-3 w-[166px] rounded-[11px] bg-[#2D3036] p-[4px] ring-1 ring-slate-500/40 shadow-[0_24px_48px_-12px_rgba(15,23,42,0.4)] animate-float-gentle-delayed z-20">
              {/* S24 Ultra Side Buttons */}
              <span className="absolute -right-[2px] top-16 w-[2px] h-7 bg-slate-500 rounded-r" />
              <span className="absolute -right-[2px] top-26 w-[2px] h-5 bg-slate-500 rounded-r" />

              <div className="rounded-[8px] bg-[#F7F9FB] overflow-hidden flex flex-col min-h-[308px]">
                {/* One UI Status Bar + Centered Punch-Hole Camera */}
                <div className="bg-slate-900 px-3 pt-1.5 pb-2 text-white">
                  <div className="flex items-center justify-between text-[8px] font-medium opacity-85 mb-1.5">
                    <span>9:41</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-black ring-1 ring-slate-700 inline-block" />
                    <span>5G 98%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[8px] font-semibold uppercase tracking-wide text-emerald-400">
                        Main Gate
                      </div>
                      <div className="font-heading font-bold text-[11px]">
                        Guard Gate App
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 text-[7px] font-bold">
                      <span className="px-1 py-0.5 rounded bg-blue-600">EN</span>
                      <span className="px-1 py-0.5 rounded bg-slate-700">HI</span>
                      <span className="px-1 py-0.5 rounded bg-slate-700">GU</span>
                    </div>
                  </div>
                </div>

                {/* Screen Body: Real Walk-In / Passcode / Inside Tabs */}
                <div className="p-2.5 space-y-2 flex-1">
                  {/* Geofence Pill */}
                  <div className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-1 flex items-center gap-1 text-[8px] font-semibold text-emerald-700">
                    <MapPin className="w-2.5 h-2.5 flex-shrink-0" />
                    <span>Inside Society Zone</span>
                  </div>

                  {/* Guard Mode Tabs */}
                  <div className="grid grid-cols-3 gap-1 bg-slate-200/70 p-0.5 rounded-md text-[7px] font-bold text-center">
                    <span className="py-1 rounded bg-white text-primary shadow-sm">
                      Walk-In
                    </span>
                    <span className="py-1 text-ink-muted">Passcode</span>
                    <span className="py-1 text-ink-muted">Inside (14)</span>
                  </div>

                  {/* Destination Flat + Category */}
                  <div className="rounded-lg bg-white border border-border-subtle p-2 space-y-1.5 shadow-sm">
                    <div className="flex items-center justify-between text-[8px]">
                      <span className="text-ink-muted font-medium">
                        Flat
                      </span>
                      <span className="font-bold text-ink-primary">
                        Wing A - 402
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[7px] font-semibold">
                      <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white">
                        GUEST
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-ink-secondary">
                        DELIVERY
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-ink-secondary">
                        CAB
                      </span>
                    </div>
                  </div>

                  {/* Primary Action */}
                  <div className="rounded-lg bg-primary text-white px-2 py-1.5 flex items-center justify-center gap-1 text-[9px] font-semibold shadow-sm">
                    <QrCode className="w-3 h-3" />
                    <span>Verify Pass / Entry</span>
                  </div>

                  <div className="rounded-lg bg-emerald-600 text-white px-2 py-1 flex items-center justify-center gap-1 text-[8px] font-semibold">
                    <CheckCircle2 className="w-2.5 h-2.5" />
                    <span>22 Staff Checked In</span>
                  </div>
                </div>

                {/* Android Gesture Bar */}
                <div className="pb-1.5 pt-1 flex justify-center bg-[#F7F9FB]">
                  <span className="w-10 h-1 rounded-full bg-slate-400/80" />
                </div>
              </div>
            </div>

            {/* Mobile-Only (<sm) Compact Dual App Preview Strip */}
            <div className="sm:hidden grid grid-cols-2 gap-3 mt-5">
              <div className="rounded-2xl bg-slate-900 p-1 shadow-floating">
                <div className="rounded-xl bg-[#F7F9FB] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold text-primary">
                      iOS 18 • Resident
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[8px] font-bold">
                      SOS
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-ink-primary">
                    Wing A • A-402
                  </div>
                  <div className="rounded-lg bg-white border border-blue-100 px-2 py-1 flex items-center justify-between text-[9px]">
                    <span className="font-bold">₹3,500</span>
                    <span className="text-primary font-semibold">Pay Now</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#2D3036] p-1 shadow-floating">
                <div className="rounded-lg bg-[#F7F9FB] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold text-emerald-700">
                      S24 Ultra • Guard
                    </span>
                    <span className="text-[8px] font-bold text-primary">
                      EN|HI|GU
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-ink-primary">
                    Main Gate
                  </div>
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 text-[9px] font-semibold text-emerald-700 text-center">
                    GPS Zone Verified
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
