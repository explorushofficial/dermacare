"use client";

import React from "react";
import { Activity, Calendar, CheckCircle2, ShieldAlert, Stethoscope, UserPlus } from "lucide-react";
import { useWorkspace } from "@/components/layout/WorkspaceProvider";
import { ROLE_LABELS } from "@/config/permissions";
import type { DemoActivityItem } from "@/data/demo-foundation";

const CATEGORY_ICON: Record<
  DemoActivityItem["category"],
  React.ComponentType<{ className?: string }>
> = {
  appointment: Calendar,
  patient: UserPlus,
  followup: CheckCircle2,
  clinical: Stethoscope,
  system: ShieldAlert,
};

export function RecentActivityCard() {
  const { activities } = useWorkspace();

  return (
    <section
      aria-labelledby="recent-activity-heading"
      className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card"
    >
      <div className="flex items-center justify-between">
        <div>
          <h2
            id="recent-activity-heading"
            className="text-base font-semibold text-[#1F2421]"
          >
            Recent Activity
          </h2>
          <p className="mt-0.5 text-xs text-[#5E6661]">
            Role-filtered operational &amp; clinical audit trail
          </p>
        </div>
        <Activity className="h-4 w-4 text-[#5E6661]" aria-hidden="true" />
      </div>

      <ol className="mt-4 space-y-4">
        {activities.slice(0, 6).map((item, idx) => {
          const Icon = CATEGORY_ICON[item.category];
          return (
            <li key={item.id} className="relative flex gap-3">
              {idx < Math.min(activities.length, 6) - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute left-4 top-8 -bottom-4 w-px bg-[#E6E2D9]"
                />
              )}
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E6E2D9] bg-[#FAF8F4] text-[#1F4D3A]">
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-[13px] text-[#1F2421]">
                  <span className="font-semibold">{item.actorName}</span>{" "}
                  <span className="text-[#5E6661]">{item.action}</span>{" "}
                  <span className="font-medium text-[#1F4D3A]">
                    {item.target}
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-[#5E6661]">
                  {ROLE_LABELS[item.actorRole]} · {item.timestampLabel}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
