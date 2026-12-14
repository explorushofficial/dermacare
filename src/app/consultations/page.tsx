"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Stethoscope } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { AppointmentRecord } from "@/types/scheduling";

export default function ConsultationsPage() {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/scheduling/appointments", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (json?.error) {
          throw new Error(json.error.message || "Sign in to view consultation queue.");
        }
        setAppointments(json?.data?.appointments ?? []);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Could not load consultations.")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
              Clinical Consultations
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-[#1F2421]">
              Chairside Consultation Queue
            </h1>
            <p className="text-xs text-[#5E6661]">
              Select any active appointment to open the `/consultations/[appointmentId]` workspace.
            </p>
          </div>
          <Link
            href="/doctor/appointments"
            className="rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
          >
            Doctor Calendar
          </Link>
        </div>

        {loading && (
          <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 text-xs text-[#5E6661]">
            Loading appointments...
          </div>
        )}

        {error && (
          <div className="rounded-[14px] border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900">
            {error}{" "}
            <Link href="/clinic/login?next=/consultations" className="font-semibold underline">
              Sign in as Doctor
            </Link>
          </div>
        )}

        {!loading && !error && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {appointments.map((appt) => (
              <div
                key={appt.id}
                className="flex items-center justify-between gap-3 rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#1F2421]">{appt.patientName}</span>
                    <StatusBadge status={appt.status} />
                  </div>
                  <p className="mt-1 text-xs text-[#5E6661]">
                    {appt.localDate} · {appt.localTimeLabel} · {appt.appointmentTypeName} · {appt.doctorName}
                  </p>
                </div>
                <Link
                  href={`/consultations/${appt.id}`}
                  className="inline-flex items-center gap-1.5 rounded-[9px] bg-[#1F4D3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E]"
                >
                  <Stethoscope className="h-3.5 w-3.5" />
                  Open
                </Link>
              </div>
            ))}
            {appointments.length === 0 && (
              <p className="text-xs text-[#5E6661]">No appointments found yet.</p>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
