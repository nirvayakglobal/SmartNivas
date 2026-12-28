import React, { useState } from "react";
import { Menu, X, PlayCircle } from "lucide-react";

const NAVIGATION_LINKS = [
  { href: "#overview", label: "Overview" },
  { href: "#capabilities", label: "Capabilities" },
  { href: "#demo-video", label: "Demo Video" },
  { href: "#walkthrough", label: "Walkthrough" },
];

export function SmartNivasNavigationHeader() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <header
      id="top"
      className="sticky top-0 z-50 bg-surface-canvas/95 backdrop-blur border-b border-border-subtle"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between">
        {/* Left: Brand Mark + Title + Tagline */}
        <a
          href="#top"
          className="flex items-center gap-3 group focus:outline-none"
        >
          <div className="w-10 h-10 rounded-lg bg-primary-tint border border-border-focus/60 flex items-center justify-center overflow-hidden shadow-card">
            <img
              src="/smartnivas_icon.png"
              alt="Smart Nivas Icon"
              className="w-8 h-8 object-contain"
            />
          </div>
          <div className="flex flex-col">
            <span className="font-heading font-bold text-base tracking-tight text-ink-primary leading-none">
              SMART NIVAS
            </span>
            <span className="text-[11px] font-medium text-ink-muted tracking-wide mt-1">
              Secure • Transparent • Connected
            </span>
          </div>
        </a>

        {/* Center-Right: Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-7">
          {NAVIGATION_LINKS.map((navigationItem) => (
            <a
              key={navigationItem.href}
              href={navigationItem.href}
              className="text-sm font-medium text-ink-secondary hover:text-blue-700 transition-colors whitespace-nowrap"
            >
              {navigationItem.label}
            </a>
          ))}
        </nav>

        {/* Far Right: Primary Pill CTA + Mobile/Tablet Hamburger */}
        <div className="flex items-center gap-3">
          <a
            href="#demo-video"
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shadow-card transition-all active:scale-[0.98] whitespace-nowrap"
          >
            <PlayCircle className="w-4 h-4" />
            Watch Demo
          </a>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setIsMobileMenuOpen((previousState) => !previousState)}
            className="lg:hidden p-2 rounded-md border border-border-subtle bg-surface-canvas text-ink-primary hover:bg-surface-muted"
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
        <div className="lg:hidden bg-surface-canvas border-b border-border-subtle px-4 py-4 space-y-3 shadow-floating">
          {NAVIGATION_LINKS.map((navigationItem) => (
            <a
              key={navigationItem.href}
              href={navigationItem.href}
              onClick={() => setIsMobileMenuOpen(false)}
              className="block py-2 text-sm font-medium text-ink-secondary hover:text-primary"
            >
              {navigationItem.label}
            </a>
          ))}
          <a
            href="#demo-video"
            onClick={() => setIsMobileMenuOpen(false)}
            className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-md bg-slate-900 text-white text-sm font-semibold"
          >
            <PlayCircle className="w-4 h-4" />
            Watch Demo
          </a>
        </div>
      )}
    </header>
  );
}
