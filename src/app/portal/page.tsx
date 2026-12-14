import React, { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck2, CheckCircle2, Eye, Plus, Sparkles } from "lucide-react";
import { ClinicalPhotoPlaceholder } from "@/components/clinic/ClinicalPhotoPlaceholder";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import {
  CLINIC_DEMO_PATIENTS,
  CLINIC_DEMO_PHOTOS,
  CLINIC_DEMO_ROUTINES,
} from "@/data/clinic-features-demo";
import { getServerSession } from "@/lib/clinic-auth";

async function PatientPortalContent() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const demoPatient =
    CLINIC_DEMO_PATIENTS.find((p) => p.id === (session.patientId ?? "pat_1")) ??
    CLINIC_DEMO_PATIENTS[0];
  const displayName = session.displayName || demoPatient.fullName;
  const approvedPhotos = CLINIC_DEMO_PHOTOS.filter(
    (ph) => ph.patientId === demoPatient.id && ph.sharedWithPatient
  );
  const publishedRoutines = CLINIC_DEMO_ROUTINES.filter(
    (r) => r.patientId === demoPatient.id && r.status === "published"
  );

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-12 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#E6E2D9] bg-white p-6 shadow-card">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3EEE8] px-3 py-0.5 text-xs font-semibold text-[#1F4D3A]">
            <Sparkles className="h-3.5 w-3.5" />
            Patient Portal
          </span>
          <h1 className="mt-2 text-2xl font-semibold text-[#1F2421]">
            Hello, {displayName}
          </h1>
          <p className="text-xs text-[#5E6661]">
            {session.patientId ?? demoPatient.patientCode} · Dr. Meera Patil · Dermacare Skin &amp; Hair Clinic
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/portal/appointments"
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-4 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
          >
            <CalendarCheck2 className="h-3.5 w-3.5 text-[#1F4D3A]" />
            My Appointments
          </Link>
          <Link
            href="/book"
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
          >
            <Plus className="h-3.5 w-3.5" />
            Book Follow-up
          </Link>
        </div>
      </div>

      {/* Simple Quick Navigation Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          href="/portal/appointments"
          className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card transition hover:border-[#1F4D3A]"
        >
          <p className="text-sm font-semibold text-[#1F2421]">
            1. Appointments &amp; Rescheduling
          </p>
          <p className="mt-1 text-xs text-[#5E6661]">
            View your upcoming, pending, completed, and cancelled visits or pick another slot.
          </p>
        </Link>
        <Link
          href="/book"
          className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card transition hover:border-[#1F4D3A]"
        >
          <p className="text-sm font-semibold text-[#1F2421]">
            2. Book a New Visit
          </p>
          <p className="mt-1 text-xs text-[#5E6661]">
            Pick your branch, consultation type, and available slot in real time.
          </p>
        </Link>
        <a
          href="#routine-section"
          className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card transition hover:border-[#1F4D3A]"
        >
          <p className="text-sm font-semibold text-[#1F2421]">
            3. Routine &amp; Approved Photos
          </p>
          <p className="mt-1 text-xs text-[#5E6661]">
            Review doctor-shared skin progress photos and daily AM/PM instructions below.
          </p>
        </a>
      </div>

      {/* Approved Skin Journey Progress */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-[#1F2421]">
            Doctor-Approved Skin Journey Progress
          </h2>
          <p className="text-xs text-[#5E6661]">
            Showing only photographs explicitly approved by Dr. Meera Patil (`sharedWithPatient: true`)
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {approvedPhotos.map((ph) => (
            <div
              key={ph.id}
              className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card space-y-2.5"
            >
              <ClinicalPhotoPlaceholder
                viewType={ph.viewType}
                visualTone={ph.visualTone}
                lesionIntensity={ph.lesionIntensity}
                stageLabel={ph.stageLabel}
              />
              <div className="flex items-center justify-between text-xs">
                <strong className="text-[#1F2421]">{ph.stageLabel}</strong>
                <span className="inline-flex items-center gap-1 text-[#236247]">
                  <Eye className="h-3.5 w-3.5" />
                  Approved
                </span>
              </div>
              <p className="text-xs text-[#5E6661]">{ph.progressNote}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Published AM / PM Routine */}
      <section id="routine-section" className="space-y-4">
        <h2 className="text-lg font-semibold text-[#1F2421]">
          Your Published AM &amp; PM Skincare Routine
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {publishedRoutines.map((rt) => (
            <div
              key={rt.id}
              className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#1F4D3A]">
                  {rt.period} Routine (v{rt.version})
                </h3>
                <span className="text-xs text-[#5E6661]">{rt.durationDays} days</span>
              </div>
              <p className="text-xs text-[#5E6661]">{rt.doctorInstructions}</p>
              <ul className="space-y-2">
                {rt.steps.map((s) => (
                  <li
                    key={s.order}
                    className="flex items-start gap-2 rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 text-xs"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F4D3A]" />
                    <div>
                      <strong className="text-[#1F2421]">
                        {s.order}. {s.productName}
                      </strong>
                      <p className="text-[#5E6661]">{s.instructions}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function PatientPortalPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="p-12 text-center text-sm text-[#5E6661]">
              Loading patient portal...
            </div>
          }
        >
          <PatientPortalContent />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}
