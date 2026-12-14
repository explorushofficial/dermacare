import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ConsultationWorkspaceClient } from "@/components/consultations/ConsultationWorkspaceClient";

async function ConsultationContent({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  const { appointmentId } = await params;
  return (
    <AppShell>
      <ConsultationWorkspaceClient appointmentId={appointmentId} />
    </AppShell>
  );
}

export default function ConsultationByAppointmentPage({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF8F4] p-8 text-xs text-[#5E6661]">
          Loading consultation workspace...
        </div>
      }
    >
      <ConsultationContent params={params} />
    </Suspense>
  );
}
