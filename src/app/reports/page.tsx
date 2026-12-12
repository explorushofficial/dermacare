import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";
import { AppointmentAnalyticsCard } from "@/components/dashboard/AppointmentAnalyticsCard";

export default function ReportsPage() {
  return (
    <AppShell>
      <ModuleFoundationView
        title="Reports"
        stageLabel="Stage 7 — Reports & Exports"
        description="Clinic operational, clinical, follow-up, and revenue reports"
        requiredPermission="reports:read"
        plannedCapabilities={[
          "New vs. returning patient & doctor consultation trends",
          "Appointment completion, cancellation & no-show metrics",
          "Revenue, outstanding balances & inventory status",
          "Permission-gated CSV & PDF exports",
        ]}
      >
        <AppointmentAnalyticsCard />
      </ModuleFoundationView>
    </AppShell>
  );
}
