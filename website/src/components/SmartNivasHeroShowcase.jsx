import React from "react";
import {
  PlayCircle,
  ArrowRight,
  Building2,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  KeyRound,
  QrCode,
  MapPin,
} from "lucide-react";
import { HERO_METRICS } from "../data/smartNivasWebsiteContent";

export function SmartNivasHeroShowcase() {
  return (
    <section className="relative overflow-hidden bg-[#FBFBF9] border-b border-[#E2E8F0]">
      <div className="absolute inset-0 bg-grid-pattern-light opacity-80 pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-16 lg:pt-20 lg:pb-24">
        {/* Centered Editorial Hero Copy */}
        <div className="text-center max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold tracking-wide">
            <span className="w-2 h-2 rounded-full bg-blue-600" />
            Residential Society Operations &amp; Gate Security
          </div>

          <h1 className="font-heading text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-tight text-[#0F172A] leading-[1.08]">
            Smart governance.
            <br />
            <span className="text-slate-500">Effortless gate security.</span>
          </h1>

          <p className="text-base sm:text-lg text-[#475569] leading-relaxed max-w-2xl mx-auto">
            Smart Nivas connects your{" "}
            <strong className="font-semibold text-[#0F172A]">
              Society Admin Portal
            </strong>
            ,{" "}
            <strong className="font-semibold text-[#0F172A]">
              Resident Member Mobile App
            </strong>
            , and{" "}
            <strong className="font-semibold text-[#0F172A]">
              Security Guard Gate App
            </strong>{" "}
            into one calm, reliable platform.
          </p>

          {/* Dual CTA Row */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
            <a
              href="#demo-video"
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white font-semibold text-sm shadow-floating transition-all active:scale-[0.98]"
            >
              <PlayCircle className="w-4 h-4" />
              Watch Product Demo
            </a>
            <a
              href="#overview"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white border border-[#CBD5E1] hover:bg-slate-50 text-[#0F172A] font-semibold text-sm transition-colors"
            >
              Explore 3 Apps &amp; Portal
              <ArrowRight className="w-4 h-4 text-slate-500" />
            </a>
          </div>

          {/* Metrics Strip */}
          <div className="pt-6 flex flex-wrap items-center justify-center gap-8 sm:gap-12 border-t border-[#E2E8F0] max-w-xl mx-auto">
            {HERO_METRICS.map((metricItem) => (
              <div key={metricItem.metricLabel} className="text-center">
                <div className="font-heading text-xl sm:text-2xl font-bold text-[#0F172A] whitespace-nowrap">
                  {metricItem.metricValue}
                </div>
                <div className="text-xs text-[#64748B] mt-0.5 font-medium">
                  {metricItem.metricLabel}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3 Connected Side-by-Side Device Showcase Cards */}
        <div className="mt-14 relative">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {/* Card 1: Society Admin Portal (Desktop Screen) */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-card hover:shadow-floating transition-all flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-semibold">
                    <Building2 className="w-3.5 h-3.5" />
                    Society Admin Portal
                  </span>
                  <span className="font-mono text-[11px] text-[#64748B]">
                    Web ERP
                  </span>
                </div>

                {/* Mini Desktop Browser Frame */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F7F9FB] overflow-hidden">
                  <div className="bg-white px-3 py-2 border-b border-[#E2E8F0] flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-slate-300" />
                      <span className="w-2 h-2 rounded-full bg-slate-300" />
                      <span className="w-2 h-2 rounded-full bg-slate-300" />
                    </div>
                    <span className="font-mono text-[10px] text-[#64748B]">
                      Dashboard
                    </span>
                  </div>
                  <div className="p-3.5 space-y-2.5">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="bg-white rounded-md border border-[#E2E8F0] p-2">
                        <div className="text-[10px] text-[#64748B]">Flats</div>
                        <div className="font-heading font-bold text-sm text-[#0F172A]">
                          66
                        </div>
                      </div>
                      <div className="bg-white rounded-md border border-[#E2E8F0] p-2">
                        <div className="text-[10px] text-[#64748B]">Inside</div>
                        <div className="font-heading font-bold text-sm text-[#0F172A]">
                          14
                        </div>
                      </div>
                      <div className="bg-white rounded-md border border-[#E2E8F0] p-2">
                        <div className="text-[10px] text-[#64748B]">Paid</div>
                        <div className="font-heading font-bold text-sm text-emerald-700">
                          93%
                        </div>
                      </div>
                    </div>
                    <div className="bg-white rounded-md border border-[#E2E8F0] px-2.5 py-2 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[#0F172A]">
                        Wing A • Flat A-402
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-[10px]">
                        Verified
                      </span>
                    </div>
                    <div className="bg-white rounded-md border border-[#E2E8F0] px-2.5 py-2 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[#0F172A]">
                        Dec Maintenance Ledger
                      </span>
                      <span className="font-mono text-[#64748B] text-[10px]">
                        ₹2,46,000
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#E2E8F0] text-xs text-[#475569]">
                Wings &amp; flats setup, CSV resident import, billing, expenses
                &amp; live visitor registers.
              </div>
            </div>

            {/* Card 2: Resident Member Mobile App */}
            <div className="bg-white rounded-2xl border border-[#CBD5E1] p-5 shadow-floating flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-semibold">
                    <Smartphone className="w-3.5 h-3.5" />
                    Resident Member App
                  </span>
                  <span className="font-mono text-[11px] text-[#64748B]">
                    Android &amp; iOS
                  </span>
                </div>

                {/* Mini Phone Frame */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F7F9FB] p-3.5 space-y-2.5">
                  <div className="bg-white rounded-lg border border-[#E2E8F0] p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-semibold">
                        Main Gate Arrival
                      </span>
                      <span className="font-mono text-[10px] text-[#64748B]">
                        FLAT A-402
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-slate-100 border border-[#E2E8F0] flex items-center justify-center font-heading font-bold text-xs text-[#0F172A]">
                        RP
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-[#0F172A]">
                          Ramesh Patel
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          DELIVERY • Zomato
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="py-1.5 rounded-md bg-[#0F172A] text-white text-[11px] font-semibold text-center flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Approve
                      </div>
                      <div className="py-1.5 rounded-md bg-slate-100 text-[#334155] text-[11px] font-semibold text-center">
                        Leave at Gate
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-lg border border-[#E2E8F0] px-3 py-2 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#0F172A] flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-blue-700" />
                      Guest Passcode
                    </span>
                    <span className="font-mono text-xs font-semibold text-blue-700">
                      482915
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#E2E8F0] text-xs text-[#475569]">
                1-tap gate approvals, 6-digit guest PINs, maintenance dues,
                notices, polls &amp; helpdesk.
              </div>
            </div>

            {/* Card 3: Security Guard Gate App */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-card hover:shadow-floating transition-all flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Security Guard Gate App
                  </span>
                  <span className="font-mono text-[11px] text-[#64748B]">
                    Gate App
                  </span>
                </div>

                {/* Mini Guard Screen */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F7F9FB] p-3.5 space-y-2.5">
                  <div className="bg-white rounded-lg border border-[#E2E8F0] px-3 py-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#0F172A] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                      Main Gate • Perimeter OK
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                      GPS
                    </span>
                  </div>

                  <div className="bg-white rounded-lg border border-[#E2E8F0] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0F172A]">
                        Walk-In &amp; QR Check-In
                      </span>
                      <QrCode className="w-4 h-4 text-blue-700" />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="rounded bg-[#F7F9FB] border border-[#E2E8F0] px-2.5 py-1.5">
                        <div className="text-[#64748B] text-[10px]">Inside</div>
                        <div className="font-semibold text-[#0F172A]">
                          14 Visitors
                        </div>
                      </div>
                      <div className="rounded bg-[#F7F9FB] border border-[#E2E8F0] px-2.5 py-1.5">
                        <div className="text-[#64748B] text-[10px]">Staff</div>
                        <div className="font-semibold text-[#0F172A]">
                          8 Checked In
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#E2E8F0] text-xs text-[#475569]">
                Visitor photo capture, QR &amp; PIN scan, daily staff attendance
                &amp; GPS geofencing.
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
