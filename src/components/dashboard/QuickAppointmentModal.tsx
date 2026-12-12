"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { z } from "zod";
import { useWorkspace } from "@/components/layout/WorkspaceProvider";

const QuickAppointmentSchema = z.object({
  patientName: z.string().min(2, "Enter patient full name"),
  mobile: z
    .string()
    .regex(/^\+?[\d\s-]{10,15}$/, "Enter a valid 10-digit Indian mobile"),
  doctorId: z.string().min(1, "Select a doctor"),
  serviceName: z.string().min(2, "Select or enter service"),
  timeLabel: z.string().min(2, "Select time"),
  visitType: z.enum(["In-Clinic", "Walk-In", "Follow-up"]),
});

interface QuickAppointmentModalProps {
  open: boolean;
  onClose: () => void;
}

export function QuickAppointmentModal({
  open,
  onClose,
}: QuickAppointmentModalProps) {
  const { doctors, addQuickAppointment } = useWorkspace();

  const [patientName, setPatientName] = useState("");
  const [mobile, setMobile] = useState("+91 ");
  const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? "");
  const [serviceName, setServiceName] = useState("Acne Consultation");
  const [timeLabel, setTimeLabel] = useState("05:00 PM");
  const [visitType, setVisitType] = useState<"In-Clinic" | "Walk-In" | "Follow-up">("Walk-In");
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = QuickAppointmentSchema.safeParse({
      patientName,
      mobile,
      doctorId: doctorId || doctors[0]?.id,
      serviceName,
      timeLabel,
      visitType,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check inputs");
      return;
    }

    addQuickAppointment(parsed.data);
    setPatientName("");
    setMobile("+91 ");
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-booking-title"
    >
      <div className="w-full max-w-md rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-elevated">
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="quick-booking-title"
              className="text-base font-semibold text-[#1F2421]"
            >
              Quick Patient &amp; Appointment
            </h2>
            <p className="text-xs text-[#5E6661]">
              Adds a demo walk-in or scheduled visit to today&apos;s board
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-[#5E6661] hover:bg-[#F3F1EC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {error && (
            <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-3 py-2 text-xs text-[#8F3737]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#1F2421]">
              Patient Full Name
            </label>
            <input
              type="text"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="e.g. Riya Deshpande"
              className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Mobile Number
              </label>
              <input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="+91 98765 43210"
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Visit Type
              </label>
              <select
                value={visitType}
                onChange={(e) =>
                  setVisitType(
                    e.target.value as "In-Clinic" | "Walk-In" | "Follow-up"
                  )
                }
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              >
                <option value="Walk-In">Walk-In</option>
                <option value="In-Clinic">In-Clinic</option>
                <option value="Follow-up">Follow-up</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1F2421]">
              Dermatologist
            </label>
            <select
              value={doctorId || doctors[0]?.id}
              onChange={(e) => setDoctorId(e.target.value)}
              className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
            >
              {doctors.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.displayName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Service
              </label>
              <select
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              >
                <option>Acne Consultation</option>
                <option>Pigmentation Review</option>
                <option>Hair Loss Assessment</option>
                <option>Chemical Peel</option>
                <option>Laser Consultation</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Time Slot
              </label>
              <input
                type="text"
                value={timeLabel}
                onChange={(e) => setTimeLabel(e.target.value)}
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-[10px] border border-[#E6E2D9] px-4 py-2 text-xs font-medium text-[#5E6661] hover:bg-[#F3F1EC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
            >
              Add to Today&apos;s Queue
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
