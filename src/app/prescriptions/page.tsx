import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";

export default function PrescriptionsPage() {
  return (
    <AppShell>
      <ModuleFoundationView
        title="Prescriptions"
        stageLabel="Stage 4 — Consultation CRM"
        description="Protocol templates, allergy safety checks, and QR-coded Rx PDFs"
        requiredPermission="clinical:read"
        plannedCapabilities={[
          "Blocking AllergyAlertModal with required override reason",
          "Protocol templates & copy-previous-with-review",
          "Letterhead-aware QR-coded PDF prescriptions",
          "Admin-controlled patient portal sharing",
        ]}
      />
    </AppShell>
  );
}
