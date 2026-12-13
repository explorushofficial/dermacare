import { ClinicShell } from "@/components/clinic/ClinicShell";
import { RoutineCrmWorkspace } from "@/components/clinic/RoutineCrmWorkspace";

export default function ClinicRoutineCrmPage() {
  return (
    <ClinicShell featureKey="routine-crm">
      <RoutineCrmWorkspace />
    </ClinicShell>
  );
}
