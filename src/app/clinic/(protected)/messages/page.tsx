import { ClinicProtectedWrapper } from "@/components/clinic/ClinicProtectedWrapper";
import { ClinicMessagesWorkspace } from "@/components/clinic/ClinicMessagesWorkspace";

export default function ClinicMessagesPage() {
  return (
    <ClinicProtectedWrapper featureKey="messages">
      <ClinicMessagesWorkspace />
    </ClinicProtectedWrapper>
  );
}
