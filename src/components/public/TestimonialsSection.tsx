import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function TestimonialsSection() {
  return (
    <section className="bg-white py-16 sm:py-20 border-b border-[#E6E2D9]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="rounded-[18px] border border-[#E6E2D9] bg-[#FAF8F4] p-8 sm:p-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-2.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#BBE0CD] bg-[#E5F3EC] px-3 py-1 text-xs font-semibold text-[#236247]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Verified-Source Policy
              </div>
              <h2 className="text-[24px] font-semibold tracking-tight text-[#1F2421] sm:text-[28px]">
                Patient Testimonials From Verified Consultations Only
              </h2>
              <p className="text-[14.5px] leading-relaxed text-[#5E6661]">
                Dermacare never publishes invented reviews, synthetic star
                ratings, or anonymous endorsements. Patient feedback appears
                here only after real post-consultation verification is enabled
                by onboarded clinics.
              </p>
            </div>

            <div className="shrink-0">
              <Link
                href="/doctors"
                className="inline-flex items-center rounded-[10px] border border-[#E6E2D9] bg-white px-4 py-2.5 text-sm font-semibold text-[#1F2421] shadow-card hover:border-[#A9C3B0] hover:bg-[#F3F1EC]"
              >
                Review Specialist Credentials
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
