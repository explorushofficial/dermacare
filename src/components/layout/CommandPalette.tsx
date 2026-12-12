"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Search, User, X } from "lucide-react";
import { SIDEBAR_NAV_ITEMS } from "@/config/navigation";
import { hasPermission } from "@/lib/rbac";
import { useWorkspace } from "./WorkspaceProvider";

export function CommandPalette() {
  const router = useRouter();
  const {
    commandOpen,
    setCommandOpen,
    globalSearchQuery,
    setGlobalSearchQuery,
    patients,
    appointments,
    activeRole,
  } = useWorkspace();

  const [localQuery, setLocalQuery] = useState("");
  const query = (localQuery || globalSearchQuery).trim().toLowerCase();

  const matchingNav = useMemo(() => {
    const allowed = SIDEBAR_NAV_ITEMS.filter(
      (i) => !i.permission || hasPermission({ role: activeRole }, i.permission)
    );
    if (!query) return allowed.slice(0, 6);
    return allowed.filter(
      (i) =>
        i.label.toLowerCase().includes(query) ||
        i.description.toLowerCase().includes(query)
    );
  }, [activeRole, query]);

  const matchingPatients = useMemo(() => {
    if (!query) return patients.slice(0, 4);
    return patients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(query) ||
        p.patientCode.toLowerCase().includes(query) ||
        p.mobile.toLowerCase().includes(query)
    );
  }, [patients, query]);

  const matchingAppointments = useMemo(() => {
    if (!query) return appointments.slice(0, 3);
    return appointments.filter(
      (a) =>
        a.patientName.toLowerCase().includes(query) ||
        a.serviceName.toLowerCase().includes(query) ||
        a.doctorName.toLowerCase().includes(query)
    );
  }, [appointments, query]);

  if (!commandOpen) return null;

  const close = () => {
    setCommandOpen(false);
    setLocalQuery("");
  };

  const navigate = (href: string) => {
    close();
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#1F2421]/45 px-4 pt-20 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-[14px] border border-[#E6E2D9] bg-white shadow-elevated">
        <div className="flex items-center gap-3 border-b border-[#E6E2D9] px-4 py-3">
          <Search className="h-4.5 w-4.5 text-[#5E6661]" />
          <input
            autoFocus
            type="text"
            value={localQuery || globalSearchQuery}
            onChange={(e) => {
              setLocalQuery(e.target.value);
              setGlobalSearchQuery(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") close();
            }}
            placeholder="Jump to module, or search demo patients by name / ID / mobile..."
            className="w-full bg-transparent text-sm text-[#1F2421] placeholder:text-[#5E6661] focus:outline-none"
          />
          <button
            type="button"
            onClick={close}
            aria-label="Close command palette"
            className="rounded-md p-1 text-[#5E6661] hover:bg-[#F3F1EC] hover:text-[#1F2421]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[400px] overflow-y-auto p-3 space-y-4">
          {matchingPatients.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5E6661]">
                Patients (Demo)
              </p>
              <div className="space-y-1">
                {matchingPatients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => navigate(`/patients?q=${encodeURIComponent(p.patientCode)}`)}
                    className="flex w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left hover:bg-[#E3EEE8]/60"
                  >
                    <span className="flex items-center gap-2.5">
                      <User className="h-4 w-4 text-[#1F4D3A]" />
                      <span className="text-[13px] font-medium text-[#1F2421]">
                        {p.fullName}
                      </span>
                      <span className="font-mono text-xs text-[#5E6661]">
                        {p.patientCode}
                      </span>
                    </span>
                    <span className="text-xs text-[#5E6661]">{p.mobile}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingAppointments.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5E6661]">
                Today&apos;s Appointments (Demo)
              </p>
              <div className="space-y-1">
                {matchingAppointments.map((apt) => (
                  <button
                    key={apt.id}
                    type="button"
                    onClick={() => navigate("/appointments")}
                    className="flex w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left hover:bg-[#E3EEE8]/60"
                  >
                    <span className="flex items-center gap-2.5">
                      <Calendar className="h-4 w-4 text-[#3E8E8A]" />
                      <span className="text-[13px] font-medium text-[#1F2421]">
                        {apt.patientName} — {apt.serviceName}
                      </span>
                    </span>
                    <span className="text-xs text-[#5E6661]">
                      {apt.timeLabel}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingNav.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5E6661]">
                Modules
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {matchingNav.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.href)}
                    className="rounded-[10px] px-2.5 py-2 text-left hover:bg-[#F3F1EC]"
                  >
                    <p className="text-[13px] font-medium text-[#1F2421]">
                      {item.label}
                    </p>
                    <p className="truncate text-[11px] text-[#5E6661]">
                      {item.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
