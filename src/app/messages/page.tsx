import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";

export default function MessagesPage() {
  return (
    <AppShell>
      <ModuleFoundationView
        title="Messages"
        stageLabel="Stage 6 — Communication"
        description="Shared clinic WhatsApp/SMS inbox, approved templates, and reminder rules"
        requiredPermission="message:read"
        plannedCapabilities={[
          "WhatsApp Cloud/BSP adapter + dev mock adapter",
          "Template approval status enforcement",
          "Team inbox with assignments & internal-only notes",
          "Communication consent verification prior to send",
        ]}
      />
    </AppShell>
  );
}
