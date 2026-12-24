"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Calendar,
  Camera,
  FileText,
  Layers,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Sparkles,
  SunMoon,
} from "lucide-react";
import { getClientAuth, isClientFirebaseReady } from "@/lib/firebase/client";
import type { SkinPassportPayload } from "@/lib/repositories/passport";
import { cn } from "@/utils/cn";
import { PassportAppointmentsMessagesTab } from "./PassportAppointmentsMessagesTab";
import {
  PassportPrescriptionsTab,
  PassportTreatmentsTab,
} from "./PassportPrescriptionsAndTreatments";
import { PassportProgressTab } from "./PassportProgressTab";
import { PatientReschedulingAlerts } from "./PatientReschedulingAlerts";
import { PassportRoutineTab } from "./PassportRoutineTab";

type PassportSection =
  | "overview"
  | "progress"
  | "routine"
  | "prescriptions"
  | "treatments"
  | "appointments";

const NAV_ITEMS: {
  key: PassportSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "progress", label: "My Progress", icon: Camera },
  { key: "routine", label: "My Routine", icon: SunMoon },
  { key: "prescriptions", label: "Prescriptions", icon: FileText },
  { key: "treatments", label: "My Treatments", icon: Layers },
  { key: "appointments", label: "Appointments & Messages", icon: Calendar },
];

export function SkinPassportClient({
  initialData,
  initialError = null,
}: {
  initialData: SkinPassportPayload | null;
  initialError?: string | null;
}) {
  const router = useRouter();
  const [section, setSection] = useState<PassportSection>("overview");
  const [data, setData] = useState<SkinPassportPayload | null>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  const loadPassport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/portal/passport", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const json = (await res.json()) as SkinPassportPayload & {
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(
          json.error?.message ?? "Unable to load your Skin Passport."
        );
      }
      setData(json);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load Skin Passport."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  const handleSignOut = async () => {
    try {
      if (isClientFirebaseReady()) {
        await signOut(getClientAuth());
      }
    } catch {
      // Proceed with server cookie clearance
    }
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 space-y-6">
        <div className="h-24 animate-pulse rounded-[16px] bg-white border border-[#E6E2D9]" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="h-32 animate-pulse rounded-[14px] bg-white border border-[#E6E2D9]" />
          <div className="h-32 animate-pulse rounded-[14px] bg-white border border-[#E6E2D9]" />
          <div className="h-32 animate-pulse rounded-[14px] bg-white border border-[#E6E2D9]" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-[14px] border border-[#E4BFBF] bg-white p-8 text-center shadow-card space-y-4">
          <p className="text-base font-semibold text-[#1F2421]">
            Could not open Skin Passport
          </p>
          <p className="text-xs text-[#8F3737]">{error}</p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => void loadPassport()}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
            <Link
              href="/login"
              className="rounded-[10px] border border-[#E6E2D9] px-4 py-2 text-xs font-medium text-[#1F2421]"
            >
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const nextAppointment = data.appointments.find(
    (a) =>
      a.startAt >= new Date().toISOString() &&
      a.status !== "Cancelled" &&
      a.status !== "Completed"
  );
  const activePackage =
    data.treatments.packages.find((p) => p.status === "Active") ??
    data.treatments.packages[0] ??
    null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 space-y-6">
        {/* Top Patient Passport Banner */}
        <header className="rounded-[18px] border border-[#E6E2D9] bg-white p-5 sm:p-6 shadow-card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3EEE8] px-3 py-0.5 text-xs font-semibold text-[#1F4D3A]">
                <Sparkles className="h-3.5 w-3.5" />
                Patient Skin Passport
              </span>
              <span className="font-mono text-xs text-[#5E6661]">
                {data.patient.patientCode}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#1F2421]">
              Welcome, {data.patient.fullName}
            </h1>
            <p className="text-xs text-[#5E6661]">
              {data.patient.assignedDoctorName} · Dermacare Skin &amp; Hair Clinic
            </p>
            {data.patient.allergies.length > 0 && (
              <div className="mt-2 inline-flex items-center gap-1 rounded-full border border-[#E4BFBF] bg-[#F8EAEA] px-2.5 py-0.5 text-[11px] font-semibold text-[#8F3737]">
                <AlertTriangle className="h-3 w-3" />
                Recorded Allergies: {data.patient.allergies.join(", ")}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSection("appointments")}
              className="rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
            >
              Book Follow-up
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#5E6661] hover:text-[#1F2421]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </header>

        {/* Responsive Shell: Sidebar on Desktop, Horizontal Pill Nav on Mobile */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <nav
            aria-label="Skin Passport sections"
            className="lg:col-span-3"
          >
            <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:rounded-[14px] lg:border lg:border-[#E6E2D9] lg:bg-white lg:p-2.5 lg:shadow-card">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSection(item.key)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-2.5 rounded-[10px] px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap lg:w-full",
                      active
                        ? "bg-[#1F4D3A] text-white lg:bg-[#E3EEE8] lg:text-[#1F4D3A]"
                        : "border border-[#E6E2D9] bg-white text-[#5E6661] hover:bg-[#F3F1EC] lg:border-0"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Main Section Panel */}
          <div className="lg:col-span-9">
            <AnimatePresence mode="wait">
              <motion.div
                key={section}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
              >
                {section === "overview" && (
                  <div className="space-y-6">
                    <PatientReschedulingAlerts onUpdated={loadPassport} />
                    {/* Summary cards */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18 }}
                        className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card"
                      >
                        <p className="text-xs font-medium text-[#5E6661]">
                          Next Appointment
                        </p>
                        {nextAppointment ? (
                          <>
                            <p className="mt-1.5 text-base font-semibold text-[#1F2421]">
                              {nextAppointment.serviceName}
                            </p>
                            <p className="mt-1 text-xs text-[#1F4D3A]">
                              {nextAppointment.startAt.slice(0, 16).replace("T", " ")} ·{" "}
                              {nextAppointment.status}
                            </p>
                          </>
                        ) : (
                          <p className="mt-1.5 text-xs text-[#5E6661]">
                            No upcoming appointment scheduled.
                          </p>
                        )}
                      </motion.div>

                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, delay: 0.04 }}
                        className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card"
                      >
                        <p className="text-xs font-medium text-[#5E6661]">
                          Current Treatment Summary
                        </p>
                        {activePackage ? (
                          <>
                            <p className="mt-1.5 text-base font-semibold text-[#1F2421]">
                              {activePackage.packageName}
                            </p>
                            <p className="mt-1 text-xs text-[#1F4D3A]">
                              {activePackage.completedSessions} of{" "}
                              {activePackage.totalSessions} sessions completed
                            </p>
                          </>
                        ) : (
                          <p className="mt-1.5 text-xs text-[#5E6661]">
                            No active treatment plan has been shared with you yet.
                          </p>
                        )}
                      </motion.div>

                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, delay: 0.08 }}
                        className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card"
                      >
                        <p className="text-xs font-medium text-[#5E6661]">
                          Skincare Routine Adherence
                        </p>
                        <p className="mt-1.5 tabular-nums text-2xl font-semibold text-[#1F4D3A]">
                          {data.routines.adherence.weeklyAdherencePct !== null
                            ? `${data.routines.adherence.weeklyAdherencePct}%`
                            : "—"}
                        </p>
                        <p className="mt-0.5 text-xs text-[#5E6661]">
                          {data.routines.items.length > 0
                            ? `${data.routines.items.length} published routine(s)`
                            : "Your doctor has not shared a skincare routine yet."}
                        </p>
                      </motion.div>
                    </div>

                    {/* Reminders */}
                    <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
                      <div className="flex items-center gap-2">
                        <BellRing className="h-4 w-4 text-[#1F4D3A]" />
                        <h2 className="text-base font-semibold text-[#1F2421]">
                          Clinic Reminders
                        </h2>
                      </div>
                      {data.reminders.length === 0 ? (
                        <p className="text-xs text-[#5E6661]">
                          No active clinic reminders right now.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {data.reminders.map((r) => (
                            <div
                              key={r.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] px-3.5 py-2.5 text-xs"
                            >
                              <div>
                                <p className="font-semibold text-[#1F2421]">
                                  {r.title}
                                </p>
                                <p className="text-[#5E6661]">{r.detail}</p>
                              </div>
                              <span className="font-mono text-[11px] text-[#1F4D3A]">
                                {r.dueDate}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* Patient profile & quick links */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-2.5 text-xs">
                        <h2 className="text-base font-semibold text-[#1F2421]">
                          My Profile
                        </h2>
                        <p>
                          <span className="text-[#5E6661]">Mobile:</span>{" "}
                          <strong>{data.patient.mobile}</strong>
                        </p>
                        <p>
                          <span className="text-[#5E6661]">Email:</span>{" "}
                          <strong>{data.patient.email ?? "Not set"}</strong>
                        </p>
                        <p>
                          <span className="text-[#5E6661]">Gender:</span>{" "}
                          <strong>{data.patient.gender}</strong>
                        </p>
                      </section>

                      <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-2.5">
                        <h2 className="text-base font-semibold text-[#1F2421]">
                          Quick Links
                        </h2>
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              ["progress", "My Progress"],
                              ["routine", "My Routine"],
                              ["prescriptions", "Prescriptions"],
                              ["treatments", "My Treatments"],
                            ] as [PassportSection, string][]
                          ).map(([target, label]) => (
                            <button
                              key={target}
                              type="button"
                              onClick={() => setSection(target)}
                              className="flex items-center justify-between rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#1F4D3A] hover:bg-[#E3EEE8]"
                            >
                              <span>{label}</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          ))}
                        </div>
                      </section>
                    </div>
                  </div>
                )}

                {section === "progress" && (
                  <PassportProgressTab skinJourney={data.skinJourney} />
                )}

                {section === "routine" && (
                  <PassportRoutineTab
                    patientId={data.patient.id}
                    routinesData={data.routines}
                    onRefresh={loadPassport}
                  />
                )}

                {section === "prescriptions" && (
                  <PassportPrescriptionsTab prescriptions={data.prescriptions} />
                )}

                {section === "treatments" && (
                  <PassportTreatmentsTab treatments={data.treatments} />
                )}

                {section === "appointments" && (
                  <div className="space-y-5">
                    <PatientReschedulingAlerts onUpdated={loadPassport} />
                    <PassportAppointmentsMessagesTab
                      appointments={data.appointments}
                      messages={data.messages}
                      onRefresh={loadPassport}
                    />
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
