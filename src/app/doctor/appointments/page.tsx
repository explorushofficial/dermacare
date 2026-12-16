import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { DoctorAppointmentsClient } from "@/components/doctor/DoctorAppointmentsClient";
import { DashboardSkeleton } from "@/components/ui/DashboardSkeleton";

export default function DoctorAppointmentsPage() {
  return (
    <AppShell>
      <Suspense fallback={<DashboardSkeleton />}>
        <DoctorAppointmentsClient />
      </Suspense>
    </AppShell>
  );
}
