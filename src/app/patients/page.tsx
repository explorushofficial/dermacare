import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";
import { RecentRegistrationsCard } from "@/components/dashboard/RecentRegistrationsCard";

export default function PatientsPage() {
  return (
    <AppShell>
      <ModuleFoundationView
        title="Patients"
        stageLabel="Stage 2 — Patient CRM"
        description="Patient directory, duplicate detection, and dermatology history"
        requiredPermission="patient:read"
        plannedCapabilities={[
          "Duplicate detection on mobile, email & name+DOB",
          "Atomic PT-YYYY-XXXXXX patient code sequence",
          "12-tab patient profile with medical & derm history",
          "Fitzpatrick skin type, keloid & isotretinoin tracking",
        ]}
      >
        <RecentRegistrationsCard />
      </ModuleFoundationView>
    </AppShell>
  );
}
