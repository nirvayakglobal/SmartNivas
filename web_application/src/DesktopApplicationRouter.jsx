import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { DesktopWebPortalLayout } from "./layouts/DesktopWebPortalLayout";

// Niravayak Central CRM Pages (Module 1)
import { NiravayakLeadPipelinePage } from "./sub_modules/niravayak_central_crm/NiravayakLeadPipelinePage";
import { OnboardedSocietyClientsAndEntitlementsPage } from "./sub_modules/niravayak_central_crm/OnboardedSocietyClientsAndEntitlementsPage";
import { SubscriptionPlanMasterPage } from "./sub_modules/niravayak_central_crm/SubscriptionPlanMasterPage";
import { B2bGstInvoicingAndRenewalsPage } from "./sub_modules/niravayak_central_crm/B2bGstInvoicingAndRenewalsPage";
import { CentralWingAndFlatProvisionerPage } from "./sub_modules/niravayak_central_crm/CentralWingAndFlatProvisionerPage";
import { CentralSuperAdminLoginPage } from "./sub_modules/niravayak_central_crm/CentralSuperAdminLoginPage";

// Society Admin Portal Pages (Module 2)
import { SocietyDashboardOverviewPage } from "./sub_modules/society_admin_portal/SocietyDashboardOverviewPage";
import { WingAndFlatBulkGeneratorPage } from "./sub_modules/society_admin_portal/WingAndFlatBulkGeneratorPage";
import { ResidentDirectoryAndCsvImportPage } from "./sub_modules/society_admin_portal/ResidentDirectoryAndCsvImportPage";
import { GateAndSecurityGuardSetupPage } from "./sub_modules/society_admin_portal/GateAndSecurityGuardSetupPage";
import { SocietyVisitorLogRegisterPage } from "./sub_modules/society_admin_portal/SocietyVisitorLogRegisterPage";
import { SocietyDigitalNoticeBoardPage } from "./sub_modules/society_admin_portal/SocietyDigitalNoticeBoardPage";
import { SocietyAdvertisementManagementPage } from "./sub_modules/society_admin_portal/SocietyAdvertisementManagementPage";
import { FinancialAndBillingManagementPage } from "./sub_modules/society_admin_portal/FinancialAndBillingManagementPage";
import { ExpenseManagementAndAccountingPage } from "./sub_modules/society_admin_portal/ExpenseManagementAndAccountingPage";
import { FinancialReportsPage } from "./sub_modules/society_admin_portal/FinancialReportsPage";
import { HelpdeskAndComplaintManagementPage } from "./sub_modules/society_admin_portal/HelpdeskAndComplaintManagementPage";
import { DailyStaffAndHelperManagementPage } from "./sub_modules/society_admin_portal/DailyStaffAndHelperManagementPage";
import { CommitteeManagementPage } from "./sub_modules/society_admin_portal/CommitteeManagementPage";
import { RolesAndAccessMatrixPage } from "./sub_modules/society_admin_portal/RolesAndAccessMatrixPage";
import { AmenitiesAndVehiclesManagementPage } from "./sub_modules/society_admin_portal/AmenitiesAndVehiclesManagementPage";
import { PollsAndDocumentsManagementPage } from "./sub_modules/society_admin_portal/PollsAndDocumentsManagementPage";
import { SocietyAdminLoginPage } from "./sub_modules/society_admin_portal/SocietyAdminLoginPage";
import { SocietyAdminBootstrapActivationPage } from "./sub_modules/society_admin_portal/SocietyAdminBootstrapActivationPage";
import { UnifiedPortalLoginPage } from "./sub_modules/auth/UnifiedPortalLoginPage";

import {
  Users,
  Building,
  Building2,
  CreditCard,
  FileSpreadsheet,
  Layers,
  ShieldCheck,
  FileText,
  Megaphone,
  LayoutDashboard,
  IndianRupee,
  Receipt,
  LifeBuoy,
  UserCheck,
  Crown,
  BadgeIndianRupee,
  Car,
  Vote,
} from "lucide-react";

const PERMISSION_KEY_TO_ROUTE_PATH = {
  dashboard: "/Society/Admin/dashboard",
  residents: "/Society/Admin/residents",
  gates: "/Society/Admin/gates",
  visitor_logs: "/Society/Admin/visitor-logs",
  billing: "/Society/Admin/billing",
  accounts_payable: "/Society/Admin/accounts-payable",
  reports: "/Society/Admin/reports",
  helpdesk: "/Society/Admin/helpdesk",
  staff: "/Society/Admin/staff",
  notices: "/Society/Admin/notices",
  advertisements: "/Society/Admin/ads",
  committee_roles: "/Society/Admin/committee",
};

function resolveFirstPermittedSocietyPath() {
  try {
    const rawUserString = localStorage.getItem("smart_nivas_user_profile");
    if (!rawUserString) return "/Society/Admin/login";
    const parsedUser = JSON.parse(rawUserString);
    if (
      Boolean(parsedUser.is_admin_role) ||
      (parsedUser.user_role === "SOCIETY_ADMIN" && parsedUser.web_permissions === undefined)
    ) {
      return "/Society/Admin/dashboard";
    }
    const permittedKeys = parsedUser.web_permissions || [];
    for (const permissionKey of permittedKeys) {
      if (PERMISSION_KEY_TO_ROUTE_PATH[permissionKey]) {
        return PERMISSION_KEY_TO_ROUTE_PATH[permissionKey];
      }
    }
    return "/Society/Admin/login";
  } catch (parseError) {
    return "/Society/Admin/login";
  }
}

function PermittedSocietyRoute({ permissionKey, element }) {
  try {
    const rawUserString = localStorage.getItem("smart_nivas_user_profile");
    if (!rawUserString) {
      return <Navigate to="/Society/Admin/login" replace />;
    }
    const parsedUser = JSON.parse(rawUserString);
    if (
      Boolean(parsedUser.is_admin_role) ||
      (parsedUser.user_role === "SOCIETY_ADMIN" && parsedUser.web_permissions === undefined)
    ) {
      return element;
    }
    const permittedKeys = parsedUser.web_permissions || [];
    if (permittedKeys.includes(permissionKey)) {
      return element;
    }
    return <Navigate to={resolveFirstPermittedSocietyPath()} replace />;
  } catch (parseError) {
    return <Navigate to="/Society/Admin/login" replace />;
  }
}

export function DesktopApplicationRouter() {
  const centralCrmNavigationItems = [
    {
      targetPath: "/CRM/leads",
      displayLabel: "Lead Pipeline",
      iconComponent: Users,
    },
    {
      targetPath: "/CRM/clients",
      displayLabel: "Society Clients & Flags",
      iconComponent: Building2,
    },
    {
      targetPath: "/CRM/provisioner",
      displayLabel: "Wing & Flat Provisioner",
      iconComponent: Layers,
    },
    {
      targetPath: "/CRM/plans",
      displayLabel: "Subscription Plans",
      iconComponent: CreditCard,
    },
    {
      targetPath: "/CRM/invoices",
      displayLabel: "B2B GST Invoicing",
      iconComponent: FileSpreadsheet,
    },
  ];

  // Dynamically inspect society entitlements stored in localStorage to conditionally show Notice Board
  const storedSocietyProfileString = localStorage.getItem(
    "smart_nivas_society_profile"
  );
  let isNoticeBoardEnabledForSociety = true;
  if (storedSocietyProfileString) {
    try {
      const parsedSocietyProfile = JSON.parse(storedSocietyProfileString);
      if (parsedSocietyProfile.enable_notice_board !== undefined) {
        isNoticeBoardEnabledForSociety = Boolean(
          parsedSocietyProfile.enable_notice_board
        );
      }
    } catch (profileParseError) {
      console.warn("Could not parse society profile for notice board flag.");
    }
  }

  const societyAdminNavigationItems = [
    {
      targetPath: "/Society/Admin/dashboard",
      displayLabel: "Dashboard",
      iconComponent: LayoutDashboard,
      permissionKey: "dashboard",
    },
    {
      targetPath: "/Society/Admin/residents",
      displayLabel: "Wings, Flats & Residents",
      iconComponent: Building,
      permissionKey: "residents",
    },
    {
      targetPath: "/Society/Admin/roles-access",
      displayLabel: "Roles & Access Matrix",
      iconComponent: ShieldCheck,
      permissionKey: "committee_roles",
    },
    {
      targetPath: "/Society/Admin/committee",
      displayLabel: "Committee & Portfolios",
      iconComponent: Crown,
      permissionKey: "committee_roles",
    },
    {
      targetPath: "/Society/Admin/gates",
      displayLabel: "Gates & Guards Setup",
      iconComponent: ShieldCheck,
      permissionKey: "gates",
    },
    {
      targetPath: "/Society/Admin/visitor-logs",
      displayLabel: "Visitor Entry Register",
      iconComponent: FileText,
      permissionKey: "visitor_logs",
    },
    {
      targetPath: "/Society/Admin/billing",
      displayLabel: "Maintenance & Income",
      iconComponent: IndianRupee,
      permissionKey: "billing",
    },
    {
      targetPath: "/Society/Admin/accounts-payable",
      displayLabel: "Expense & Accounting",
      iconComponent: Receipt,
      permissionKey: "accounts_payable",
    },
    {
      targetPath: "/Society/Admin/reports",
      displayLabel: "Financial Reports",
      iconComponent: FileSpreadsheet,
      permissionKey: "reports",
    },
    {
      targetPath: "/Society/Admin/helpdesk",
      displayLabel: "Helpdesk & Complaints",
      iconComponent: LifeBuoy,
      permissionKey: "helpdesk",
    },
    {
      targetPath: "/Society/Admin/staff",
      displayLabel: "Daily Staff & Helpers",
      iconComponent: UserCheck,
      permissionKey: "staff",
    },
    {
      targetPath: "/Society/Admin/ads",
      displayLabel: "Advertisements",
      iconComponent: BadgeIndianRupee,
      permissionKey: "advertisements",
    },
    {
      targetPath: "/Society/Admin/amenities-vehicles",
      displayLabel: "Amenities & Vehicles",
      iconComponent: Car,
      permissionKey: "residents",
    },
    {
      targetPath: "/Society/Admin/polls-documents",
      displayLabel: "Polls, Vault & Contacts",
      iconComponent: Vote,
      permissionKey: "notices",
    },
  ];

  if (isNoticeBoardEnabledForSociety) {
    societyAdminNavigationItems.push({
      targetPath: "/Society/Admin/notices",
      displayLabel: "Digital Notice Board",
      iconComponent: Megaphone,
      permissionKey: "notices",
    });
  }

  return (
    <Routes>
      {/* Dedicated Portal Logins (Identical UI/UX layout) */}
      <Route path="/CRM/login" element={<CentralSuperAdminLoginPage />} />
      <Route path="/Society/Admin/login" element={<SocietyAdminLoginPage />} />
      <Route
        path="/member/login"
        element={
          <UnifiedPortalLoginPage
            portalTitle="Resident Member Portal"
            portalSubtitle="Housing Society Resident Access"
            defaultIdentifier={import.meta.env.DEV ? "9825100001" : ""}
            defaultPassword={import.meta.env.DEV ? "Member@Pass2026!" : ""}
            targetRedirect="/Society/Admin/dashboard"
          />
        }
      />
      <Route
        path="/resident/login"
        element={
          <UnifiedPortalLoginPage
            portalTitle="Resident Member Portal"
            portalSubtitle="Housing Society Resident Access"
            defaultIdentifier={import.meta.env.DEV ? "9825100001" : ""}
            defaultPassword={import.meta.env.DEV ? "Member@Pass2026!" : ""}
            targetRedirect="/Society/Admin/dashboard"
          />
        }
      />
      <Route
        path="/guard/login"
        element={
          <UnifiedPortalLoginPage
            portalTitle="Security Guard Portal"
            portalSubtitle="Gate & Visitor Check-In Access"
            defaultIdentifier={import.meta.env.DEV ? "9800000001" : ""}
            defaultPassword={import.meta.env.DEV ? "Guard@Gate2026!" : ""}
            targetRedirect="/Society/Admin/visitor-logs"
          />
        }
      />
      <Route path="/login" element={<Navigate to="/Society/Admin/login" replace />} />
      <Route
        path="/Society/Admin/activate"
        element={<SocietyAdminBootstrapActivationPage />}
      />

      {/* Legacy URL Backward-Compatibility Redirects */}
      <Route path="/central/login" element={<Navigate to="/CRM/login" replace />} />
      <Route path="/central/*" element={<Navigate to="/CRM/login" replace />} />
      <Route path="/admin/login" element={<Navigate to="/Society/Admin/login" replace />} />
      <Route path="/admin/*" element={<Navigate to="/Society/Admin/login" replace />} />

      {/* Niravayak Global CRM Protected Portal Routes */}
      <Route
        path="/CRM/*"
        element={
          <DesktopWebPortalLayout
            portalTitle="Niravayak Global CRM"
            portalSubtitle="Niravayak Global Super Administration"
            currentOperatorBadge="Niravayak Global HQ"
            portalType="central"
            navigationItems={centralCrmNavigationItems}
          >
            <Routes>
              <Route path="leads" element={<NiravayakLeadPipelinePage />} />
              <Route
                path="clients"
                element={<OnboardedSocietyClientsAndEntitlementsPage />}
              />
              <Route
                path="provisioner"
                element={<CentralWingAndFlatProvisionerPage />}
              />
              <Route
                path="plans"
                element={<SubscriptionPlanMasterPage />}
              />
              <Route
                path="invoices"
                element={<B2bGstInvoicingAndRenewalsPage />}
              />
              <Route path="*" element={<Navigate to="/CRM/login" replace />} />
            </Routes>
          </DesktopWebPortalLayout>
        }
      />

      {/* Society Admin ERP Protected Portal Routes */}
      <Route
        path="/Society/Admin/*"
        element={
          <DesktopWebPortalLayout
            portalTitle="Society Admin ERP"
            portalSubtitle="Residential Housing Society Administration"
            currentOperatorBadge="Smart Nivas Tenant"
            portalType="admin"
            navigationItems={societyAdminNavigationItems}
          >
            <Routes>
              <Route
                path="dashboard"
                element={
                  <PermittedSocietyRoute
                    permissionKey="dashboard"
                    element={<SocietyDashboardOverviewPage />}
                  />
                }
              />
              <Route path="wings-and-flats" element={<Navigate to="/Society/Admin/residents?tab=WINGS_AND_FLATS" replace />} />
              <Route path="topology" element={<Navigate to="/Society/Admin/residents?tab=WINGS_AND_FLATS" replace />} />
              <Route
                path="residents"
                element={
                  <PermittedSocietyRoute
                    permissionKey="residents"
                    element={<ResidentDirectoryAndCsvImportPage />}
                  />
                }
              />
              <Route
                path="gates"
                element={
                  <PermittedSocietyRoute
                    permissionKey="gates"
                    element={<GateAndSecurityGuardSetupPage />}
                  />
                }
              />
              <Route
                path="visitor-logs"
                element={
                  <PermittedSocietyRoute
                    permissionKey="visitor_logs"
                    element={<SocietyVisitorLogRegisterPage />}
                  />
                }
              />
              <Route
                path="notices"
                element={
                  isNoticeBoardEnabledForSociety ? (
                    <PermittedSocietyRoute
                      permissionKey="notices"
                      element={<SocietyDigitalNoticeBoardPage />}
                    />
                  ) : (
                    <Navigate to="/Society/Admin/dashboard" replace />
                  )
                }
              />
              <Route
                path="ads"
                element={
                  <PermittedSocietyRoute
                    permissionKey="advertisements"
                    element={<SocietyAdvertisementManagementPage />}
                  />
                }
              />
              <Route
                path="billing"
                element={
                  <PermittedSocietyRoute
                    permissionKey="billing"
                    element={<FinancialAndBillingManagementPage />}
                  />
                }
              />
              <Route
                path="accounts-payable"
                element={
                  <PermittedSocietyRoute
                    permissionKey="accounts_payable"
                    element={<ExpenseManagementAndAccountingPage />}
                  />
                }
              />
              <Route
                path="reports"
                element={
                  <PermittedSocietyRoute
                    permissionKey="reports"
                    element={<FinancialReportsPage />}
                  />
                }
              />
              <Route
                path="helpdesk"
                element={
                  <PermittedSocietyRoute
                    permissionKey="helpdesk"
                    element={<HelpdeskAndComplaintManagementPage />}
                  />
                }
              />
              <Route
                path="staff"
                element={
                  <PermittedSocietyRoute
                    permissionKey="staff"
                    element={<DailyStaffAndHelperManagementPage />}
                  />
                }
              />
              <Route
                path="committee"
                element={
                  <PermittedSocietyRoute
                    permissionKey="committee_roles"
                    element={<CommitteeManagementPage />}
                  />
                }
              />
              <Route
                path="roles-access"
                element={
                  <PermittedSocietyRoute
                    permissionKey="committee_roles"
                    element={<RolesAndAccessMatrixPage />}
                  />
                }
              />
              <Route
                path="committee-roles"
                element={<Navigate to="/Society/Admin/committee" replace />}
              />
              <Route
                path="amenities-vehicles"
                element={
                  <PermittedSocietyRoute
                    permissionKey="residents"
                    element={<AmenitiesAndVehiclesManagementPage />}
                  />
                }
              />
              <Route
                path="polls-documents"
                element={
                  <PermittedSocietyRoute
                    permissionKey="notices"
                    element={<PollsAndDocumentsManagementPage />}
                  />
                }
              />
              <Route path="*" element={<Navigate to={resolveFirstPermittedSocietyPath()} replace />} />
            </Routes>
          </DesktopWebPortalLayout>
        }
      />

      {/* Default root redirect to Niravayak Global CRM Login */}
      <Route path="*" element={<Navigate to="/CRM/login" replace />} />
    </Routes>
  );
}
