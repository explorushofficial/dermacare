import { Suspense } from "react";
import { ClinicProtectedWrapper } from "@/components/clinic/ClinicProtectedWrapper";
import { ConsultationWorkspaceClient } from "@/components/consultations/ConsultationWorkspaceClient";

async function ConsultationContent({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  const { appointmentId } = await params;
  return (
    <ClinicProtectedWrapper featureKey="consultations">
      <ConsultationWorkspaceClient appointmentId={appointmentId} />
    </ClinicProtectedWrapper>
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
