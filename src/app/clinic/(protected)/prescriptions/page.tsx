import { ClinicProtectedWrapper } from "@/components/clinic/ClinicProtectedWrapper";
import { PrescriptionsAndTreatmentsWorkspace } from "@/components/clinic/PrescriptionsAndTreatmentsWorkspace";

export default function ClinicPrescriptionsPage() {
  return (
    <ClinicProtectedWrapper featureKey="prescriptions">
      <PrescriptionsAndTreatmentsWorkspace />
    </ClinicProtectedWrapper>
  );
}
