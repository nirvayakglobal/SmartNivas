import React from "react";
import {
  PlayCircle,
  ArrowRight,
  ShieldCheck,
  Building2,
  CheckCircle2,
  BellRing,
  KeyRound,
} from "lucide-react";
import { HERO_METRICS } from "../data/smartNivasWebsiteContent";

export function SmartNivasHeroShowcase() {
  return (
    <section className="relative overflow-hidden bg-surface-canvas border-b border-border-subtle">
      <div className="absolute inset-0 bg-grid-pattern-light opacity-70 pointer-events-none" />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left Column: Value Proposition, CTAs & Metrics */}
          <div className="lg:col-span-7 space-y-7">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold tracking-wide">
              <span className="w-2 h-2 rounded-full bg-blue-600" />
              Residential Society Operations &amp; Gate Security
            </div>

            <h1 className="font-heading text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-ink-primary leading-[1.1]">
              Smart governance.
              <br />
              <span className="text-slate-600">Effortless gate security.</span>
            </h1>

            <p className="text-lg text-ink-secondary leading-relaxed max-w-2xl">
              Smart Nivas connects your{" "}
              <strong className="font-semibold text-ink-primary">
                Society Admin Portal
              </strong>
              ,{" "}
              <strong className="font-semibold text-ink-primary">
                Resident Member Mobile App
              </strong>
              , and{" "}
              <strong className="font-semibold text-ink-primary">
                Security Guard Gate App
              </strong>{" "}
              into one reliable platform—bringing real-time visitor approvals,
              transparent billing, and daily society operations together.
            </p>

            {/* Dual CTA Row */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <a
                href="#demo-video"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm shadow-floating transition-all active:scale-[0.98]"
              >
                <PlayCircle className="w-4 h-4" />
                Watch Product Demo
              </a>
              <a
                href="#overview"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-md bg-surface-canvas border border-border-strong hover:bg-surface-muted text-ink-primary font-semibold text-sm transition-colors"
              >
                Explore 3 Apps &amp; Portal
                <ArrowRight className="w-4 h-4 text-ink-muted" />
              </a>
            </div>

            {/* Divider + 3-Column Metrics Strip */}
            <div className="pt-6 border-t border-border-subtle grid grid-cols-3 gap-6 max-w-lg">
              {HERO_METRICS.map((metricItem) => (
                <div key={metricItem.metricLabel}>
                  <div className="font-heading text-xl sm:text-2xl lg:text-[26px] font-bold text-ink-primary whitespace-nowrap">
                    {metricItem.metricValue}
                  </div>
                  <div className="text-xs sm:text-sm text-ink-muted mt-1 font-medium">
                    {metricItem.metricLabel}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Framed Mobile Mockup + Floating Callout Cards */}
          <div className="lg:col-span-5 relative flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[330px]">
              {/* Top-Right Floating Callout */}
              <div className="hidden lg:flex items-center gap-3 absolute -top-5 -right-8 z-20 bg-surface-canvas border border-border-subtle rounded-lg px-3.5 py-2.5 shadow-floating">
                <div className="w-8 h-8 rounded-md bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center">
                  <BellRing className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-ink-primary">
                    1-Tap Gate Approval
                  </div>
                  <div className="text-[11px] text-ink-muted">
                    Instant Resident Alert
                  </div>
                </div>
              </div>

              {/* Phone Frame */}
              <div className="rounded-[2.2rem] bg-ink-primary p-2.5 shadow-modal border border-border-strong">
                <div className="rounded-[1.75rem] bg-surface-base overflow-hidden border border-border-subtle">
                  {/* Status Bar */}
                  <div className="bg-white border-b border-border-subtle px-5 pt-4 pb-4 text-ink-primary">
                    <div className="flex items-center justify-between text-[11px] mb-2.5">
                      <span className="font-mono font-semibold text-ink-muted">FLAT A-402</span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 font-semibold">
                        Member App
                      </span>
                    </div>
                    <div className="font-heading font-bold text-lg leading-snug text-ink-primary">
                      Shilp Serenity Society
                    </div>
                    <div className="text-xs text-ink-muted mt-0.5">
                      Welcome back, Mehta Family
                    </div>
                  </div>

                  {/* Incoming Gate Approval Card */}
                  <div className="p-4 space-y-3.5">
                    <div className="bg-surface-canvas rounded-lg border border-border-subtle p-3.5 shadow-card">
                      <div className="flex items-center justify-between mb-2">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                          Main Gate Arrival
                        </span>
                        <span className="font-mono text-[11px] text-ink-muted">
                          Just now
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-slate-100 border border-border-subtle flex items-center justify-center font-heading font-bold text-slate-700">
                          RP
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-ink-primary">
                            Ramesh Patel
                          </div>
                          <div className="text-xs text-ink-muted">
                            DELIVERY • Zomato • GJ01AB1234
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 mt-3.5">
                        <div className="py-2 rounded-md bg-slate-900 text-white text-xs font-semibold text-center flex items-center justify-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve
                        </div>
                        <div className="py-2 rounded-md bg-surface-muted text-ink-secondary text-xs font-semibold text-center">
                          Leave at Gate
                        </div>
                      </div>
                    </div>

                    {/* Quick Resident Shortcuts */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="bg-surface-canvas rounded-lg border border-border-subtle p-3">
                        <KeyRound className="w-4 h-4 text-blue-700 mb-1.5" />
                        <div className="text-xs font-semibold text-ink-primary">
                          Guest Passcode
                        </div>
                        <div className="font-mono text-[11px] text-ink-muted mt-0.5">
                          PIN: 482915
                        </div>
                      </div>
                      <div className="bg-surface-canvas rounded-lg border border-border-subtle p-3">
                        <ShieldCheck className="w-4 h-4 text-blue-700 mb-1.5" />
                        <div className="text-xs font-semibold text-ink-primary">
                          Dues Status
                        </div>
                        <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                          All Paid
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom-Left Floating Callout */}
              <div className="hidden lg:flex items-center gap-3 absolute -bottom-5 -left-8 z-20 bg-surface-canvas border border-border-subtle rounded-lg px-3.5 py-2.5 shadow-floating">
                <div className="w-8 h-8 rounded-md bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-ink-primary">
                    Society Admin Portal
                  </div>
                  <div className="text-[11px] text-ink-muted">
                    Billing, Flats &amp; Logs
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
