import React from "react";
import { UnifiedPortalLoginPage } from "../auth/UnifiedPortalLoginPage";

export function SocietyAdminLoginPage() {
  return (
    <UnifiedPortalLoginPage
      portalTitle="Society Admin Portal"
      portalSubtitle=""
      defaultIdentifier={import.meta.env.DEV ? "9825000000" : ""}
      defaultPassword={import.meta.env.DEV ? "Admin@Shilp2026!" : ""}
      targetRedirect="/Society/Admin/dashboard"
    />
  );
}
