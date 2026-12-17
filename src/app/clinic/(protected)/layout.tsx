import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { ClinicStateProvider } from "@/components/clinic/ClinicStateProvider";
import { DashboardSkeleton } from "@/components/ui/DashboardSkeleton";
import { getServerSession, isClinicStaffRole } from "@/lib/clinic-auth";

async function AuthenticatedClinicGate({
  children,
}: {
  children: React.ReactNode;
}) {
  await io();
  const session = await getServerSession();
  if (!session || !isClinicStaffRole(session.role)) {
    redirect("/clinic/login");
  }

  return (
    <ClinicStateProvider session={session}>{children}</ClinicStateProvider>
  );
}

export default function ProtectedClinicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AuthenticatedClinicGate>{children}</AuthenticatedClinicGate>
    </Suspense>
  );
}
