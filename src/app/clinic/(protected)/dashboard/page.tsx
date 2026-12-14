import { ClinicDashboardView } from "@/components/clinic/ClinicDashboardView";
import { ClinicShell } from "@/components/clinic/ClinicShell";

export default function ClinicDashboardPage() {
  return (
    <ClinicShell featureKey="dashboard">
      <ClinicDashboardView />
    </ClinicShell>
  );
}
