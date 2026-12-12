import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";
import { UpcomingFollowUpsCard } from "@/components/dashboard/UpcomingFollowUpsCard";

export default function FollowUpsPage() {
  return (
    <AppShell>
      <ModuleFoundationView
        title="Follow-ups"
        stageLabel="Stage 6 — Follow-up CRM"
        description="Due, overdue, missed, and completed patient recall board"
        requiredPermission="followup:read"
        plannedCapabilities={[
          "Today, Overdue, Upcoming, Missed & Not returned tabs",
          "Nightly overdue escalation & clinic notifications",
          "Consent-checked outreach triggers",
          "One-click reschedule or completion logging",
        ]}
      >
        <UpcomingFollowUpsCard />
      </ModuleFoundationView>
    </AppShell>
  );
}
