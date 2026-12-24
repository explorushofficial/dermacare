"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Bell,
  Calendar as CalendarIcon,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  RefreshCw,
  Stethoscope,
  UserCheck,
  X,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import type { ComputedTimeSlot } from "@/lib/scheduling/availability";
import type {
  AppNotification,
  AppointmentHistoryEntry,
  AppointmentRecord,
  AppointmentStatus,
  AppointmentTypeConfig,
  ClinicBranch,
  SchedulingDoctor,
} from "@/types/scheduling";
import { cn } from "@/utils/cn";

type CalendarView = "day" | "week" | "month" | "agenda";

interface CatalogResponse {
  clinic: { id: string; name: string; timezone: string };
  branches: ClinicBranch[];
  doctors: SchedulingDoctor[];
  appointmentTypes: AppointmentTypeConfig[];
}

interface AppointmentDetailData {
  appointment: AppointmentRecord;
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
    mobile: string;
    email?: string;
    allergies?: string[];
    medicalHistorySummary?: string;
  } | null;
  history: AppointmentHistoryEntry[];
}

const KPI_FILTERS: Array<{
  key: "today" | AppointmentStatus;
  label: string;
  accent: string;
}> = [
  { key: "today", label: "Today", accent: "border-[#1F4D3A]/30 bg-[#E3EEE8]/50" },
  { key: "Confirmed", label: "Confirmed", accent: "border-[#E6E2D9] bg-white" },
  { key: "Pending", label: "Pending Requests", accent: "border-amber-200 bg-amber-50/60" },
  { key: "Checked In", label: "Checked In", accent: "border-teal-200 bg-teal-50/60" },
  { key: "In Consultation", label: "In Consultation", accent: "border-emerald-300 bg-emerald-50/70" },
  { key: "Completed", label: "Completed", accent: "border-[#E6E2D9] bg-[#FAF8F4]" },
  { key: "Cancelled", label: "Cancelled", accent: "border-rose-200 bg-rose-50/50" },
  { key: "No Show", label: "No Shows", accent: "border-orange-200 bg-orange-50/50" },
];

function shiftYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getWeekDates(anchorYmd: string): string[] {
  const [y, m, d] = anchorYmd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay(); // 0=Sun
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(Date.UTC(y, m - 1, d + diffToMonday));
  return Array.from({ length: 7 }, (_, i) => {
    const cur = new Date(monday.getTime() + i * 86400000);
    return cur.toISOString().slice(0, 10);
  });
}

function getMonthGrid(anchorYmd: string): Array<{ ymd: string; inMonth: boolean }> {
  const [y, m] = anchorYmd.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const startOffset = first.getUTCDay() === 0 ? 6 : first.getUTCDay() - 1;
  const gridStart = new Date(first.getTime() - startOffset * 86400000);
  return Array.from({ length: 35 }, (_, i) => {
    const dt = new Date(gridStart.getTime() + i * 86400000);
    return {
      ymd: dt.toISOString().slice(0, 10),
      inMonth: dt.getUTCMonth() === m - 1,
    };
  });
}

function getKolkataTodayYmd(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function DoctorAppointmentsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialStatusParam = searchParams.get("status") as
    | AppointmentStatus
    | "today"
    | null;

  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [todayYmd, setTodayYmd] = useState("");
  const [focusDate, setFocusDate] = useState("");
  const [view, setView] = useState<CalendarView>("week");

  // Filters
  const [kpiFilter, setKpiFilter] = useState<"all" | "today" | AppointmentStatus>(
    initialStatusParam || "all"
  );
  const [branchFilter, setBranchFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [doctorFilter, setDoctorFilter] = useState("");

  // Selected appointment drawer
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AppointmentDetailData | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Reschedule modal/panel state
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentRecord | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState<ComputedTimeSlot[]>([]);
  const [rescheduleSlot, setRescheduleSlot] = useState<ComputedTimeSlot | null>(null);
  const [rescheduleReason, setRescheduleReason] = useState("Doctor schedule adjustment");
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Drag & drop state
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, apptRes, notifRes] = await Promise.all([
        fetchWithTimeout("/api/scheduling/catalog", { cache: "no-store" }).then((r) => r.json()),
        fetchWithTimeout("/api/scheduling/appointments", { cache: "no-store" }).then((r) => r.json()),
        fetchWithTimeout("/api/scheduling/notifications", { cache: "no-store" })
          .then((r) => r.json())
          .catch(() => ({ data: { notifications: [] } })),
      ]);
      if (catRes?.data) {
        setCatalog(catRes.data);
      }
      if (apptRes?.error) {
        throw new Error(apptRes.error.message || "Failed to load appointments.");
      }
      setAppointments(apptRes?.data?.appointments ?? []);
      setNotifications(notifRes?.data?.notifications ?? []);
      const today = getKolkataTodayYmd();
      setTodayYmd((prev) => prev || today);
      setFocusDate((prev) => prev || today);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load doctor schedule.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initTimer = setTimeout(() => {
      void loadData();
    }, 0);
    const timer = setInterval(loadData, 20000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, [loadData]);

  const loadAppointmentDetail = useCallback(async (appointmentId: string) => {
    setSelectedId(appointmentId);
    setLoadingDetail(true);
    try {
      const res = await fetch(
        `/api/scheduling/appointments?appointmentId=${encodeURIComponent(appointmentId)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to load details.");
      }
      setDetail(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load appointment details.");
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  // Load reschedule slots when target/date changes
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
        const day = json?.data?.days?.[0];
        setRescheduleSlots(day?.slots ?? []);
        setRescheduleSlot(null);
      })
      .catch(() => {
        if (!cancelled) setRescheduleSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rescheduleTarget, rescheduleDate]);

  const baseFiltered = useMemo(() => {
    return appointments.filter((a) => {
      if (branchFilter && a.branchId !== branchFilter) return false;
      if (typeFilter && a.appointmentTypeId !== typeFilter) return false;
      if (doctorFilter && a.doctorId !== doctorFilter) return false;
      return true;
    });
  }, [appointments, branchFilter, typeFilter, doctorFilter]);

  const kpiCounts = useMemo(() => {
    const counts: Record<"today" | AppointmentStatus, number> = {
      today: 0,
      Pending: 0,
      Confirmed: 0,
      "Checked In": 0,
      "In Consultation": 0,
      Completed: 0,
      Cancelled: 0,
      "No Show": 0,
      "Affected by Doctor Unavailability": 0,
      "Rescheduling Pending": 0,
      Rescheduled: 0,
      "Awaiting Patient Confirmation": 0,
    };
    for (const a of baseFiltered) {
      if (todayYmd && a.localDate === todayYmd) counts.today += 1;
      counts[a.status] = (counts[a.status] ?? 0) + 1;
    }
    return counts;
  }, [baseFiltered, todayYmd]);

  const visibleAppointments = useMemo(() => {
    return baseFiltered.filter((a) => {
      if (kpiFilter === "all") return true;
      if (kpiFilter === "today") return Boolean(todayYmd && a.localDate === todayYmd);
      return a.status === kpiFilter;
    });
  }, [baseFiltered, kpiFilter, todayYmd]);

  const handleTransition = async (
    appointmentId: string,
    nextStatus: AppointmentStatus,
    reason?: string,
    openConsultation?: boolean
  ) => {
    setBusyAction(`${appointmentId}:${nextStatus}`);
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
        throw new Error(json?.error?.message || "Status transition failed.");
      }
      setNotice(`Appointment moved to ${nextStatus}.`);
      await loadData();
      if (selectedId === appointmentId) {
        await loadAppointmentDetail(appointmentId);
      }
      if (openConsultation) {
        router.push(`/consultations/${appointmentId}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update appointment.");
    } finally {
      setBusyAction(null);
    }
  };

  const openReschedule = (appt: AppointmentRecord, preferredYmd?: string) => {
    setLoadingSlots(true);
    setRescheduleTarget(appt);
    setRescheduleDate(preferredYmd || appt.localDate);
    setRescheduleSlot(null);
    setRescheduleReason("Schedule adjustment");
  };

  const confirmReschedule = async () => {
    if (!rescheduleTarget || !rescheduleSlot) return;
    setBusyAction(`reschedule:${rescheduleTarget.id}`);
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
            reason: rescheduleReason,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Reschedule failed.");
      }
      setNotice(`Rescheduled ${rescheduleTarget.patientName} to ${rescheduleSlot.startAtUtc.slice(0, 10)} ${rescheduleSlot.label}.`);
      const targetId = rescheduleTarget.id;
      setRescheduleTarget(null);
      await loadData();
      if (selectedId === targetId) {
        await loadAppointmentDetail(targetId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reschedule error.");
    } finally {
      setBusyAction(null);
    }
  };

  const onDropOntoDate = (targetYmd: string) => {
    if (!draggingId) return;
    const appt = appointments.find((a) => a.id === draggingId);
    setDraggingId(null);
    if (!appt) return;
    if (appt.status === "Completed" || appt.status === "Cancelled" || appt.status === "No Show") {
      setError(`Cannot reschedule ${appt.status} appointment.`);
      return;
    }
    openReschedule(appt, targetYmd);
  };

  const activeFocus = focusDate || todayYmd;
  const weekDates = useMemo(() => (activeFocus ? getWeekDates(activeFocus) : []), [activeFocus]);
  const monthGrid = useMemo(() => (activeFocus ? getMonthGrid(activeFocus) : []), [activeFocus]);

  const navigateStep = (dir: -1 | 1) => {
    if (!activeFocus) return;
    if (view === "day") setFocusDate(shiftYmd(activeFocus, dir));
    else if (view === "week") setFocusDate(shiftYmd(activeFocus, dir * 7));
    else setFocusDate(shiftYmd(activeFocus, dir * 30));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
            Doctor Scheduling Workspace
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#1F2421]">
            Doctor Appointments &amp; Calendar
          </h1>
          <p className="text-xs text-[#5E6661]">
            Live Firestore schedule · Drag any active appointment onto another date to reschedule with atomic slot validation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/doctor/availability"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
          >
            <CalendarClock className="h-3.5 w-3.5 text-[#1F4D3A]" />
            Manage Availability
          </Link>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <span className="flex items-center gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-lg bg-rose-700 px-3 py-1 font-semibold text-white hover:bg-rose-800"
          >
            Retry
          </button>
        </div>
      )}

      {notifications.some((n) => !n.read) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#1F4D3A]/30 bg-[#E3EEE8]/50 px-4 py-2.5 text-xs text-[#1F2421]">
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
            Mark notifications read
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2 rounded-[12px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 8 Clickable KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {KPI_FILTERS.map((card) => {
          const active = kpiFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setKpiFilter(active ? "all" : card.key)}
              className={cn(
                "rounded-[12px] border p-3 text-left transition-all",
                card.accent,
                active && "ring-2 ring-[#1F4D3A] shadow-sm"
              )}
            >
              <p className="text-[11px] font-medium text-[#5E6661]">{card.label}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-[#1F2421]">
                {kpiCounts[card.key]}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filters + Calendar Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E6E2D9] bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigateStep(-1)}
            className="rounded-[8px] border border-[#E6E2D9] p-1.5 hover:bg-[#FAF8F4]"
            aria-label="Previous"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[110px] text-center text-xs font-semibold text-[#1F2421]">
            {activeFocus || "Loading..."}
          </span>
          <button
            type="button"
            onClick={() => navigateStep(1)}
            className="rounded-[8px] border border-[#E6E2D9] p-1.5 hover:bg-[#FAF8F4]"
            aria-label="Next"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {todayYmd && (
            <button
              type="button"
              onClick={() => setFocusDate(todayYmd)}
              className="rounded-[8px] border border-[#E6E2D9] px-2.5 py-1 text-xs font-medium text-[#1F4D3A] hover:bg-[#E3EEE8]/40"
            >
              Today
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1.5 text-xs"
            aria-label="Filter by branch"
          >
            <option value="">All Branches</option>
            {catalog?.branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1.5 text-xs"
            aria-label="Filter by appointment type"
          >
            <option value="">All Types</option>
            {catalog?.appointmentTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1.5 text-xs"
            aria-label="Filter by doctor"
          >
            <option value="">All Permitted Doctors</option>
            {catalog?.doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.displayName}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] p-0.5 text-xs">
            {(["day", "week", "month", "agenda"] as CalendarView[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={cn(
                  "rounded-[7px] px-2.5 py-1 font-medium capitalize",
                  view === v ? "bg-[#1F4D3A] text-white" : "text-[#5E6661] hover:text-[#1F2421]"
                )}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Calendar Views */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className={cn(selectedId ? "xl:col-span-7" : "xl:col-span-12")}>
          {view === "day" && (
            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card space-y-3">
              <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-2.5">
                <h2 className="text-sm font-semibold text-[#1F2421]">
                  Day Schedule · {activeFocus}
                </h2>
                <span className="text-xs text-[#5E6661]">
                  {visibleAppointments.filter((a) => a.localDate === activeFocus).length} appointment(s)
                </span>
              </div>
              {visibleAppointments.filter((a) => a.localDate === activeFocus).length === 0 ? (
                <p className="py-8 text-center text-xs text-[#5E6661]">
                  No matching appointments for {activeFocus}.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {visibleAppointments
                    .filter((a) => a.localDate === activeFocus)
                    .map((a) => (
                      <div
                        key={a.id}
                        draggable
                        onDragStart={() => setDraggingId(a.id)}
                        onClick={() => loadAppointmentDetail(a.id)}
                        className={cn(
                          "cursor-pointer rounded-[12px] border p-3.5 transition hover:border-[#1F4D3A]",
                          selectedId === a.id
                            ? "border-[#1F4D3A] bg-[#E3EEE8]/30"
                            : "border-[#E6E2D9] bg-[#FAF8F4]"
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-[#1F4D3A] px-2 py-0.5 text-xs font-semibold text-white">
                              {a.localTimeLabel}
                            </span>
                            <span className="text-sm font-semibold text-[#1F2421]">
                              {a.patientName}
                            </span>
                            <span className="font-mono text-[11px] text-[#5E6661]">
                              {a.bookingReference}
                            </span>
                          </div>
                          <StatusBadge status={a.status} />
                        </div>
                        <p className="mt-1.5 text-xs text-[#5E6661]">
                          {a.appointmentTypeName} ({a.durationMin}m) · {a.doctorName} · {a.branchName}
                          {a.roomId ? ` · Room ${a.roomId}` : ""}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {view === "week" && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
              {weekDates.map((ymd) => {
                const dayAppts = visibleAppointments.filter((a) => a.localDate === ymd);
                return (
                  <div
                    key={ymd}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => onDropOntoDate(ymd)}
                    className={cn(
                      "min-h-[220px] rounded-[12px] border bg-white p-2.5 space-y-2",
                      ymd === todayYmd ? "border-[#1F4D3A] bg-[#E3EEE8]/15" : "border-[#E6E2D9]"
                    )}
                  >
                    <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-1.5">
                      <span className="text-[11px] font-semibold text-[#1F2421]">
                        {ymd.slice(5)}
                      </span>
                      <span className="rounded-full bg-[#F3F1EC] px-1.5 py-0.5 text-[10px] font-medium text-[#5E6661]">
                        {dayAppts.length}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {dayAppts.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          draggable
                          onDragStart={() => setDraggingId(a.id)}
                          onClick={() => loadAppointmentDetail(a.id)}
                          className={cn(
                            "w-full rounded-[8px] border p-2 text-left text-[11px] transition hover:border-[#1F4D3A]",
                            selectedId === a.id
                              ? "border-[#1F4D3A] bg-[#E3EEE8]/40"
                              : "border-[#E6E2D9] bg-[#FAF8F4]"
                          )}
                        >
                          <div className="flex items-center justify-between font-semibold text-[#1F4D3A]">
                            <span>{a.localTimeLabel}</span>
                            <span>{a.durationMin}m</span>
                          </div>
                          <p className="mt-0.5 truncate font-medium text-[#1F2421]">
                            {a.patientName}
                          </p>
                          <p className="truncate text-[10px] text-[#5E6661]">
                            {a.appointmentTypeName}
                          </p>
                          <div className="mt-1">
                            <StatusBadge status={a.status} />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {view === "month" && (
            <div className="grid grid-cols-7 gap-2 rounded-[14px] border border-[#E6E2D9] bg-white p-3">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <div key={d} className="pb-1 text-center text-[11px] font-semibold text-[#5E6661]">
                  {d}
                </div>
              ))}
              {monthGrid.map((cell) => {
                const count = visibleAppointments.filter((a) => a.localDate === cell.ymd).length;
                return (
                  <button
                    key={cell.ymd}
                    type="button"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => onDropOntoDate(cell.ymd)}
                    onClick={() => {
                      setFocusDate(cell.ymd);
                      setView("day");
                    }}
                    className={cn(
                      "min-h-[70px] rounded-[10px] border p-2 text-left transition hover:border-[#1F4D3A]",
                      cell.inMonth ? "bg-[#FAF8F4] border-[#E6E2D9]" : "bg-white/60 border-[#F3F1EC] opacity-60",
                      cell.ymd === todayYmd && "ring-1 ring-[#1F4D3A]"
                    )}
                  >
                    <span className="text-[11px] font-semibold text-[#1F2421]">
                      {cell.ymd.slice(8)}
                    </span>
                    {count > 0 && (
                      <div className="mt-2 rounded bg-[#1F4D3A] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {count} appt{count > 1 ? "s" : ""}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {view === "agenda" && (
            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card">
              <h2 className="mb-3 text-sm font-semibold text-[#1F2421]">
                Agenda View ({visibleAppointments.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6E2D9] text-[#5E6661]">
                      <th className="py-2 pr-3">Date &amp; Time</th>
                      <th className="py-2 pr-3">Patient</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Doctor &amp; Branch</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleAppointments.map((a) => (
                      <tr key={a.id} className="border-b border-[#F3F1EC] last:border-0">
                        <td className="py-2.5 pr-3 font-medium">
                          {a.localDate} · {a.localTimeLabel}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-[#1F2421]">{a.patientName}</div>
                          <div className="font-mono text-[10px] text-[#5E6661]">{a.bookingReference}</div>
                        </td>
                        <td className="py-2.5 pr-3">{a.appointmentTypeName}</td>
                        <td className="py-2.5 pr-3">
                          <div>{a.doctorName}</div>
                          <div className="text-[11px] text-[#5E6661]">{a.branchName}</div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => loadAppointmentDetail(a.id)}
                            className="rounded-[8px] border border-[#E6E2D9] px-2.5 py-1 font-semibold text-[#1F4D3A] hover:bg-[#FAF8F4]"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Appointment Details Side Panel */}
        {selectedId && (
          <aside className="xl:col-span-5 rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
            <div className="flex items-start justify-between border-b border-[#F3F1EC] pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1F4D3A]">
                  Appointment Details
                </p>
                <h3 className="text-base font-semibold text-[#1F2421]">
                  {detail?.appointment.patientName ?? "Loading..."}
                </h3>
                {detail?.appointment && (
                  <p className="font-mono text-[11px] text-[#5E6661]">
                    {detail.appointment.bookingReference} · {detail.appointment.patientId}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setDetail(null);
                }}
                className="rounded p-1 hover:bg-[#FAF8F4]"
                aria-label="Close details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {loadingDetail && <p className="text-xs text-[#5E6661]">Loading appointment record...</p>}

            {!loadingDetail && detail && (
              <>
                <div className="flex items-center justify-between">
                  <StatusBadge status={detail.appointment.status} />
                  <span className="text-xs text-[#5E6661]">
                    {detail.appointment.localDate} at {detail.appointment.localTimeLabel} ({detail.appointment.durationMin}m)
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-2.5 rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3 text-xs">
                  <div>
                    <dt className="text-[#5E6661]">Type</dt>
                    <dd className="font-semibold text-[#1F2421]">{detail.appointment.appointmentTypeName}</dd>
                  </div>
                  <div>
                    <dt className="text-[#5E6661]">Branch</dt>
                    <dd className="font-semibold text-[#1F2421]">{detail.appointment.branchName}</dd>
                  </div>
                  <div>
                    <dt className="text-[#5E6661]">Doctor</dt>
                    <dd className="font-semibold text-[#1F2421]">{detail.appointment.doctorName}</dd>
                  </div>
                  <div>
                    <dt className="text-[#5E6661]">Mode</dt>
                    <dd className="font-semibold text-[#1F2421]">{detail.appointment.consultationMode}</dd>
                  </div>
                </dl>

                {detail.patient && (
                  <div className="rounded-[12px] border border-[#E6E2D9] bg-white p-3 text-xs space-y-1.5">
                    <p className="font-semibold text-[#1F2421]">
                      Patient Contact ({detail.patient.patientCode})
                    </p>
                    <p className="text-[#5E6661]">
                      {detail.patient.mobile}
                      {detail.patient.email ? ` · ${detail.patient.email}` : ""}
                    </p>
                    {detail.patient.allergies && detail.patient.allergies.length > 0 && (
                      <p className="rounded bg-rose-50 px-2 py-1 font-medium text-rose-800">
                        Allergies: {detail.patient.allergies.join(", ")}
                      </p>
                    )}
                    {detail.patient.medicalHistorySummary && (
                      <p className="text-[#5E6661]">
                        History: {detail.patient.medicalHistorySummary}
                      </p>
                    )}
                  </div>
                )}

                {detail.appointment.bookingNotes && (
                  <div className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3 text-xs">
                    <p className="font-semibold text-[#1F2421]">Booking Notes</p>
                    <p className="mt-1 text-[#5E6661]">{detail.appointment.bookingNotes}</p>
                  </div>
                )}

                {/* Quick Actions */}
                <div className="space-y-2 border-t border-[#F3F1EC] pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5E6661]">
                    Quick Actions
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {detail.appointment.status === "Pending" && (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => handleTransition(detail.appointment.id, "Confirmed")}
                        className="rounded-[9px] bg-[#1F4D3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E]"
                      >
                        Accept Request
                      </button>
                    )}
                    {detail.appointment.status === "Confirmed" && (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => handleTransition(detail.appointment.id, "Checked In")}
                        className="inline-flex items-center gap-1 rounded-[9px] bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Check In
                      </button>
                    )}
                    {detail.appointment.status === "Checked In" && (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() =>
                          handleTransition(detail.appointment.id, "In Consultation", undefined, true)
                        }
                        className="inline-flex items-center gap-1 rounded-[9px] bg-[#1F4D3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E]"
                      >
                        <Stethoscope className="h-3.5 w-3.5" />
                        Start Consultation
                      </button>
                    )}
                    {detail.appointment.status === "In Consultation" && (
                      <>
                        <Link
                          href={`/consultations/${detail.appointment.id}`}
                          className="inline-flex items-center gap-1 rounded-[9px] border border-[#1F4D3A] px-3 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#E3EEE8]/40"
                        >
                          Open Consultation
                        </Link>
                        <button
                          type="button"
                          disabled={Boolean(busyAction)}
                          onClick={() => handleTransition(detail.appointment.id, "Completed")}
                          className="rounded-[9px] bg-[#1F4D3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E]"
                        >
                          Complete Appointment
                        </button>
                      </>
                    )}
                    {(detail.appointment.status === "Pending" ||
                      detail.appointment.status === "Confirmed") && (
                      <button
                        type="button"
                        onClick={() => openReschedule(detail.appointment)}
                        className="inline-flex items-center gap-1 rounded-[9px] border border-[#E6E2D9] px-3 py-1.5 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
                      >
                        <CalendarIcon className="h-3.5 w-3.5" />
                        Reschedule
                      </button>
                    )}
                    {detail.appointment.status === "Confirmed" && (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() =>
                          handleTransition(detail.appointment.id, "No Show", "Patient did not arrive")
                        }
                        className="rounded-[9px] border border-orange-300 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-800 hover:bg-orange-100"
                      >
                        Mark No Show
                      </button>
                    )}
                    {(detail.appointment.status === "Pending" ||
                      detail.appointment.status === "Confirmed") && (
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() =>
                          handleTransition(
                            detail.appointment.id,
                            "Cancelled",
                            detail.appointment.status === "Pending"
                              ? "Rejected by doctor"
                              : "Cancelled by clinic"
                          )
                        }
                        className="rounded-[9px] border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                      >
                        {detail.appointment.status === "Pending" ? "Reject Request" : "Cancel"}
                      </button>
                    )}
                  </div>
                </div>

                {/* History Audit Trail */}
                <div className="border-t border-[#F3F1EC] pt-3">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#5E6661]">
                    Transition History
                  </p>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto text-[11px]">
                    {detail.history.map((h) => (
                      <div key={h.id} className="rounded bg-[#FAF8F4] px-2.5 py-1.5">
                        <span className="font-semibold text-[#1F2421]">
                          {h.previousStatus ?? "New"} &rarr; {h.newStatus}
                        </span>{" "}
                        <span className="text-[#5E6661]">
                          by {h.actorRole} ({h.at.slice(0, 16).replace("T", " ")})
                        </span>
                        {h.reason && <p className="text-[#5E6661]">Reason: {h.reason}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </aside>
        )}
      </div>

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-[16px] border border-[#E6E2D9] bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-[#1F2421]">
                  Reschedule Appointment
                </h3>
                <p className="text-xs text-[#5E6661]">
                  {rescheduleTarget.patientName} ({rescheduleTarget.bookingReference}) · Atomic slot lock swap
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded p-1 hover:bg-[#FAF8F4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-[#5E6661]">New Date</span>
                <input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => {
                    setLoadingSlots(true);
                    setRescheduleDate(e.target.value);
                  }}
                  className="mt-1 w-full rounded-[9px] border border-[#E6E2D9] px-3 py-2 text-xs"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-[#5E6661]">Reason</span>
                <input
                  type="text"
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  className="mt-1 w-full rounded-[9px] border border-[#E6E2D9] px-3 py-2 text-xs"
                />
              </label>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-[#5E6661]">
                Available Slots on {rescheduleDate}
              </p>
              {loadingSlots ? (
                <p className="text-xs text-[#5E6661]">Checking real-time availability...</p>
              ) : (
                <div className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto">
                  {rescheduleSlots
                    .filter((s) => s.available)
                    .map((slot) => (
                      <button
                        key={slot.startAtUtc}
                        type="button"
                        onClick={() => setRescheduleSlot(slot)}
                        className={cn(
                          "inline-flex items-center justify-center gap-1 rounded-[8px] border px-2 py-2 text-xs font-medium",
                          rescheduleSlot?.startAtUtc === slot.startAtUtc
                            ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                            : "border-[#E6E2D9] bg-[#FAF8F4] hover:border-[#1F4D3A]"
                        )}
                      >
                        <Clock className="h-3 w-3" />
                        {slot.label}
                      </button>
                    ))}
                  {rescheduleSlots.filter((s) => s.available).length === 0 && (
                    <p className="col-span-3 text-xs text-[#5E6661]">
                      No open slots available on {rescheduleDate}.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-[#F3F1EC] pt-3">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-[9px] border border-[#E6E2D9] px-3.5 py-2 text-xs font-semibold text-[#5E6661]"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!rescheduleSlot || Boolean(busyAction)}
                onClick={confirmReschedule}
                className="rounded-[9px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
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
