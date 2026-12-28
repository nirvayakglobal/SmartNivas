import React from "react";
import { ArrowUp, PlayCircle, Smartphone, Globe, ShieldCheck } from "lucide-react";

export function SmartNivasFooterAndCta() {
  return (
    <>
      {/* Community & Multi-Platform Readiness Band */}
      <section className="bg-surface-base py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-xl bg-surface-canvas border border-border-subtle p-8 sm:p-10 shadow-card grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-widest text-blue-700">
                Ready for Every Resident &amp; Guard
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-ink-primary">
                Built for Indian housing societies, in 3 languages
              </h2>
              <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                With English, Gujarati, and Hindi support inside the mobile
                apps, every security guard and resident can use Smart Nivas
                comfortably from day one.
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-lg bg-surface-base border border-border-subtle p-4">
                <Globe className="w-5 h-5 text-blue-700 mb-2" />
                <div className="font-heading font-bold text-sm text-ink-primary">
                  Admin Web Portal
                </div>
                <div className="text-xs text-ink-muted mt-1">
                  Desktop ERP for managing committees
                </div>
              </div>
              <div className="rounded-lg bg-surface-base border border-border-subtle p-4">
                <Smartphone className="w-5 h-5 text-blue-700 mb-2" />
                <div className="font-heading font-bold text-sm text-ink-primary">
                  Member Mobile App
                </div>
                <div className="text-xs text-ink-muted mt-1">
                  Android &amp; iOS for flat residents
                </div>
              </div>
              <div className="rounded-lg bg-surface-base border border-border-subtle p-4">
                <ShieldCheck className="w-5 h-5 text-blue-700 mb-2" />
                <div className="font-heading font-bold text-sm text-ink-primary">
                  Guard Gate App
                </div>
                <div className="text-xs text-ink-muted mt-1">
                  Geofenced gate &amp; staff tracking
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final Conversion Banner */}
      <section className="bg-surface-base pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto rounded-2xl bg-ink-primary text-white p-10 sm:p-14 text-center shadow-modal space-y-6">
          <div className="w-14 h-14 mx-auto rounded-xl bg-white/10 border border-white/15 flex items-center justify-center">
            <img
              src="/smartnivas_icon.png"
              alt="Smart Nivas"
              className="w-9 h-9 object-contain"
            />
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight">
            Bring Smart Nivas to your residential society
          </h2>
          <p className="text-slate-300 text-base max-w-xl mx-auto">
            Transparent society accounting, instant visitor approvals, and
            verified gate security—all in one connected platform.
          </p>
          <div className="pt-2">
            <a
              href="#demo-video"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-semibold text-sm shadow-floating transition-all"
            >
              <PlayCircle className="w-4 h-4" />
              Watch Product Demo
            </a>
          </div>
        </div>
      </section>

      {/* Minimalist 3-Part Footer */}
      <footer className="bg-surface-canvas border-t border-border-subtle py-8 pb-20 lg:pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 lg:pr-16 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img
              src="/smartnivas_icon.png"
              alt="Smart Nivas"
              className="w-7 h-7 object-contain"
            />
            <div>
              <div className="font-heading font-bold text-sm text-ink-primary">
                SMART NIVAS
              </div>
              <div className="text-xs text-ink-muted">
                Secure • Transparent • Connected
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-ink-secondary">
            <a href="#overview" className="hover:text-primary">
              Overview
            </a>
            <a href="#capabilities" className="hover:text-primary">
              Capabilities
            </a>
            <a href="#demo-video" className="hover:text-primary">
              Demo Video
            </a>
            <a href="#walkthrough" className="hover:text-primary">
              Walkthrough
            </a>
            <a href="/privacy-policy.html" className="hover:text-primary">
              Privacy Policy
            </a>
          </div>

          <div className="text-xs text-ink-muted text-center lg:text-right">
            © 2026 Smart Nivas • Nirvayak Global. All rights reserved.
          </div>
        </div>
      </footer>

      {/* Fixed Back to Top Button */}
      <a
        href="#top"
        aria-label="Back to top"
        className="fixed bottom-6 right-6 z-40 w-10 h-10 rounded-full bg-surface-canvas border border-border-strong shadow-floating flex items-center justify-center text-ink-primary hover:text-primary hover:border-primary transition-colors"
      >
        <ArrowUp className="w-4 h-4" />
      </a>
    </>
  );
}
