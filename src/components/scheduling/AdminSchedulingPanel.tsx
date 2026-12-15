"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Plus,
  Save,
  Sliders,
} from "lucide-react";
import type {
  AppointmentTypeConfig,
  ClinicBranch,
  ReminderJob,
  SchedulingDoctor,
  SchedulingSettings,
  WaitlistEntry,
} from "@/types/scheduling";
import { formatInrFromPaise } from "@/utils/format";

interface SchedulingAnalytics {
  totalBookings: number;
  confirmedCount: number;
  completedCount: number;
  cancelledCount: number;
  noShowCount: number;
  rescheduledCount: number;
  walkInCount: number;
  cancellationRatePct: number;
  noShowRatePct: number;
  reschedulingRatePct: number;
  averageDailyAppointments: number;
  byDoctor: Array<{ doctorId: string; doctorName: string; total: number; completed: number; bookedMinutes: number }>;
  byBranch: Array<{ branchId: string; branchName: string; total: number }>;
  byType: Array<{ typeId: string; typeName: string; total: number }>;
  peakHours: Array<{ hourLabel: string; count: number }>;
}

interface AdminSettingsResponse {
  branches: ClinicBranch[];
  allBranches: ClinicBranch[];
  doctors: SchedulingDoctor[];
  allAppointmentTypes: AppointmentTypeConfig[];
  settings: SchedulingSettings;
  analytics: SchedulingAnalytics;
  waitlist: WaitlistEntry[];
  reminders: ReminderJob[];
}

export function AdminSchedulingPanel() {
  const [data, setData] = useState<AdminSettingsResponse | null>(null);
  const [settings, setSettings] = useState<SchedulingSettings | null>(null);
  const [branchFilter, setBranchFilter] = useState("");
  const [doctorFilter, setDoctorFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // New appointment type quick form
  const [typeName, setTypeName] = useState("");
  const [typeDesc, setTypeDesc] = useState("");
  const [typeDuration, setTypeDuration] = useState(30);
  const [typeBuffer, setTypeBuffer] = useState(5);
  const [typeFeeRupees, setTypeFeeRupees] = useState(900);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSettingsAndAnalytics = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (branchFilter) qs.set("branchId", branchFilter);
      if (doctorFilter) qs.set("doctorId", doctorFilter);
      if (dateFrom) qs.set("dateFrom", dateFrom);
      if (dateTo) qs.set("dateTo", dateTo);
      const res = await fetch(`/api/scheduling/settings?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401 || res.status === 403) {
        return;
      }
      const json = await res.json();
      if (res.ok && json?.data) {
        setData(json.data);
        setSettings(json.data.settings);
      }
    } catch {
      // ignore unauthenticated SSR/preview fetch
    }
  }, [branchFilter, doctorFilter, dateFrom, dateTo]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadSettingsAndAnalytics();
    }, 0);
    return () => clearTimeout(t);
  }, [loadSettingsAndAnalytics]);

  const savePolicies = async () => {
    if (!settings) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/scheduling/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_settings",
          payload: {
            cancellationWindowHours: settings.cancellationWindowHours,
            rescheduleWindowHours: settings.rescheduleWindowHours,
            advanceBookingDays: settings.advanceBookingDays,
            minBookingNoticeMin: settings.minBookingNoticeMin,
            allowWalkInOverride: settings.allowWalkInOverride,
            queueTokenPrefix: settings.queueTokenPrefix,
            reminderIntervals: settings.reminderIntervals,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to update scheduling policy.");
      }
      setNotice("Scheduling policies saved to Firestore & audited.");
      await loadSettingsAndAnalytics();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save policies.");
    } finally {
      setSaving(false);
    }
  };

  const addAppointmentType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typeName.trim() || !data) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const id = `type_${typeName.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
      const res = await fetch("/api/scheduling/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert_appointment_type",
          payload: {
            id,
            name: typeName.trim(),
            description: typeDesc.trim() || "Clinic consultation type",
            durationMin: typeDuration,
            bufferAfterMin: typeBuffer,
            consultationModes: ["In-clinic", "Online"],
            pricePaise: Math.max(0, Math.round(typeFeeRupees * 100)),
            eligibleDoctorIds: data.doctors.map((d) => d.id),
            branchIds: data.allBranches.map((b) => b.id),
            requiresRoom: false,
            active: true,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not add appointment type.");
      }
      setTypeName("");
      setTypeDesc("");
      setNotice(`Appointment type "${typeName}" saved.`);
      await loadSettingsAndAnalytics();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed saving type.");
    } finally {
      setSaving(false);
    }
  };

  const toggleTypeActive = async (t: AppointmentTypeConfig) => {
    setSaving(true);
    try {
      const res = await fetch("/api/scheduling/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert_appointment_type",
          payload: {
            id: t.id,
            name: t.name,
            description: t.description,
            durationMin: t.durationMin,
            bufferAfterMin: t.bufferAfterMin,
            pricePaise: t.pricePaise,
            requiresRoom: Boolean(t.requiresRoom),
            active: !t.active,
            branchIds: t.branchIds,
            eligibleDoctorIds: t.eligibleDoctorIds,
            consultationModes: t.consultationModes,
          },
        }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json?.error?.message || "Update failed.");
      }
      await loadSettingsAndAnalytics();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not toggle type.");
    } finally {
      setSaving(false);
    }
  };

  if (!data || !settings) {
    return (
      <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card text-xs text-[#5E6661]">
        Admin scheduling configuration &amp; analytics require an authorized Clinic Admin / Doctor session.
      </section>
    );
  }

  const analytics = data.analytics;

  return (
    <div className="space-y-6">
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

      {/* Scheduling Policies */}
      <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F1EC] pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4.5 w-4.5 text-[#1F4D3A]" />
            <h2 className="text-base font-semibold text-[#1F2421]">
              Scheduling Policies &amp; Reminder Rules
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={savePolicies}
            className="inline-flex items-center gap-1.5 rounded-[9px] bg-[#1F4D3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
          >
            <Save className="h-3.5 w-3.5" />
            Save Policies
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
          <label>
            <span className="text-[#5E6661]">Cancel Window (hrs)</span>
            <input
              type="number"
              min={0}
              value={settings.cancellationWindowHours}
              onChange={(e) =>
                setSettings({ ...settings, cancellationWindowHours: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2.5 py-1.5"
            />
          </label>
          <label>
            <span className="text-[#5E6661]">Reschedule Window (hrs)</span>
            <input
              type="number"
              min={0}
              value={settings.rescheduleWindowHours}
              onChange={(e) =>
                setSettings({ ...settings, rescheduleWindowHours: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2.5 py-1.5"
            />
          </label>
          <label>
            <span className="text-[#5E6661]">Advance Limit (days)</span>
            <input
              type="number"
              min={1}
              value={settings.advanceBookingDays}
              onChange={(e) =>
                setSettings({ ...settings, advanceBookingDays: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2.5 py-1.5"
            />
          </label>
          <label>
            <span className="text-[#5E6661]">Min Notice (min)</span>
            <input
              type="number"
              min={0}
              value={settings.minBookingNoticeMin}
              onChange={(e) =>
                setSettings({ ...settings, minBookingNoticeMin: Number(e.target.value) })
              }
              className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2.5 py-1.5"
            />
          </label>
          <label>
            <span className="text-[#5E6661]">Queue Prefix</span>
            <input
              type="text"
              maxLength={6}
              value={settings.queueTokenPrefix}
              onChange={(e) =>
                setSettings({ ...settings, queueTokenPrefix: e.target.value })
              }
              className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-2.5 py-1.5"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-4 text-xs">
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.allowWalkInOverride}
              onChange={(e) =>
                setSettings({ ...settings, allowWalkInOverride: e.target.checked })
              }
            />
            Allow Authorized Walk-In Conflict Overrides
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.reminderIntervals.includes("24h_before")}
              onChange={(e) => {
                const next = new Set(settings.reminderIntervals);
                if (e.target.checked) next.add("24h_before");
                else next.delete("24h_before");
                setSettings({ ...settings, reminderIntervals: Array.from(next) });
              }}
            />
            24h Reminder Job
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.reminderIntervals.includes("2h_before")}
              onChange={(e) => {
                const next = new Set(settings.reminderIntervals);
                if (e.target.checked) next.add("2h_before");
                else next.delete("2h_before");
                setSettings({ ...settings, reminderIntervals: Array.from(next) });
              }}
            />
            2h Reminder Job
          </label>
        </div>
      </section>

      {/* Appointment Types & Branches */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
          <h2 className="border-b border-[#F3F1EC] pb-2 text-base font-semibold text-[#1F2421]">
            Configurable Appointment Types
          </h2>

          <div className="space-y-2 text-xs">
            {data.allAppointmentTypes.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2"
              >
                <div>
                  <p className="font-semibold text-[#1F2421]">
                    {t.name} ({t.durationMin}m + {t.bufferAfterMin}m buffer)
                  </p>
                  <p className="text-[11px] text-[#5E6661]">
                    {t.consultationModes.join(" · ")}
                    {t.pricePaise !== undefined ? ` · ${formatInrFromPaise(t.pricePaise)}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => toggleTypeActive(t)}
                  className="rounded border border-[#E6E2D9] bg-white px-2.5 py-1 text-[11px] font-semibold"
                >
                  {t.active ? "Active" : "Inactive"}
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={addAppointmentType}
            className="space-y-2.5 rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3 text-xs"
          >
            <p className="font-semibold text-[#1F2421]">Add / Update Appointment Type</p>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                type="text"
                value={typeName}
                onChange={(e) => setTypeName(e.target.value)}
                placeholder="Type Name"
                className="rounded border border-[#E6E2D9] bg-white px-2.5 py-1.5"
              />
              <input
                type="text"
                value={typeDesc}
                onChange={(e) => setTypeDesc(e.target.value)}
                placeholder="Short description"
                className="rounded border border-[#E6E2D9] bg-white px-2.5 py-1.5"
              />
              <input
                type="number"
                min={10}
                value={typeDuration}
                onChange={(e) => setTypeDuration(Number(e.target.value))}
                placeholder="Duration min"
                className="rounded border border-[#E6E2D9] bg-white px-2.5 py-1.5"
              />
              <input
                type="number"
                min={0}
                value={typeFeeRupees}
                onChange={(e) => setTypeFeeRupees(Number(e.target.value))}
                placeholder="Fee (INR)"
                className="rounded border border-[#E6E2D9] bg-white px-2.5 py-1.5"
              />
            </div>
            <input
              type="number"
              min={0}
              max={60}
              value={typeBuffer}
              onChange={(e) => setTypeBuffer(Number(e.target.value))}
              placeholder="Buffer min"
              className="w-full rounded border border-[#E6E2D9] bg-white px-2.5 py-1.5"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1 rounded-[8px] bg-[#1F4D3A] px-3 py-1.5 font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Type
            </button>
          </form>
        </section>

        <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
          <div className="flex items-center gap-2 border-b border-[#F3F1EC] pb-2">
            <Building2 className="h-4.5 w-4.5 text-[#1F4D3A]" />
            <h2 className="text-base font-semibold text-[#1F2421]">
              Branches, Rooms &amp; Time Zones
            </h2>
          </div>
          <div className="space-y-2.5 text-xs">
            {data.allBranches.map((b) => (
              <div key={b.id} className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3">
                <div className="flex items-center justify-between font-semibold text-[#1F2421]">
                  <span>{b.name}</span>
                  <span className="font-mono text-[11px] text-[#5E6661]">{b.timezone}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#5E6661]">{b.address}</p>
                <p className="mt-1 text-[11px] text-[#5E6661]">
                  Hours: {b.operatingHours.start} – {b.operatingHours.end} · Rooms:{" "}
                  {b.rooms.join(", ") || "Standard consultation rooms"}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Scheduling Analytics Report */}
      <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F1EC] pb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4.5 w-4.5 text-[#1F4D3A]" />
            <h2 className="text-base font-semibold text-[#1F2421]">
              Scheduling Analytics &amp; Utilization Report (Live Firestore)
            </h2>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded border border-[#E6E2D9] px-2 py-1"
              aria-label="Analytics from date"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded border border-[#E6E2D9] px-2 py-1"
              aria-label="Analytics to date"
            />
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="rounded border border-[#E6E2D9] px-2 py-1"
            >
              <option value="">All Branches</option>
              {data.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              className="rounded border border-[#E6E2D9] px-2 py-1"
            >
              <option value="">All Doctors</option>
              {data.doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.displayName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8 text-xs">
          <div className="rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-2.5">
            <p className="text-[#5E6661]">Total Bookings</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{analytics.totalBookings}</p>
          </div>
          <div className="rounded-[10px] border border-[#E6E2D9] bg-white p-2.5">
            <p className="text-[#5E6661]">Confirmed</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{analytics.confirmedCount}</p>
          </div>
          <div className="rounded-[10px] border border-[#E6E2D9] bg-white p-2.5">
            <p className="text-[#5E6661]">Completed</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{analytics.completedCount}</p>
          </div>
          <div className="rounded-[10px] border border-[#E6E2D9] bg-white p-2.5">
            <p className="text-[#5E6661]">Cancel Rate</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{analytics.cancellationRatePct}%</p>
          </div>
          <div className="rounded-[10px] border border-[#E6E2D9] bg-white p-2.5">
            <p className="text-[#5E6661]">No-Show Rate</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{analytics.noShowRatePct}%</p>
          </div>
          <div className="rounded-[10px] border border-[#E6E2D9] bg-white p-2.5">
            <p className="text-[#5E6661]">Reschedule Rate</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{analytics.reschedulingRatePct}%</p>
          </div>
          <div className="rounded-[10px] border border-[#E6E2D9] bg-white p-2.5">
            <p className="text-[#5E6661]">Avg Daily Appts</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {analytics.averageDailyAppointments}
            </p>
          </div>
          <div className="rounded-[10px] border border-[#E6E2D9] bg-white p-2.5">
            <p className="text-[#5E6661]">Walk-Ins</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{analytics.walkInCount}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3">
            <p className="mb-2 font-semibold text-[#1F2421]">Doctor Utilization</p>
            {analytics.byDoctor.map((d) => (
              <div key={d.doctorId} className="flex justify-between py-1">
                <span>{d.doctorName}</span>
                <span className="font-semibold">
                  {d.total} ({d.completed} done · {d.bookedMinutes}m)
                </span>
              </div>
            ))}
          </div>
          <div className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3">
            <p className="mb-2 font-semibold text-[#1F2421]">Branch Utilization</p>
            {analytics.byBranch.map((b) => (
              <div key={b.branchId} className="flex justify-between py-1">
                <span>{b.branchName}</span>
                <span className="font-semibold">{b.total}</span>
              </div>
            ))}
          </div>
          <div className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3">
            <p className="mb-2 font-semibold text-[#1F2421]">Appointment Type Mix</p>
            {analytics.byType.map((t) => (
              <div key={t.typeId} className="flex justify-between py-1">
                <span>{t.typeName}</span>
                <span className="font-semibold">{t.total}</span>
              </div>
            ))}
          </div>
          <div className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3">
            <p className="mb-2 font-semibold text-[#1F2421]">Peak Booking Hours</p>
            {analytics.peakHours.map((p) => (
              <div key={p.hourLabel} className="flex justify-between py-1">
                <span>{p.hourLabel}</span>
                <span className="font-semibold">{p.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Reminders & Waitlist Monitor */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
          <div className="rounded-[12px] border border-[#E6E2D9] p-3 space-y-2">
            <p className="flex items-center gap-1.5 font-semibold text-[#1F2421]">
              <Clock className="h-3.5 w-3.5 text-[#1F4D3A]" />
              Reminder Queue ({data.reminders.length})
            </p>
            <div className="max-h-40 space-y-1.5 overflow-y-auto">
              {data.reminders.slice(0, 12).map((r) => (
                <div key={r.id} className="flex justify-between rounded bg-[#FAF8F4] px-2.5 py-1.5">
                  <span>
                    {r.patientId} · {r.intervalLabel} ({r.channel})
                  </span>
                  <span className="font-mono text-[11px] text-[#5E6661]">{r.status}</span>
                </div>
              ))}
              {data.reminders.length === 0 && (
                <p className="text-[#5E6661]">No reminder jobs created yet.</p>
              )}
            </div>
          </div>

          <div className="rounded-[12px] border border-[#E6E2D9] p-3 space-y-2">
            <p className="font-semibold text-[#1F2421]">Waitlist Entries ({data.waitlist.length})</p>
            <div className="max-h-40 space-y-1.5 overflow-y-auto">
              {data.waitlist.slice(0, 12).map((w) => (
                <div key={w.id} className="flex justify-between rounded bg-[#FAF8F4] px-2.5 py-1.5">
                  <span>
                    {w.patientName} ({w.preferredDate})
                  </span>
                  <span className="font-mono text-[11px] text-[#1F4D3A]">{w.status}</span>
                </div>
              ))}
              {data.waitlist.length === 0 && (
                <p className="text-[#5E6661]">No waitlisted patients.</p>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
