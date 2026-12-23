import { ShieldCheck } from "lucide-react";

export function TestimonialsSection() {
  return (
    <section className="border-b border-[#E6E2D9] bg-white py-14 sm:py-16">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="rounded-[16px] border border-[#E6E2D9] bg-[#FAF8F4] p-7 shadow-card sm:p-9">
          <div className="max-w-3xl space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#BBE0CD] bg-[#E5F3EC] px-3 py-1 text-[12.5px] font-medium text-[#236247]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Verified-Source Policy
            </div>
            <h2 className="font-heading text-[clamp(24px,2.4vw,34px)] font-semibold leading-[1.2] tracking-[-0.025em] text-[#202520]">
              Patient Testimonials From Verified Consultations Only
            </h2>
            <p className="text-[16px] font-normal leading-[1.6] text-[#727A73]">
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
