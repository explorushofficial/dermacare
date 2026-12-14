import { AppShell } from "@/components/layout/AppShell";
import { ReceptionAppointmentsClient } from "@/components/scheduling/ReceptionAppointmentsClient";

export default function AppointmentsPage() {
  return (
    <AppShell>
      <ReceptionAppointmentsClient />
    </AppShell>
  );
}
