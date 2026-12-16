import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { DashboardSkeleton } from "@/components/ui/DashboardSkeleton";
import { getServerSession, isClinicStaffRole } from "@/lib/clinic-auth";

async function DoctorAuthGate({ children }: { children: React.ReactNode }) {
  await io();
  const session = await getServerSession();
  if (!session || !isClinicStaffRole(session.role)) {
    redirect("/clinic/login?next=/doctor/appointments");
  }
  return <>{children}</>;
}

export default function DoctorProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DoctorAuthGate>{children}</DoctorAuthGate>
    </Suspense>
  );
}
