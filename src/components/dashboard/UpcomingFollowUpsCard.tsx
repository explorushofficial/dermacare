"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { BellRing, CheckCircle2 } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useWorkspace } from "@/components/layout/WorkspaceProvider";

export function UpcomingFollowUpsCard() {
  const { followUps, completeFollowUp, globalSearchQuery } = useWorkspace();
  const [showCompleted, setShowCompleted] = useState(false);

  const items = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return followUps.filter((fu) => {
      if (!showCompleted && fu.status === "done") return false;
      if (!q) return true;
      return (
        fu.patientName.toLowerCase().includes(q) ||
        fu.reason.toLowerCase().includes(q) ||
        fu.patientCode.toLowerCase().includes(q)
      );
    });
  }, [followUps, globalSearchQuery, showCompleted]);

  return (
    <section
      aria-labelledby="upcoming-followups-heading"
      className="rounded-[14px] border border-[#E6E2D9] bg-white shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E2D9] px-5 py-4">
        <div>
          <h2
            id="upcoming-followups-heading"
            className="text-base font-semibold text-[#1F2421]"
          >
            Upcoming Follow-ups
          </h2>
          <p className="mt-0.5 text-xs text-[#5E6661]">
            Due recalls &amp; treatment continuity tasks
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className="text-xs font-medium text-[#5E6661] hover:text-[#1F2421]"
          >
            {showCompleted ? "Hide done" : "Show done"}
          </button>
          <Link
            href="/follow-ups"
            className="text-xs font-medium text-[#1F4D3A] hover:underline"
          >
            Board →
          </Link>
        </div>
      </div>

      <div className="divide-y divide-[#F3F1EC]">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-8 text-center">
            <BellRing className="h-7 w-7 text-[#A9C3B0]" />
            <p className="mt-2 text-sm font-medium text-[#1F2421]">
              All caught up
            </p>
            <p className="mt-0.5 text-xs text-[#5E6661]">
              No pending follow-ups match the current filter.
            </p>
          </div>
        ) : (
          items.map((fu) => (
            <div
              key={fu.id}
              className="flex flex-col gap-2.5 px-5 py-3.5 hover:bg-[#FAF8F4]/70 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold text-[#1F2421]">
                    {fu.patientName}
                  </span>
                  <span className="font-mono text-xs text-[#5E6661]">
                    {fu.patientCode}
                  </span>
                  <StatusBadge status={fu.status} />
                </div>
                <p className="mt-0.5 text-[13px] text-[#5E6661]">{fu.reason}</p>
                <p className="mt-0.5 text-xs text-[#5E6661]">
                  Due: <span className="font-medium text-[#1F2421]">{fu.dueDateLabel}</span>{" "}
                  · {fu.assignedTo} · Prefers {fu.channelPreference}
                </p>
              </div>

              {fu.status !== "done" && (
                <button
                  type="button"
                  onClick={() => completeFollowUp(fu.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-1.5 text-xs font-medium text-[#1F4D3A] transition-colors hover:border-[#1F4D3A] hover:bg-[#E3EEE8]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark done
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
