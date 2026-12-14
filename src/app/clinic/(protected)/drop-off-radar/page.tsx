import { ClinicShell } from "@/components/clinic/ClinicShell";
import { DropOffRadarWorkspace } from "@/components/clinic/DropOffRadarWorkspace";

export default function ClinicDropOffRadarPage() {
  return (
    <ClinicShell featureKey="drop-off-radar">
      <DropOffRadarWorkspace />
    </ClinicShell>
  );
}
