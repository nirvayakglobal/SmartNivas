import React from "react";
import { Building2, Smartphone, ShieldCheck, Check } from "lucide-react";
import { SmartNivasNavigationHeader } from "./components/SmartNivasNavigationHeader";
import { SmartNivasHeroShowcase } from "./components/SmartNivasHeroShowcase";
import { SmartNivasDemoVideoSection } from "./components/SmartNivasDemoVideoSection";
import { SmartNivasWalkthroughSection } from "./components/SmartNivasWalkthroughSection";
import { SmartNivasFooterAndCta } from "./components/SmartNivasFooterAndCta";
import {
  ECOSYSTEM_PILLARS,
  CORE_CAPABILITY_CARDS,
} from "./data/smartNivasWebsiteContent";

const PILLAR_ICON_MAP = {
  "society-admin": Building2,
  "resident-member": Smartphone,
  "security-guard": ShieldCheck,
};

export function SmartNivasProductWebsite() {
  return (
    <div className="min-h-screen bg-surface-base text-ink-primary font-sans">
      <SmartNivasNavigationHeader />

      <main>
        <SmartNivasHeroShowcase />

        {/* Section 1: What is Smart Nivas? (3-Column Pillars) */}
        <section
          id="overview"
          className="bg-surface-base py-20 lg:py-24 border-b border-border-subtle"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-widest text-primary">
                What is Smart Nivas?
              </div>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-ink-primary tracking-tight">
                One unified ecosystem for every residential society
              </h2>
              <p className="text-ink-secondary text-base">
                Smart Nivas replaces paper gate registers, scattered WhatsApp
                notices, and manual spreadsheets with three purpose-built apps
                working together.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {ECOSYSTEM_PILLARS.map((pillarItem) => {
                const PillarIcon = PILLAR_ICON_MAP[pillarItem.pillarKey];
                return (
                  <div
                    key={pillarItem.pillarKey}
                    className="bg-surface-canvas rounded-lg border border-border-subtle p-7 shadow-card hover:shadow-floating hover:border-border-strong transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-5">
                        <div className="w-11 h-11 rounded-lg bg-primary-tint border border-border-focus/50 text-primary flex items-center justify-center">
                          <PillarIcon className="w-5 h-5" />
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-surface-muted text-ink-secondary text-xs font-semibold">
                          {pillarItem.badgeText}
                        </span>
                      </div>

                      <h3 className="font-heading text-xl font-bold text-ink-primary mb-2.5">
                        {pillarItem.title}
                      </h3>
                      <p className="text-sm text-ink-secondary leading-relaxed mb-5">
                        {pillarItem.description}
                      </p>
                    </div>

                    <ul className="space-y-2 pt-4 border-t border-border-subtle">
                      {pillarItem.highlights.map((highlightText) => (
                        <li
                          key={highlightText}
                          className="flex items-start gap-2 text-xs font-medium text-ink-secondary"
                        >
                          <Check className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                          <span>{highlightText}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 2: 3x2 Capabilities Grid */}
        <section
          id="capabilities"
          className="bg-surface-canvas py-20 lg:py-24 border-b border-border-subtle relative"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-widest text-primary">
                Inside Smart Nivas
              </div>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-ink-primary tracking-tight">
                Built for committees, loved by residents and guards
              </h2>
              <p className="text-ink-secondary text-base">
                Every module is designed around real housing society workflows—from
                gate entry to monthly accounting.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {CORE_CAPABILITY_CARDS.map((capabilityItem) => (
                <div
                  key={capabilityItem.title}
                  className="bg-surface-base rounded-lg border border-border-subtle p-6 hover:bg-surface-canvas hover:shadow-floating hover:border-border-strong transition-all"
                >
                  <span className="inline-block px-2.5 py-1 rounded-full bg-primary-tint border border-border-focus text-primary-hover text-xs font-semibold mb-4">
                    {capabilityItem.badgeLabel}
                  </span>
                  <h3 className="font-heading text-lg font-bold text-ink-primary mb-2">
                    {capabilityItem.title}
                  </h3>
                  <p className="text-sm text-ink-secondary leading-relaxed">
                    {capabilityItem.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3: Demo Video & Live Interactive Workflow */}
        <SmartNivasDemoVideoSection />

        {/* Section 4: Scrollytelling Platform Walkthrough */}
        <SmartNivasWalkthroughSection />
      </main>

      <SmartNivasFooterAndCta />
    </div>
  );
}
