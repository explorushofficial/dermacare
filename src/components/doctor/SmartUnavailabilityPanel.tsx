"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type {
  DoctorLeave,
  ProposedSlotOption,
  ReschedulingBatch,
  UnavailabilityReasonCategory,
} from "@/types/scheduling";
import { cn } from "@/utils/cn";

interface PreviewItem {
  appointmentId: string;
  bookingReference: string;
  patientName: string;
  patientCode: string;
  appointmentTypeName: string;
  branchName: string;
  originalDate: string;
  originalTimeLabel: string;
  status: string;
  feePaise?: number;
  proposedSlot: ProposedSlotOption | null;
  needsReceptionist: boolean;
}

interface PreviewResult {
  doctorName: string;
  reasonText: string;
  idempotencyKey: string;
  alreadyApplied: boolean;
  affectedCount: number;
  proposedCount: number;
  needsInterventionCount: number;
  items: PreviewItem[];
}

const REASON_OPTIONS: Array<{
  value: UnavailabilityReasonCategory;
  label: string;
}> = [
  { value: "medical_emergency", label: "Medical emergency" },
  { value: "personal_emergency", label: "Personal emergency" },
  { value: "planned_leave", label: "Planned leave" },
  { value: "clinic_closure", label: "Clinic closure" },
  { value: "other", label: "Other" },
];

export function SmartUnavailabilityPanel({
  doctorId,
  branchId,
  leaves,
  onChanged,
}: {
  doctorId: string;
  branchId: string;
  leaves: DoctorLeave[];
  onChanged: () => Promise<void>;
}) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("13:00");
  const [reasonCategory, setReasonCategory] =
    useState<UnavailabilityReasonCategory>("planned_leave");
  const [internalNote, setInternalNote] = useState("");
  const [isEmergencyMode, setIsEmergencyMode] = useState(false);

  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [batches, setBatches] = useState<ReschedulingBatch[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadBatches = useCallback(async () => {
    try {
      const res = await fetch("/api/scheduling/smart-reschedule", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        data?: { batches?: ReschedulingBatch[] };
      };
      setBatches(json.data?.batches ?? []);
    } catch {
      // Silent background load
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadBatches();
    }, 0);
    return () => clearTimeout(t);
  }, [loadBatches]);

  const buildPayload = (emergencyFlag: boolean) => ({
    doctorId,
    branchId: branchId || undefined,
    startDate,
    endDate: endDate || startDate,
    allDay,
    startTime: allDay ? undefined : startTime,
    endTime: allDay ? undefined : endTime,
    reasonCategory,
    internalNote: internalNote.trim() || undefined,
    isEmergency: emergencyFlag,
  });

  const handlePreview = async (emergencyFlag: boolean) => {
    if (!doctorId || !startDate) {
      setError("Please select at least a start date first.");
      return;
    }
    setIsEmergencyMode(emergencyFlag);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/scheduling/smart-reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "preview",
          payload: buildPayload(emergencyFlag),
        }),
      });
      const json = (await res.json()) as {
        data?: PreviewResult;
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message || "Failed to preview impact.");
      }
      setPreview(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check affected appointments.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/scheduling/smart-reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          payload: {
            ...buildPayload(isEmergencyMode),
            idempotencyKey: preview.idempotencyKey,
          },
        }),
      });
      const json = (await res.json()) as {
        data?: { deduplicated?: boolean; batch?: ReschedulingBatch };
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to apply unavailability.");
      }
      setPreview(null);
      setNotice(
        json.data?.deduplicated
          ? "This unavailability block was already applied — no duplicate rescheduling records were created."
          : `Unavailability saved. ${json.data?.batch?.affectedAppointmentIds.length ?? 0} affected patient(s) notified with smart replacement proposals.`
      );
      setInternalNote("");
      await Promise.all([onChanged(), loadBatches()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm rescheduling.");
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (leaveId: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/scheduling/smart-reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "restore",
          payload: { doctorId, leaveId },
        }),
      });
      const json = (await res.json()) as {
        data?: { notifiedCount?: number };
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message || "Could not restore availability.");
      }
      setNotice(
        `Doctor availability restored. ${json.data?.notifiedCount ?? 0} pending appointment(s) returned to confirmed status and patients notified.`
      );
      await Promise.all([onChanged(), loadBatches()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restore failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#F3F1EC] pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4.5 w-4.5 text-[#1F4D3A]" />
            <h2 className="text-base font-semibold text-[#1F2421]">
              Smart Unavailability &amp; Automatic Appointment Rescheduling
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#5E6661]">
            Preview affected patients before blocking time. Replacement slots are proposed automatically; patients must confirm explicitly. Consultation fees are never altered.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-[10px] border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-[10px] border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-4 text-xs md:grid-cols-2 xl:grid-cols-4">
        <label>
          <span className="font-medium text-[#5E6661]">Start Date *</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              if (!endDate || endDate < e.target.value) setEndDate(e.target.value);
            }}
            className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 py-1.5"
          />
        </label>

        <label>
          <span className="font-medium text-[#5E6661]">End Date</span>
          <input
            type="date"
            min={startDate || undefined}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 py-1.5"
          />
        </label>

        <label>
          <span className="font-medium text-[#5E6661]">Unavailability Reason</span>
          <select
            value={reasonCategory}
            onChange={(e) =>
              setReasonCategory(e.target.value as UnavailabilityReasonCategory)
            }
            className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 py-1.5"
          >
            {REASON_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="font-medium text-[#5E6661]">
            Internal Note (Optional)
          </span>
          <input
            type="text"
            value={internalNote}
            onChange={(e) => setInternalNote(e.target.value)}
            placeholder="e.g., Attending urgent hospital case"
            className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 py-1.5"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <label className="inline-flex items-center gap-2 font-medium text-[#1F2421]">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
              className="accent-[#1F4D3A]"
            />
            Block entire day(s)
          </label>
          {!allDay && (
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="rounded-[8px] border border-[#E6E2D9] bg-white px-2 py-1"
              />
              <span className="text-[#5E6661]">to</span>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="rounded-[8px] border border-[#E6E2D9] bg-white px-2 py-1"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 md:col-span-2">
          <button
            type="button"
            disabled={busy || !startDate}
            onClick={() => void handlePreview(false)}
            className="rounded-[9px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-50"
          >
            Preview &amp; Auto-Reschedule
          </button>
          <button
            type="button"
            disabled={busy || !startDate}
            onClick={() => {
              setReasonCategory((prev) =>
                prev === "planned_leave" ? "medical_emergency" : prev
              );
              void handlePreview(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-[9px] border border-rose-300 bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Emergency: Cancel &amp; Reschedule Appointments
          </button>
        </div>
      </div>

      {/* Review & Confirm Affected Appointments */}
      {preview && (
        <div
          className={cn(
            "rounded-[14px] border p-4 space-y-3",
            isEmergencyMode
              ? "border-rose-300 bg-rose-50/70"
              : "border-amber-300 bg-amber-50/70"
          )}
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className={cn(
                "mt-0.5 h-5 w-5 shrink-0",
                isEmergencyMode ? "text-rose-700" : "text-amber-700"
              )}
            />
            <div className="space-y-0.5">
              <h3 className="text-sm font-semibold text-[#1F2421]">
                Review Impact: {preview.affectedCount} patient appointment(s) affected
              </h3>
              <p className="text-xs text-[#5E6661]">
                {preview.reasonText} · {preview.proposedCount} proposed replacement slot(s) ·{" "}
                {preview.needsInterventionCount} flagged for receptionist intervention.
                {preview.alreadyApplied && (
                  <strong className="ml-1 text-rose-700">
                    (Already applied — confirming will not create duplicate records.)
                  </strong>
                )}
              </p>
            </div>
          </div>

          {preview.items.length === 0 ? (
            <p className="rounded-[10px] bg-white/80 px-3 py-2 text-xs text-[#5E6661]">
              No active confirmed appointments overlap this unavailability window. Confirming will simply block this time period.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-[10px] border border-[#E6E2D9] bg-white">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6E2D9] bg-[#FAF8F4] text-[#5E6661]">
                    <th className="px-3 py-2">Patient</th>
                    <th className="px-3 py-2">Original Slot</th>
                    <th className="px-3 py-2">Proposed Replacement</th>
                    <th className="px-3 py-2">Fee</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.items.map((item) => (
                    <tr
                      key={item.appointmentId}
                      className="border-b border-[#F3F1EC] last:border-0"
                    >
                      <td className="px-3 py-2">
                        <div className="font-semibold text-[#1F2421]">
                          {item.patientName}
                        </div>
                        <div className="font-mono text-[10px] text-[#5E6661]">
                          {item.bookingReference} · {item.appointmentTypeName}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        {item.originalDate} · {item.originalTimeLabel}
                      </td>
                      <td className="px-3 py-2">
                        {item.proposedSlot ? (
                          <span className="font-semibold text-[#1F4D3A]">
                            {item.proposedSlot.localDate} ·{" "}
                            {item.proposedSlot.localTimeLabel}
                          </span>
                        ) : (
                          <span className="font-medium text-rose-700">
                            No slot found — Receptionist intervention
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-[#5E6661]">
                        {item.feePaise !== undefined
                          ? `₹${(item.feePaise / 100).toFixed(0)} (preserved)`
                          : "Unchanged"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleConfirm()}
              className={cn(
                "rounded-[9px] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50",
                isEmergencyMode
                  ? "bg-rose-700 hover:bg-rose-800"
                  : "bg-[#1F4D3A] hover:bg-[#183D2E]"
              )}
            >
              {busy
                ? "Applying..."
                : `Confirm & Notify ${preview.affectedCount} Patient(s)`}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setPreview(null)}
              className="rounded-[9px] border border-[#E6E2D9] bg-white px-4 py-2 text-xs font-semibold text-[#1F2421]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Restore availability & recent batch log */}
      {(leaves.some((l) => l.active) || batches.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {leaves.filter((l) => l.active).length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-[#5E6661]">
                Restore Availability
              </h3>
              {leaves
                .filter((l) => l.active)
                .map((lv) => (
                  <div
                    key={lv.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#1F2421]">
                        {lv.startDate}
                        {lv.endDate !== lv.startDate ? ` to ${lv.endDate}` : ""}
                        {lv.startTime && lv.endTime
                          ? ` (${lv.startTime}–${lv.endTime})`
                          : ""}
                      </p>
                      <p className="text-[11px] text-[#5E6661]">{lv.reason}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRestore(lv.id)}
                      className="inline-flex items-center gap-1 rounded-[8px] border border-[#1F4D3A]/30 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1F4D3A] hover:bg-[#E3EEE8]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Mark Available Again
                    </button>
                  </div>
                ))}
            </div>
          )}

          {batches.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-[#5E6661]">
                Recent Rescheduling Batches
              </h3>
              {batches.slice(0, 4).map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#1F2421]">
                      {b.startDate}
                      {b.endDate !== b.startDate ? `–${b.endDate}` : ""} ·{" "}
                      {b.affectedAppointmentIds.length} affected
                    </p>
                    <p className="text-[11px] text-[#5E6661]">
                      {b.reason} ({b.proposedCount} proposed,{" "}
                      {b.needsInterventionCount} need desk)
                    </p>
                  </div>
                  <StatusBadge
                    status={b.status === "restored" ? "Completed" : "Rescheduling Pending"}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
