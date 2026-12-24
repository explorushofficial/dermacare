"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import type { ComputedTimeSlot } from "@/lib/scheduling/availability";
import { canCancelStatus, canRescheduleStatus } from "@/lib/scheduling/state-machine";
import type {
  AppNotification,
  AppointmentRecord,
  AppointmentStatus,
} from "@/types/scheduling";
import { cn } from "@/utils/cn";
import { PatientReschedulingAlerts } from "./PatientReschedulingAlerts";

type PortalAptTab =
  | "Upcoming"
  | "Pending"
  | "Completed"
  | "Cancelled"
  | "No Show";

export function PatientAppointmentsClient() {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [tab, setTab] = useState<PortalAptTab>("Upcoming");

  const [selectedApt, setSelectedApt] = useState<AppointmentRecord | null>(null);
  const [rescheduleTarget, setRescheduleTarget] =
    useState<AppointmentRecord | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState<ComputedTimeSlot[]>(
    []
  );
  const [chosenSlotUtc, setChosenSlotUtc] = useState("");
  const [cancelTarget, setCancelTarget] = useState<AppointmentRecord | null>(
    null
  );
  const [cancelReason, setCancelReason] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  const loadAppointments = useCallback(async () => {
    setError(null);
    try {
      const [res, notifRes] = await Promise.all([
        fetchWithTimeout("/api/scheduling/appointments", { cache: "no-store" }),
        fetchWithTimeout("/api/scheduling/notifications", {
          cache: "no-store",
        }).catch(() => null),
      ]);
      if (res.status === 401) {
        setAuthRequired(true);
        return;
      }
      const json = (await res.json()) as {
        data?: { appointments: AppointmentRecord[] };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(
          json.error?.message ?? "Unable to load appointments."
        );
      }
      setAppointments(json.data.appointments);
      if (notifRes && notifRes.ok) {
        const nj = (await notifRes.json()) as {
          data?: { notifications: AppNotification[] };
        };
        setNotifications(nj.data?.notifications ?? []);
      }
      setAuthRequired(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/scheduling/appointments", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          if (!cancelled) setAuthRequired(true);
          return;
        }
        const json = (await res.json()) as {
          data?: { appointments: AppointmentRecord[] };
          error?: { message?: string };
        };
        if (!res.ok || !json.data) {
          throw new Error(
            json.error?.message ?? "Unable to load appointments."
          );
        }
        if (!cancelled) {
          const list = json.data.appointments;
          setAppointments(list);
          setAuthRequired(false);
          const hasUpcoming = list.some(
            (a) =>
              a.status === "Confirmed" ||
              a.status === "Checked In" ||
              a.status === "In Consultation"
          );
          const hasPending = list.some((a) => a.status === "Pending");
          if (!hasUpcoming && hasPending) {
            setTab("Pending");
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Load error.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Periodic live sync so doctor/receptionist updates appear automatically
    const interval = setInterval(() => {
      if (!cancelled) void loadAppointments();
    }, 15_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [loadAppointments]);

  const tabCounts = useMemo(() => {
    const counts: Record<PortalAptTab, number> = {
      Upcoming: 0,
      Pending: 0,
      Completed: 0,
      Cancelled: 0,
      "No Show": 0,
    };
    for (const a of appointments) {
      if (
        a.status === "Confirmed" ||
        a.status === "Checked In" ||
        a.status === "In Consultation" ||
        a.status === "Rescheduled"
      ) {
        counts.Upcoming += 1;
      } else if (
        a.status === "Pending" ||
        a.status === "Awaiting Patient Confirmation" ||
        a.status === "Rescheduling Pending" ||
        a.status === "Affected by Doctor Unavailability"
      ) {
        counts.Pending += 1;
      } else if (a.status === "Completed") {
        counts.Completed += 1;
      } else if (a.status === "Cancelled") {
        counts.Cancelled += 1;
      } else if (a.status === "No Show") {
        counts["No Show"] += 1;
      }
    }
    return counts;
  }, [appointments]);

  const filtered = useMemo(() => {
    const matches = (status: AppointmentStatus) => {
      if (tab === "Upcoming") {
        return (
          status === "Confirmed" ||
          status === "Checked In" ||
          status === "In Consultation" ||
          status === "Rescheduled"
        );
      }
      if (tab === "Pending") {
        return (
          status === "Pending" ||
          status === "Awaiting Patient Confirmation" ||
          status === "Rescheduling Pending" ||
          status === "Affected by Doctor Unavailability"
        );
      }
      return status === tab;
    };
    return appointments.filter((a) => matches(a.status));
  }, [appointments, tab]);

  const fetchSlotsForReschedule = async (
    apt: AppointmentRecord,
    dateYmd: string
  ) => {
    setRescheduleDate(dateYmd);
    setChosenSlotUtc("");
    const qs = new URLSearchParams({
      clinicId: apt.clinicId,
      branchId: apt.branchId,
      doctorId: apt.doctorId,
      appointmentTypeId: apt.appointmentTypeId,
      date: dateYmd,
      days: "1",
    });
    const res = await fetch(`/api/scheduling/availability?${qs.toString()}`, {
      cache: "no-store",
    });
    const json = (await res.json()) as {
      data?: { days: Array<{ slots: ComputedTimeSlot[] }> };
    };
    setRescheduleSlots(json.data?.days[0]?.slots ?? []);
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget || !chosenSlotUtc) return;
    setBusyAction(true);
    setError(null);
    try {
      const res = await fetch("/api/scheduling/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          payload: {
            appointmentId: rescheduleTarget.id,
            newStartAtUtc: chosenSlotUtc,
            reason: "Rescheduled by patient via portal",
          },
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) throw new Error(json.error?.message ?? "Reschedule failed.");
      setBanner("Appointment rescheduled cleanly with updated slot lock.");
      setRescheduleTarget(null);
      await loadAppointments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reschedule.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setBusyAction(true);
    setError(null);
    try {
      const res = await fetch("/api/scheduling/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "transition",
          payload: {
            appointmentId: cancelTarget.id,
            nextStatus: "Cancelled",
            reason: cancelReason.trim() || "Cancelled by patient via portal",
          },
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) throw new Error(json.error?.message ?? "Cancellation failed.");
      setBanner("Appointment cancelled and time slot released.");
      setCancelTarget(null);
      setCancelReason("");
      await loadAppointments();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel.");
    } finally {
      setBusyAction(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-[#E6E2D9] bg-white p-8 text-center text-sm text-[#5E6661]">
        Loading your appointments...
      </div>
    );
  }

  if (authRequired) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[#E6E2D9] bg-white p-8 text-center">
        <Lock className="mx-auto h-9 w-9 text-[#1F4D3A]" />
        <h1 className="mt-3 text-lg font-semibold text-[#1F2421]">
          Sign in to Manage Appointments
        </h1>
        <p className="mt-1.5 text-sm text-[#5E6661]">
          View upcoming visits, reschedule open slots, and check cancellation history.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link
            href="/login"
            className="rounded-xl bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Patient Login
          </Link>
          <Link
            href="/book"
            className="rounded-xl border border-[#E6E2D9] bg-[#FAF8F4] px-5 py-2.5 text-sm font-semibold text-[#1F2421]"
          >
            Book Appointment
          </Link>
        </div>
      </div>
    );
  }

  const tabs: PortalAptTab[] = [
    "Upcoming",
    "Pending",
    "Completed",
    "Cancelled",
    "No Show",
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E2D9] bg-white p-5">
        <div>
          <Link
            href="/portal"
            className="text-xs font-semibold text-[#1F4D3A] hover:underline"
          >
            ← Back to Patient Portal
          </Link>
          <h1 className="mt-1 text-xl font-semibold text-[#1F2421]">
            My Appointments
          </h1>
          <p className="text-xs text-[#5E6661]">
            Synced directly with your dermatologist&apos;s live Firestore schedule.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadAppointments()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-xs font-medium"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <Link
            href="/book"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
          >
            <Plus className="h-3.5 w-3.5" />
            Book Appointment
          </Link>
        </div>
      </div>

      {banner && (
        <div className="flex items-center justify-between rounded-xl border border-[#BBE0CD] bg-[#E5F3EC] px-4 py-3 text-xs text-[#236247]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {banner}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {notifications.some((n) => !n.read) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1F4D3A]/30 bg-[#E3EEE8]/50 px-4 py-3 text-xs text-[#1F2421]">
          <span className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#1F4D3A] shrink-0" />
            <span>
              <strong>{notifications.find((n) => !n.read)?.title}:</strong>{" "}
              {notifications.find((n) => !n.read)?.message}
            </span>
          </span>
          <button
            type="button"
            onClick={async () => {
              await fetchWithTimeout("/api/scheduling/notifications", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({}),
              }).catch(() => undefined);
              setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
            }}
            className="font-semibold text-[#1F4D3A] hover:underline"
          >
            Mark read
          </button>
        </div>
      )}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadAppointments()}
            className="rounded-lg bg-red-700 px-3 py-1 font-semibold text-white hover:bg-red-800"
          >
            Retry
          </button>
        </div>
      )}

      <PatientReschedulingAlerts onUpdated={loadAppointments} />

      <nav className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap",
              tab === t
                ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                : "border-[#E6E2D9] bg-white text-[#5E6661] hover:bg-[#E3EEE8]"
            )}
          >
            <span>{t}</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                tab === t
                  ? "bg-white/20 text-white"
                  : "bg-[#FAF8F4] text-[#5E6661]"
              )}
            >
              {tabCounts[t]}
            </span>
          </button>
        ))}
      </nav>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E6E2D9] bg-white p-8 text-center text-sm text-[#5E6661]">
          No {tab.toLowerCase()} appointments found.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((apt) => (
            <div
              key={apt.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6E2D9] bg-white p-5"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#1F4D3A]">
                    {apt.bookingReference}
                  </span>
                  <StatusBadge status={apt.status} />
                  {apt.tokenNo && (
                    <span className="rounded bg-[#E3EEE8] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1F4D3A]">
                      Token {apt.tokenNo}
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-[#1F2421]">
                  {apt.appointmentTypeName} · {apt.doctorName}
                </p>
                <p className="flex flex-wrap items-center gap-3 text-xs text-[#5E6661]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-[#1F4D3A]" />
                    {apt.localDate}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#1F4D3A]" />
                    {apt.localTimeLabel} ({apt.durationMin}m)
                  </span>
                  <span>{apt.branchName}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedApt(apt)}
                  className="rounded-lg border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-1.5 text-xs font-medium"
                >
                  View Details
                </button>
                {canRescheduleStatus(apt.status) && (
                  <button
                    type="button"
                    onClick={() => {
                      setRescheduleTarget(apt);
                      void fetchSlotsForReschedule(apt, apt.localDate);
                    }}
                    className="rounded-lg border border-[#1F4D3A]/30 bg-[#E3EEE8] px-3 py-1.5 text-xs font-semibold text-[#1F4D3A]"
                  >
                    Reschedule
                  </button>
                )}
                {canCancelStatus(apt.status) && (
                  <button
                    type="button"
                    onClick={() => setCancelTarget(apt)}
                    className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Details Modal */}
      {selectedApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">
                {selectedApt.bookingReference} Details
              </h2>
              <button
                type="button"
                onClick={() => setSelectedApt(null)}
                className="text-[#5E6661]"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>
            <p>
              <strong>Doctor:</strong> {selectedApt.doctorName}
            </p>
            <p>
              <strong>Branch:</strong> {selectedApt.branchName}
            </p>
            <p>
              <strong>Type:</strong> {selectedApt.appointmentTypeName} (
              {selectedApt.consultationMode})
            </p>
            <p>
              <strong>When:</strong> {selectedApt.localDate} at{" "}
              {selectedApt.localTimeLabel} ({selectedApt.clinicTimezone})
            </p>
            <p>
              <strong>Status:</strong> {selectedApt.status}
            </p>
            {selectedApt.cancellationReason && (
              <p className="text-red-700">
                <strong>Cancellation Reason:</strong>{" "}
                {selectedApt.cancellationReason}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Link
                href="/contact"
                className="rounded-lg border border-[#E6E2D9] px-3 py-1.5 font-medium"
              >
                Contact Clinic
              </Link>
              <button
                type="button"
                onClick={() => setSelectedApt(null)}
                className="rounded-lg bg-[#1F4D3A] px-3 py-1.5 font-semibold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 text-xs">
            <h2 className="text-base font-semibold text-[#1F2421]">
              Reschedule {rescheduleTarget.bookingReference}
            </h2>
            <label className="block font-medium">
              Select New Date
              <input
                type="date"
                value={rescheduleDate}
                onChange={(e) =>
                  void fetchSlotsForReschedule(rescheduleTarget, e.target.value)
                }
                className="mt-1 w-full rounded-lg border border-[#E6E2D9] px-3 py-2"
              />
            </label>
            <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
              {rescheduleSlots.filter((s) => s.available).length === 0 ? (
                <p className="text-[#5E6661]">No available slots on this date.</p>
              ) : (
                rescheduleSlots
                  .filter((s) => s.available)
                  .map((slot) => (
                    <button
                      key={slot.startAtUtc}
                      type="button"
                      onClick={() => setChosenSlotUtc(slot.startAtUtc)}
                      className={cn(
                        "rounded border px-2.5 py-1.5 font-semibold",
                        chosenSlotUtc === slot.startAtUtc
                          ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                          : "border-[#E6E2D9] bg-[#FAF8F4]"
                      )}
                    >
                      {slot.label}
                    </button>
                  ))
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-lg border border-[#E6E2D9] px-3 py-1.5"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!chosenSlotUtc || busyAction}
                onClick={handleConfirmReschedule}
                className="rounded-lg bg-[#1F4D3A] px-4 py-1.5 font-semibold text-white disabled:opacity-50"
              >
                {busyAction ? "Updating..." : "Confirm Reschedule"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 text-xs">
            <h2 className="text-base font-semibold text-[#1F2421]">
              Cancel Appointment {cancelTarget.bookingReference}?
            </h2>
            <p className="text-[#5E6661]">
              The time slot will be released immediately for other patients.
            </p>
            <textarea
              rows={2}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Optional cancellation reason..."
              className="w-full rounded-lg border border-[#E6E2D9] px-3 py-2"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="rounded-lg border border-[#E6E2D9] px-3 py-1.5"
              >
                Keep Appointment
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={handleConfirmCancel}
                className="rounded-lg bg-red-700 px-4 py-1.5 font-semibold text-white"
              >
                {busyAction ? "Cancelling..." : "Confirm Cancellation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
