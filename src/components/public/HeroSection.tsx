import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, CalendarCheck2, Stethoscope } from "lucide-react";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden border-b border-[#E6E2D9] bg-[#FAF8F4]">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
        {/* Copy column */}
        <div className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#A9C3B0] bg-[#E3EEE8] px-3.5 py-1 text-xs font-semibold text-[#1F4D3A]">
            <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
            Dr. Meera Patil&apos;s Dermatology &amp; Hair Clinic
          </div>

          <h1 className="text-[36px] font-semibold leading-[1.12] tracking-tight text-[#1F2421] sm:text-[46px] lg:text-[52px]">
            Healthy Skin Begins With Expert Care.
          </h1>

          <p className="max-w-xl text-[16px] leading-relaxed text-[#5E6661] sm:text-[17px]">
            Consult directly with Dr. Meera Patil (MD Dermatology), explore
            personalized skin and hair treatments, and take the next step
            towards healthier skin.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/book"
              className="inline-flex items-center gap-2 rounded-[10px] bg-[#1F4D3A] px-5 py-3 text-sm font-semibold text-white shadow-card transition-colors hover:bg-[#183D2E]"
            >
              <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />
              Book Consultation
            </Link>
            <Link
              href="/about"
              className="inline-flex items-center gap-2 rounded-[10px] border border-[#E6E2D9] bg-white px-5 py-3 text-sm font-semibold text-[#1F2421] shadow-card transition-colors hover:border-[#A9C3B0] hover:bg-[#F3F1EC]"
            >
              About Dr. Meera Patil
              <ArrowRight className="h-4 w-4 text-[#1F4D3A]" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-[#E6E2D9] pt-6 sm:grid-cols-3">
            <div className="flex items-start gap-2.5">
              <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
              <div>
                <p className="text-xs font-semibold text-[#1F2421]">
                  Dr. Meera Patil
                </p>
                <p className="text-[11.5px] text-[#5E6661]">
                  MBBS, MD Dermatology · KMC-89412
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <CalendarCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
              <div>
                <p className="text-xs font-semibold text-[#1F2421]">
                  In-Clinic &amp; Online
                </p>
                <p className="text-[11.5px] text-[#5E6661]">
                  Indiranagar, Bengaluru &amp; video care
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
              <div>
                <p className="text-xs font-semibold text-[#1F2421]">
                  Skin, Hair &amp; Scalp
                </p>
                <p className="text-[11.5px] text-[#5E6661]">
                  Personalized medical care plans
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Visual column */}
        <div className="relative lg:col-span-6">
          <div className="relative overflow-hidden rounded-[18px] border border-[#E6E2D9] bg-white p-2.5 shadow-elevated">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[12px]">
              <Image
                src="/images/hero-dermatology.jpg"
                alt="Sunlit modern dermatology consultation room at Dermacare Skin and Hair Clinic"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 600px"
                className="object-cover"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[#FAF8F4] px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-[#1F2421]">
                  Dermacare Skin &amp; Hair Clinic · Indiranagar
                </p>
                <p className="text-[11.5px] text-[#5E6661]">
                  Evidence-based consultations, routines, and guided follow-ups
                </p>
              </div>
              <Link
                href="/services"
                className="text-xs font-semibold text-[#1F4D3A] hover:underline"
              >
                Explore 16 treatments →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
