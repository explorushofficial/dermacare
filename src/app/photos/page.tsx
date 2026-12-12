import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";

export default function ClinicalPhotosPage() {
  return (
    <AppShell>
      <ModuleFoundationView
        title="Clinical Photos"
        stageLabel="Stage 5 — Treatment CRM & Photos"
        description="Consented clinical photography, EXIF stripping, and multi-visit comparison"
        requiredPermission="photo:read"
        plannedCapabilities={[
          "Mandatory ConsentGate before photography upload",
          "Before/after slider, side-by-side & 4-up synced zoom",
          "Non-destructive vector annotation layer",
          "Private storage with short-lived signed URLs",
        ]}
      />
    </AppShell>
  );
}
