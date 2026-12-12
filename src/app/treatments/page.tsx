import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";

export default function TreatmentsPage() {
  return (
    <AppShell>
      <ModuleFoundationView
        title="Treatments"
        stageLabel="Stage 5 — Treatment CRM"
        description="Treatment plans, package sessions, and therapist procedure flowsheets"
        requiredPermission="treatment:read"
        plannedCapabilities={[
          "Plan lifecycle: Proposed → Awaiting approval → Active → Completed",
          "Automatic session generation & DB-computed progress",
          "Device settings & flowsheet checklists per sitting",
          "Therapist visibility scoped to assigned sessions",
        ]}
      />
    </AppShell>
  );
}
