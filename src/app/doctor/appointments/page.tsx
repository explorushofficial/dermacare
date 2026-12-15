import { ClinicProtectedWrapper } from "@/components/clinic/ClinicProtectedWrapper";
import { DoctorAppointmentsClient } from "@/components/doctor/DoctorAppointmentsClient";

export default function DoctorAppointmentsPage() {
  return (
    <ClinicProtectedWrapper featureKey="doctor-calendar">
      <DoctorAppointmentsClient />
    </ClinicProtectedWrapper>
  );
}
