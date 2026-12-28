import React, { useState, useEffect, useRef } from "react";
import { CheckCircle2, ShieldCheck, KeyRound, Bell } from "lucide-react";
import { WALKTHROUGH_STEPS } from "../data/smartNivasWebsiteContent";

const STATUS_BADGE_STYLE = {
  blue: "bg-primary-tint text-primary-hover",
  emerald: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
};

export function SmartNivasWalkthroughSection() {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const stepCardReferences = useRef([]);

  useEffect(() => {
    const observerInstance = new IntersectionObserver(
      (observedEntries) => {
        for (const entryItem of observedEntries) {
          if (entryItem.isIntersecting) {
            const matchedIndex = Number(
              entryItem.target.getAttribute("data-step-index")
            );
            if (!Number.isNaN(matchedIndex)) {
              setActiveStepIndex(matchedIndex);
            }
          }
        }
      },
      {
        rootMargin: "-35% 0px -45% 0px",
        threshold: 0.2,
      }
    );

    for (const cardElement of stepCardReferences.current) {
      if (cardElement) {
        observerInstance.observe(cardElement);
      }
    }

    return () => observerInstance.disconnect();
  }, []);

  const activeStep = WALKTHROUGH_STEPS[activeStepIndex];

  return (
    <section
      id="walkthrough"
      className="bg-surface-canvas py-20 lg:py-24 border-b border-border-subtle"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-widest text-blue-700">
            Platform Walkthrough
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-bold text-ink-primary tracking-tight">
            Scroll to explore Smart Nivas
          </h2>
          <p className="text-ink-secondary text-base">
            Every workflow stays in sync across the Society Admin Portal,
            Resident Member App, and Security Guard Gate App.
          </p>
        </div>

        {/* 2-Column Sticky Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Column: 6 Numbered Story Cards */}
          <div className="lg:col-span-6 space-y-5">
            {WALKTHROUGH_STEPS.map((stepItem, stepIndex) => {
              const isStepActive = stepIndex === activeStepIndex;
              return (
                <div
                  key={stepItem.stepNumber}
                  ref={(elementNode) => {
                    stepCardReferences.current[stepIndex] = elementNode;
                  }}
                  data-step-index={stepIndex}
                  onClick={() => setActiveStepIndex(stepIndex)}
                  className={`cursor-pointer rounded-lg p-6 border transition-all duration-300 ${
                    isStepActive
                      ? "bg-surface-canvas border-blue-200 ring-1 ring-blue-600/20 shadow-floating opacity-100"
                      : "bg-surface-base border-border-subtle opacity-65 hover:opacity-90"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs font-semibold text-blue-700">
                      {stepItem.stepNumber} • {stepItem.stepTag}
                    </span>
                    {isStepActive && (
                      <span className="w-2 h-2 rounded-full bg-blue-600" />
                    )}
                  </div>
                  <h3 className="font-heading text-xl font-bold text-ink-primary mb-2">
                    {stepItem.title}
                  </h3>
                  <p className="text-sm text-ink-secondary leading-relaxed">
                    {stepItem.description}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Right Column: Sticky Live Preview Frame */}
          <div className="lg:col-span-6 lg:sticky lg:top-28">
            <div className="rounded-xl bg-surface-base border border-border-strong p-5 sm:p-7 shadow-floating">
              {activeStep.deviceType === "desktop" ? (
                /* Desktop Society Admin Portal Frame */
                <div className="rounded-lg bg-surface-canvas border border-border-subtle overflow-hidden shadow-card">
                  <div className="bg-surface-muted px-4 py-2.5 border-b border-border-subtle flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                    </div>
                    <span className="font-mono text-[11px] text-ink-muted">
                      Society Admin Portal
                    </span>
                  </div>
                  <div className="p-5 space-y-5">
                    <div>
                      <div className="font-heading font-bold text-lg text-ink-primary">
                        {activeStep.previewTitle}
                      </div>
                      <div className="text-xs text-ink-muted">
                        {activeStep.previewSubtitle}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      {activeStep.previewStats.map((statItem) => (
                        <div
                          key={statItem.label}
                          className="rounded-md bg-surface-base border border-border-subtle p-3"
                        >
                          <div className="text-[11px] text-ink-muted font-medium">
                            {statItem.label}
                          </div>
                          <div className="font-heading font-bold text-lg text-ink-primary mt-0.5">
                            {statItem.value}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      {activeStep.previewRows.map((rowItem) => (
                        <div
                          key={rowItem.label}
                          className="flex items-center justify-between px-3.5 py-2.5 rounded-md bg-surface-base border border-border-subtle"
                        >
                          <span className="text-xs font-medium text-ink-primary">
                            {rowItem.label}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              STATUS_BADGE_STYLE[rowItem.tone]
                            }`}
                          >
                            {rowItem.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* Mobile App Frame (Security Guard or Resident Member) */
                <div className="max-w-[320px] mx-auto rounded-[2rem] bg-ink-primary p-2.5 shadow-modal">
                  <div className="rounded-[1.6rem] bg-surface-base overflow-hidden border border-border-subtle">
                    <div className="bg-white border-b border-border-subtle px-5 py-4 text-ink-primary">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-blue-700 font-semibold">
                        {activeStep.stepTag}
                      </div>
                      <div className="font-heading font-bold text-base mt-1 text-ink-primary">
                        {activeStep.previewTitle}
                      </div>
                      <div className="text-xs text-ink-muted mt-0.5">
                        {activeStep.previewSubtitle}
                      </div>
                    </div>

                    <div className="p-4 space-y-3">
                      {activeStep.previewVisitor && (
                        <div className="bg-surface-canvas rounded-lg border border-border-subtle p-4 space-y-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
                              {activeStep.deviceType === "mobile-guard" ? (
                                <ShieldCheck className="w-5 h-5" />
                              ) : (
                                <Bell className="w-5 h-5" />
                              )}
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-ink-primary">
                                {activeStep.previewVisitor.name}
                              </div>
                              <div className="text-xs text-ink-muted">
                                {activeStep.previewVisitor.category}
                              </div>
                            </div>
                          </div>

                          <div className="rounded-md bg-surface-base border border-border-subtle p-2.5 text-xs space-y-1">
                            <div className="flex justify-between">
                              <span className="text-ink-muted">Destination</span>
                              <span className="font-semibold text-ink-primary">
                                {activeStep.previewVisitor.flat}
                              </span>
                            </div>
                            {activeStep.previewVisitor.passcode && (
                              <div className="flex justify-between">
                                <span className="text-ink-muted">Guest PIN</span>
                                <span className="font-mono font-semibold text-blue-700 flex items-center gap-1">
                                  <KeyRound className="w-3 h-3" />
                                  {activeStep.previewVisitor.passcode}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="py-2 rounded-md bg-slate-900 text-white text-xs font-semibold text-center flex items-center justify-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {activeStep.deviceType === "mobile-guard"
                              ? "Notify Resident & Log Entry"
                              : "Approve Entry"}
                          </div>
                        </div>
                      )}

                      {activeStep.previewNotices && (
                        <div className="space-y-2.5">
                          {activeStep.previewNotices.map((noticeItem) => (
                            <div
                              key={noticeItem.title}
                              className="bg-surface-canvas rounded-lg border border-border-subtle p-3"
                            >
                              <div className="text-xs font-semibold text-ink-primary">
                                {noticeItem.title}
                              </div>
                              <div className="text-[11px] text-ink-muted mt-1">
                                {noticeItem.meta}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
