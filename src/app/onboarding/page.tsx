"use client";

import React, { useState } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import { z } from "zod";
import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";

const OnboardingSchema = z.object({
  clinicName: z.string().min(2, "Clinic name is required"),
  branchName: z.string().min(2, "Primary branch is required"),
  phone: z.string().min(10, "Valid clinic phone is required"),
  email: z.string().email("Valid clinic email is required"),
  address: z.string().min(5, "Clinic address is required"),
  workingHours: z.string().min(3, "Working hours are required"),
  doctorName: z.string().min(2, "Lead dermatologist name is required"),
  specializations: z.string().min(2, "Enter specializations"),
  consultFeeInr: z.coerce.number().min(100, "Fee must be at least ₹100"),
});

export default function OnboardingPage() {
  const [form, setForm] = useState({
    clinicName: "Aarogya Skin & Hair Clinic",
    branchName: "Indiranagar, Bengaluru",
    phone: "+91 80 4123 8890",
    email: "care@aarogyaderm.example.in",
    address: "100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru 560038",
    workingHours: "Mon–Sat · 09:30 AM – 07:30 PM",
    doctorName: "Dr. Meera Patil",
    specializations: "Acne & Scars, Pigmentation, Clinical Dermatology",
    consultFeeInr: "800",
  });
  const [logoName, setLogoName] = useState<string>("No logo selected (stored privately when S3 is configured)");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = OnboardingSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check required fields");
      setSaved(false);
      return;
    }
    setError(null);
    setSaved(true);
  };

  return (
    <AppShell>
      <ModuleFoundationView
        title="Clinic Onboarding Wizard"
        stageLabel="Stage 1 — Foundation"
        description="Configure clinic profile, branches, working hours, doctors, and consultation fees"
        requiredPermission="clinic:manage"
        plannedCapabilities={[]}
      >
        <form
          onSubmit={handleSubmit}
          className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card space-y-6"
        >
          {error && (
            <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-4 py-2.5 text-xs text-[#8F3737]">
              {error}
            </div>
          )}

          {saved && (
            <div className="flex items-center gap-2 rounded-[10px] border border-[#BBE0CD] bg-[#E5F3EC] px-4 py-3 text-xs font-medium text-[#236247]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Clinic onboarding configuration validated and saved in local demo session. Connect MongoDB &amp; S3 in Settings for persistent storage.
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Clinic Name
              </label>
              <input
                type="text"
                value={form.clinicName}
                onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Primary Branch
              </label>
              <input
                type="text"
                value={form.branchName}
                onChange={(e) => setForm({ ...form, branchName: e.target.value })}
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Contact Phone
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Clinic Email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#1F2421]">
                Clinic Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Working Hours
              </label>
              <input
                type="text"
                value={form.workingHours}
                onChange={(e) => setForm({ ...form, workingHours: e.target.value })}
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Clinic Logo (Private Signed Upload)
              </label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) =>
                  setLogoName(
                    e.target.files?.[0]?.name ??
                      "No logo selected"
                  )
                }
                className="mt-1 block w-full text-xs text-[#5E6661] file:mr-3 file:rounded-[8px] file:border file:border-[#E6E2D9] file:bg-[#FAF8F4] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#1F2421]"
              />
              <p className="mt-1 text-[11px] text-[#5E6661]">{logoName}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Lead Dermatologist
              </label>
              <input
                type="text"
                value={form.doctorName}
                onChange={(e) => setForm({ ...form, doctorName: e.target.value })}
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Standard Consultation Fee (INR)
              </label>
              <input
                type="number"
                value={form.consultFeeInr}
                onChange={(e) =>
                  setForm({ ...form, consultFeeInr: e.target.value })
                }
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#1F2421]">
                Specializations &amp; Core Services
              </label>
              <input
                type="text"
                value={form.specializations}
                onChange={(e) =>
                  setForm({ ...form, specializations: e.target.value })
                }
                className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end border-t border-[#E6E2D9] pt-4">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-[10px] bg-[#1F4D3A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Save Clinic Setup
            </button>
          </div>
        </form>
      </ModuleFoundationView>
    </AppShell>
  );
}
