"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  CalendarCheck2,
  CalendarClock,
  Clock,
  Plus,
  Settings2,
  Sliders,
  Stethoscope,
  UserPlus,
  Users,
} from "lucide-react";
import { KpiCard } from "@/components/ui/KpiCard";
import { useWorkspace } from "@/components/layout/WorkspaceProvider";
import { AppointmentAnalyticsCard } from "./AppointmentAnalyticsCard";
import { QuickAppointmentModal } from "./QuickAppointmentModal";
import { RecentActivityCard } from "./RecentActivityCard";
import { RecentRegistrationsCard } from "./RecentRegistrationsCard";
import { LiveQueueBoard } from "@/components/scheduling/LiveQueueBoard";
import { TodayScheduleCard } from "./TodayScheduleCard";
import { UpcomingFollowUpsCard } from "./UpcomingFollowUpsCard";

export function DashboardOverview() {
  const { activeClinic, patients, appointments, followUps, activeUserLabel } =
    useWorkspace();
  const [quickOpen, setQuickOpen] = useState(false);

  const kpis = useMemo(() => {
    const totalPatients = patients.length;
    const newPatients = patients.filter((p) => p.isNewThisMonth).length;
    const todaysAppointments = appointments.length;
    const activeToday = appointments.filter(
      (a) => a.status !== "Cancelled" && a.status !== "No Show"
    ).length;
    const pendingFollowUps = followUps.filter(
      (f) => f.status === "pending" || f.status === "overdue"
    ).length;
    const overdueFollowUps = followUps.filter(
      (f) => f.status === "overdue"
    ).length;

    return {
      totalPatients,
      newPatients,
      todaysAppointments,
      activeToday,
      pendingFollowUps,
      overdueFollowUps,
    };
  }, [appointments, followUps, patients]);

  const greetingName = activeUserLabel.split(" · ")[0];

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight text-[#1F2421]">
            Welcome back, {greetingName}
          </h1>
          <p className="mt-1 text-[13.5px] text-[#5E6661]">
            {activeClinic.name} · {activeClinic.branchName} ·{" "}
            <span className="font-medium text-[#1F4D3A]">
              {activeClinic.timezone}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3.5 py-2 text-[13px] font-medium text-[#1F2421] shadow-card transition-colors hover:border-[#A9C3B0] hover:bg-[#FAF8F4]"
          >
            <Settings2 className="h-4 w-4 text-[#1F4D3A]" />
            Clinic Onboarding
          </Link>
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-[13px] font-semibold text-white shadow-card transition-colors hover:bg-[#183D2E]"
          >
            <Plus className="h-4 w-4" />
            Quick Appointment
          </button>
        </div>
      </div>

      {/* Plain-English Quick Actions Bar */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
              See today&apos;s visits &amp; start consultations
            </p>
          </div>
        </Link>
        <Link
          href="/appointments"
          className="flex items-center gap-3 rounded-[14px] border border-[#E6E2D9] bg-white p-3.5 shadow-card transition hover:border-[#1F4D3A]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E3EEE8] text-[#1F4D3A]">
            <CalendarCheck2 className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1F2421]">Reception &amp; Walk-Ins</p>
            <p className="text-[11px] text-[#5E6661] truncate">
              Check patients in &amp; register walk-ins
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
            <p className="text-xs font-semibold text-[#1F2421]">Doctor Hours &amp; Leave</p>
            <p className="text-[11px] text-[#5E6661] truncate">
              Set consultation shifts &amp; block dates
            </p>
          </div>
        </Link>
        <Link
          href="/settings"
          className="flex items-center gap-3 rounded-[14px] border border-[#E6E2D9] bg-white p-3.5 shadow-card transition hover:border-[#1F4D3A]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#E3EEE8] text-[#1F4D3A]">
            <Sliders className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1F2421]">Clinic Rules &amp; Reports</p>
            <p className="text-[11px] text-[#5E6661] truncate">
              Policies, booking types &amp; analytics
            </p>
          </div>
        </Link>
      </div>

      {/* 4 Core Overview KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Patients"
          value={kpis.totalPatients}
          sublabel="Active clinic records (demo)"
          href="/patients"
          icon={Users}
          accent="forest"
          badgeText="Directory"
        />
        <KpiCard
          label="New Patients"
          value={kpis.newPatients}
          sublabel="Registered this month (demo)"
          href="/patients?filter=new"
          icon={UserPlus}
          accent="sage"
          badgeText="New list"
        />
        <KpiCard
          label="Today's Appointments"
          value={kpis.todaysAppointments}
          sublabel={`${kpis.activeToday} active in today's queue`}
          href="/appointments"
          icon={CalendarClock}
          accent="teal"
          badgeText="Schedule"
        />
        <KpiCard
          label="Pending Follow-ups"
          value={kpis.pendingFollowUps}
          sublabel={
            kpis.overdueFollowUps > 0
              ? `${kpis.overdueFollowUps} overdue attention needed`
              : "All recalls on track"
          }
          href="/follow-ups?status=pending"
          icon={BellRing}
          accent="amber"
          badgeText="Follow-ups"
        />
      </div>

      {/* Main 2-column dashboard grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Primary left column */}
        <div className="space-y-6 xl:col-span-7">
          <LiveQueueBoard />
          <TodayScheduleCard />
          <UpcomingFollowUpsCard />
        </div>

        {/* Secondary right column */}
        <div className="space-y-6 xl:col-span-5">
          <AppointmentAnalyticsCard />
          <RecentRegistrationsCard />
          <RecentActivityCard />
        </div>
      </div>

      <QuickAppointmentModal
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
      />
    </div>
  );
}
