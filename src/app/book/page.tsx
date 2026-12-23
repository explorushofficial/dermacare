import { Suspense } from "react";
import { BookingWizardPreview } from "@/components/public/BookingWizardPreview";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";

export default function BookAppointmentPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-[960px] px-4 sm:px-6 space-y-8">
          <div>
            <p className="text-[13px] font-medium text-[#194E3D]">
              Online Booking
            </p>
            <h1 className="mt-1.5 font-heading text-[clamp(32px,3.6vw,52px)] font-bold leading-[1.12] tracking-[-0.03em] text-[#202520]">
              Book a Dermatology Consultation
            </h1>
            <p className="mt-2.5 text-[16px] font-normal leading-[1.6] text-[#727A73] sm:text-[18px]">
              Choose your dermatologist, clinic branch, visit type, and preferred
              time slot.
            </p>
          </div>

          <Suspense
            fallback={
              <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-sm text-[#5E6661]">
                Loading booking steps...
              </div>
            }
          >
            <BookingWizardPreview />
          </Suspense>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
