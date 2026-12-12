"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CalendarCheck2, CheckCircle2, Info } from "lucide-react";
import { z } from "zod";
import { PUBLIC_DOCTORS } from "@/data/public-site";
import { formatInrFromPaise } from "@/utils/format";

const BookingSchema = z.object({
  doctorId: z.string().min(1),
  consultationType: z.enum(["In-clinic", "Online"]),
  date: z.string().min(1, "Choose an appointment date"),
  slot: z.string().min(1, "Select a time slot"),
  fullName: z.string().min(2, "Enter your full name"),
  mobile: z.string().min(10, "Enter a valid 10-digit mobile number"),
  email: z.string().email("Enter a valid email address"),
  dob: z.string().optional(),
  reason: z.string().min(3, "Briefly describe your skin or hair concern"),
});

const DEMO_SLOTS = [
  "10:00 AM",
  "10:30 AM",
  "11:30 AM",
  "12:15 PM",
  "04:00 PM",
  "05:15 PM",
];

export function BookingWizardPreview() {
  const searchParams = useSearchParams();
  const requestedSlug = searchParams.get("doctor");
  const requestedConcern = searchParams.get("concern") ?? "";

  const initialDoctor =
    PUBLIC_DOCTORS.find((d) => d.slug === requestedSlug) ?? PUBLIC_DOCTORS[0];

  const [step, setStep] = useState<number>(1);
  const [doctorId, setDoctorId] = useState(initialDoctor.id);
  const [consultationType, setConsultationType] = useState<"In-clinic" | "Online">("In-clinic");
  const [date, setDate] = useState("2026-12-14");
  const [slot, setSlot] = useState("10:30 AM");
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("+91 ");
  const [email, setEmail] = useState("");
  const [dob, setDob] = useState("");
  const [reason, setReason] = useState(requestedConcern);
  const [error, setError] = useState<string | null>(null);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);

  const selectedDoctor = useMemo(
    () => PUBLIC_DOCTORS.find((d) => d.id === doctorId) ?? PUBLIC_DOCTORS[0],
    [doctorId]
  );

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = BookingSchema.safeParse({
      doctorId,
      consultationType,
      date,
      slot,
      fullName,
      mobile,
      email,
      dob,
      reason,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please complete required fields");
      return;
    }

    setError(null);
    setConfirmedId(`APT-DEMO-${Math.floor(100000 + Math.random() * 900000)}`);
    setStep(8);
  };

  if (confirmedId) {
    return (
      <div className="rounded-[18px] border border-[#BBE0CD] bg-white p-8 shadow-card">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E5F3EC] text-[#236247]">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-2xl font-semibold text-[#1F2421]">
          Appointment Request Recorded (Demo Preview)
        </h2>
        <p className="mt-1 text-sm text-[#5E6661]">
          Reference ID:{" "}
          <span className="font-mono font-semibold text-[#1F4D3A]">
            {confirmedId}
          </span>
        </p>

        <div className="mt-6 grid grid-cols-1 gap-3 rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-4 text-sm sm:grid-cols-2">
          <div>
            <span className="text-xs text-[#5E6661]">Dermatologist</span>
            <p className="font-semibold">{selectedDoctor.displayName}</p>
          </div>
          <div>
            <span className="text-xs text-[#5E6661]">Clinic</span>
            <p className="font-semibold">
              {selectedDoctor.clinicName} · {selectedDoctor.clinicBranch}
            </p>
          </div>
          <div>
            <span className="text-xs text-[#5E6661]">Schedule</span>
            <p className="font-semibold">
              {date} · {slot} ({consultationType})
            </p>
          </div>
          <div>
            <span className="text-xs text-[#5E6661]">Patient</span>
            <p className="font-semibold">
              {fullName} · {mobile}
            </p>
          </div>
        </div>

        <p className="mt-4 text-xs text-[#5E6661]">
          Note: Phase 3 backend MongoDB slot locking and notification dispatch
          are not yet wired, so this confirmation is a local preview and no
          WhatsApp/email message was sent.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/"
            className="rounded-[10px] bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E]"
          >
            Back to Home
          </Link>
          <button
            type="button"
            onClick={() => {
              setConfirmedId(null);
              setStep(1);
            }}
            className="rounded-[10px] border border-[#E6E2D9] bg-white px-5 py-2.5 text-sm font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
          >
            Book Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleConfirm}
      className="rounded-[18px] border border-[#E6E2D9] bg-white p-6 sm:p-8 shadow-card space-y-6"
    >
      <div className="flex items-start gap-2.5 rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] px-4 py-3 text-xs text-[#5E6661]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
        <span>
          <strong className="text-[#1F2421]">8-Step Guided Booking Preview:</strong>{" "}
          Steps 1–8 match the production workflow. Live server slot locking and
          MongoDB persistence activate once database integration is connected in
          Phase 3.
        </span>
      </div>

      {error && (
        <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-4 py-2.5 text-xs text-[#8F3737]">
          {error}
        </div>
      )}

      {/* Progress steps */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          "1. Dermatologist",
          "2. Clinic",
          "3. Visit Type",
          "4. Date",
          "5. Time Slot",
          "6. Patient Info",
          "7. Summary",
        ].map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx + 1)}
            className={`rounded-full px-3 py-1 font-medium transition-colors ${
              step === idx + 1
                ? "bg-[#1F4D3A] text-white"
                : "bg-[#F3F1EC] text-[#5E6661] hover:text-[#1F2421]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Step 1 & 2: Doctor & Clinic */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-[#1F2421]">
            Step 1 — Select Dermatologist
          </label>
          <select
            value={doctorId}
            onChange={(e) => {
              const nextDoc = PUBLIC_DOCTORS.find((d) => d.id === e.target.value);
              setDoctorId(e.target.value);
              if (nextDoc && !nextDoc.consultationTypes.includes(consultationType)) {
                setConsultationType("In-clinic");
              }
            }}
            className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
          >
            {PUBLIC_DOCTORS.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.displayName} ({formatInrFromPaise(doc.feePaise)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1F2421]">
            Step 2 — Clinic Location
          </label>
          <div className="mt-1.5 flex h-10 items-center rounded-[10px] border border-[#E6E2D9] bg-[#F3F1EC] px-3 text-sm text-[#1F2421]">
            {selectedDoctor.clinicName} · {selectedDoctor.clinicBranch}
          </div>
        </div>
      </div>

      {/* Step 3, 4, 5 */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-[#1F2421]">
            Step 3 — Consultation Type
          </label>
          <div className="mt-1.5 flex gap-2">
            {selectedDoctor.consultationTypes.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setConsultationType(type)}
                className={`flex-1 rounded-[10px] border px-3 py-2 text-xs font-semibold ${
                  consultationType === type
                    ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                    : "border-[#E6E2D9] bg-white text-[#5E6661]"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1F2421]">
            Step 4 — Appointment Date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#1F2421]">
            Step 5 — Demo Time Slots
          </label>
          <select
            value={slot}
            onChange={(e) => setSlot(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
          >
            {DEMO_SLOTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Step 6: Patient info */}
      <div className="space-y-4 border-t border-[#F3F1EC] pt-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#5E6661]">
          Step 6 — Patient Information
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#1F2421]">
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Patient full name"
              className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1F2421]">
              Mobile Number
            </label>
            <input
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="+91 98765 43210"
              className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1F2421]">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.in"
              className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1F2421]">
              Date of Birth (optional)
            </label>
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#1F2421]">
            Reason for Consultation
          </label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Persistent acne, hair thinning, skin rash..."
            className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
          />
        </div>
      </div>

      {/* Step 7 & 8: Summary + Confirm */}
      <div className="flex flex-col gap-4 rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-[#5E6661]">
          <p className="font-semibold text-[#1F2421]">
            Step 7 — Summary: {selectedDoctor.displayName} · {date} at {slot}
          </p>
          <p className="mt-0.5">
            {consultationType} · Fee:{" "}
            <strong className="tabular-nums text-[#1F2421]">
              {formatInrFromPaise(selectedDoctor.feePaise)}
            </strong>{" "}
            payable at clinic / checkout
          </p>
        </div>

        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E]"
        >
          <CalendarCheck2 className="h-4 w-4" />
          Step 8 — Confirm Booking
        </button>
      </div>
    </form>
  );
}
