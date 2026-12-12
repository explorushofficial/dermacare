import Link from "next/link";
import { ShieldCheck, Stethoscope } from "lucide-react";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1 py-14 sm:py-20">
        <div className="mx-auto max-w-[960px] px-4 sm:px-6 space-y-8">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
              About Dermacare
            </p>
            <h1 className="text-[32px] font-semibold tracking-tight sm:text-[40px]">
              Built exclusively for dermatology &amp; patient clarity
            </h1>
            <p className="text-[16px] leading-relaxed text-[#5E6661]">
              Dermacare bridges the gap between patients seeking trustworthy skin
              and hair specialists and dermatology clinics managing structured
              consultations, treatment plans, and longitudinal care.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card">
              <Stethoscope className="h-6 w-6 text-[#1F4D3A]" />
              <h2 className="mt-4 text-lg font-semibold">
                Dermatology-First Design
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5E6661]">
                Every service overview, booking journey, and clinical workflow is
                built specifically for skin, hair, and scalp conditions rather
                than generic hospital scheduling.
              </p>
            </div>

            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card">
              <ShieldCheck className="h-6 w-6 text-[#1F4D3A]" />
              <h2 className="mt-4 text-lg font-semibold">
                Honest Credentials &amp; Privacy
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5E6661]">
                Doctor verification badges appear only after medical registration
                review, and patient photos, prescriptions, and clinical notes are
                protected by role-based access and explicit consent gates.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/doctors"
              className="rounded-[10px] bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E]"
            >
              Explore Dermatologists
            </Link>
            <Link
              href="/overview"
              className="rounded-[10px] border border-[#E6E2D9] bg-white px-5 py-2.5 text-sm font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
            >
              Open Clinic Workspace
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
