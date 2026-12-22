import { ShieldCheck } from "lucide-react";

export function TestimonialsSection() {
  return (
    <section className="border-b border-[#E6E2D9] bg-white py-14 sm:py-16">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="rounded-[16px] border border-[#E6E2D9] bg-[#FAF8F4] p-7 shadow-card sm:p-9">
          <div className="max-w-3xl space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#BBE0CD] bg-[#E5F3EC] px-3 py-1 text-xs font-semibold text-[#236247]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Verified-Source Policy
            </div>
            <h2 className="text-[24px] font-semibold tracking-tight text-[#1F2421] sm:text-[26px]">
              Patient Testimonials From Verified Consultations Only
            </h2>
            <p className="text-[14.5px] leading-relaxed text-[#5E6661]">
              Dermacare never publishes invented reviews, synthetic star
              ratings, or anonymous endorsements. Verified patient feedback
              appears here only after post-consultation verification is
              completed.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
