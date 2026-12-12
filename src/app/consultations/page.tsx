import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";

export default function ConsultationsPage() {
  return (
    <AppShell>
      <ModuleFoundationView
        title="Consultations"
        stageLabel="Stage 4 — Consultation CRM"
        description="3-panel consultation workspace with complaint-specific dermatology exam templates"
        requiredPermission="clinical:read"
        plannedCapabilities={[
          "9 dermatology complaint exam templates (Acne, Melasma, Hair loss, etc.)",
          "Interactive SVG FaceMap & BodyMap lesion pinning",
          "ICD-10 dermatology diagnosis picker",
          "Consultation completion lock & amendment diff history",
        ]}
      />
    </AppShell>
  );
}
