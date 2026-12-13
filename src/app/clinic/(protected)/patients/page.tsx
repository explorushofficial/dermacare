import { ClinicPatientsView } from "@/components/clinic/ClinicPatientsView";
import { ClinicShell } from "@/components/clinic/ClinicShell";

export default function ClinicPatientsPage() {
  return (
    <ClinicShell featureKey="patients">
      <ClinicPatientsView />
    </ClinicShell>
  );
}
