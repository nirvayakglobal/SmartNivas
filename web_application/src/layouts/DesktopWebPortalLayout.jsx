import React, { useState, useEffect, useMemo } from "react";
import { Link, useLocation, useNavigate, Navigate } from "react-router-dom";
import {
  LogOut,
  Shield,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
} from "lucide-react";
import brandMark from "../assets/smartnivas_mark.png";

export function DesktopWebPortalLayout({
  portalTitle,
  portalSubtitle,
  currentOperatorBadge,
  navigationItems,
  portalType = "central",
  children,
}) {
  const currentBrowserLocation = useLocation();
  const navigationController = useNavigate();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [hoveredNavTooltip, setHoveredNavTooltip] = useState(null);

  // Close mobile sidebar on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [currentBrowserLocation.pathname]);

  const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
  const storedUserProfileString = localStorage.getItem(
    "smart_nivas_user_profile"
  );
  const storedSocietyProfileString = localStorage.getItem(
    "smart_nivas_society_profile"
  );

  let parsedUserProfile = null;
  if (storedUserProfileString) {
    try {
      parsedUserProfile = JSON.parse(storedUserProfileString);
    } catch (parseError) {
      console.warn("Failed to parse user profile from localStorage.");
    }
  }

  let parsedSocietyProfile = null;
  if (storedSocietyProfileString) {
    try {
      parsedSocietyProfile = JSON.parse(storedSocietyProfileString);
    } catch (parseError) {
      console.warn("Failed to parse society profile.");
    }
  }

  // Strict route guard
  const isSuperAdmin = parsedUserProfile?.user_role === "SUPER_ADMIN";
  const hasWebAdminAccess =
    parsedUserProfile?.user_role === "SOCIETY_ADMIN" ||
    (Boolean(parsedUserProfile?.is_committee_member) &&
      (Boolean(parsedUserProfile?.is_admin_role) ||
        (parsedUserProfile?.web_permissions || []).length > 0));
  const isFullSocietyAdmin =
    Boolean(parsedUserProfile?.is_admin_role) ||
    (parsedUserProfile?.user_role === "SOCIETY_ADMIN" &&
      parsedUserProfile?.web_permissions === undefined);
  const permittedWebKeys = parsedUserProfile?.web_permissions || [];

  const visibleNavigationItems = useMemo(() => {
    if (portalType !== "admin" || isFullSocietyAdmin) {
      return navigationItems || [];
    }
    return (navigationItems || []).filter(
      (navItem) =>
        !navItem.permissionKey || permittedWebKeys.includes(navItem.permissionKey)
    );
  }, [navigationItems, portalType, isFullSocietyAdmin, permittedWebKeys]);

  // Determine current active navigation item for page title display
  const currentActiveNavItem = visibleNavigationItems.find((item) => {
    if (currentBrowserLocation.pathname === item.targetPath) return true;
    // Also handle trailing or nested paths
    if (item.targetPath !== "/Society/Admin/dashboard" && item.targetPath !== "/CRM/leads") {
      return currentBrowserLocation.pathname.startsWith(item.targetPath);
    }
    return false;
  });

  const currentPageTitle =
    currentActiveNavItem?.displayLabel ||
    (portalType === "admin" ? "Society Admin ERP" : portalTitle || "Command Center");

  if (!storedAuthToken || !parsedUserProfile) {
    const targetLoginRoute =
      portalType === "admin" ? "/Society/Admin/login" : "/CRM/login";
    return <Navigate to={targetLoginRoute} replace />;
  }

  if (portalType === "central" && !isSuperAdmin) {
    return <Navigate to="/CRM/login" replace />;
  }

  if (portalType === "admin" && !hasWebAdminAccess) {
    return <Navigate to="/Society/Admin/login" replace />;
  }

  const handleUserLogout = () => {
    localStorage.removeItem("smart_nivas_auth_token");
    localStorage.removeItem("smart_nivas_user_profile");
    localStorage.removeItem("smart_nivas_society_profile");
    if (portalType === "admin") {
      navigationController("/Society/Admin/login");
    } else {
      navigationController("/CRM/login");
    }
  };

  const navContent = (
    <div className="flex flex-col h-full justify-between">
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Brand Header + Sidebar Collapse Toggle */}
        <div
          className={`border-b border-[#E2E8F0] flex bg-white shrink-0 h-16 min-h-[64px] items-center ${
            isSidebarCollapsed && !isMobileMenuOpen
              ? "px-1.5 justify-center gap-1"
              : "px-3.5 justify-between gap-2"
          }`}
        >
          <div className="flex items-center space-x-3 min-w-0 shrink-0">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0">
              <img
                src={brandMark}
                alt="Smart Nivas"
                className="w-7 h-7 object-contain"
              />
            </div>
            {(!isSidebarCollapsed || isMobileMenuOpen) && (
              <div className="overflow-hidden min-w-0">
                <span className="font-bold text-base tracking-tight text-[#0F172A] font-heading block truncate leading-tight">
                  Smart Nivas
                </span>
              </div>
            )}
          </div>

          {/* Desktop Collapse / Expand Toggle inside the Sidebar */}
          <button
            data-testid="sidebar-collapse-toggle"
            type="button"
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            className="hidden md:inline-flex p-1.5 text-slate-500 hover:text-blue-600 rounded-lg hover:bg-slate-100 border border-slate-200/80 transition-colors shrink-0 cursor-pointer"
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>

          {/* Close button for mobile drawer */}
          <button
            data-testid="mobile-drawer-close-btn"
            type="button"
            onClick={() => setIsMobileMenuOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            title="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="p-3 space-y-1 overflow-y-auto flex-1">
          {visibleNavigationItems.map((navigationItem) => {
            const NavigationIcon = navigationItem.iconComponent;
            const isRouteActive =
              currentBrowserLocation.pathname === navigationItem.targetPath;

            return (
              <Link
                key={navigationItem.targetPath}
                to={navigationItem.targetPath}
                data-testid={`nav-link-${navigationItem.targetPath.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase()}`}
                onMouseEnter={(hoverEvent) => {
                  const itemRect = hoverEvent.currentTarget.getBoundingClientRect();
                  setHoveredNavTooltip({
                    label: navigationItem.displayLabel,
                    top: itemRect.top + itemRect.height / 2,
                    left: itemRect.right + 10,
                  });
                }}
                onMouseLeave={() => setHoveredNavTooltip(null)}
                className={`flex items-center ${
                  isSidebarCollapsed && !isMobileMenuOpen ? "justify-center" : "justify-between"
                } px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                  isRouteActive
                    ? "bg-blue-50 text-blue-600 font-semibold border border-blue-200"
                    : "text-[#334155] hover:text-[#0F172A] hover:bg-[#F1F5F9]"
                }`}
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <NavigationIcon
                    className={`w-4 h-4 shrink-0 ${
                      isRouteActive ? "text-blue-600" : "text-[#64748B]"
                    }`}
                  />
                  {(!isSidebarCollapsed || isMobileMenuOpen) && (
                    <span className="truncate">{navigationItem.displayLabel}</span>
                  )}
                </div>
                {(!isSidebarCollapsed || isMobileMenuOpen) && navigationItem.badgeCount !== undefined && (
                  <span
                    className={`ml-2 px-2 py-0.5 text-xs font-semibold rounded-full shrink-0 ${
                      isRouteActive
                        ? "bg-blue-600 text-white"
                        : "bg-[#F1F5F9] text-[#64748B]"
                    }`}
                  >
                    {navigationItem.badgeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {hoveredNavTooltip && !isMobileMenuOpen && (
        <div
          style={{
            top: `${hoveredNavTooltip.top}px`,
            left: `${hoveredNavTooltip.left}px`,
          }}
          className="hidden md:flex fixed -translate-y-1/2 z-50 pointer-events-none items-center"
        >
          <div className="w-2 h-2 bg-slate-900 rotate-45 -mr-1 rounded-[1px]" />
          <div className="bg-slate-900 text-white text-xs font-medium px-2.5 py-1.5 rounded-lg shadow-floating whitespace-nowrap border border-slate-800">
            <div>{hoveredNavTooltip.label}</div>
            {hoveredNavTooltip.sublabel && (
              <div className="text-[10px] text-blue-300 font-semibold mt-0.5">
                {hoveredNavTooltip.sublabel}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sidebar Footer User Card */}
      <div className="p-3 border-t border-[#E2E8F0] bg-white">
        <div
          className={`flex items-center ${
            isSidebarCollapsed && !isMobileMenuOpen
              ? "flex-col gap-2"
              : "justify-between"
          }`}
        >
          <div className="flex items-center space-x-2.5 overflow-hidden min-w-0">
            <div className="w-8 h-8 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center font-bold text-xs text-blue-600 shrink-0">
              {parsedUserProfile?.user_role === "SUPER_ADMIN" ? "HQ" : "SA"}
            </div>
            {(!isSidebarCollapsed || isMobileMenuOpen) && (
              <div className="overflow-hidden min-w-0">
                <p className="text-xs font-semibold text-[#0F172A] truncate">
                  {parsedUserProfile?.full_name || "Administrator"}
                </p>
                <p className="text-[11px] text-[#64748B] font-mono truncate">
                  {parsedUserProfile?.portfolio_title || parsedUserProfile?.phone_number}
                </p>
              </div>
            )}
          </div>
          <button
            data-testid="portal-signout-btn"
            onClick={handleUserLogout}
            title="Sign Out"
            className={`p-1.5 rounded-md text-[#64748B] hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 ${
              isSidebarCollapsed && !isMobileMenuOpen ? "" : "ml-1"
            }`}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-[#F7F9FB] overflow-hidden antialiased text-[#0F172A]">
      {/* Mobile Drawer Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs md:hidden transition-opacity"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Mobile Sidebar (Slide-out drawer) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-white border-r border-[#E2E8F0] transform transition-transform duration-300 ease-in-out md:hidden shadow-2xl ${
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {navContent}
      </aside>

      {/* Desktop / Tablet Left Sidebar */}
      <aside
        className={`hidden md:flex flex-col justify-between shrink-0 z-30 bg-white border-r border-[#E2E8F0] shadow-[1px_0_2px_0_rgba(15,23,42,0.03)] transition-all duration-200 ${
          isSidebarCollapsed ? "w-20" : "w-64"
        }`}
      >
        {navContent}
      </aside>

      {/* Main Content Area (Full-bleed height & width, no desktop top bar) */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Compact Mobile-Only Drawer Trigger Bar */}
        <header className="md:hidden h-12 border-b border-[#E2E8F0] bg-white px-3 flex items-center justify-between sticky top-0 z-20 shrink-0">
          <div className="flex items-center space-x-2 min-w-0">
            <button
              data-testid="mobile-drawer-open-btn"
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              title="Open Navigation"
              className="p-1.5 text-slate-600 hover:text-blue-600 rounded-lg hover:bg-slate-100 border border-slate-200 transition-colors shrink-0"
              aria-label="Open sidebar"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold text-[#0F172A] tracking-tight font-heading truncate">
              {currentPageTitle}
            </span>
          </div>
        </header>

        {/* Full-Width Page Canvas */}
        <main className="px-3 sm:px-5 md:px-6 pt-4 pb-8 flex-1 w-full">{children}</main>
      </div>
    </div>
  );
}
