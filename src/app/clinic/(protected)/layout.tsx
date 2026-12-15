import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { ClinicStateProvider } from "@/components/clinic/ClinicStateProvider";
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
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center text-sm text-[#5E6661]">
          Verifying clinic staff session...
        </div>
      }
    >
      <AuthenticatedClinicGate>{children}</AuthenticatedClinicGate>
    </Suspense>
  );
}
