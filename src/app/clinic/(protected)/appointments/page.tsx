import { ClinicShell } from "@/components/clinic/ClinicShell";
import { ReceptionAppointmentsClient } from "@/components/scheduling/ReceptionAppointmentsClient";

export default function ClinicAppointmentsPage() {
  return (
    <ClinicShell featureKey="appointments">
      <ReceptionAppointmentsClient />
    </ClinicShell>
  );
}
