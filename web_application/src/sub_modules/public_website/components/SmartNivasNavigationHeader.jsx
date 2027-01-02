import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Menu, X, ChevronDown, ArrowRight } from "lucide-react";
import { NAVIGATION_ITEMS } from "../data/smartNivasWebsiteContent";

export function SmartNivasNavigationHeader({ onOpenDemoModal }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isFeaturesDropdownOpen, setIsFeaturesDropdownOpen] = useState(false);
  const featuresDropdownRef = useRef(null);

  useEffect(() => {
    if (!isFeaturesDropdownOpen) return;

    const handleClickOutside = (event) => {
      if (
        featuresDropdownRef.current &&
        !featuresDropdownRef.current.contains(event.target)
      ) {
        setIsFeaturesDropdownOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setIsFeaturesDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isFeaturesDropdownOpen]);

  return (
    <header
      id="top"
      data-testid="public-site-header"
      className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-border-subtle"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
        {/* Left: Brand Mark + Title + Tagline */}
        <a
          href="#top"
          data-testid="nav-brand-link"
          className="flex items-center gap-2.5 group focus:outline-none flex-shrink-0"
        >
          <div className="w-10 h-10 rounded-xl bg-white border border-border-subtle/80 flex items-center justify-center overflow-hidden shadow-card p-0.5">
            <img
              src="/smartnivas_mark.png"
              alt="Smart Nivas"
              className="w-9 h-9 object-contain"
            />
          </div>
          <div className="flex flex-col">
            <span className="font-heading font-bold text-lg tracking-tight text-ink-primary leading-none">
              Smart Nivas
            </span>
            <span className="text-[11px] font-medium text-ink-muted tracking-tight mt-0.5">
              Secure. Compliant. Connected.
            </span>
          </div>
        </a>

        {/* Center: Desktop Pill Navigation Bar */}
        <nav
          data-testid="desktop-nav"
          className="hidden lg:flex items-center gap-1 rounded-full bg-[#F4F7FB] border border-border-subtle/90 px-2 py-1.5 shadow-card"
        >
          {NAVIGATION_ITEMS.map((navigationItem) => {
            if (navigationItem.dropdownItems) {
              return (
                <div
                  key={navigationItem.label}
                  ref={featuresDropdownRef}
                  className="relative"
                >
                  <button
                    type="button"
                    data-testid="nav-features-dropdown-btn"
                    aria-expanded={isFeaturesDropdownOpen}
                    onClick={() =>
                      setIsFeaturesDropdownOpen((previousState) => !previousState)
                    }
                    className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full text-sm font-medium text-ink-secondary hover:text-primary hover:bg-white/80 transition-all"
                  >
                    <span>{navigationItem.label}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-ink-muted" />
                  </button>

                  {isFeaturesDropdownOpen && (
                    <div
                      data-testid="nav-features-dropdown-menu"
                      className="absolute left-0 top-full pt-2 w-52 z-50"
                    >
                      <div className="rounded-xl bg-white border border-border-subtle shadow-floating py-1.5">
                        {navigationItem.dropdownItems.map((dropdownItem) =>
                          dropdownItem.href === "#demo-video" ? (
                            <button
                              key={dropdownItem.label}
                              type="button"
                              data-testid="nav-dropdown-demo-video-btn"
                              onClick={() => {
                                setIsFeaturesDropdownOpen(false);
                                if (onOpenDemoModal) onOpenDemoModal();
                              }}
                              className="w-full text-left px-4 py-2 text-sm text-ink-secondary hover:bg-primary-tint hover:text-primary transition-colors"
                            >
                              {dropdownItem.label}
                            </button>
                          ) : (
                            <a
                              key={dropdownItem.label}
                              href={dropdownItem.href}
                              data-testid={`nav-dropdown-link-${dropdownItem.href.replace("#", "")}`}
                              onClick={() => setIsFeaturesDropdownOpen(false)}
                              className="block px-4 py-2 text-sm text-ink-secondary hover:bg-primary-tint hover:text-primary transition-colors"
                            >
                              {dropdownItem.label}
                            </a>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <a
                key={navigationItem.label}
                href={navigationItem.href}
                data-testid={`nav-link-${navigationItem.href.replace("#", "")}`}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
                  navigationItem.isPrimaryActive
                    ? "bg-white text-primary font-semibold shadow-sm"
                    : "text-ink-secondary hover:text-primary hover:bg-white/80"
                }`}
              >
                {navigationItem.label}
              </a>
            );
          })}
        </nav>

        {/* Right: Book Demo Pill CTA */}
        <div className="flex items-center gap-2.5 flex-shrink-0">
          <a
            href="#contact"
            data-testid="nav-book-demo-btn"
            className="hidden sm:inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white text-sm font-semibold shadow-card transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <span>Book Demo</span>
            <ArrowRight className="w-4 h-4" />
          </a>

          <button
            type="button"
            data-testid="nav-mobile-menu-toggle-btn"
            aria-label="Toggle navigation menu"
            onClick={() => setIsMobileMenuOpen((previousState) => !previousState)}
            className="lg:hidden p-2 rounded-lg border border-border-subtle bg-white text-ink-primary hover:bg-surface-muted"
          >
            {isMobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Dropdown Drawer */}
      {isMobileMenuOpen && (
        <div
          data-testid="nav-mobile-drawer"
          className="lg:hidden bg-white border-b border-border-subtle px-4 py-4 space-y-2 shadow-floating"
        >
          {NAVIGATION_ITEMS.map((navigationItem) => (
            <a
              key={navigationItem.label}
              href={navigationItem.href}
              data-testid={`nav-mobile-link-${navigationItem.href.replace("#", "")}`}
              onClick={() => setIsMobileMenuOpen(false)}
              className="block py-2 px-2 rounded-md text-sm font-medium text-ink-secondary hover:bg-primary-tint hover:text-primary"
            >
              {navigationItem.label}
            </a>
          ))}
          <button
            type="button"
            data-testid="nav-mobile-demo-video-btn"
            onClick={() => {
              setIsMobileMenuOpen(false);
              if (onOpenDemoModal) onOpenDemoModal();
            }}
            className="block w-full text-left py-2 px-2 rounded-md text-sm font-medium text-ink-secondary hover:bg-primary-tint hover:text-primary"
          >
            Watch Product Demo Video
          </button>
          <a
            href="#contact"
            data-testid="nav-mobile-book-demo-btn"
            onClick={() => setIsMobileMenuOpen(false)}
            className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white text-sm font-semibold mt-2"
          >
            <span>Book Demo</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      )}
    </header>
  );
}
