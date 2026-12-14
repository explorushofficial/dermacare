import { ClinicAppointmentsView } from "@/components/clinic/ClinicAppointmentsView";
import { ClinicShell } from "@/components/clinic/ClinicShell";

export default function ClinicAppointmentsPage() {
  return (
    <ClinicShell featureKey="appointments">
      <ClinicAppointmentsView />
    </ClinicShell>
  );
}
