"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CalendarCheck2,
  CalendarClock,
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

  const cards = [
    {
      label: "Registered Patients",
      value: loading ? "—" : patientCount,
      sub: "Live Firestore patient records",
      href: "/clinic/patients",
      icon: Users,
    },
    {
      label: "Today's Appointments",
      value: loading ? "—" : stats.todaysCount,
      sub: `${stats.totalAppointments} total bookings recorded`,
      href: "/doctor/appointments",
      icon: CalendarClock,
    },
    {
      label: "Pending Requests",
      value: loading ? "—" : stats.pendingList.length,
      sub: "Awaiting doctor / desk confirmation",
      href: "/doctor/appointments?status=Pending",
      icon: Clock,
    },
    {
      label: "Active Confirmed",
      value: loading ? "—" : stats.confirmedCount,
      sub: "Upcoming confirmed & checked-in visits",
      href: "/doctor/appointments?status=Confirmed",
      icon: CalendarCheck2,
    },
    {
      label: "Completed Visits",
      value: loading ? "—" : stats.completedCount,
      sub: "Consultations finished & audited",
      href: "/doctor/appointments?status=Completed",
      icon: Stethoscope,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-[#1F2421]">
            Welcome, {session.displayName}
          </h1>
          <p className="mt-0.5 text-[13.5px] text-[#5E6661]">
            Dermacare Skin &amp; Hair Clinic · Live Firestore schedules, patient requests &amp; clinical queue
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadLiveDashboard()}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Sync Live Data
          </button>
          {isDoctor && (
            <Link
              href="/clinic/skin-journey"
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
            >
              <Camera className="h-3.5 w-3.5" />
              Open Skin Journey
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadLiveDashboard()}
            className="rounded-lg bg-rose-700 px-3 py-1 font-semibold text-white hover:bg-rose-800"
          >
            Retry
          </button>
        </div>
      )}

      {notice && (
        <div className="rounded-[12px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      {/* Simple Role-Based Quick Start Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/clinic/appointments"
          className="flex items-center gap-3 rounded-[14px] border border-[#E6E2D9] bg-white p-3.5 shadow-card transition hover:border-[#1F4D3A]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E3EEE8] text-[#1F4D3A]">
            <CalendarCheck2 className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1F2421]">Schedule &amp; Walk-Ins</p>
            <p className="text-[11px] text-[#5E6661] truncate">
              Book walk-ins, check in, &amp; reschedule
            </p>
          </div>
        </Link>

        <Link
          href="/doctor/appointments"
          className="flex items-center gap-3 rounded-[14px] border border-[#E6E2D9] bg-white p-3.5 shadow-card transition hover:border-[#1F4D3A]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E3EEE8] text-[#1F4D3A]">
            <Stethoscope className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1F2421]">Doctor Calendar</p>
            <p className="text-[11px] text-[#5E6661] truncate">
              Day/week calendar &amp; consultations
            </p>
          </div>
        </Link>

        <Link
          href="/doctor/availability"
          className="flex items-center gap-3 rounded-[14px] border border-[#E6E2D9] bg-white p-3.5 shadow-card transition hover:border-[#1F4D3A]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E3EEE8] text-[#1F4D3A]">
            <Clock className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1F2421]">Hours &amp; Leave</p>
            <p className="text-[11px] text-[#5E6661] truncate">
              Consultation hours, breaks &amp; leave
            </p>
          </div>
        </Link>

        <Link
          href="/clinic/patients"
          className="flex items-center gap-3 rounded-[14px] border border-[#E6E2D9] bg-white p-3.5 shadow-card transition hover:border-[#1F4D3A]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E3EEE8] text-[#1F4D3A]">
            <Users className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1F2421]">Patient Records</p>
            <p className="text-[11px] text-[#5E6661] truncate">
              Search directory &amp; medical history
            </p>
          </div>
        </Link>
      </div>

      {/* Live KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.04 }}
            >
              <Link
                href={card.href}
                className="group flex h-full flex-col justify-between rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card transition-all hover:border-[#A9C3B0] hover:shadow-elevated"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#5E6661]">
                      {card.label}
                    </p>
                    <p className="mt-1 tabular-nums text-[26px] font-semibold text-[#1F2421]">
                      {card.value}
                    </p>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#E3EEE8] text-[#1F4D3A]">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[#F3F1EC] pt-2.5 text-[11.5px]">
                  <span className="text-[#5E6661] truncate">{card.sub}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#1F4D3A] transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>

      {/* Main content row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Primary: Incoming Requests + Live Queue Board */}
        <div className="space-y-6 xl:col-span-7">
          <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-3">
              <div>
                <h2 className="text-base font-semibold text-[#1F2421]">
                  Incoming Appointment Requests ({stats.pendingList.length})
                </h2>
                <p className="text-xs text-[#5E6661]">
                  Accept or decline patient requests booked via `/book`
                </p>
              </div>
              <Link
                href="/doctor/appointments?status=Pending"
                className="text-xs font-semibold text-[#1F4D3A] hover:underline"
              >
                Open Calendar →
              </Link>
            </div>

            {stats.pendingList.length === 0 ? (
              <p className="py-5 text-center text-xs text-[#5E6661]">
                No pending appointment requests right now. New online bookings will appear here automatically.
              </p>
            ) : (
              <div className="space-y-2.5">
                {stats.pendingList.slice(0, 6).map((apt) => (
                  <div
                    key={apt.id}
                    className="flex flex-col gap-3 rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-[#1F2421]">
                          {apt.patientName}
                        </span>
                        <span className="font-mono text-[11px] text-[#5E6661]">
                          {apt.bookingReference}
                        </span>
                        <StatusBadge status={apt.status} />
                      </div>
                      <p className="mt-0.5 text-xs text-[#5E6661]">
                        {apt.localDate} at {apt.localTimeLabel} · {apt.appointmentTypeName} · {apt.branchName}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyAptId === apt.id}
                        onClick={() => handleRequestAction(apt.id, "Confirmed")}
                        className="inline-flex items-center gap-1 rounded-[9px] bg-[#1F4D3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-50"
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
                        className="inline-flex items-center gap-1 rounded-[9px] border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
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

        {/* Notifications + Clinic Modules */}
        <div className="space-y-6 xl:col-span-5">
          <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-2.5">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#1F4D3A]" />
                <h2 className="text-base font-semibold text-[#1F2421]">
                  Notifications ({unreadCount} unread)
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
              <p className="py-4 text-center text-xs text-[#5E6661]">
                No notifications yet. Bookings, cancellations, and reschedules appear here.
              </p>
            ) : (
              <ul className="max-h-64 space-y-2 overflow-y-auto text-xs">
                {notifications.slice(0, 8).map((n) => (
                  <li
                    key={n.id}
                    className={cn(
                      "rounded-[10px] border px-3 py-2.5",
                      n.read
                        ? "border-[#F3F1EC] bg-[#FAF8F4]/70"
                        : "border-[#1F4D3A]/30 bg-[#E3EEE8]/40"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1F2421]">
                        {n.title}
                      </span>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => void handleMarkNotificationsRead(n.id)}
                          className="text-[11px] font-medium text-[#1F4D3A] hover:underline"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                    <p className="mt-0.5 text-[#5E6661]">{n.message}</p>
                    <p className="mt-1 text-[10px] text-[#5E6661]">
                      {n.createdAt.slice(0, 16).replace("T", " ")} UTC
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
            <h2 className="text-base font-semibold text-[#1F2421]">
              Clinic Modules
            </h2>
            <div className="space-y-2.5">
              {isDoctor && (
                <>
                  <Link
                    href="/clinic/skin-journey"
                    className="flex items-center justify-between rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3.5 hover:border-[#A9C3B0] hover:bg-[#E3EEE8]/40"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1F2421]">
                        Skin Journey &amp; Photo Proof
                      </p>
                      <p className="text-xs text-[#5E6661]">
                        Upload views, FaceMap observations &amp; before/after slider
                      </p>
                    </div>
                    <Camera className="h-4.5 w-4.5 text-[#1F4D3A]" />
                  </Link>

                  <Link
                    href="/clinic/routine-crm"
                    className="flex items-center justify-between rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3.5 hover:border-[#A9C3B0] hover:bg-[#E3EEE8]/40"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1F2421]">
                        AM/PM Routine CRM &amp; Smart Refill
                      </p>
                      <p className="text-xs text-[#5E6661]">
                        Build routines, track depletion &amp; review refill alerts
                      </p>
                    </div>
                    <SunMoon className="h-4.5 w-4.5 text-[#1F4D3A]" />
                  </Link>
                </>
              )}

              <Link
                href="/clinic/drop-off-radar"
                className="flex items-center justify-between rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3.5 hover:border-[#A9C3B0] hover:bg-[#E3EEE8]/40"
              >
                <div>
                  <p className="text-sm font-semibold text-[#1F2421]">
                    Treatment Drop-Off Radar
                  </p>
                  <p className="text-xs text-[#5E6661]">
                    Monitor overdue sessions, missed visits &amp; follow-up tasks
                  </p>
                </div>
                <Radar className="h-4.5 w-4.5 text-[#1F4D3A]" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
