"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { ComputedTimeSlot } from "@/lib/scheduling/availability";
import type {
  AppointmentRecord,
  AppointmentStatus,
  AppointmentTypeConfig,
  ClinicBranch,
  SchedulingDoctor,
} from "@/types/scheduling";
import { cn } from "@/utils/cn";
import { LiveQueueBoard } from "./LiveQueueBoard";
import { ReceptionReschedulingPanel } from "./ReceptionReschedulingPanel";

interface CatalogResponse {
  branches: ClinicBranch[];
  doctors: SchedulingDoctor[];
  appointmentTypes: AppointmentTypeConfig[];
}

interface OperationalPatientHit {
  id: string;
  patientCode: string;
  fullName: string;
  mobile: string;
  email?: string;
}

function getKolkataTodayYmd(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function ReceptionAppointmentsClient() {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [dateFilter, setDateFilter] = useState("");
  const [branchFilter, setBranchFilter] = useState("");
  const [doctorFilter, setDoctorFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Walk-in booking modal state
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [patientQuery, setPatientQuery] = useState("");
  const [patientHits, setPatientHits] = useState<OperationalPatientHit[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [walkInName, setWalkInName] = useState("");
  const [walkInMobile, setWalkInMobile] = useState("+91 ");
  const [walkInEmail, setWalkInEmail] = useState("");
  const [walkInBranchId, setWalkInBranchId] = useState("");
  const [walkInDoctorId, setWalkInDoctorId] = useState("");
  const [walkInTypeId, setWalkInTypeId] = useState("");
  const [walkInDate, setWalkInDate] = useState("");
  const [walkInSlots, setWalkInSlots] = useState<ComputedTimeSlot[]>([]);
  const [walkInSlot, setWalkInSlot] = useState<ComputedTimeSlot | null>(null);
  const [overrideConflict, setOverrideConflict] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [walkInNotes, setWalkInNotes] = useState("");
  const [walkInResult, setWalkInResult] = useState<AppointmentRecord | null>(null);

  // Reschedule modal
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentRecord | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState<ComputedTimeSlot[]>([]);
  const [rescheduleSlot, setRescheduleSlot] = useState<ComputedTimeSlot | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, apptRes] = await Promise.all([
        fetch("/api/scheduling/catalog", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/scheduling/appointments", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (catRes?.data) {
        setCatalog(catRes.data);
        setWalkInBranchId((p) => p || catRes.data.branches[0]?.id || "");
        setWalkInDoctorId((p) => p || catRes.data.doctors[0]?.id || "");
        setWalkInTypeId((p) => p || catRes.data.appointmentTypes[0]?.id || "");
      }
      if (apptRes?.error) {
        throw new Error(apptRes.error.message || "Sign in to access clinic schedule.");
      }
      setAppointments(apptRes?.data?.appointments ?? []);
      const today = getKolkataTodayYmd();
      setDateFilter((p) => p || today);
      setWalkInDate((p) => p || today);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load scheduling workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadWorkspace();
    }, 0);
    return () => clearTimeout(t);
  }, [loadWorkspace]);

  // Search existing patients
  useEffect(() => {
    if (!walkInOpen) return;
    const t = setTimeout(() => {
      fetch(`/api/scheduling/patients?q=${encodeURIComponent(patientQuery)}`, {
        cache: "no-store",
      })
        .then((r) => r.json())
        .then((j) => setPatientHits(j?.data?.patients ?? []))
        .catch(() => setPatientHits([]));
    }, 200);
    return () => clearTimeout(t);
  }, [patientQuery, walkInOpen]);

  // Load walk-in availability
  useEffect(() => {
    if (!walkInOpen || !walkInBranchId || !walkInDoctorId || !walkInTypeId || !walkInDate) {
      return;
    }
    let cancelled = false;
    fetch(
      `/api/scheduling/availability?branchId=${encodeURIComponent(walkInBranchId)}&doctorId=${encodeURIComponent(walkInDoctorId)}&appointmentTypeId=${encodeURIComponent(walkInTypeId)}&date=${encodeURIComponent(walkInDate)}&days=1`,
      { cache: "no-store" }
    )
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        const slots: ComputedTimeSlot[] = json?.data?.days?.[0]?.slots ?? [];
        setWalkInSlots(slots);
        setWalkInSlot(slots.find((s) => s.available) ?? slots[0] ?? null);
      })
      .catch(() => {
        if (!cancelled) setWalkInSlots([]);
      });
    return () => {
      cancelled = true;
    };
  }, [walkInOpen, walkInBranchId, walkInDoctorId, walkInTypeId, walkInDate]);

  // Load reschedule slots
  useEffect(() => {
    if (!rescheduleTarget || !rescheduleDate) return;
    let cancelled = false;
    fetch(
      `/api/scheduling/availability?branchId=${encodeURIComponent(rescheduleTarget.branchId)}&doctorId=${encodeURIComponent(rescheduleTarget.doctorId)}&appointmentTypeId=${encodeURIComponent(rescheduleTarget.appointmentTypeId)}&date=${encodeURIComponent(rescheduleDate)}&days=1`,
      { cache: "no-store" }
    )
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        setRescheduleSlots(json?.data?.days?.[0]?.slots ?? []);
        setRescheduleSlot(null);
      })
      .catch(() => {
        if (!cancelled) setRescheduleSlots([]);
      });
    return () => {
      cancelled = true;
    };
  }, [rescheduleTarget, rescheduleDate]);

  const filtered = useMemo(() => {
    return appointments.filter((a) => {
      if (dateFilter && a.localDate !== dateFilter) return false;
      if (branchFilter && a.branchId !== branchFilter) return false;
      if (doctorFilter && a.doctorId !== doctorFilter) return false;
      if (statusFilter && a.status !== statusFilter) return false;
      return true;
    });
  }, [appointments, dateFilter, branchFilter, doctorFilter, statusFilter]);

  const handleTransition = async (
    appointmentId: string,
    nextStatus: AppointmentStatus,
    reason?: string
  ) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/scheduling/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "transition",
          payload: { appointmentId, nextStatus, reason },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not update appointment.");
      }
      setNotice(`Updated appointment to ${nextStatus}.`);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkInSlot) {
      setError("Select a slot for the walk-in booking.");
      return;
    }
    if (!walkInSlot.available && (!overrideConflict || overrideReason.trim().length < 5)) {
      setError("Occupied slot selected. Enable Conflict Override with a valid reason.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/scheduling/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: walkInBranchId,
          doctorId: walkInDoctorId,
          appointmentTypeId: walkInTypeId,
          startAtUtc: walkInSlot.startAtUtc,
          consultationMode: "In-clinic",
          isWalkIn: true,
          patientId: selectedPatientId || undefined,
          overrideConflict: !walkInSlot.available && overrideConflict,
          overrideReason: !walkInSlot.available ? overrideReason.trim() : undefined,
          fullName: walkInName.trim(),
          mobile: walkInMobile.trim(),
          email: walkInEmail.trim() || undefined,
          communicationConsent: true,
          bookingNotes: walkInNotes.trim() || "Walk-in reception registration",
          policyAccepted: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Walk-in booking failed.");
      }
      const created: AppointmentRecord = json.data.appointment;
      setWalkInResult(created);
      setNotice(
        `Walk-in registered: ${created.bookingReference}${created.tokenNo ? ` · Token ${created.tokenNo}` : ""}`
      );
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create walk-in appointment.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget || !rescheduleSlot) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/scheduling/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          payload: {
            appointmentId: rescheduleTarget.id,
            newStartAtUtc: rescheduleSlot.startAtUtc,
            reason: "Receptionist reschedule",
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Reschedule failed.");
      }
      setRescheduleTarget(null);
      setNotice("Appointment rescheduled cleanly.");
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reschedule error.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
            Reception &amp; Front Desk Operations
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#1F2421]">
            Clinic Appointments &amp; Walk-In Desk
          </h1>
          <p className="text-xs text-[#5E6661]">
            Manage today&apos;s doctor/branch schedule, register walk-ins with atomic slot locks, and run the live waiting queue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setWalkInResult(null);
              setSelectedPatientId("");
              setOverrideConflict(false);
              setOverrideReason("");
              setWalkInOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Walk-In Registration
          </button>
          <Link
            href="/doctor/appointments"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-[#1F4D3A]" />
            Doctor Calendar
          </Link>
          <button
            type="button"
            onClick={loadWorkspace}
            className="inline-flex items-center gap-1 rounded-[10px] border border-[#E6E2D9] bg-white px-3 py-2 text-xs font-semibold text-[#1F2421]"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Sync
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-2 rounded-[12px] border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <Link href="/clinic/login?next=/clinic/appointments" className="font-semibold underline">
            Staff Login
          </Link>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-[12px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Live Queue Board */}
      <LiveQueueBoard branchId={branchFilter || undefined} />

      {/* Smart Rescheduling Intervention Queue */}
      <ReceptionReschedulingPanel onChanged={loadWorkspace} />

      {/* Unified Schedule Table */}
      <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F1EC] pb-3">
          <h2 className="text-base font-semibold text-[#1F2421]">
            Daily Clinic Schedule ({filtered.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1.5"
              aria-label="Filter schedule date"
            />
            <button
              type="button"
              onClick={() => setDateFilter("")}
              className="rounded-[8px] border border-[#E6E2D9] px-2 py-1.5 text-[11px] font-medium text-[#5E6661] hover:bg-[#FAF8F4]"
            >
              All Dates
            </button>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1.5"
              aria-label="Filter branch"
            >
              <option value="">All Branches</option>
              {catalog?.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              className="rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1.5"
              aria-label="Filter doctor"
            >
              <option value="">All Doctors</option>
              {catalog?.doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.displayName}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1.5"
              aria-label="Filter status"
            >
              <option value="">All Statuses</option>
              {(
                [
                  "Pending",
                  "Confirmed",
                  "Checked In",
                  "In Consultation",
                  "Completed",
                  "Cancelled",
                  "No Show",
                ] as AppointmentStatus[]
              ).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E6E2D9] text-[#5E6661]">
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Patient</th>
                <th className="py-2 pr-3">Visit Type &amp; Doctor</th>
                <th className="py-2 pr-3">Token</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Front Desk Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id} className="border-b border-[#F3F1EC] last:border-0">
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-[#1F2421]">{a.localTimeLabel}</div>
                    <div className="text-[11px] text-[#5E6661]">{a.localDate}</div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-[#1F2421]">{a.patientName}</div>
                    <div className="text-[11px] text-[#5E6661]">
                      {a.patientMobile} · {a.bookingReference}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div>{a.appointmentTypeName}</div>
                    <div className="text-[11px] text-[#5E6661]">
                      {a.doctorName} · {a.branchName}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px]">
                    {a.tokenNo ?? "—"}
                  </td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge status={a.status} />
                  </td>
                  <td className="py-2.5 text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {a.status === "Pending" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleTransition(a.id, "Confirmed")}
                          className="rounded-[7px] bg-[#1F4D3A] px-2.5 py-1 font-semibold text-white"
                        >
                          Confirm
                        </button>
                      )}
                      {a.status === "Confirmed" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleTransition(a.id, "Checked In")}
                          className="inline-flex items-center gap-1 rounded-[7px] bg-teal-700 px-2.5 py-1 font-semibold text-white"
                        >
                          <UserCheck className="h-3 w-3" />
                          Check In
                        </button>
                      )}
                      {(a.status === "Pending" || a.status === "Confirmed") && (
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleTarget(a);
                            setRescheduleDate(a.localDate);
                          }}
                          className="rounded-[7px] border border-[#E6E2D9] px-2 py-1 font-medium text-[#1F2421]"
                        >
                          Reschedule
                        </button>
                      )}
                      {a.status === "Confirmed" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleTransition(a.id, "No Show", "No show at clinic")}
                          className="rounded-[7px] border border-orange-200 bg-orange-50 px-2 py-1 font-medium text-orange-800"
                        >
                          No Show
                        </button>
                      )}
                      {(a.status === "Pending" || a.status === "Confirmed") && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleTransition(a.id, "Cancelled", "Cancelled at desk")}
                          className="rounded-[7px] border border-rose-200 bg-rose-50 px-2 py-1 font-medium text-rose-800"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#5E6661]">
                    No appointments match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Walk-In Registration Modal */}
      {walkInOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-[16px] border border-[#E6E2D9] bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between border-b border-[#F3F1EC] pb-3">
              <div>
                <h3 className="text-base font-semibold text-[#1F2421]">
                  Walk-In Registration &amp; Queue Token
                </h3>
                <p className="text-xs text-[#5E6661]">
                  Search an existing patient or create a new record, select a slot, and assign a queue token.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWalkInOpen(false)}
                className="rounded p-1 hover:bg-[#FAF8F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {walkInResult ? (
              <div className="space-y-3 rounded-[12px] border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                <p className="text-sm font-semibold">Walk-In Appointment Created</p>
                <p>
                  Booking Ref: <strong className="font-mono">{walkInResult.bookingReference}</strong> · Queue
                  Token: <strong className="font-mono">{walkInResult.tokenNo ?? "Assigned"}</strong>
                </p>
                <p>
                  {walkInResult.patientName} · {walkInResult.localDate} at {walkInResult.localTimeLabel}
                </p>
                <button
                  type="button"
                  onClick={() => setWalkInOpen(false)}
                  className="rounded-[9px] bg-[#1F4D3A] px-4 py-2 font-semibold text-white"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreateWalkIn} className="space-y-4 text-xs">
                {/* Patient Search */}
                <div className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <Search className="h-3.5 w-3.5 text-[#5E6661]" />
                    <input
                      type="text"
                      value={patientQuery}
                      onChange={(e) => setPatientQuery(e.target.value)}
                      placeholder="Search existing patient by name, code, or mobile..."
                      className="w-full bg-transparent outline-none"
                    />
                  </div>
                  {patientHits.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {patientHits.slice(0, 6).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedPatientId(p.id);
                            setWalkInName(p.fullName);
                            setWalkInMobile(p.mobile);
                            setWalkInEmail(p.email || "");
                          }}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-[11px]",
                            selectedPatientId === p.id
                              ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                              : "border-[#E6E2D9] bg-white hover:border-[#1F4D3A]"
                          )}
                        >
                          {p.fullName} ({p.patientCode})
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label>
                    <span className="font-medium text-[#5E6661]">Full Name *</span>
                    <input
                      required
                      type="text"
                      value={walkInName}
                      onChange={(e) => {
                        setSelectedPatientId("");
                        setWalkInName(e.target.value);
                      }}
                      className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2.5 py-2"
                    />
                  </label>
                  <label>
                    <span className="font-medium text-[#5E6661]">Mobile (+91) *</span>
                    <input
                      required
                      type="tel"
                      value={walkInMobile}
                      onChange={(e) => setWalkInMobile(e.target.value)}
                      className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2.5 py-2"
                    />
                  </label>
                  <label>
                    <span className="font-medium text-[#5E6661]">Email (Optional)</span>
                    <input
                      type="email"
                      value={walkInEmail}
                      onChange={(e) => setWalkInEmail(e.target.value)}
                      className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2.5 py-2"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <label>
                    <span className="font-medium text-[#5E6661]">Branch</span>
                    <select
                      value={walkInBranchId}
                      onChange={(e) => setWalkInBranchId(e.target.value)}
                      className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2 py-2"
                    >
                      {catalog?.branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="font-medium text-[#5E6661]">Doctor</span>
                    <select
                      value={walkInDoctorId}
                      onChange={(e) => setWalkInDoctorId(e.target.value)}
                      className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2 py-2"
                    >
                      {catalog?.doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.displayName}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="font-medium text-[#5E6661]">Visit Type</span>
                    <select
                      value={walkInTypeId}
                      onChange={(e) => setWalkInTypeId(e.target.value)}
                      className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2 py-2"
                    >
                      {catalog?.appointmentTypes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.durationMin}m)
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="font-medium text-[#5E6661]">Date</span>
                    <input
                      type="date"
                      value={walkInDate}
                      onChange={(e) => setWalkInDate(e.target.value)}
                      className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2 py-1.5"
                    />
                  </label>
                </div>

                <div>
                  <p className="mb-1.5 font-medium text-[#5E6661]">Select Slot</p>
                  <div className="grid max-h-36 grid-cols-4 gap-1.5 overflow-y-auto">
                    {walkInSlots.map((slot) => (
                      <button
                        key={slot.startAtUtc}
                        type="button"
                        onClick={() => setWalkInSlot(slot)}
                        className={cn(
                          "rounded-[8px] border px-2 py-1.5 text-[11px] font-medium",
                          walkInSlot?.startAtUtc === slot.startAtUtc
                            ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                            : slot.available
                              ? "border-[#E6E2D9] bg-[#FAF8F4]"
                              : "border-amber-200 bg-amber-50 text-amber-900"
                        )}
                      >
                        {slot.label}
                        {!slot.available ? " (Busy)" : ""}
                      </button>
                    ))}
                  </div>
                </div>

                {walkInSlot && !walkInSlot.available && (
                  <div className="rounded-[10px] border border-amber-300 bg-amber-50 p-3 space-y-2 text-amber-900">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <ShieldAlert className="h-4 w-4" />
                      Slot Currently Occupied ({walkInSlot.unavailableReason ?? "busy"})
                    </div>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={overrideConflict}
                        onChange={(e) => setOverrideConflict(e.target.checked)}
                      />
                      Authorized Walk-In Conflict Override (audit logged)
                    </label>
                    {overrideConflict && (
                      <input
                        type="text"
                        required
                        minLength={5}
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        placeholder="Mandatory override reason (min 5 chars)..."
                        className="w-full rounded border border-amber-300 bg-white px-2.5 py-1.5"
                      />
                    )}
                  </div>
                )}

                <label className="block">
                  <span className="font-medium text-[#5E6661]">Walk-In Operational Note</span>
                  <input
                    type="text"
                    value={walkInNotes}
                    onChange={(e) => setWalkInNotes(e.target.value)}
                    placeholder="Reason for visit or arrival note (non-clinical)..."
                    className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2.5 py-2"
                  />
                </label>

                <div className="flex justify-end gap-2 border-t border-[#F3F1EC] pt-3">
                  <button
                    type="button"
                    onClick={() => setWalkInOpen(false)}
                    className="rounded-[9px] border border-[#E6E2D9] px-3.5 py-2 font-semibold text-[#5E6661]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-[9px] bg-[#1F4D3A] px-4 py-2 font-semibold text-white disabled:opacity-50"
                  >
                    {busy ? "Creating..." : "Register Walk-In"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-[16px] border border-[#E6E2D9] bg-white p-5 shadow-xl space-y-4 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#1F2421]">
                  Reschedule {rescheduleTarget.patientName}
                </h3>
                <p className="text-[#5E6661]">{rescheduleTarget.bookingReference}</p>
              </div>
              <button type="button" onClick={() => setRescheduleTarget(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="date"
              value={rescheduleDate}
              onChange={(e) => setRescheduleDate(e.target.value)}
              className="w-full rounded-[8px] border border-[#E6E2D9] px-3 py-2"
            />
            <div className="grid max-h-40 grid-cols-3 gap-2 overflow-y-auto">
              {rescheduleSlots
                .filter((s) => s.available)
                .map((slot) => (
                  <button
                    key={slot.startAtUtc}
                    type="button"
                    onClick={() => setRescheduleSlot(slot)}
                    className={cn(
                      "inline-flex items-center justify-center gap-1 rounded-[8px] border px-2 py-2 font-medium",
                      rescheduleSlot?.startAtUtc === slot.startAtUtc
                        ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                        : "border-[#E6E2D9] bg-[#FAF8F4]"
                    )}
                  >
                    <Clock className="h-3 w-3" />
                    {slot.label}
                  </button>
                ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-[8px] border border-[#E6E2D9] px-3 py-1.5 font-semibold"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!rescheduleSlot || busy}
                onClick={handleConfirmReschedule}
                className="rounded-[8px] bg-[#1F4D3A] px-3.5 py-1.5 font-semibold text-white disabled:opacity-50"
              >
                Confirm Reschedule
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
