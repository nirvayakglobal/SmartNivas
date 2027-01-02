import React, { useState } from "react";
import { ArrowRight, Check, Mail, CheckCircle2, MessageSquare, Send } from "lucide-react";
import {
  DATA_PRIVACY_HIGHLIGHTS,
  NAVIGATION_ITEMS,
} from "../data/smartNivasWebsiteContent";

const NIRVAYAK_CONTACT_EMAIL = "info@nirvayakglobal.com";

export function SmartNivasFooterAndCta() {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [contactFormState, setContactFormState] = useState({
    senderName: "",
    senderEmail: "",
    mobileNumber: "",
    messageBody: "",
  });
  const [submissionStatus, setSubmissionStatus] = useState("idle");
  const [submissionFeedback, setSubmissionFeedback] = useState("");

  const handleCopyEmailAddress = () => {
    navigator.clipboard?.writeText(NIRVAYAK_CONTACT_EMAIL);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  const handleContactSubmit = async (submitEvent) => {
    submitEvent.preventDefault();
    setSubmissionStatus("submitting");
    setSubmissionFeedback("");

    const payloadBody = {
      name: contactFormState.senderName,
      email: contactFormState.senderEmail.trim(),
      phone: contactFormState.mobileNumber,
      projectType: "Smart Nivas Inquiry",
      message: contactFormState.messageBody,
    };

    try {
      const httpResponse = await fetch("/contact.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payloadBody),
      });

      const responseJson = await httpResponse.json().catch(() => null);

      if (httpResponse.ok && responseJson?.success) {
        setSubmissionStatus("success");
        setSubmissionFeedback(
          responseJson.message ||
            `Thank you! Your message has been sent successfully to ${NIRVAYAK_CONTACT_EMAIL}.`
        );
        setContactFormState({
          senderName: "",
          senderEmail: "",
          mobileNumber: "",
          messageBody: "",
        });
      } else {
        const mailtoSubject = encodeURIComponent(
          `Smart Nivas Inquiry from ${contactFormState.senderName || "Society"}`
        );
        const mailtoBody = encodeURIComponent(
          `Name: ${contactFormState.senderName}\nEmail: ${contactFormState.senderEmail}\nPhone: ${contactFormState.mobileNumber}\n\nMessage:\n${contactFormState.messageBody}`
        );
        window.location.href = `mailto:${NIRVAYAK_CONTACT_EMAIL}?subject=${mailtoSubject}&body=${mailtoBody}`;
        setSubmissionStatus("success");
        setSubmissionFeedback(
          "Your inquiry was processed. We will get back to you shortly!"
        );
      }
    } catch (networkError) {
      const mailtoSubject = encodeURIComponent(
        `Smart Nivas Inquiry from ${contactFormState.senderName || "Society"}`
      );
      const mailtoBody = encodeURIComponent(
        `Name: ${contactFormState.senderName}\nEmail: ${contactFormState.senderEmail}\nPhone: ${contactFormState.mobileNumber}\n\nMessage:\n${contactFormState.messageBody}`
      );
      window.location.href = `mailto:${NIRVAYAK_CONTACT_EMAIL}?subject=${mailtoSubject}&body=${mailtoBody}`;
      setSubmissionStatus("success");
      setSubmissionFeedback(
        "Your inquiry was processed. We will get back to you shortly!"
      );
    }
  };

  return (
    <>
      {/* Section 5: Zero Knowledge Society Data Isolation */}
      <section id="privacy" data-testid="privacy-section" className="bg-surface-base pt-2 pb-10 lg:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-blue-100 bg-gradient-to-r from-[#E6F0FF] via-[#F2F7FF] to-[#EBF2FF] px-6 py-6 sm:px-10 sm:py-7 lg:px-12 lg:py-6 shadow-card grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-4 flex justify-center">
              <img
                src="/zero-knowledge-server-shield.jpg"
                alt="Zero knowledge society data isolation illustration"
                className="w-40 sm:w-44 lg:w-48 h-auto object-contain mix-blend-multiply"
              />
            </div>

            <div className="lg:col-span-8 space-y-2.5">
              <span className="inline-block px-3 py-0.5 rounded-full bg-white border border-blue-100 text-primary text-[11px] font-semibold shadow-sm">
                Data Privacy First
              </span>

              <h2 className="font-heading text-xl sm:text-2xl font-bold text-ink-primary tracking-tight">
                Zero Knowledge Society Data Isolation
              </h2>

              <p className="text-xs sm:text-sm text-ink-secondary leading-relaxed max-w-2xl">
                Your society data remains completely isolated and secure, with
                zero knowledge access for enhanced privacy.
              </p>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex flex-wrap items-center gap-4">
                  {DATA_PRIVACY_HIGHLIGHTS.map((highlightLabel) => (
                    <div
                      key={highlightLabel}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-primary"
                    >
                      <span className="w-4 h-4 rounded-full bg-blue-100 text-primary flex items-center justify-center">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                      <span>{highlightLabel}</span>
                    </div>
                  ))}
                </div>

                <a
                  href="/privacy-policy.html"
                  data-testid="privacy-learn-more-link"
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#0B235A] hover:bg-[#0F3580] text-white text-xs font-semibold shadow-card transition-colors"
                >
                  <span>Learn More</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Unified Conversion Banner & Contact Us Card */}
      <section id="contact" data-testid="contact-section" className="bg-surface-base pb-14 lg:pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-white border border-border-subtle shadow-card overflow-hidden">
            {/* Unified Dark Navy Header Strip */}
            <div className="relative bg-gradient-to-r from-[#071A45] via-[#0B2A6B] to-[#12429C] text-white px-6 py-7 sm:px-10 sm:py-8 overflow-hidden flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
              <img
                src="/hero-society-complex.jpg"
                alt=""
                aria-hidden="true"
                className="pointer-events-none hidden md:block absolute right-0 top-0 h-full w-72 object-cover opacity-25 mix-blend-luminosity"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#071A45] via-[#0B2A6B]/90 to-transparent" />

              <div className="relative z-10 max-w-2xl space-y-1.5">
                <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
                  Ready to modernize your residential society?
                </h2>
                <p className="text-sm sm:text-base text-blue-100/90">
                  Get started today and experience a smarter, safer, and more
                  connected community.
                </p>
              </div>
            </div>

            {/* Unified Contact Body */}
            <div className="p-4 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* Left Column: Direct Email Card + Privacy Note */}
              <div className="lg:col-span-4 flex flex-col gap-4">
                <div className="p-6 rounded-2xl bg-[#F8FAFC] border border-border-subtle flex flex-col text-left">
                  <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#004AC6] mb-4">
                    <Mail className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                    Email Us Directly
                  </span>
                  <a
                    href={`mailto:${NIRVAYAK_CONTACT_EMAIL}`}
                    className="text-lg font-bold text-[#004AC6] hover:underline break-all mb-2"
                  >
                    {NIRVAYAK_CONTACT_EMAIL}
                  </a>
                  <p className="text-xs text-ink-secondary leading-relaxed mb-5">
                    Smart Nivas is a product by{" "}
                    <strong className="font-semibold text-ink-primary">
                      Nirvayak Global
                    </strong>
                    . Drop us a line with your society details and we&apos;ll
                    reply within 24 business hours.
                  </p>

                  <button
                    data-testid="contact-copy-email-btn"
                    type="button"
                    onClick={handleCopyEmailAddress}
                    className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-slate-50 border border-border-strong text-xs font-medium text-ink-secondary transition-all flex items-center justify-center gap-2 shadow-card active:scale-95"
                  >
                    {copiedEmail ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span className="text-emerald-700 font-semibold">
                          Copied to Clipboard!
                        </span>
                      </>
                    ) : (
                      <span>Copy Email Address</span>
                    )}
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-white border border-border-subtle flex items-center gap-3 text-xs text-ink-secondary">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>
                    We respect your privacy and will never share your email.
                  </span>
                </div>
              </div>

              {/* Right Column: Business / Society Requirements Form */}
              <div className="lg:col-span-8 bg-[#F8FAFC] border border-border-subtle rounded-2xl p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-6 pb-3 border-b border-border-subtle">
                  <span className="font-heading font-bold text-base text-ink-primary flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-[#004AC6]" />
                    Let&apos;s Discuss Your Society Requirements
                  </span>
                  <span className="text-xs text-ink-muted">
                    We&apos;ll respond via email
                  </span>
                </div>

                {submissionStatus === "success" ? (
                  <div
                    data-testid="contact-success-banner"
                    className="p-8 rounded-xl bg-white border border-emerald-300 text-center flex flex-col items-center"
                  >
                    <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-4">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <h3 className="font-heading text-lg font-bold text-ink-primary">
                      Message Sent Successfully!
                    </h3>
                    <p
                      data-testid="contact-success-message"
                      className="text-sm text-ink-secondary mt-2 max-w-md"
                    >
                      {submissionFeedback}
                    </p>
                    <button
                      data-testid="contact-send-another-btn"
                      type="button"
                      onClick={() => {
                        setSubmissionStatus("idle");
                        setSubmissionFeedback("");
                      }}
                      className="mt-6 text-xs text-[#004AC6] font-semibold hover:underline"
                    >
                      Send another message
                    </button>
                  </div>
                ) : (
                  <form
                    data-testid="contact-form"
                    onSubmit={handleContactSubmit}
                    className="space-y-4"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5">
                          Your Name *
                        </label>
                        <input
                          data-testid="contact-name-input"
                          type="text"
                          required
                          value={contactFormState.senderName}
                          onChange={(changeEvent) =>
                            setContactFormState({
                              ...contactFormState,
                              senderName: changeEvent.target.value,
                            })
                          }
                          placeholder="e.g. Rajesh Patel"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-border-strong text-sm text-ink-primary focus:outline-none focus:border-[#004AC6] focus:ring-1 focus:ring-[#004AC6] transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5">
                          Your Email Address *
                        </label>
                        <input
                          data-testid="contact-email-input"
                          type="email"
                          required
                          pattern="[^\s@]+@(?:[^\s@.]+\.)+[^\s@.]{2,}"
                          title="Please enter a valid email address (e.g. name@society.com)."
                          value={contactFormState.senderEmail}
                          onChange={(changeEvent) =>
                            setContactFormState({
                              ...contactFormState,
                              senderEmail: changeEvent.target.value,
                            })
                          }
                          placeholder="email@society.com"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-border-strong text-sm text-ink-primary focus:outline-none focus:border-[#004AC6] focus:ring-1 focus:ring-[#004AC6] transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5">
                          Mobile Number
                        </label>
                        <input
                          data-testid="contact-mobile-input"
                          type="tel"
                          value={contactFormState.mobileNumber}
                          onChange={(changeEvent) =>
                            setContactFormState({
                              ...contactFormState,
                              mobileNumber: changeEvent.target.value,
                            })
                          }
                          placeholder="e.g. +91 98765 43210"
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-border-strong text-sm text-ink-primary focus:outline-none focus:border-[#004AC6] focus:ring-1 focus:ring-[#004AC6] transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-1.5">
                        Your Business Needs or Questions *
                      </label>
                      <textarea
                        data-testid="contact-message-textarea"
                        rows={4}
                        required
                        value={contactFormState.messageBody}
                        onChange={(changeEvent) =>
                          setContactFormState({
                            ...contactFormState,
                            messageBody: changeEvent.target.value,
                          })
                        }
                        placeholder="Describe your society size (wings/flats), requirements, or questions. We'll review and reach out to you directly."
                        className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-border-strong text-sm text-ink-primary focus:outline-none focus:border-[#004AC6] focus:ring-1 focus:ring-[#004AC6] transition-all"
                      />
                    </div>

                    <button
                      data-testid="contact-submit-btn"
                      type="submit"
                      disabled={submissionStatus === "submitting"}
                      className="w-full py-3.5 px-6 rounded-lg bg-[#2563EB] hover:bg-[#004AC6] text-white font-semibold text-sm shadow-card transition-all duration-200 flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-75"
                    >
                      <span>
                        {submissionStatus === "submitting"
                          ? `Sending to ${NIRVAYAK_CONTACT_EMAIL}...`
                          : `Send Message to ${NIRVAYAK_CONTACT_EMAIL}`}
                      </span>
                      <Send className="w-4 h-4" />
                    </button>
                    <p className="text-[11px] text-center text-ink-muted">
                      We will get back to your email within 24 hours.
                    </p>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 7: Footer */}
      <footer
        data-testid="public-site-footer"
        className="bg-white border-t border-border-subtle pt-8 pb-6"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            {/* Brand */}
            <a href="#top" className="flex items-center gap-2.5">
              <img
                src="/smartnivas_mark.png"
                alt="Smart Nivas"
                className="w-9 h-9 object-contain"
              />
              <div>
                <div className="font-heading font-bold text-base text-ink-primary leading-none">
                  Smart Nivas
                </div>
                <div className="text-[11px] text-ink-muted mt-1">
                  Secure. Compliant. Connected.
                </div>
              </div>
            </a>

            {/* Footer Nav Links */}
            <nav className="flex flex-wrap items-center justify-center gap-6 text-xs sm:text-sm font-medium text-ink-secondary">
              {NAVIGATION_ITEMS.map((navigationItem) => (
                <a
                  key={navigationItem.label}
                  href={navigationItem.href}
                  className="hover:text-primary transition-colors"
                >
                  {navigationItem.label}
                </a>
              ))}
            </nav>

            {/* Social Badges */}
            <div className="flex items-center gap-2.5">
              <a
                href="#top"
                aria-label="Smart Nivas LinkedIn"
                className="w-8 h-8 rounded-full bg-ink-primary text-white text-xs font-bold flex items-center justify-center hover:bg-primary transition-colors"
              >
                in
              </a>
              <a
                href="#top"
                aria-label="Smart Nivas YouTube"
                className="w-8 h-8 rounded-full bg-ink-primary text-white text-[10px] font-bold flex items-center justify-center hover:bg-primary transition-colors"
              >
                ▶
              </a>
              <a
                href="#top"
                aria-label="Smart Nivas X"
                className="w-8 h-8 rounded-full bg-ink-primary text-white text-xs font-bold flex items-center justify-center hover:bg-primary transition-colors"
              >
                𝕏
              </a>
            </div>
          </div>

          <div className="pt-5 border-t border-border-subtle flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-muted">
            <div>© 2026 Smart Nivas. All rights reserved.</div>
            <div className="flex items-center gap-5">
              <a
                href="/privacy-policy.html"
                data-testid="footer-privacy-link"
                className="hover:text-primary transition-colors"
              >
                Privacy Policy
              </a>
              <a
                href="/privacy-policy.html"
                data-testid="footer-terms-link"
                className="hover:text-primary transition-colors"
              >
                Terms of Service
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
