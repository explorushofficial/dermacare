import React, { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { getServerSession, isClinicStaffRole } from "@/lib/clinic-auth";
import type { ClinicFeatureKey } from "@/lib/clinic-roles";
import { ClinicShell } from "./ClinicShell";
import { ClinicStateProvider } from "./ClinicStateProvider";

async function AuthenticatedClinicModule({
  featureKey,
  children,
}: {
  featureKey: ClinicFeatureKey;
  children: React.ReactNode;
}) {
  await io();
  const session = await getServerSession();
  if (!session || !isClinicStaffRole(session.role)) {
    redirect("/clinic/login");
  }

  return (
    <ClinicStateProvider session={session}>
      <ClinicShell featureKey={featureKey}>{children}</ClinicShell>
    </ClinicStateProvider>
  );
}

export function ClinicProtectedWrapper({
  featureKey,
  children,
}: {
  featureKey: ClinicFeatureKey;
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
      <AuthenticatedClinicModule featureKey={featureKey}>
        {children}
      </AuthenticatedClinicModule>
    </Suspense>
  );
}
