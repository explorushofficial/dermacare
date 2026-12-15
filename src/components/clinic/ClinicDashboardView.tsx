"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarClock,
  Camera,
  Clock,
  Radar,
  Stethoscope,
  SunMoon,
  Users,
} from "lucide-react";
import { LiveQueueBoard } from "@/components/scheduling/LiveQueueBoard";
import { useClinicState } from "./ClinicStateProvider";

export function ClinicDashboardView() {
  const {
    session,
    patients,
    appointments,
    photos,
    routines,
    radarTasks,
    auditLog,
  } = useClinicState();

  const isDoctor = session.role === "doctor";
  const openRadarCount = radarTasks.filter(
    (t) => t.status === "pending" || t.status === "contacted"
  ).length;
  const approvedPhotosCount = photos.filter((p) => p.sharedWithPatient).length;
  const publishedRoutinesCount = routines.filter(
    (r) => r.status === "published"
  ).length;

  const cards = [
    {
      label: "Total Clinic Patients",
      value: patients.length,
      sub: "Central single-clinic records (demo)",
      href: "/clinic/patients",
      icon: Users,
    },
    {
      label: "Today's Appointments",
      value: appointments.length,
      sub: `${appointments.filter((a) => a.status === "In Consultation" || a.status === "Checked In").length} waiting / in room`,
      href: "/clinic/appointments",
      icon: CalendarClock,
    },
    ...(isDoctor
      ? [
          {
            label: "Skin Journey Photos",
            value: photos.length,
            sub: `${approvedPhotosCount} approved for patient portal`,
            href: "/clinic/skin-journey",
            icon: Camera,
          },
          {
            label: "Active AM/PM Routines",
            value: publishedRoutinesCount,
            sub: "Published patient regimens",
            href: "/clinic/routine-crm",
            icon: SunMoon,
          },
        ]
      : []),
    {
      label: "Drop-Off Radar Tasks",
      value: openRadarCount,
      sub: `${radarTasks.filter((t) => t.priority === "high" && t.status !== "completed").length} high-priority recalls`,
      href: "/clinic/drop-off-radar",
      icon: Radar,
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
            Dermacare Skin &amp; Hair Clinic · Overview of patients, schedules, and active clinical workflows
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {isDoctor && (
            <Link
              href="/clinic/skin-journey"
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
            >
              <Camera className="h-3.5 w-3.5" />
              Open Skin Journey
            </Link>
          )}
          <Link
            href="/clinic/drop-off-radar"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
          >
            <Radar className="h-3.5 w-3.5 text-[#1F4D3A]" />
            Drop-Off Radar
          </Link>
        </div>
      </div>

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

        {(session.role === "doctor" || session.role === "clinicAdmin") && (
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
        )}

        {(session.role === "doctor" || session.role === "clinicAdmin") && (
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
        )}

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

      {/* Animated KPI Grid */}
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
        {/* Primary: Real-Time Waiting Queue */}
        <div className="xl:col-span-7">
          <LiveQueueBoard />
        </div>

        {/* Feature shortcuts + audit log */}
        <div className="space-y-6 xl:col-span-5">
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
                        AM/PM Routine CRM &amp; Refills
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
                    {openRadarCount} follow-up tasks awaiting outreach or completion
                  </p>
                </div>
                <Radar className="h-4.5 w-4.5 text-[#1F4D3A]" />
              </Link>
            </div>
          </section>

          <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card">
            <h2 className="text-base font-semibold text-[#1F2421]">
              Recent Clinic Activity
            </h2>
            <ul className="mt-3 space-y-3">
              {auditLog.slice(0, 5).map((entry) => (
                <li
                  key={entry.id}
                  className="border-b border-[#F3F1EC] pb-2.5 last:border-0 last:pb-0 text-xs"
                >
                  <p className="text-[#1F2421]">
                    <strong className="font-semibold">{entry.actor}</strong>{" "}
                    <span className="text-[#5E6661]">{entry.summary}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#5E6661]">{entry.at}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
