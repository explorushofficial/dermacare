"use client";

import React, { useState } from "react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { AppointmentStatus } from "@/types/scheduling";
import { useClinicState } from "./ClinicStateProvider";

export function ClinicAppointmentsView() {
  const { appointments, refreshAppointments } = useClinicState();
  const [busyId, setBusyId] = useState<string | null>(null);

  const advanceStatus = async (
    appointmentId: string,
    nextStatus: AppointmentStatus
  ) => {
    setBusyId(appointmentId);
    try {
      await fetch("/api/scheduling/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "transition",
          payload: { appointmentId, nextStatus },
        }),
      });
      await refreshAppointments();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold text-[#1F2421]">
          Appointments Schedule
        </h1>
        <p className="text-xs text-[#5E6661]">
          Live Firestore consultation schedule &amp; front-desk check-in queue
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
                  {apt.localDate} · {apt.localTimeLabel} ({apt.durationMin}m)
                </span>
                <span className="text-sm font-semibold text-[#1F2421]">
                  {apt.patientName}
                </span>
                <span className="font-mono text-xs text-[#5E6661]">
                  {apt.bookingReference}
                </span>
              </div>
              <p className="mt-0.5 text-[13px] text-[#5E6661]">
                {apt.appointmentTypeName} · {apt.consultationMode}
              </p>
              {apt.bookingNotes && (
                <p className="mt-0.5 text-xs text-[#5E6661]">{apt.bookingNotes}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <StatusBadge status={apt.status} />
              {apt.status !== "Completed" &&
                apt.status !== "Cancelled" &&
                apt.status !== "No Show" && (
                  <button
                    type="button"
                    disabled={busyId === apt.id}
                    onClick={() =>
                      void advanceStatus(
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
                    className="rounded-[8px] border border-[#1F4D3A]/20 bg-[#E3EEE8] px-3 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#1F4D3A] hover:text-white disabled:opacity-60"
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
