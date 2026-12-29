import React, { useState } from "react";
import { SmartNivasNavigationHeader } from "./components/SmartNivasNavigationHeader";
import { SmartNivasHeroShowcase } from "./components/SmartNivasHeroShowcase";
import { SmartNivasRoleAndSecuritySections } from "./components/SmartNivasRoleAndSecuritySections";
import { SmartNivasFooterAndCta } from "./components/SmartNivasFooterAndCta";
import { SmartNivasDemoVideoSection } from "./components/SmartNivasDemoVideoSection";

export function SmartNivasProductWebsite() {
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white text-ink-primary font-sans overflow-x-hidden">
      <SmartNivasNavigationHeader
        onOpenDemoModal={() => setIsDemoModalOpen(true)}
      />

      <main>
        <SmartNivasHeroShowcase
          onOpenDemoModal={() => setIsDemoModalOpen(true)}
        />
        <SmartNivasRoleAndSecuritySections />
      </main>

      <SmartNivasFooterAndCta />

      <SmartNivasDemoVideoSection
        isOpen={isDemoModalOpen}
        onClose={() => setIsDemoModalOpen(false)}
      />
    </div>
  );
}
