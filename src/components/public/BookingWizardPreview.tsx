"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Lock, Sparkles } from "lucide-react";
import {
  CoachSchedulingCard,
  type SchedulingDaySchedule,
  type SchedulingTimeSlot,
} from "@/components/ui/coach-scheduling-card";
import type { ComputedTimeSlot } from "@/lib/scheduling/availability";
import type {
  AppointmentRecord,
  AppointmentTypeConfig,
  ClinicBranch,
  PatientRecord,
  SchedulingDoctor,
  SchedulingSettings,
} from "@/types/scheduling";
import { formatInrFromPaise } from "@/utils/format";
import { cn } from "@/utils/cn";

interface CatalogData {
  clinic: { id: string; name: string; timezone: string };
  branches: ClinicBranch[];
  doctors: SchedulingDoctor[];
  appointmentTypes: AppointmentTypeConfig[];
  settings: SchedulingSettings;
}

interface AvailabilityDay {
  dateYmd: string;
  dayStatus:
    | "available"
    | "fully_booked"
    | "doctor_leave"
    | "branch_closed"
    | "past"
    | "beyond_advance";
  availableCount: number;
  slots: ComputedTimeSlot[];
}

function addDaysYmd(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, (d || 1) + delta));
  return dt.toISOString().slice(0, 10);
}

function formatDayLabel(ymd: string, todayYmd: string): {
  date: string;
  dayName: string;
  dayNumber: number;
} {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0));
  const dateStr = dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const dayName =
    ymd === todayYmd
      ? "Today"
      : dt.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  return { date: dateStr, dayName, dayNumber: d || 1 };
}

function getKolkataTodayYmd(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function BookingWizardPreview() {
  const searchParams = useSearchParams();
  const initialDoctorParam =
    searchParams.get("doctorId") || searchParams.get("doctor") || "";
  const initialBranchId = searchParams.get("branchId") || "";
  const initialConcern = searchParams.get("concern") || "";

  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [todayYmd, setTodayYmd] = useState("");
  const [weekStartYmd, setWeekStartYmd] = useState("");

  const [appointmentTypeId, setAppointmentTypeId] = useState("");
  const [branchId, setBranchId] = useState(initialBranchId);
  const [doctorId, setDoctorId] = useState("");
  const [consultationMode, setConsultationMode] = useState<
    "In-clinic" | "Online"
  >("In-clinic");

  const [availabilityDays, setAvailabilityDays] = useState<AvailabilityDay[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Patient confirmation details rendered inside CoachSchedulingCard confirmation step
  const [loggedInPatient, setLoggedInPatient] = useState(false);
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("+91 ");
  const [email, setEmail] = useState("");
  const [bookingNotes, setBookingNotes] = useState(initialConcern);
  const [communicationConsent, setCommunicationConsent] = useState(true);
  const [policyAccepted, setPolicyAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [waitlistMsg, setWaitlistMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    appointment: AppointmentRecord;
    patient: PatientRecord;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/scheduling/catalog", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/auth/session", { cache: "no-store" })
        .then((r) => r.json())
        .catch(() => ({ data: null })),
    ])
      .then(
        ([catRes, sessRes]: [
          { data?: CatalogData; error?: { message?: string } },
          {
            authenticated?: boolean;
            actor?: {
              role?: string;
              displayName?: string;
              email?: string;
            } | null;
          },
        ]) => {
          if (cancelled) return;
          if (!catRes.data) {
            throw new Error(
              catRes.error?.message ?? "Unable to load clinic catalog."
            );
          }
          setCatalog(catRes.data);
          const today = getKolkataTodayYmd();
          setTodayYmd(today);
          setWeekStartYmd(today);

          const firstType = catRes.data.appointmentTypes[0];
          if (firstType) setAppointmentTypeId(firstType.id);
          if (!branchId && catRes.data.branches[0]) {
            setBranchId(catRes.data.branches[0].id);
          }
          const matchedDoc = initialDoctorParam
            ? catRes.data.doctors.find(
                (d) => d.id === initialDoctorParam || d.slug === initialDoctorParam
              )
            : undefined;
          if (matchedDoc) {
            setDoctorId(matchedDoc.id);
          } else if (catRes.data.doctors[0]) {
            setDoctorId(catRes.data.doctors[0].id);
          }

          if (sessRes?.authenticated && sessRes.actor) {
            setLoggedInPatient(true);
            setFullName(sessRes.actor.displayName || "");
            setEmail(sessRes.actor.email || "");
          }
          setCatalogError(null);
        }
      )
      .catch((err) => {
        if (!cancelled) {
          setCatalogError(
            err instanceof Error
              ? err.message
              : "Could not load clinic booking catalog."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingCatalog(false);
      });

    return () => {
      cancelled = true;
    };
  }, [branchId, initialDoctorParam]);

  const selectedType = useMemo(
    () =>
      catalog?.appointmentTypes.find((t) => t.id === appointmentTypeId) ?? null,
    [catalog, appointmentTypeId]
  );

  const eligibleBranches = useMemo(() => {
    if (!catalog) return [];
    if (!selectedType) return catalog.branches;
    return catalog.branches.filter((b) =>
      selectedType.branchIds.includes(b.id)
    );
  }, [catalog, selectedType]);

  const selectedBranch = useMemo(
    () =>
      eligibleBranches.find((b) => b.id === branchId) ??
      eligibleBranches[0] ??
      null,
    [eligibleBranches, branchId]
  );

  const eligibleDoctors = useMemo(() => {
    if (!catalog) return [];
    return catalog.doctors.filter((doc) => {
      if (selectedBranch && !doc.branchIds.includes(selectedBranch.id))
        return false;
      if (selectedType && !selectedType.eligibleDoctorIds.includes(doc.id))
        return false;
      return true;
    });
  }, [catalog, selectedBranch, selectedType]);

  const selectedDoctor = useMemo(
    () =>
      eligibleDoctors.find((d) => d.id === doctorId) ??
      eligibleDoctors[0] ??
      null,
    [eligibleDoctors, doctorId]
  );

  const fetchWeekSchedule = useCallback(async () => {
    if (!selectedBranch || !selectedDoctor || !selectedType || !weekStartYmd) {
      return;
    }
    setLoadingSlots(true);
    try {
      const qs = new URLSearchParams({
        branchId: selectedBranch.id,
        doctorId: selectedDoctor.id,
        appointmentTypeId: selectedType.id,
        date: weekStartYmd,
        days: "6",
      });
      const res = await fetch(`/api/scheduling/availability?${qs.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        data?: { days: AvailabilityDay[] };
      };
      if (res.ok && json.data) {
        setAvailabilityDays(json.data.days);
      } else {
        setAvailabilityDays([]);
      }
    } catch {
      setAvailabilityDays([]);
    } finally {
      setLoadingSlots(false);
    }
  }, [selectedBranch, selectedDoctor, selectedType, weekStartYmd]);

  useEffect(() => {
    if (!selectedBranch || !selectedDoctor || !selectedType || !weekStartYmd) {
      return;
    }
    const t = setTimeout(() => {
      void fetchWeekSchedule();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchWeekSchedule, selectedBranch, selectedDoctor, selectedType, weekStartYmd]);

  const cardWeekSchedule: SchedulingDaySchedule[] = useMemo(() => {
    return availabilityDays.map((d) => {
      const meta = formatDayLabel(d.dateYmd, todayYmd);
      const statusLabel =
        d.dayStatus === "doctor_leave"
          ? "Doctor on leave"
          : d.dayStatus === "branch_closed"
            ? "Branch closed"
            : d.dayStatus === "beyond_advance"
              ? "Beyond advance window"
              : "No Availability";
      return {
        date: meta.date,
        dateKey: d.dateYmd,
        dayName: meta.dayName,
        dayNumber: meta.dayNumber,
        hasAvailability: d.availableCount > 0,
        statusLabel,
        slots: d.slots.map((s) => ({
          id: s.startAtUtc,
          time: s.label,
          available: s.available,
        })),
      };
    });
  }, [availabilityDays, todayYmd]);

  const weekRangeLabel = useMemo(() => {
    if (cardWeekSchedule.length === 0) return "Select Dates";
    const first = cardWeekSchedule[0]?.date;
    const last = cardWeekSchedule[cardWeekSchedule.length - 1]?.date;
    return `${first} – ${last}`;
  }, [cardWeekSchedule]);

  const handleWeekChange = (direction: "prev" | "next") => {
    if (!weekStartYmd || !todayYmd) return;
    if (direction === "prev") {
      const candidate = addDaysYmd(weekStartYmd, -6);
      setWeekStartYmd(candidate < todayYmd ? todayYmd : candidate);
    } else {
      setWeekStartYmd(addDaysYmd(weekStartYmd, 6));
    }
  };

  const handleLocationChange = (branchName: string) => {
    const match = eligibleBranches.find((b) => b.name === branchName);
    if (match) {
      setBranchId(match.id);
    }
  };

  const handleConfirmBooking = async ({
    slot,
  }: {
    day: SchedulingDaySchedule;
    slot: SchedulingTimeSlot;
  }) => {
    if (!selectedBranch || !selectedDoctor || !selectedType || !slot.id) {
      setConfirmError("Please select an open consultation slot.");
      return;
    }
    if (!fullName.trim() || mobile.trim().length < 10) {
      setConfirmError("Enter your full name and 10-digit mobile number.");
      return;
    }
    if (!policyAccepted) {
      setConfirmError("Please accept the clinic booking & cancellation policy.");
      return;
    }

    setSubmitting(true);
    setConfirmError(null);
    try {
      const idem =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `bk_${Date.now()}_${selectedBranch.id}`;

      const res = await fetch("/api/scheduling/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clinicId: catalog?.clinic.id,
          branchId: selectedBranch.id,
          doctorId: selectedDoctor.id,
          appointmentTypeId: selectedType.id,
          consultationMode,
          startAtUtc: slot.id,
          fullName: fullName.trim(),
          mobile: mobile.trim(),
          email: email.trim() || undefined,
          bookingNotes: bookingNotes.trim() || undefined,
          communicationConsent,
          policyAccepted: true,
          idempotencyKey: idem,
        }),
      });
      const json = (await res.json()) as {
        data?: { appointment: AppointmentRecord; patient: PatientRecord };
        error?: { message?: string };
      };
      if (!res.ok || !json.data) {
        await fetchWeekSchedule();
        throw new Error(
          json.error?.message ?? "Slot could not be booked. Please pick another."
        );
      }
      setConfirmed(json.data);
    } catch (err) {
      setConfirmError(
        err instanceof Error ? err.message : "Booking confirmation failed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinWaitlist = async () => {
    if (!selectedBranch || !selectedDoctor || !selectedType || !weekStartYmd) {
      return;
    }
    if (!fullName.trim() || mobile.trim().length < 10) {
      setWaitlistMsg("Enter your name and mobile below before joining waitlist.");
      return;
    }
    try {
      const res = await fetch("/api/scheduling/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clinicId: catalog?.clinic.id,
          branchId: selectedBranch.id,
          doctorId: selectedDoctor.id,
          appointmentTypeId: selectedType.id,
          preferredDate: weekStartYmd,
          patientName: fullName.trim(),
          patientMobile: mobile.trim(),
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j?.error?.message || "Could not join waitlist.");
      }
      setWaitlistMsg(
        `Added to priority waitlist starting ${weekStartYmd}. The clinic desk will alert you if a slot opens.`
      );
    } catch (err) {
      setWaitlistMsg(
        err instanceof Error ? err.message : "Unable to add waitlist request."
      );
    }
  };

  if (loadingCatalog) {
    return (
      <div className="rounded-2xl border border-[#E6E2D9] bg-white p-8 text-center text-sm text-[#5E6661]">
        Loading dermatologists, branches, and live slots...
      </div>
    );
  }

  if (catalogError || !catalog || !selectedDoctor || !selectedBranch || !selectedType) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-xs text-rose-800">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{catalogError || "Clinic scheduling catalog is unavailable."}</span>
      </div>
    );
  }

  const feePaise = selectedType.pricePaise ?? selectedDoctor.feePaise;
  const priceLabel =
    feePaise !== undefined ? formatInrFromPaise(feePaise) : "At clinic";

  const hasAnyOpenSlot = cardWeekSchedule.some(
    (d) => d.hasAvailability && d.slots.some((s) => s.available)
  );

  return (
    <div className="space-y-6">
      {!loggedInPatient && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs text-amber-950">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
            <div>
              <p className="font-semibold text-sm">
                Patient Sign-In Required to Book
              </p>
              <p className="mt-0.5 text-amber-900">
                You can browse doctors and live time slots below, then sign in with your Patient account to confirm your appointment.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link
              href="/login?next=/book"
              className="rounded-xl bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
            >
              Patient Login
            </Link>
            <Link
              href="/register"
              className="rounded-xl border border-[#E6E2D9] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
            >
              Create Account
            </Link>
          </div>
        </div>
      )}

      {/* Consultation Type, Mode & Doctor Switcher */}
      <div className="rounded-2xl border border-[#E6E2D9] bg-white p-4 sm:p-5 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E3EEE8] px-3 py-1 text-xs font-semibold text-[#1F4D3A]">
            <Sparkles className="h-3.5 w-3.5" />
            Real-Time Clinic Availability ({catalog.clinic.timezone})
          </div>
          {loggedInPatient && (
            <span className="text-xs font-medium text-[#1F4D3A]">
              Signed in as {fullName || email}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Consultation Type */}
          <label className="block text-xs">
            <span className="font-semibold text-[#5E6661]">
              1. Consultation Type
            </span>
            <select
              value={selectedType.id}
              onChange={(e) => {
                setAppointmentTypeId(e.target.value);
                setConfirmed(null);
              }}
              className="mt-1.5 w-full rounded-xl border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2.5 text-sm font-medium text-[#1F2421]"
            >
              {catalog.appointmentTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.durationMin}m
                  {t.pricePaise !== undefined
                    ? ` · ${formatInrFromPaise(t.pricePaise)}`
                    : ""}
                  )
                </option>
              ))}
            </select>
          </label>

          {/* Dermatologist */}
          <label className="block text-xs">
            <span className="font-semibold text-[#5E6661]">
              2. Dermatologist
            </span>
            <select
              value={selectedDoctor.id}
              onChange={(e) => {
                setDoctorId(e.target.value);
                setConfirmed(null);
              }}
              className="mt-1.5 w-full rounded-xl border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2.5 text-sm font-medium text-[#1F2421]"
            >
              {eligibleDoctors.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.displayName} ({doc.specializations[0] || "Dermatology"})
                </option>
              ))}
            </select>
          </label>

          {/* Mode */}
          <div className="text-xs">
            <span className="font-semibold text-[#5E6661]">
              3. Visit Mode
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(["In-clinic", "Online"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={!selectedType.consultationModes.includes(mode)}
                  onClick={() => setConsultationMode(mode)}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors disabled:opacity-40",
                    consultationMode === mode
                      ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                      : "border-[#E6E2D9] bg-[#FAF8F4] text-[#1F2421] hover:border-[#1F4D3A]"
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        {selectedType.preparationInstructions && (
          <p className="rounded-xl border border-[#E6E2D9] bg-[#FAF8F4] px-3.5 py-2 text-xs text-[#5E6661]">
            <strong className="text-[#1F2421]">Prep note:</strong>{" "}
            {selectedType.preparationInstructions}
          </p>
        )}
      </div>

      {/* Main Interactive Scheduling Card */}
      <div className="flex justify-center">
        <CoachSchedulingCard
          coach={{
            name: selectedDoctor.displayName,
            initials: selectedDoctor.initials,
            title: selectedDoctor.qualifications.join(" · "),
            location: selectedBranch.city,
            verified: selectedDoctor.verificationStatus === "verified",
            registrationNo: selectedDoctor.registrationNo,
            priceLabel,
            durationLabel: `${selectedType.durationMin} min (${consultationMode})`,
            imageUrl: selectedDoctor.photoUrl,
          }}
          locations={eligibleBranches.map((b) => b.name)}
          selectedLocation={selectedBranch.name}
          weekRangeLabel={weekRangeLabel}
          canNavigatePrev={Boolean(weekStartYmd && todayYmd && weekStartYmd > todayYmd)}
          weekSchedule={cardWeekSchedule}
          loadingSchedule={loadingSlots}
          onLocationChange={handleLocationChange}
          onWeekChange={handleWeekChange}
          onConfirmBooking={handleConfirmBooking}
          isSubmitting={submitting}
          confirmDisabled={!loggedInPatient || !policyAccepted}
          confirmError={confirmError}
          confirmationExtraContent={
            <div className="space-y-3 text-xs border-t border-[#E6E2D9] pt-4">
              {!loggedInPatient && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
                  <span className="font-semibold">
                    Please sign in as a patient before confirming this booking.
                  </span>
                  <Link
                    href="/login?next=/book"
                    className="rounded-lg bg-[#1F4D3A] px-3 py-1.5 font-semibold text-white hover:bg-[#183D2E]"
                  >
                    Patient Login →
                  </Link>
                </div>
              )}
              <p className="font-semibold text-[#1F2421]">
                Patient Details &amp; Booking Policy
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-[#5E6661]">Full Name *</span>
                  <input
                    required
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Patient full name"
                    className="mt-1 w-full rounded-xl border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-sm text-[#1F2421]"
                  />
                </label>
                <label className="block">
                  <span className="text-[#5E6661]">Indian Mobile (+91) *</span>
                  <input
                    required
                    type="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="mt-1 w-full rounded-xl border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-sm text-[#1F2421]"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-[#5E6661]">Email (Optional)</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="patient@example.in"
                    className="mt-1 w-full rounded-xl border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-sm text-[#1F2421]"
                  />
                </label>
                <label className="block">
                  <span className="text-[#5E6661]">Skin / Hair Concern (Optional)</span>
                  <input
                    type="text"
                    value={bookingNotes}
                    onChange={(e) => setBookingNotes(e.target.value)}
                    placeholder="e.g., Acne flare-up, scalp check"
                    className="mt-1 w-full rounded-xl border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-sm text-[#1F2421]"
                  />
                </label>
              </div>

              <label className="flex items-start gap-2 rounded-xl border border-[#E6E2D9] bg-[#FAF8F4] p-2.5 text-[11px] text-[#5E6661]">
                <input
                  type="checkbox"
                  checked={communicationConsent}
                  onChange={(e) => setCommunicationConsent(e.target.checked)}
                  className="mt-0.5 accent-[#1F4D3A]"
                />
                <span>
                  Optional: Send appointment reminders via SMS/WhatsApp/in-app when clinic messaging is connected.
                </span>
              </label>

              <label className="flex items-start gap-2 rounded-xl border border-[#E6E2D9] bg-[#E3EEE8]/40 p-2.5 text-[11px] text-[#1F2421]">
                <input
                  type="checkbox"
                  checked={policyAccepted}
                  onChange={(e) => setPolicyAccepted(e.target.checked)}
                  className="mt-0.5 accent-[#1F4D3A]"
                />
                <span>
                  I accept the clinic booking &amp;{" "}
                  {catalog.settings.cancellationWindowHours}-hour cancellation
                  policy. (Separate from clinical photography/marketing consent.)
                </span>
              </label>
            </div>
          }
          confirmedContent={
            confirmed && (
              <div className="space-y-4 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-[#1F4D3A]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
                    Appointment Requested ({confirmed.appointment.status})
                  </p>
                  <h3 className="mt-1 text-xl font-semibold text-[#1F2421]">
                    Booking Ref: {confirmed.appointment.bookingReference}
                  </h3>
                  <p className="mt-1 text-xs text-[#5E6661]">
                    Patient Code:{" "}
                    <strong className="font-mono">
                      {confirmed.patient.patientCode}
                    </strong>{" "}
                    · Atomic slot lock reserved in Firestore
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 rounded-xl border border-[#E6E2D9] bg-[#FAF8F4] p-4 text-left text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-[#5E6661]">Dermatologist</span>
                    <p className="font-semibold">{confirmed.appointment.doctorName}</p>
                  </div>
                  <div>
                    <span className="text-[#5E6661]">Branch</span>
                    <p className="font-semibold">{confirmed.appointment.branchName}</p>
                  </div>
                  <div>
                    <span className="text-[#5E6661]">Date &amp; Time</span>
                    <p className="font-semibold">
                      {confirmed.appointment.localDate} at{" "}
                      {confirmed.appointment.localTimeLabel}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#5E6661]">Visit Type</span>
                    <p className="font-semibold">
                      {confirmed.appointment.appointmentTypeName} (
                      {confirmed.appointment.durationMin}m)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <Link
                    href="/portal/appointments"
                    className="rounded-xl bg-[#1F4D3A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#183D2E]"
                  >
                    Manage in Patient Portal
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmed(null);
                      setPolicyAccepted(false);
                      void fetchWeekSchedule();
                    }}
                    className="rounded-xl border border-[#E6E2D9] bg-white px-4 py-2.5 text-xs font-semibold text-[#1F2421]"
                  >
                    Book Another Visit
                  </button>
                </div>
              </div>
            )
          }
        />
      </div>

      {/* Priority Waitlist Fallback if no slots are open in current week */}
      {!loadingSlots && !hasAnyOpenSlot && (
        <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-2">
          <p className="font-semibold">
            No open slots found for this 6-day window ({weekRangeLabel}).
          </p>
          <p>
            Use the next arrow above to check later dates, or join the automated waitlist if you already filled your name &amp; mobile:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleJoinWaitlist}
              className="rounded-lg bg-amber-800 px-3 py-1.5 font-semibold text-white hover:bg-amber-900"
            >
              Join Priority Waitlist
            </button>
            {waitlistMsg && <span className="font-medium">{waitlistMsg}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
