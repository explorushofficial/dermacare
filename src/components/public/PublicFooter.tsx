import Link from "next/link";
import { ShieldCheck, Sparkles } from "lucide-react";

export function PublicFooter() {
  return (
    <footer className="border-t border-[#E6E2D9] bg-[#1F2421] text-[#FAF8F4]">
      <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
          {/* Brand */}
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#1F4D3A] text-white">
                <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="leading-tight">
                <span className="font-heading block text-[19px] font-semibold tracking-[-0.02em] text-white">
                  Dermacare
                </span>
                <span className="block text-[12px] font-medium text-[#A9C3B0]">
                  Dr. Meera Patil, MD Dermatology
                </span>
              </div>
            </Link>
            <p className="max-w-sm text-[14px] font-normal leading-[1.6] text-[#A9C3B0]">
              Dedicated dermatology practice in Indiranagar, Bengaluru offering
              evidence-based skin, hair, and scalp care.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[12.5px] font-medium text-[#DCEAE2]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#A9C3B0]" />
              Consent-first patient privacy controls
            </div>
          </div>

          {/* Treatments */}
          <div>
            <h3 className="font-heading text-[14px] font-semibold text-[#DCEAE2]">
              Treatments
            </h3>
            <ul className="mt-4 space-y-2.5 text-[14px] font-normal text-[#E6E2D9]">
              <li>
                <Link href="/services" className="transition-colors hover:text-white">
                  All Skin &amp; Hair Services
                </Link>
              </li>
              <li>
                <Link href="/services/acne" className="transition-colors hover:text-white">
                  Acne &amp; Acne Scars
                </Link>
              </li>
              <li>
                <Link href="/services/pigmentation" className="transition-colors hover:text-white">
                  Pigmentation &amp; Melasma
                </Link>
              </li>
              <li>
                <Link href="/services/hair-loss" className="transition-colors hover:text-white">
                  Hair Loss &amp; Scalp Care
                </Link>
              </li>
              <li>
                <Link href="/services/laser-procedures" className="transition-colors hover:text-white">
                  Laser Procedures &amp; Peels
                </Link>
              </li>
            </ul>
          </div>

          {/* Clinic & Access */}
          <div>
            <h3 className="font-heading text-[14px] font-semibold text-[#DCEAE2]">
              Clinic &amp; Access
            </h3>
            <ul className="mt-4 space-y-2.5 text-[14px] font-normal text-[#E6E2D9]">
              <li>
                <Link href="/book" className="transition-colors hover:text-white">
                  Book Consultation
                </Link>
              </li>
              <li>
                <Link href="/about" className="transition-colors hover:text-white">
                  About Dr. Meera Patil
                </Link>
              </li>
              <li>
                <Link href="/clinic-info" className="transition-colors hover:text-white">
                  Our Clinic (Indiranagar)
                </Link>
              </li>
              <li className="pt-1">
                <Link
                  href="/login"
                  className="inline-flex items-center rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1F4D3A]"
                >
                  Sign In (Patient &amp; Doctor) →
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-[#A9C3B0] sm:flex-row sm:items-center">
          <p>
            © 2026 Dermacare Skin &amp; Hair Clinic. Educational content does
            not replace an individual medical consultation.
          </p>
          <p>Indiranagar, Bengaluru · Firebase-secured clinical &amp; patient portal</p>
        </div>
      </div>
    </footer>
  );
}
