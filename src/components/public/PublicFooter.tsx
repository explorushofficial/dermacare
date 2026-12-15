import Link from "next/link";
import { ShieldCheck, Sparkles } from "lucide-react";

export function PublicFooter() {
  return (
    <footer className="border-t border-[#E6E2D9] bg-[#1F2421] text-[#FAF8F4]">
      <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#1F4D3A] text-white">
                <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="leading-tight">
                <span className="block text-lg font-semibold tracking-tight text-white">
                  Dermacare
                </span>
                <span className="block text-[11px] text-[#A9C3B0]">
                  Dr. Meera Patil, MD Dermatology
                </span>
              </div>
            </Link>
            <p className="text-[13px] leading-relaxed text-[#A9C3B0]">
              Dedicated single-clinic dermatology practice in Indiranagar,
              Bengaluru offering evidence-based skin, hair, and scalp care.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-[#E3EEE8]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#A9C3B0]" />
              Consent-first patient privacy controls
            </div>
          </div>

          {/* Skin Treatments */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A9C3B0]">
              Skin Treatments
            </h3>
            <ul className="mt-4 space-y-2.5 text-[13px] text-[#E6E2D9]">
              <li>
                <Link href="/services/acne" className="hover:text-white">
                  Acne &amp; Acne Scars
                </Link>
              </li>
              <li>
                <Link href="/services/pigmentation" className="hover:text-white">
                  Pigmentation &amp; Melasma
                </Link>
              </li>
              <li>
                <Link href="/services/eczema" className="hover:text-white">
                  Eczema &amp; Psoriasis
                </Link>
              </li>
              <li>
                <Link href="/services/skin-allergies" className="hover:text-white">
                  Skin Allergies
                </Link>
              </li>
              <li>
                <Link href="/services/laser-procedures" className="hover:text-white">
                  Laser Procedures &amp; Peels
                </Link>
              </li>
            </ul>
          </div>

          {/* Hair Treatments */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A9C3B0]">
              Hair &amp; Scalp
            </h3>
            <ul className="mt-4 space-y-2.5 text-[13px] text-[#E6E2D9]">
              <li>
                <Link href="/services/hair-loss" className="hover:text-white">
                  Hair Loss Evaluation
                </Link>
              </li>
              <li>
                <Link href="/services/alopecia" className="hover:text-white">
                  Alopecia Care
                </Link>
              </li>
              <li>
                <Link href="/services/dandruff" className="hover:text-white">
                  Dandruff &amp; Seborrheic Care
                </Link>
              </li>
              <li>
                <Link href="/services/scalp-conditions" className="hover:text-white">
                  Scalp Conditions
                </Link>
              </li>
              <li>
                <Link href="/services/hair-restoration" className="hover:text-white">
                  Hair Restoration Consultations
                </Link>
              </li>
            </ul>
          </div>

          {/* Patients & Clinic Staff */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A9C3B0]">
              Clinic &amp; Access
            </h3>
            <ul className="mt-4 space-y-2.5 text-[13px] text-[#E6E2D9]">
              <li>
                <Link href="/about" className="hover:text-white">
                  About Dr. Meera Patil
                </Link>
              </li>
              <li>
                <Link href="/clinic-info" className="hover:text-white">
                  Our Clinic (Indiranagar)
                </Link>
              </li>
              <li>
                <Link href="/book" className="hover:text-white">
                  Book Consultation
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white">
                  Patient Login
                </Link>
              </li>
              <li className="pt-1">
                <Link
                  href="/clinic/login"
                  className="inline-flex items-center rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1F4D3A]"
                >
                  Clinic Staff Login →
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
