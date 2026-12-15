import { AppShell } from "@/components/layout/AppShell";
import { DoctorAppointmentsClient } from "@/components/doctor/DoctorAppointmentsClient";

export default function DoctorAppointmentsPage() {
  return (
    <AppShell>
      <DoctorAppointmentsClient />
    </AppShell>
  );
}
