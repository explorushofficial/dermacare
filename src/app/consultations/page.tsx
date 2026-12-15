import { ClinicProtectedWrapper } from "@/components/clinic/ClinicProtectedWrapper";
import { ConsultationsQueueClient } from "@/components/consultations/ConsultationsQueueClient";

export default function ConsultationsPage() {
  return (
    <ClinicProtectedWrapper featureKey="consultations">
      <ConsultationsQueueClient />
    </ClinicProtectedWrapper>
  );
}
