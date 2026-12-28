import React from "react";
import { UnifiedPortalLoginPage } from "../auth/UnifiedPortalLoginPage";

export function CentralSuperAdminLoginPage() {
  return (
    <UnifiedPortalLoginPage
      portalTitle="Operations Portal"
      portalSubtitle=""
      defaultIdentifier={import.meta.env.DEV ? "9999999999" : ""}
      defaultPassword={import.meta.env.DEV ? "SuperAdmin@Niravayak2026!" : ""}
      targetRedirect="/CRM/leads"
    />
  );
}
