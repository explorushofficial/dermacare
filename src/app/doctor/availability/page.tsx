import { AppShell } from "@/components/layout/AppShell";
import { DoctorAvailabilityClient } from "@/components/doctor/DoctorAvailabilityClient";

export default function DoctorAvailabilityPage() {
  return (
    <AppShell>
      <DoctorAvailabilityClient />
    </AppShell>
  );
}
