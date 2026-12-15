"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarCheck2,
  CalendarClock,
  Camera,
  Clock,
  FileText,
  MessageSquare,
  Radar,
  Stethoscope,
  SunMoon,
  Users,
} from "lucide-react";
import { LiveQueueBoard } from "@/components/scheduling/LiveQueueBoard";
import { useClinicState } from "./ClinicStateProvider";

interface DashboardLiveMetrics {
  activeRoutinesCount: number;
  openRefillRequestsCount: number;
  radarOpenCount: number;
  radarHighPriorityCount: number;
}

export function ClinicDashboardView() {
  const { session, patients, appointments, loading, error } = useClinicState();
  const isDoctor = session.role === "doctor";

  const [metrics, setMetrics] = useState<DashboardLiveMetrics>({
    activeRoutinesCount: 0,
    openRefillRequestsCount: 0,
    radarOpenCount: 0,
    radarHighPriorityCount: 0,
  });

  useEffect(() => {
    let active = true;
    const loadExtras = async () => {
      const requests: Promise<void>[] = [
        fetch("/api/drop-off-radar", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((json) => {
            if (!active || !json?.summaryMetrics) return;
            setMetrics((prev) => ({
              ...prev,
              radarOpenCount: json.summaryMetrics.totalPatientsRequiringAttention ?? 0,
              radarHighPriorityCount: json.summaryMetrics.highPriorityTasks ?? 0,
            }));
          })
          .catch(() => undefined),
      ];

      if (isDoctor || session.role === "clinicAdmin") {
        requests.push(
          fetch("/api/routines?scope=crm", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
              if (!active || !json?.metrics) return;
              setMetrics((prev) => ({
                ...prev,
                activeRoutinesCount: json.metrics.activeRoutinesCount ?? 0,
                openRefillRequestsCount: json.metrics.openRefillRequestsCount ?? 0,
              }));
            })
            .catch(() => undefined)
        );
      }

      await Promise.all(requests);
    };
    void loadExtras();
    return () => {
      active = false;
    };
  }, [isDoctor, session.role]);

  const activeQueueCount = appointments.filter(
    (a) => a.status === "In Consultation" || a.status === "Checked In"
  ).length;

  const cards = [
    {
      label: "Total Clinic Patients",
      value: patients.length,
      sub: "Live Firestore patient records",
      href: "/clinic/patients",
      icon: Users,
    },
    {
      label: "Appointments",
      value: appointments.length,
      sub: `${activeQueueCount} checked in / in room`,
      href: "/clinic/appointments",
      icon: CalendarClock,
    },
    ...(isDoctor
      ? [
          {
            label: "Rx & Treatments",
            value: "Open",
            sub: "Issue prescriptions & packages",
            href: "/clinic/prescriptions",
            icon: FileText,
          },
          {
            label: "Active AM/PM Routines",
            value: metrics.activeRoutinesCount,
            sub: `${metrics.openRefillRequestsCount} open refill request(s)`,
            href: "/clinic/routine-crm",
            icon: SunMoon,
          },
        ]
      : []),
    {
      label: "Drop-Off Radar",
      value: metrics.radarOpenCount,
      sub: `${metrics.radarHighPriorityCount} high-priority recall(s)`,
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
            Dermacare Skin &amp; Hair Clinic · Live Firebase workspace synced with Patient Portal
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
            href="/clinic/messages"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[#1F4D3A]" />
            Patient Messages
          </Link>
          <Link
            href="/clinic/drop-off-radar"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
          >
            <Radar className="h-3.5 w-3.5 text-[#1F4D3A]" />
            Drop-Off Radar
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-[12px] border border-[#E4BFBF] bg-[#F8EAEA] px-4 py-3 text-xs text-[#8F3737]">
          {error}
        </div>
      )}

      {/* Quick Start Row */}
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
              Add patients &amp; manage portal data
            </p>
          </div>
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.04 }}
            >
              <Link
                href={card.href}
                className="group block rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-[#A9C3B0] hover:shadow-elevated"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5E6661]">
                    {card.label}
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#E3EEE8] text-[#1F4D3A]">
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 tabular-nums text-2xl font-semibold text-[#1F2421]">
                  {loading && typeof card.value === "number" ? "…" : card.value}
                </p>
                <p className="mt-1 flex items-center justify-between text-[11.5px] text-[#5E6661]">
                  <span className="truncate">{card.sub}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#1F4D3A] opacity-0 transition-opacity group-hover:opacity-100" />
                </p>
              </Link>
            </motion.div>
          );
        })}
      </div>

      {/* Live Queue Board */}
      <LiveQueueBoard />

      {/* Clinical Module Launchers */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {isDoctor && (
          <Link
            href="/clinic/skin-journey"
            className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card hover:border-[#A9C3B0]"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
              Visual Skin Journey
            </p>
            <p className="mt-1 text-base font-semibold text-[#1F2421]">
              Upload Photos, Consents &amp; Face Map
            </p>
            <p className="mt-1 text-xs text-[#5E6661]">
              Store clinical photos privately in Firebase Storage and share approved before/after comparisons to /portal.
            </p>
          </Link>
        )}
        {isDoctor && (
          <Link
            href="/clinic/routine-crm"
            className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card hover:border-[#A9C3B0]"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
              AM / PM Routine CRM
            </p>
            <p className="mt-1 text-base font-semibold text-[#1F2421]">
              Publish Regimens &amp; Refill Loops
            </p>
            <p className="mt-1 text-xs text-[#5E6661]">
              Publish morning/evening skincare steps directly to the patient&apos;s Skin Passport with depletion tracking.
            </p>
          </Link>
        )}
        {isDoctor && (
          <Link
            href="/clinic/prescriptions"
            className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card hover:border-[#A9C3B0]"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
              Rx &amp; Treatment Packages
            </p>
            <p className="mt-1 text-base font-semibold text-[#1F2421]">
              Prescribe &amp; Track Package Sessions
            </p>
            <p className="mt-1 text-xs text-[#5E6661]">
              Issue prescriptions, create peel/laser/PRP packages, and log completed sessions in Firestore.
            </p>
          </Link>
        )}
      </div>
    </div>
  );
}
