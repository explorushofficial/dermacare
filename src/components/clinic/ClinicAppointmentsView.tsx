"use client";

import React from "react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useClinicState } from "./ClinicStateProvider";

export function ClinicAppointmentsView() {
  const { session, appointments, updateAppointmentStatus } = useClinicState();
  const isDoctor = session.role === "doctor";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold text-[#1F2421]">
          Appointments Schedule
        </h1>
        <p className="text-xs text-[#5E6661]">
          Dr. Meera Patil&apos;s consultation schedule &amp; front-desk check-in queue (demo records)
        </p>
      </div>

      <div className="rounded-[14px] border border-[#E6E2D9] bg-white shadow-card divide-y divide-[#F3F1EC]">
        {appointments.map((apt) => (
          <div
            key={apt.id}
            className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="tabular-nums text-xs font-semibold text-[#1F4D3A]">
                  {apt.timeLabel} ({apt.durationMin}m)
                </span>
                <span className="text-sm font-semibold text-[#1F2421]">
                  {apt.patientName}
                </span>
                <span className="font-mono text-xs text-[#5E6661]">
                  {apt.patientCode}
                </span>
              </div>
              <p className="mt-0.5 text-[13px] text-[#5E6661]">
                {apt.serviceName} · {apt.visitType}
              </p>
              {isDoctor && apt.clinicalSummary ? (
                <p className="mt-0.5 text-xs text-[#1F4D3A]">
                  {apt.clinicalSummary}
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-[#5E6661]">
                  {apt.operationalNote}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <StatusBadge status={apt.status} />
              {apt.status !== "Completed" && (
                <button
                  type="button"
                  onClick={() =>
                    updateAppointmentStatus(
                      apt.id,
                      apt.status === "Pending"
                        ? "Confirmed"
                        : apt.status === "Confirmed"
                        ? "Checked In"
                        : apt.status === "Checked In"
                        ? "In Consultation"
                        : "Completed"
                    )
                  }
                  className="rounded-[8px] border border-[#1F4D3A]/20 bg-[#E3EEE8] px-3 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#1F4D3A] hover:text-white"
                >
                  Advance Status
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
