import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";
import { TodayScheduleCard } from "@/components/dashboard/TodayScheduleCard";

export default function AppointmentsPage() {
  return (
    <AppShell>
      <ModuleFoundationView
        title="Appointments"
        stageLabel="Stage 3 — Scheduling Core"
        description="Doctor calendar, walk-in tokens, waitlist, and live queue transitions"
        requiredPermission="appointment:read"
        plannedCapabilities={[
          "Day/week doctor & room calendar",
          "Unique partial index double-booking prevention",
          "Walk-in token queue & status machine",
          "Waitlist auto-suggestions on cancellation",
        ]}
      >
        <TodayScheduleCard />
      </ModuleFoundationView>
    </AppShell>
  );
}
