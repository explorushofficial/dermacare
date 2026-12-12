"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck2, Clock, Stethoscope } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useWorkspace } from "@/components/layout/WorkspaceProvider";
import type { AppointmentStatus, DemoAppointment } from "@/data/demo-foundation";
import { cn } from "@/utils/cn";

type FilterTab = "all" | "waiting" | "in_room" | "done";

const NEXT_STATUS_ACTION: Partial<
  Record<AppointmentStatus, { label: string; next: AppointmentStatus }>
> = {
  Pending: { label: "Confirm", next: "Confirmed" },
  Confirmed: { label: "Check In", next: "Checked In" },
  "Checked In": { label: "Start", next: "In Consultation" },
  "In Consultation": { label: "Complete", next: "Completed" },
};

export function TodayScheduleCard() {
  const {
    appointments,
    updateAppointmentStatus,
    canSeeClinical,
    globalSearchQuery,
  } = useWorkspace();

  const [tab, setTab] = useState<FilterTab>("all");

  const counts = useMemo(() => {
    const waiting = appointments.filter(
      (a) =>
        a.status === "Pending" ||
        a.status === "Confirmed" ||
        a.status === "Checked In"
    ).length;
    const inRoom = appointments.filter(
      (a) => a.status === "In Consultation"
    ).length;
    const done = appointments.filter((a) => a.status === "Completed").length;
    return {
      total: appointments.length,
      waiting,
      inRoom,
      done,
    };
  }, [appointments]);

  const filtered = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return appointments.filter((apt: DemoAppointment) => {
      if (tab === "waiting") {
        if (
          apt.status !== "Pending" &&
          apt.status !== "Confirmed" &&
          apt.status !== "Checked In"
        ) {
          return false;
        }
      } else if (tab === "in_room" && apt.status !== "In Consultation") {
        return false;
      } else if (tab === "done" && apt.status !== "Completed") {
        return false;
      }

      if (!q) return true;
      return (
        apt.patientName.toLowerCase().includes(q) ||
        apt.patientCode.toLowerCase().includes(q) ||
        apt.doctorName.toLowerCase().includes(q) ||
        apt.serviceName.toLowerCase().includes(q)
      );
    });
  }, [appointments, globalSearchQuery, tab]);

  const tabs: { key: FilterTab; label: string; count: number }[] = [
    { key: "all", label: "Total", count: counts.total },
    { key: "waiting", label: "Waiting", count: counts.waiting },
    { key: "in_room", label: "In Room", count: counts.inRoom },
    { key: "done", label: "Done", count: counts.done },
  ];

  return (
    <section
      aria-labelledby="today-schedule-heading"
      className="rounded-[14px] border border-[#E6E2D9] bg-white shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2D9] px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <h2
              id="today-schedule-heading"
              className="text-base font-semibold text-[#1F2421]"
            >
              Today&apos;s Appointment Schedule
            </h2>
            <span className="rounded-full bg-[#F3F1EC] px-2 py-0.5 text-[11px] font-medium text-[#5E6661]">
              Demo Queue
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#5E6661]">
            Live queue status transitions &amp; room flow
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                tab === item.key
                  ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                  : "border-[#E6E2D9] bg-[#FAF8F4] text-[#5E6661] hover:bg-[#F3F1EC] hover:text-[#1F2421]"
              )}
            >
              <span>{item.label}</span>
              <span
                className={cn(
                  "tabular-nums rounded-full px-1.5 py-0.2 text-[11px]",
                  tab === item.key
                    ? "bg-white/20 text-white"
                    : "bg-white text-[#1F2421]"
                )}
              >
                {item.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-[#F3F1EC]">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <CalendarCheck2 className="h-8 w-8 text-[#A9C3B0]" />
            <p className="mt-2 text-sm font-medium text-[#1F2421]">
              No matching appointments
            </p>
            <p className="mt-0.5 text-xs text-[#5E6661]">
              Adjust the queue filter or search query to see scheduled visits.
            </p>
          </div>
        ) : (
          filtered.map((apt) => {
            const action = NEXT_STATUS_ACTION[apt.status];
            return (
              <div
                key={apt.id}
                className="flex flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAF8F4]/70 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex flex-col items-center rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1.5 text-center shrink-0">
                    <span className="tabular-nums text-xs font-semibold text-[#1F2421]">
                      {apt.timeLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#5E6661]">
                      <Clock className="h-2.5 w-2.5" />
                      {apt.durationMin}m
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-semibold text-[#1F2421]">
                        {apt.patientName}
                      </span>
                      <span className="font-mono text-xs text-[#5E6661]">
                        {apt.patientCode}
                      </span>
                      {apt.tokenNo && (
                        <span className="rounded bg-[#E3EEE8] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#1F4D3A]">
                          {apt.tokenNo}
                        </span>
                      )}
                    </div>

                    <p className="mt-0.5 text-[13px] text-[#5E6661]">
                      {apt.serviceName} ·{" "}
                      <span className="text-[#1F2421]">{apt.doctorName}</span>
                    </p>

                    {canSeeClinical && apt.clinicalSummary ? (
                      <p className="mt-1 inline-flex items-center gap-1 text-xs text-[#1F4D3A]">
                        <Stethoscope className="h-3 w-3 shrink-0" />
                        <span>{apt.clinicalSummary}</span>
                      </p>
                    ) : apt.operationalNote ? (
                      <p className="mt-1 text-xs text-[#5E6661]">
                        {apt.operationalNote}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2.5 sm:justify-end shrink-0">
                  <StatusBadge status={apt.status} />
                  {action && (
                    <button
                      type="button"
                      onClick={() => updateAppointmentStatus(apt.id, action.next)}
                      className="inline-flex items-center gap-1 rounded-[8px] border border-[#1F4D3A]/20 bg-[#E3EEE8] px-2.5 py-1.5 text-xs font-semibold text-[#1F4D3A] transition-colors hover:bg-[#1F4D3A] hover:text-white"
                    >
                      {action.label}
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between border-t border-[#E6E2D9] bg-[#FAF8F4]/60 px-5 py-2.5 text-xs">
        <span className="text-[#5E6661]">
          Showing {filtered.length} of {appointments.length} today
        </span>
        <Link
          href="/appointments"
          className="font-medium text-[#1F4D3A] hover:underline"
        >
          Open full schedule →
        </Link>
      </div>
    </section>
  );
}
