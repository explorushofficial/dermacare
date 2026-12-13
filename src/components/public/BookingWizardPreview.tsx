"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CalendarCheck2, CheckCircle2, Info } from "lucide-react";
import { z } from "zod";
import { CLINIC_DOCTOR, SINGLE_CLINIC_INFO } from "@/data/public-site";
import { formatInrFromPaise } from "@/utils/format";

const BookingSchema = z.object({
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
  const requestedConcern = searchParams.get("concern") ?? "";

  const [consultationType, setConsultationType] = useState<"In-clinic" | "Online">("In-clinic");
  const [date, setDate] = useState("2026-12-15");
  const [slot, setSlot] = useState("10:30 AM");
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("+91 ");
  const [email, setEmail] = useState("");
  const [dob, setDob] = useState("");
  const [reason, setReason] = useState(requestedConcern);
  const [error, setError] = useState<string | null>(null);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = BookingSchema.safeParse({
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
  };

  if (confirmedId) {
    return (
      <div className="rounded-[18px] border border-[#BBE0CD] bg-white p-8 shadow-card">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E5F3EC] text-[#236247]">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-2xl font-semibold text-[#1F2421]">
          Consultation Request Recorded (Demo Preview)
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
            <p className="font-semibold">{CLINIC_DOCTOR.displayName}</p>
          </div>
          <div>
            <span className="text-xs text-[#5E6661]">Clinic</span>
            <p className="font-semibold">
              {SINGLE_CLINIC_INFO.name} · {SINGLE_CLINIC_INFO.branchName}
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

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/"
            className="rounded-[10px] bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E]"
          >
            Back to Home
          </Link>
          <button
            type="button"
            onClick={() => setConfirmedId(null)}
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
          Booking directly with <strong className="text-[#1F2421]">{CLINIC_DOCTOR.displayName}</strong> at{" "}
          {SINGLE_CLINIC_INFO.name}, {SINGLE_CLINIC_INFO.branchName}. Demo slots shown until live Firebase scheduling is connected.
        </span>
      </div>

      {error && (
        <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-4 py-2.5 text-xs text-[#8F3737]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-[#1F2421]">
            Consultation Type
          </label>
          <div className="mt-1.5 flex gap-2">
            {(["In-clinic", "Online"] as const).map((type) => (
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
            Preferred Date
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
            Time Slot (Demo)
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-[#F3F1EC] pt-5">
        <div>
          <label className="block text-xs font-medium text-[#1F2421]">
            Patient Full Name
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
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
          placeholder="e.g., Persistent acne, melasma, hair thinning..."
          className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
        />
      </div>

      <div className="flex flex-col gap-4 rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-[#5E6661]">
          <p className="font-semibold text-[#1F2421]">
            {CLINIC_DOCTOR.displayName} · {date} at {slot} ({consultationType})
          </p>
          <p className="mt-0.5">
            Consultation Fee:{" "}
            <strong className="tabular-nums text-[#1F2421]">
              {formatInrFromPaise(CLINIC_DOCTOR.feePaise)}
            </strong>
          </p>
        </div>

        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E]"
        >
          <CalendarCheck2 className="h-4 w-4" />
          Confirm Consultation
        </button>
      </div>
    </form>
  );
}
