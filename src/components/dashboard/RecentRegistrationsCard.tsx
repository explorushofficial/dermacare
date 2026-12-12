"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { AlertTriangle, UserPlus } from "lucide-react";
import { useWorkspace } from "@/components/layout/WorkspaceProvider";

export function RecentRegistrationsCard() {
  const { patients, canSeeClinical, globalSearchQuery } = useWorkspace();

  const visiblePatients = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    const list = q
      ? patients.filter(
          (p) =>
            p.fullName.toLowerCase().includes(q) ||
            p.patientCode.toLowerCase().includes(q) ||
            p.mobile.toLowerCase().includes(q)
        )
      : patients;
    return list.slice(0, 5);
  }, [patients, globalSearchQuery]);

  return (
    <section
      aria-labelledby="recent-registrations-heading"
      className="rounded-[14px] border border-[#E6E2D9] bg-white shadow-card"
    >
      <div className="flex items-center justify-between border-b border-[#E6E2D9] px-5 py-4">
        <div>
          <h2
            id="recent-registrations-heading"
            className="text-base font-semibold text-[#1F2421]"
          >
            Recent Patient Registrations
          </h2>
          <p className="mt-0.5 text-xs text-[#5E6661]">
            Latest onboarded profiles (demo records)
          </p>
        </div>
        <Link
          href="/patients"
          className="text-xs font-medium text-[#1F4D3A] hover:underline"
        >
          Directory →
        </Link>
      </div>

      <div className="divide-y divide-[#F3F1EC]">
        {visiblePatients.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-8 text-center">
            <UserPlus className="h-7 w-7 text-[#A9C3B0]" />
            <p className="mt-2 text-xs text-[#5E6661]">
              No matching patient registrations.
            </p>
          </div>
        ) : (
          visiblePatients.map((patient) => (
            <div
              key={patient.id}
              className="flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-[#FAF8F4]/70"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-semibold text-[#1F2421]">
                    {patient.fullName}
                  </span>
                  <span className="font-mono text-xs text-[#5E6661]">
                    {patient.patientCode}
                  </span>
                  {patient.isNewThisMonth && (
                    <span className="rounded-full bg-[#E3EEE8] px-2 py-0.5 text-[11px] font-medium text-[#1F4D3A]">
                      New
                    </span>
                  )}
                </div>

                <p className="mt-0.5 text-[13px] text-[#5E6661]">
                  {patient.age}y · {patient.gender} · {patient.mobile}
                </p>

                <p className="mt-0.5 text-xs text-[#5E6661]">
                  Assigned: {patient.assignedDoctorName}
                  {canSeeClinical && patient.primaryConcern
                    ? ` · ${patient.primaryConcern}`
                    : ""}
                </p>

                {canSeeClinical && patient.allergies.length > 0 && (
                  <div className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#E4BFBF] bg-[#F8EAEA] px-2 py-0.5 text-[11px] font-medium text-[#8F3737]">
                    <AlertTriangle className="h-3 w-3" />
                    Allergy: {patient.allergies.join(", ")}
                  </div>
                )}
              </div>

              <span className="shrink-0 text-xs text-[#5E6661]">
                {patient.registeredAt}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
