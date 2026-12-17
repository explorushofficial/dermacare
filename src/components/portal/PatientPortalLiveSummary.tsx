"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CalendarCheck2, RefreshCw } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import type { AppNotification, AppointmentRecord } from "@/types/scheduling";
import { cn } from "@/utils/cn";

export function PatientPortalLiveSummary() {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const [aptRes, notifRes] = await Promise.all([
        fetchWithTimeout("/api/scheduling/appointments", { cache: "no-store" }),
        fetchWithTimeout("/api/scheduling/notifications", { cache: "no-store" }),
      ]);
      const [aptJson, notifJson] = await Promise.all([
        aptRes.json(),
        notifRes.json(),
      ]);
      if (aptRes.ok) {
        setAppointments(aptJson?.data?.appointments ?? []);
      }
      if (notifRes.ok) {
        setNotifications(notifJson?.data?.notifications ?? []);
      }
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not sync portal data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadSummary();
    }, 0);
    return () => clearTimeout(t);
  }, [loadSummary]);

  const markRead = async () => {
    try {
      const res = await fetchWithTimeout("/api/scheduling/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const json = await res.json();
        setNotifications(json?.data?.notifications ?? []);
      }
    } catch {
      // non-fatal
    }
  };

  const activeVisits = appointments.filter(
    (a) =>
      a.status === "Pending" ||
      a.status === "Confirmed" ||
      a.status === "Checked In" ||
      a.status === "In Consultation"
  );
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Live Appointments Overview */}
      <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
        <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-2.5">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="h-4.5 w-4.5 text-[#1F4D3A]" />
            <h2 className="text-base font-semibold text-[#1F2421]">
              My Live Appointments ({activeVisits.length} active)
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSummary()}
              className="rounded p-1 hover:bg-[#FAF8F4]"
              aria-label="Refresh appointments"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            </button>
            <Link
              href="/portal/appointments"
              className="text-xs font-semibold text-[#1F4D3A] hover:underline"
            >
              Manage all →
            </Link>
          </div>
        </div>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadSummary()}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        ) : loading ? (
          <p className="py-4 text-xs text-[#5E6661]">Syncing your appointments...</p>
        ) : activeVisits.length === 0 ? (
          <div className="py-4 text-center space-y-2">
            <p className="text-xs text-[#5E6661]">
              You have no active or upcoming appointments right now.
            </p>
            <Link
              href="/book"
              className="inline-block rounded-lg bg-[#1F4D3A] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Book Consultation
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {activeVisits.slice(0, 3).map((apt) => (
              <div
                key={apt.id}
                className="flex items-center justify-between gap-2 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[#1F4D3A]">
                      {apt.bookingReference}
                    </span>
                    <StatusBadge status={apt.status} />
                  </div>
                  <p className="mt-0.5 text-[#1F2421] font-medium">
                    {apt.appointmentTypeName} · {apt.doctorName}
                  </p>
                  <p className="text-[11px] text-[#5E6661]">
                    {apt.localDate} at {apt.localTimeLabel} · {apt.branchName}
                  </p>
                </div>
                <Link
                  href="/portal/appointments"
                  className="shrink-0 rounded-lg border border-[#E6E2D9] bg-white px-2.5 py-1 font-semibold text-[#1F4D3A] hover:border-[#1F4D3A]"
                >
                  Open
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Live Appointment Notifications */}
      <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
        <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-2.5">
          <div className="flex items-center gap-2">
            <Bell className="h-4.5 w-4.5 text-[#1F4D3A]" />
            <h2 className="text-base font-semibold text-[#1F2421]">
              Status Updates ({unreadCount} unread)
            </h2>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markRead()}
              className="text-xs font-semibold text-[#1F4D3A] hover:underline"
            >
              Mark all read
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="py-4 text-center text-xs text-[#5E6661]">
            Updates will appear here when your doctor confirms, reschedules, or completes a visit.
          </p>
        ) : (
          <ul className="max-h-48 space-y-2 overflow-y-auto text-xs">
            {notifications.slice(0, 6).map((n) => (
              <li
                key={n.id}
                className={cn(
                  "rounded-[10px] border px-3 py-2",
                  n.read
                    ? "border-[#F3F1EC] bg-[#FAF8F4]"
                    : "border-[#1F4D3A]/30 bg-[#E3EEE8]/40"
                )}
              >
                <p className="font-semibold text-[#1F2421]">{n.title}</p>
                <p className="mt-0.5 text-[#5E6661]">{n.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
