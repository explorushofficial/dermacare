"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarOff,
  CheckCircle2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import type {
  ClinicBranch,
  DayAvailabilityRule,
  DoctorAvailability,
  DoctorLeave,
  DoctorLeaveType,
  SchedulingDoctor,
} from "@/types/scheduling";
import { cn } from "@/utils/cn";
import { SmartUnavailabilityPanel } from "./SmartUnavailabilityPanel";

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

interface ConflictItem {
  appointmentId: string;
  bookingReference: string;
  patientName: string;
  localDate: string;
  localTimeLabel: string;
  reason: string;
}

function createEmptyWeek(branchId: string): DayAvailabilityRule[] {
  return DAY_NAMES.map((_, i) => ({
    dayOfWeek: i,
    enabled: i !== 0,
    branchId,
    shifts:
      i === 0
        ? []
        : [
            { start: "09:30", end: "13:00" },
            { start: "16:00", end: "19:30" },
          ],
    breaks: i === 0 ? [] : [{ start: "13:00", end: "16:00", label: "Afternoon break" }],
  }));
}

export function DoctorAvailabilityClient() {
  const [doctors, setDoctors] = useState<SchedulingDoctor[]>([]);
  const [branches, setBranches] = useState<ClinicBranch[]>([]);
  const [doctorId, setDoctorId] = useState("");
  const [branchId, setBranchId] = useState("");

  const [weeklyRules, setWeeklyRules] = useState<DayAvailabilityRule[]>(() =>
    createEmptyWeek("branch_indiranagar")
  );
  const [slotIntervalMin, setSlotIntervalMin] = useState(15);
  const [defaultDurationMin, setDefaultDurationMin] = useState(30);
  const [bufferMin, setBufferMin] = useState(5);
  const [advanceBookingDays, setAdvanceBookingDays] = useState(45);
  const [minBookingNoticeMin, setMinBookingNoticeMin] = useState(30);
  const [maxDailyAppointments, setMaxDailyAppointments] = useState(24);
  const [leaves, setLeaves] = useState<DoctorLeave[]>([]);

  // Leave form
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [leaveType, setLeaveType] = useState<DoctorLeaveType>("full_day");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("13:00");
  const [leaveReason, setLeaveReason] = useState("Doctor leave");

  const [pendingAction, setPendingAction] = useState<"availability" | "leave" | null>(null);
  const [conflicts, setConflicts] = useState<ConflictItem[]>([]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/scheduling/catalog", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        const docs: SchedulingDoctor[] = json?.data?.doctors ?? [];
        const brs: ClinicBranch[] = json?.data?.branches ?? [];
        setDoctors(docs);
        setBranches(brs);
        if (docs[0]) setDoctorId(docs[0].id);
        if (brs[0]) setBranchId(brs[0].id);
      })
      .catch(() => setError("Unable to load clinic catalog."));
  }, []);

  const loadAvailability = useCallback(async () => {
    if (!doctorId || !branchId) return;
    try {
      const res = await fetch(
        `/api/scheduling/doctor-availability?doctorId=${encodeURIComponent(doctorId)}&branchId=${encodeURIComponent(branchId)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not load availability.");
      }
      const av: DoctorAvailability | undefined = json?.data?.availability;
      if (av) {
        setWeeklyRules(av.weeklyRules);
        setSlotIntervalMin(av.slotIntervalMin);
        setDefaultDurationMin(av.defaultDurationMin);
        setBufferMin(av.bufferMin);
        setAdvanceBookingDays(av.advanceBookingDays);
        setMinBookingNoticeMin(av.minBookingNoticeMin);
        setMaxDailyAppointments(av.maxDailyAppointments);
      }
      setLeaves(json?.data?.leaves ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load availability.");
    }
  }, [doctorId, branchId]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAvailability();
    }, 0);
    return () => clearTimeout(t);
  }, [loadAvailability]);

  const updateDay = (
    dayOfWeek: number,
    updater: (day: DayAvailabilityRule) => DayAvailabilityRule
  ) => {
    setWeeklyRules((prev) =>
      prev.map((d) => (d.dayOfWeek === dayOfWeek ? updater(d) : d))
    );
  };

  const saveWeeklyAvailability = async (acknowledgeConflicts = false) => {
    if (!doctorId || !branchId) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/scheduling/doctor-availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId,
          branchId,
          slotIntervalMin,
          defaultDurationMin,
          bufferMin,
          advanceBookingDays,
          minBookingNoticeMin,
          maxDailyAppointments,
          weeklyRules: weeklyRules.map((r) => ({ ...r, branchId })),
          acknowledgeConflicts,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to save availability.");
      }
      if (!json.data.saved && json.data.conflicts?.length > 0) {
        setConflicts(json.data.conflicts);
        setPendingAction("availability");
        return;
      }
      setConflicts([]);
      setPendingAction(null);
      setNotice("Weekly working hours & scheduling controls saved to Firestore.");
      await loadAvailability();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error saving schedule.");
    } finally {
      setSaving(false);
    }
  };

  const submitLeave = async (acknowledgeConflicts = false) => {
    if (!doctorId || !branchId || !startDate) {
      setError("Select a leave start date first.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/scheduling/doctor-availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId,
          branchId,
          type: leaveType,
          startDate,
          endDate: leaveType === "vacation" ? endDate || startDate : startDate,
          startTime:
            leaveType === "partial_day" || leaveType === "blocked_slot"
              ? startTime
              : undefined,
          endTime:
            leaveType === "partial_day" || leaveType === "blocked_slot"
              ? endTime
              : undefined,
          reason: leaveReason || "Doctor unavailability",
          acknowledgeConflicts,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not create leave.");
      }
      if (!json.data.saved && json.data.conflicts?.length > 0) {
        setConflicts(json.data.conflicts);
        setPendingAction("leave");
        return;
      }
      setConflicts([]);
      setPendingAction(null);
      setNotice("Leave / blocked interval added.");
      setStartDate("");
      setEndDate("");
      await loadAvailability();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save leave.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveLeave = async (leaveId: string) => {
    if (!doctorId) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/scheduling/doctor-availability?doctorId=${encodeURIComponent(doctorId)}&leaveId=${encodeURIComponent(leaveId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error?.message || "Unable to remove leave.");
      }
      setNotice("Leave entry removed.");
      await loadAvailability();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete leave.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/doctor/appointments"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F4D3A] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Doctor Calendar
          </Link>
          <h1 className="mt-1 text-2xl font-semibold text-[#1F2421]">
            Doctor Availability &amp; Leave Management
          </h1>
          <p className="text-xs text-[#5E6661]">
            Configure multi-shift hours, breaks, buffers, max daily caps, and blocked dates. Confirmed bookings are always protected.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={doctorId}
            onChange={(e) => setDoctorId(e.target.value)}
            className="rounded-[10px] border border-[#E6E2D9] bg-white px-3 py-2 text-xs font-medium"
            aria-label="Select doctor"
          >
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.displayName}
              </option>
            ))}
          </select>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="rounded-[10px] border border-[#E6E2D9] bg-white px-3 py-2 text-xs font-medium"
            aria-label="Select branch"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-[12px] border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-[12px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {conflicts.length > 0 && pendingAction && (
        <div className="rounded-[14px] border border-amber-300 bg-amber-50 p-4 space-y-3">
          <div className="flex items-start gap-2.5 text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold">
                {conflicts.length} Confirmed Appointment Conflict(s) Detected
              </h2>
              <p className="text-xs text-amber-800">
                Existing appointments remain intact. Confirm below to save this schedule change and manage affected visits manually.
              </p>
            </div>
          </div>
          <ul className="space-y-1.5 text-xs text-amber-900">
            {conflicts.map((c) => (
              <li key={c.appointmentId} className="rounded bg-white/80 px-3 py-1.5">
                <strong>{c.patientName}</strong> ({c.bookingReference}) · {c.localDate} at {c.localTimeLabel} · {c.reason}
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                pendingAction === "availability"
                  ? saveWeeklyAvailability(true)
                  : submitLeave(true)
              }
              className="rounded-[9px] bg-amber-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-900"
            >
              Save Anyway (Keep Confirmed Appointments Intact)
            </button>
            <button
              type="button"
              onClick={() => {
                setConflicts([]);
                setPendingAction(null);
              }}
              className="rounded-[9px] border border-amber-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-amber-900"
            >
              Cancel Change
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="xl:col-span-7 rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-5">
          <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-3">
            <h2 className="text-base font-semibold text-[#1F2421]">
              Weekly Consultation Hours
            </h2>
            <button
              type="button"
              disabled={saving}
              onClick={() => saveWeeklyAvailability(false)}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Save Hours
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3.5 sm:grid-cols-5 text-xs">
            <label>
              <span className="text-[#5E6661]">Duration (min)</span>
              <input
                type="number"
                min={10}
                max={120}
                value={defaultDurationMin}
                onChange={(e) => setDefaultDurationMin(Number(e.target.value))}
                className="mt-1 w-full rounded border border-[#E6E2D9] bg-white px-2 py-1.5"
              />
            </label>
            <label>
              <span className="text-[#5E6661]">Buffer (min)</span>
              <input
                type="number"
                min={0}
                max={30}
                value={bufferMin}
                onChange={(e) => setBufferMin(Number(e.target.value))}
                className="mt-1 w-full rounded border border-[#E6E2D9] bg-white px-2 py-1.5"
              />
            </label>
            <label>
              <span className="text-[#5E6661]">Advance (days)</span>
              <input
                type="number"
                min={1}
                max={180}
                value={advanceBookingDays}
                onChange={(e) => setAdvanceBookingDays(Number(e.target.value))}
                className="mt-1 w-full rounded border border-[#E6E2D9] bg-white px-2 py-1.5"
              />
            </label>
            <label>
              <span className="text-[#5E6661]">Min Notice (min)</span>
              <input
                type="number"
                min={0}
                max={2880}
                value={minBookingNoticeMin}
                onChange={(e) => setMinBookingNoticeMin(Number(e.target.value))}
                className="mt-1 w-full rounded border border-[#E6E2D9] bg-white px-2 py-1.5"
              />
            </label>
            <label>
              <span className="text-[#5E6661]">Max Daily Cap</span>
              <input
                type="number"
                min={1}
                max={100}
                value={maxDailyAppointments}
                onChange={(e) => setMaxDailyAppointments(Number(e.target.value))}
                className="mt-1 w-full rounded border border-[#E6E2D9] bg-white px-2 py-1.5"
              />
            </label>
          </div>

          <div className="space-y-3">
            {weeklyRules.map((day) => (
              <div
                key={day.dayOfWeek}
                className={cn(
                  "rounded-[12px] border p-3 text-xs",
                  day.enabled ? "border-[#E6E2D9] bg-white" : "border-[#F3F1EC] bg-[#FAF8F4]/60 opacity-75"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 font-semibold text-[#1F2421]">
                    <input
                      type="checkbox"
                      checked={day.enabled}
                      onChange={(e) =>
                        updateDay(day.dayOfWeek, (d) => ({
                          ...d,
                          enabled: e.target.checked,
                        }))
                      }
                      className="accent-[#1F4D3A]"
                    />
                    {DAY_NAMES[day.dayOfWeek]}
                  </label>

                  {day.enabled && (
                    <button
                      type="button"
                      onClick={() =>
                        updateDay(day.dayOfWeek, (d) => ({
                          ...d,
                          shifts: [...d.shifts, { start: "14:00", end: "17:00" }],
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded border border-[#E6E2D9] px-2 py-1 text-[11px] font-medium text-[#1F4D3A] hover:bg-[#FAF8F4]"
                    >
                      <Plus className="h-3 w-3" />
                      Add Shift
                    </button>
                  )}
                </div>

                {day.enabled && (
                  <div className="mt-2 space-y-2">
                    {day.shifts.map((shift, idx) => (
                      <div key={idx} className="flex flex-wrap items-center gap-2">
                        <span className="w-14 text-[11px] text-[#5E6661]">Shift {idx + 1}</span>
                        <input
                          type="time"
                          value={shift.start}
                          onChange={(e) =>
                            updateDay(day.dayOfWeek, (d) => ({
                              ...d,
                              shifts: d.shifts.map((s, sIdx) =>
                                sIdx === idx ? { ...s, start: e.target.value } : s
                              ),
                            }))
                          }
                          className="rounded border border-[#E6E2D9] px-2 py-1"
                        />
                        <span>to</span>
                        <input
                          type="time"
                          value={shift.end}
                          onChange={(e) =>
                            updateDay(day.dayOfWeek, (d) => ({
                              ...d,
                              shifts: d.shifts.map((s, sIdx) =>
                                sIdx === idx ? { ...s, end: e.target.value } : s
                              ),
                            }))
                          }
                          className="rounded border border-[#E6E2D9] px-2 py-1"
                        />
                        {day.shifts.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDay(day.dayOfWeek, (d) => ({
                                ...d,
                                shifts: d.shifts.filter((_, sIdx) => sIdx !== idx),
                              }))
                            }
                            className="text-rose-600 hover:text-rose-800"
                            aria-label="Remove shift"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="xl:col-span-5 rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
          <div className="flex items-center gap-2 border-b border-[#F3F1EC] pb-3">
            <CalendarOff className="h-4.5 w-4.5 text-[#1F4D3A]" />
            <h2 className="text-base font-semibold text-[#1F2421]">
              Holidays, Leave &amp; Blocked Intervals
            </h2>
          </div>

          <div className="space-y-3 rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3.5 text-xs">
            <label className="block">
              <span className="font-medium text-[#5E6661]">Leave / Block Type</span>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as DoctorLeaveType)}
                className="mt-1 w-full rounded border border-[#E6E2D9] bg-white px-2.5 py-2"
              >
                <option value="full_day">Full-Day Leave</option>
                <option value="partial_day">Partial-Day Leave</option>
                <option value="vacation">Vacation Period</option>
                <option value="emergency">Emergency Unavailability</option>
                <option value="blocked_slot">Custom Blocked Slot</option>
              </select>
            </label>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label>
                <span className="font-medium text-[#5E6661]">
                  {leaveType === "vacation" ? "Start Date" : "Date"}
                </span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 w-full rounded border border-[#E6E2D9] bg-white px-2.5 py-1.5"
                />
              </label>

              {leaveType === "vacation" && (
                <label>
                  <span className="font-medium text-[#5E6661]">End Date</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full rounded border border-[#E6E2D9] bg-white px-2.5 py-1.5"
                  />
                </label>
              )}
            </div>

            {(leaveType === "partial_day" || leaveType === "blocked_slot") && (
              <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className="font-medium text-[#5E6661]">Start Time</span>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1 w-full rounded border border-[#E6E2D9] bg-white px-2 py-1.5"
                  />
                </label>
                <label>
                  <span className="font-medium text-[#5E6661]">End Time</span>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1 w-full rounded border border-[#E6E2D9] bg-white px-2 py-1.5"
                  />
                </label>
              </div>
            )}

            <label className="block">
              <span className="font-medium text-[#5E6661]">Reason</span>
              <input
                type="text"
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                className="mt-1 w-full rounded border border-[#E6E2D9] bg-white px-2.5 py-1.5"
              />
            </label>

            <button
              type="button"
              disabled={saving}
              onClick={() => submitLeave(false)}
              className="w-full rounded-[9px] bg-[#1F4D3A] px-3.5 py-2 font-semibold text-white hover:bg-[#183D2E] disabled:opacity-50"
            >
              Add Leave / Block
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#5E6661]">
              Active Leave &amp; Blocked Dates ({leaves.length})
            </p>
            {leaves.length === 0 ? (
              <p className="text-xs text-[#5E6661]">No leave or blocked dates recorded.</p>
            ) : (
              leaves.map((lv) => (
                <div
                  key={lv.id}
                  className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#1F2421]">
                      {lv.startDate}
                      {lv.endDate !== lv.startDate ? ` to ${lv.endDate}` : ""}
                      {lv.startTime && lv.endTime ? ` (${lv.startTime}-${lv.endTime})` : ""}
                    </p>
                    <p className="text-[11px] text-[#5E6661]">
                      {lv.type.replace("_", " ")} · {lv.reason}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveLeave(lv.id)}
                    className="rounded p-1.5 text-rose-700 hover:bg-rose-50"
                    aria-label="Delete leave"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {doctorId && (
        <SmartUnavailabilityPanel
          doctorId={doctorId}
          branchId={branchId}
          leaves={leaves}
          onChanged={loadAvailability}
        />
      )}
    </div>
  );
}
