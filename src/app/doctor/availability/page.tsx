import { ClinicProtectedWrapper } from "@/components/clinic/ClinicProtectedWrapper";
import { DoctorAvailabilityClient } from "@/components/doctor/DoctorAvailabilityClient";

export default function DoctorAvailabilityPage() {
  return (
    <ClinicProtectedWrapper featureKey="availability">
      <DoctorAvailabilityClient />
    </ClinicProtectedWrapper>
  );
}
