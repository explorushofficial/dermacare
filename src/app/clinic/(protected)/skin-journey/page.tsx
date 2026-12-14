import { ClinicShell } from "@/components/clinic/ClinicShell";
import { SkinJourneyWorkspace } from "@/components/clinic/SkinJourneyWorkspace";

export default function ClinicSkinJourneyPage() {
  return (
    <ClinicShell featureKey="skin-journey">
      <SkinJourneyWorkspace />
    </ClinicShell>
  );
}
