import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";
import { SettingsClientPanel } from "@/components/settings/SettingsClientPanel";
import { getIntegrationStatuses } from "@/lib/env";

export default function SettingsPage() {
  const integrations = getIntegrationStatuses();

  return (
    <AppShell>
      <ModuleFoundationView
        title="Clinic Settings & Integrations"
        stageLabel="Stage 1 — Foundation"
        description="Integration connection status, clinic configuration, and RBAC permission matrix"
        requiredPermission="clinic:manage"
        plannedCapabilities={[]}
      >
        <SettingsClientPanel integrations={integrations} />
      </ModuleFoundationView>
    </AppShell>
  );
}
