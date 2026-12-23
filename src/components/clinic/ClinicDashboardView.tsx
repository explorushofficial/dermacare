"use client";

import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  CalendarCheck2,
  Camera,
  Check,
  Clock,
  Radar,
  RefreshCw,
  Stethoscope,
  SunMoon,
  Users,
  X,
} from "lucide-react";
import { LiveQueueBoard } from "@/components/scheduling/LiveQueueBoard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import type {
  AppNotification,
  AppointmentRecord,
  AppointmentStatus,
} from "@/types/scheduling";
import { cn } from "@/utils/cn";
import { useClinicState } from "./ClinicStateProvider";

function getKolkataTodayYmd(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

const WEEKDAYS = [
  { short: "S", full: "Sunday", dow: 0 },
  { short: "M", full: "Monday", dow: 1 },
  { short: "T", full: "Tuesday", dow: 2 },
  { short: "W", full: "Wednesday", dow: 3 },
  { short: "T", full: "Thursday", dow: 4 },
  { short: "F", full: "Friday", dow: 5 },
  { short: "S", full: "Saturday", dow: 6 },
];

function WeeklyLoadCard({
  appointments,
  loading,
}: {
  appointments: AppointmentRecord[];
  loading: boolean;
}) {
  const [selectedDay, setSelectedDay] = useState<number>(() =>
    new Date().getDay()
  );

  const dayCounts = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    for (const apt of appointments) {
      if (!apt.localDate || apt.status === "Cancelled") continue;
      const d = new Date(`${apt.localDate}T12:00:00`);
      if (!Number.isNaN(d.getTime())) {
        counts[d.getDay()] += 1;
      }
    }
    return counts;
  }, [appointments]);

  const maxCount = Math.max(1, ...dayCounts);
  const selectedInfo = WEEKDAYS[selectedDay] ?? WEEKDAYS[0];
  const selectedCount = dayCounts[selectedDay] ?? 0;

  return (
    <section className="flex flex-col rounded-[20px] bg-[#FDFDFC] p-5 shadow-[0_1px_2px_rgb(19_26_21/.04),0_8px_24px_-12px_rgb(19_26_21/.10)]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#131A15]">
            Appointment Activity
          </h2>
          <p className="text-xs text-[#646D67]">
            {loading
              ? "Loading schedule distribution..."
              : `${selectedInfo.full}: ${selectedCount} ${selectedCount === 1 ? "booking" : "bookings"}`}
          </p>
        </div>
        <span className="rounded-full bg-[#E3EEE8] px-2.5 py-1 text-[11px] font-semibold text-[#1F4D3A]">
          By Weekday
        </span>
      </div>

      <ol className="mt-5 grid min-h-[152px] flex-1 grid-cols-7 gap-2.5">
        {WEEKDAYS.map((day, idx) => {
          const count = dayCounts[idx] ?? 0;
          const pct = count === 0 ? 34 : Math.max(38, Math.round((count / maxCount) * 100));
          const isSelected = selectedDay === idx;
          return (
            <li key={day.full} className="grid grid-rows-[1fr_auto] gap-2">
              <button
                type="button"
                aria-label={`${day.full}: ${count} bookings`}
                aria-pressed={isSelected}
                onMouseEnter={() => setSelectedDay(idx)}
                onFocus={() => setSelectedDay(idx)}
                onClick={() => setSelectedDay(idx)}
                style={{ height: `${pct}%` }}
                className="relative min-h-9 w-full self-end overflow-hidden rounded-full transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A]"
              >
                <span
                  className={cn(
                    "absolute inset-0 rounded-[inherit] transition-opacity",
                    count === 0
                      ? "bg-[repeating-linear-gradient(-45deg,#8D9A92_0_2.4px,transparent_2.4px_8px)] shadow-[inset_0_0_0_1.5px_rgba(141,154,146,0.35)]"
                      : isSelected
                        ? "bg-[#0E281D]"
                        : idx % 2 === 0
                          ? "bg-[#1F4D3A]"
                          : "bg-[#4D8A70]"
                  )}
                />
              </button>
              <span
                className={cn(
                  "text-center text-xs",
                  isSelected
                    ? "font-semibold text-[#131A15]"
                    : "text-[#6C756F]"
                )}
              >
                {day.short}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ScheduleProgressGauge({
  completed,
  active,
  pending,
}: {
  completed: number;
  active: number;
  pending: number;
}) {
  const rawId = useId();
  const patternId = `dc-hatch-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const total = completed + active + pending;
  const completedPct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const activePct = total > 0 ? (active / total) * 100 : 0;
  const pendingPct = total > 0 ? (pending / total) * 100 : 0;
  const completedLen = total > 0 ? (completed / total) * 100 : 0;

  const arcPath = "M32 120a98 98 0 0 1 196 0";

  return (
    <section className="flex flex-col rounded-[20px] bg-[#FDFDFC] p-5 shadow-[0_1px_2px_rgb(19_26_21/.04),0_8px_24px_-12px_rgb(19_26_21/.10)]">
      <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#131A15]">
        Visit Progress
      </h2>

      <div className="relative mx-auto mt-3 grid w-full max-w-[230px] flex-1 place-items-end">
        <svg
          viewBox="0 0 260 142"
          className="h-auto w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id={patternId}
              patternUnits="userSpaceOnUse"
              width="8"
              height="8"
            >
              <rect width="8" height="8" fill="#FDFDFC" />
              <path
                d="M-2 2l4-4M0 8l8-8M6 10l4-4"
                stroke="#8D9A92"
                strokeWidth="2"
              />
            </pattern>
          </defs>
          <path
            d={arcPath}
            pathLength={100}
            fill="none"
            stroke="#EEF1EE"
            strokeWidth={40}
            strokeLinecap="round"
          />
          {pendingPct > 0.5 && (
            <path
              d={arcPath}
              pathLength={100}
              fill="none"
              stroke={`url(#${patternId})`}
              strokeWidth={40}
              strokeLinecap="round"
              strokeDasharray={`${pendingPct} 100`}
              strokeDashoffset={-(completedLen + activePct)}
            />
          )}
          {activePct > 0.5 && (
            <path
              d={arcPath}
              pathLength={100}
              fill="none"
              stroke="#0E281D"
              strokeWidth={40}
              strokeLinecap="round"
              strokeDasharray={`${activePct} 100`}
              strokeDashoffset={-completedLen}
            />
          )}
          {completedLen > 0.5 && (
            <path
              d={arcPath}
              pathLength={100}
              fill="none"
              stroke="#1F4D3A"
              strokeWidth={40}
              strokeLinecap="round"
              strokeDasharray={`${completedLen} 100`}
              strokeDashoffset={0}
            />
          )}
        </svg>

        <div className="absolute inset-x-0 bottom-0 text-center">
          <p className="text-[36px] font-semibold leading-none tracking-[-0.04em] text-[#131A15]">
            {completedPct}%
          </p>
          <p className="mt-1 text-xs text-[#646D67]">Visits Completed</p>
        </div>
      </div>

      <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-[#646D67]">
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[#1F4D3A]" />
          Completed ({completed})
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[#0E281D]" />
          Confirmed ({active})
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[repeating-linear-gradient(-45deg,#8D9A92_0_2px,transparent_2px_5px)] shadow-[inset_0_0_0_1px_rgba(141,154,146,0.4)]" />
          Pending ({pending})
        </li>
      </ul>
    </section>
  );
}

export function ClinicDashboardView() {
  const { session } = useClinicState();
  const isDoctor = session.role === "doctor";

  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [patientCount, setPatientCount] = useState<number>(0);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [todayYmd, setTodayYmd] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyAptId, setBusyAptId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadLiveDashboard = useCallback(async () => {
    try {
      const [aptRes, patRes, notifRes] = await Promise.all([
        fetchWithTimeout("/api/scheduling/appointments", { cache: "no-store" }),
        fetchWithTimeout("/api/scheduling/patients", { cache: "no-store" }),
        fetchWithTimeout("/api/scheduling/notifications", { cache: "no-store" }),
      ]);
      const [aptJson, patJson, notifJson] = await Promise.all([
        aptRes.json(),
        patRes.json(),
        notifRes.json(),
      ]);
      if (!aptRes.ok) {
        throw new Error(aptJson?.error?.message || "Failed to load appointments.");
      }
      setAppointments(aptJson?.data?.appointments ?? []);
      setPatientCount((patJson?.data?.patients ?? []).length);
      setNotifications(notifJson?.data?.notifications ?? []);
      setTodayYmd(getKolkataTodayYmd());
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load live clinic records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadLiveDashboard();
    }, 0);
    const interval = setInterval(() => {
      void loadLiveDashboard();
    }, 20000);
    return () => {
      clearTimeout(t);
      clearInterval(interval);
    };
  }, [loadLiveDashboard]);

  const handleRequestAction = async (
    appointmentId: string,
    nextStatus: AppointmentStatus,
    reason?: string
  ) => {
    setBusyAptId(appointmentId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetchWithTimeout("/api/scheduling/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "transition",
          payload: { appointmentId, nextStatus, reason },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to update appointment.");
      }
      setNotice(
        nextStatus === "Confirmed"
          ? "Appointment request accepted and confirmed."
          : `Appointment moved to ${nextStatus}.`
      );
      await loadLiveDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusyAptId(null);
    }
  };

  const handleMarkNotificationsRead = async (notificationId?: string) => {
    try {
      const res = await fetchWithTimeout("/api/scheduling/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId }),
      });
      if (res.ok) {
        const json = await res.json();
        setNotifications(json?.data?.notifications ?? []);
      }
    } catch {
      // non-fatal
    }
  };

  const stats = useMemo(() => {
    const todaysCount = todayYmd
      ? appointments.filter((a) => a.localDate === todayYmd).length
      : 0;
    const pendingList = appointments.filter((a) => a.status === "Pending");
    const confirmedCount = appointments.filter(
      (a) =>
        a.status === "Confirmed" ||
        a.status === "Checked In" ||
        a.status === "In Consultation"
    ).length;
    const completedCount = appointments.filter(
      (a) => a.status === "Completed"
    ).length;
    return {
      totalAppointments: appointments.length,
      todaysCount,
      pendingList,
      confirmedCount,
      completedCount,
    };
  }, [appointments, todayYmd]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const statCards = [
    {
      label: "Today's Appointments",
      value: loading ? "—" : stats.todaysCount,
      sub: `${stats.totalAppointments} total bookings recorded`,
      href: "/doctor/appointments",
      hero: true,
    },
    {
      label: "Active Confirmed",
      value: loading ? "—" : stats.confirmedCount,
      sub: "Upcoming confirmed & checked-in",
      href: "/doctor/appointments?status=Confirmed",
      hero: false,
    },
    {
      label: "Pending Requests",
      value: loading ? "—" : stats.pendingList.length,
      sub: "Awaiting doctor / desk confirmation",
      href: "/doctor/appointments?status=Pending",
      hero: false,
    },
    {
      label: "Registered Patients",
      value: loading ? "—" : patientCount,
      sub: `${stats.completedCount} completed visits`,
      href: "/clinic/patients",
      hero: false,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Fernly-style View Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.035em] text-[#131A15] sm:text-[34px]">
            Welcome, {session.displayName}
          </h1>
          <p className="mt-1.5 text-[14px] text-[#646D67]">
            Dermacare Skin &amp; Hair Clinic · Live Firestore schedules, patient requests &amp; clinical queue.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {isDoctor ? (
            <Link
              href="/clinic/skin-journey"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-b from-[#1F4D3A] to-[#0E281D] px-5 text-sm font-medium text-[#F2F8F4] shadow-sm transition-transform hover:-translate-y-0.5"
            >
              <Camera className="h-4 w-4" />
              Open Skin Journey
            </Link>
          ) : (
            <Link
              href="/clinic/appointments"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-b from-[#1F4D3A] to-[#0E281D] px-5 text-sm font-medium text-[#F2F8F4] shadow-sm transition-transform hover:-translate-y-0.5"
            >
              <CalendarCheck2 className="h-4 w-4" />
              Schedule &amp; Walk-Ins
            </Link>
          )}

          <button
            type="button"
            onClick={() => void loadLiveDashboard()}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#FDFDFC] px-5 text-sm font-medium text-[#131A15] shadow-[inset_0_0_0_1.5px_#0E281D] transition-colors hover:bg-[#E3EEE8]"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            Sync Live Data
          </button>
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadLiveDashboard()}
            className="rounded-full bg-rose-700 px-3.5 py-1 font-semibold text-white hover:bg-rose-800"
          >
            Retry
          </button>
        </div>
      )}

      {notice && (
        <div className="rounded-[16px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {/* 4 Fernly Stat Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card, idx) => (
          <motion.article
            key={card.label}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, delay: idx * 0.04 }}
            whileHover={{ y: -3, transition: { duration: 0.2 } }}
            className={cn(
              "relative flex min-h-[154px] flex-col rounded-[20px] p-5 shadow-[0_1px_2px_rgb(19_26_21/.04),0_8px_24px_-12px_rgb(19_26_21/.10)]",
              card.hero
                ? "bg-gradient-to-br from-[#235842] to-[#0E281D] text-[#F1F8F3]"
                : "bg-[#FDFDFC] text-[#131A15]"
            )}
          >
            <div className="flex items-start justify-between gap-2.5">
              <h2 className="text-[15.5px] font-medium tracking-[-0.015em]">
                {card.label}
              </h2>
              <Link
                href={card.href}
                aria-label={`Open ${card.label}`}
                className={cn(
                  "grid h-9 w-9 shrink-0 place-items-center rounded-full transition-all duration-300 hover:rotate-45",
                  card.hero
                    ? "bg-[#F1F8F3] text-[#0E281D] hover:bg-[#A9C3B0]"
                    : "shadow-[inset_0_0_0_1.5px_currentColor] hover:bg-[#131A15] hover:text-white"
                )}
              >
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <p className="mb-1.5 mt-auto pt-3 tabular-nums text-[42px] font-semibold leading-none tracking-[-0.04em]">
              {card.value}
            </p>
            <p
              className={cn(
                "text-xs",
                card.hero ? "text-[#B9E6CB]" : "text-[#646D67]"
              )}
            >
              {card.sub}
            </p>
          </motion.article>
        ))}
      </div>

      {/* Bento Main Content */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left/Center 8 Columns */}
        <div className="space-y-4 xl:col-span-8">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-7">
              <WeeklyLoadCard appointments={appointments} loading={loading} />
            </div>
            <div className="md:col-span-5">
              <ScheduleProgressGauge
                completed={stats.completedCount}
                active={stats.confirmedCount}
                pending={stats.pendingList.length}
              />
            </div>
          </div>

          {/* Incoming Appointment Requests */}
          <section className="space-y-3 rounded-[20px] bg-[#FDFDFC] p-5 shadow-[0_1px_2px_rgb(19_26_21/.04),0_8px_24px_-12px_rgb(19_26_21/.10)]">
            <div className="flex items-center justify-between border-b border-[#E3E7E4] pb-3">
              <div>
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#131A15]">
                  Incoming Appointment Requests ({stats.pendingList.length})
                </h2>
                <p className="text-xs text-[#646D67]">
                  Accept or decline patient requests booked via `/book`
                </p>
              </div>
              <Link
                href="/doctor/appointments?status=Pending"
                className="inline-flex items-center gap-1 rounded-full bg-[#E3EEE8] px-3 py-1 text-xs font-semibold text-[#1F4D3A] hover:bg-[#CBE0D4]"
              >
                Open Calendar
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {stats.pendingList.length === 0 ? (
              <p className="py-5 text-center text-xs text-[#646D67]">
                No pending appointment requests right now. New online bookings will appear here automatically.
              </p>
            ) : (
              <div className="space-y-2.5">
                {stats.pendingList.slice(0, 6).map((apt) => (
                  <div
                    key={apt.id}
                    className="flex flex-col gap-3 rounded-[16px] border border-[#E3E7E4] bg-[#F5F6F5] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#131A15]">
                          {apt.patientName}
                        </span>
                        <span className="font-mono text-[11px] text-[#646D67]">
                          {apt.bookingReference}
                        </span>
                        <StatusBadge status={apt.status} />
                      </div>
                      <p className="mt-0.5 text-xs text-[#646D67]">
                        {apt.localDate} at {apt.localTimeLabel} · {apt.appointmentTypeName} · {apt.branchName}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={busyAptId === apt.id}
                        onClick={() => handleRequestAction(apt.id, "Confirmed")}
                        className="inline-flex items-center gap-1 rounded-full bg-[#1F4D3A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={busyAptId === apt.id}
                        onClick={() =>
                          handleRequestAction(
                            apt.id,
                            "Cancelled",
                            "Declined by clinic"
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <LiveQueueBoard />
        </div>

        {/* Right 4 Columns */}
        <div className="space-y-4 xl:col-span-4">
          {/* Notifications */}
          <section className="space-y-3 rounded-[20px] bg-[#FDFDFC] p-5 shadow-[0_1px_2px_rgb(19_26_21/.04),0_8px_24px_-12px_rgb(19_26_21/.10)]">
            <div className="flex items-center justify-between border-b border-[#E3E7E4] pb-2.5">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#1F4D3A]" />
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#131A15]">
                  Notifications ({unreadCount})
                </h2>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMarkNotificationsRead()}
                  className="text-xs font-semibold text-[#1F4D3A] hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#646D67]">
                No notifications yet. Bookings, cancellations, and reschedules appear here.
              </p>
            ) : (
              <ul className="max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
                {notifications.slice(0, 8).map((n) => (
                  <li
                    key={n.id}
                    className={cn(
                      "rounded-[14px] px-3.5 py-2.5 transition-colors",
                      n.read
                        ? "bg-[#F5F6F5] text-[#646D67]"
                        : "bg-[#E3EEE8]/70 text-[#131A15]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#131A15]">
                        {n.title}
                      </span>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => void handleMarkNotificationsRead(n.id)}
                          className="text-[11px] font-semibold text-[#1F4D3A] hover:underline"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 text-[#646D67]">{n.message}</p>
                    <p className="mt-1 text-[10px] text-[#6C756F]">
                      {n.createdAt.slice(0, 16).replace("T", " ")} UTC
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Quick Links & Clinic Modules */}
          <section className="space-y-3 rounded-[20px] bg-[#FDFDFC] p-5 shadow-[0_1px_2px_rgb(19_26_21/.04),0_8px_24px_-12px_rgb(19_26_21/.10)]">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-[#131A15]">
              Clinic Modules &amp; Shortcuts
            </h2>
            <div className="space-y-2">
              {isDoctor && (
                <>
                  <Link
                    href="/clinic/skin-journey"
                    className="flex items-center justify-between rounded-[14px] bg-[#F5F6F5] p-3.5 transition-colors hover:bg-[#E3EEE8]"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#131A15]">
                        Skin Journey &amp; Photo Proof
                      </p>
                      <p className="text-xs text-[#646D67]">
                        FaceMap observations &amp; before/after slider
                      </p>
                    </div>
                    <Camera className="h-4.5 w-4.5 text-[#1F4D3A]" />
                  </Link>

                  <Link
                    href="/clinic/routine-crm"
                    className="flex items-center justify-between rounded-[14px] bg-[#F5F6F5] p-3.5 transition-colors hover:bg-[#E3EEE8]"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#131A15]">
                        AM/PM Routine CRM
                      </p>
                      <p className="text-xs text-[#646D67]">
                        Build routines &amp; review refill alerts
                      </p>
                    </div>
                    <SunMoon className="h-4.5 w-4.5 text-[#1F4D3A]" />
                  </Link>
                </>
              )}

              <Link
                href="/clinic/drop-off-radar"
                className="flex items-center justify-between rounded-[14px] bg-[#F5F6F5] p-3.5 transition-colors hover:bg-[#E3EEE8]"
              >
                <div>
                  <p className="text-sm font-semibold text-[#131A15]">
                    Treatment Drop-Off Radar
                  </p>
                  <p className="text-xs text-[#646D67]">
                    Overdue sessions &amp; follow-up tasks
                  </p>
                </div>
                <Radar className="h-4.5 w-4.5 text-[#1F4D3A]" />
              </Link>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/doctor/availability"
                  className="flex items-center gap-2 rounded-[14px] bg-[#F5F6F5] p-3 text-xs font-semibold text-[#131A15] transition-colors hover:bg-[#E3EEE8]"
                >
                  <Clock className="h-4 w-4 text-[#1F4D3A]" />
                  Hours &amp; Leave
                </Link>
                <Link
                  href="/clinic/patients"
                  className="flex items-center gap-2 rounded-[14px] bg-[#F5F6F5] p-3 text-xs font-semibold text-[#131A15] transition-colors hover:bg-[#E3EEE8]"
                >
                  <Users className="h-4 w-4 text-[#1F4D3A]" />
                  Patient Directory
                </Link>
                <Link
                  href="/doctor/appointments"
                  className="flex items-center gap-2 rounded-[14px] bg-[#F5F6F5] p-3 text-xs font-semibold text-[#131A15] transition-colors hover:bg-[#E3EEE8]"
                >
                  <Stethoscope className="h-4 w-4 text-[#1F4D3A]" />
                  Doctor Calendar
                </Link>
                <Link
                  href="/clinic/appointments"
                  className="flex items-center gap-2 rounded-[14px] bg-[#F5F6F5] p-3 text-xs font-semibold text-[#131A15] transition-colors hover:bg-[#E3EEE8]"
                >
                  <CalendarCheck2 className="h-4 w-4 text-[#1F4D3A]" />
                  Walk-In Desk
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
