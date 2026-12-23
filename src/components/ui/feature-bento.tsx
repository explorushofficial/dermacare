"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface FeatureBentoProps {
  eyebrow?: string;
  heading?: string;
  subheading?: string;
  viewAllHref?: string;
  viewAllLabel?: string;
  serviceCount?: number;
  className?: string;
}

export const FeatureBento: React.FC<FeatureBentoProps> = ({
  eyebrow = "Dermatology Specializations",
  heading = "Focused clinical care for skin, hair, and scalp",
  subheading = "Explore dermatologist-reviewed guidance, visual skin progress, and personalized treatment plans.",
  viewAllHref = "/services",
  viewAllLabel = "View all 16 services",
  serviceCount = 16,
  className,
}) => {
  const [sliderPos, setSliderPos] = useState(50);

  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.dataset.fallbackApplied) {
      img.dataset.fallbackApplied = "true";
      img.src = "/images/hero-dermatology.jpg";
    }
  };

  return (
    <section
      className={cn(
        "flex w-full items-center border-b border-border bg-white py-5 sm:py-6 lg:min-h-[100svh]",
        className
      )}
    >
      <div className="mx-auto flex w-full max-w-[1360px] flex-col px-4 sm:px-8 xl:px-10">
        {/* Compact Header */}
        <div className="mb-3.5 flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-[13px] font-medium text-[#194E3D]">
              {eyebrow}
            </p>
            <h2 className="mt-0.5 font-heading text-[clamp(28px,3.2vw,44px)] font-semibold leading-[1.14] tracking-[-0.03em] text-[#202520]">
              {heading}
            </h2>
            <p className="mt-1 text-[15px] font-normal text-[#727A73]">
              {subheading}
            </p>
          </div>
          <Link
            href={viewAllHref}
            className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-[#194E3D] transition-colors hover:underline"
          >
            {viewAllLabel}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Exact Image-1 Styled Cream Bento Frame */}
        <div className="rounded-[24px] border border-[#EFE7DC] bg-[#FBF8F4] p-3.5 shadow-[0_12px_40px_-18px_rgba(42,33,24,0.12)] sm:p-5">
          <div className="grid grid-cols-1 gap-3.5 md:h-[580px] md:grid-cols-3 lg:h-[calc(100svh-12rem)] lg:min-h-[560px] lg:max-h-[650px]">
            {/* COLUMN 1 */}
            <div className="flex min-h-0 flex-col gap-3.5">
              {/* Top Tall Before / After Portrait Card */}
              <div className="group relative flex min-h-[320px] flex-[1.9] flex-col justify-between overflow-hidden rounded-[20px] bg-[#D9C7B4] text-white md:min-h-0">
                {/* Base "After" clear half */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/bento-before-after.jpg"
                  alt="Dermatology visual skin journey comparison"
                  onError={handleImgError}
                  className="absolute inset-0 h-full w-full object-cover object-top"
                />

                {/* Clipped "Before" slightly warmer clinical contrast */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/bento-before-after.jpg"
                    alt="Baseline skin view before treatment"
                    onError={handleImgError}
                    className="h-full w-full object-cover object-top saturate-110 contrast-[1.04]"
                  />
                </div>

                {/* Vertical Divider & Circular < > Handle */}
                <div
                  className="pointer-events-none absolute inset-y-0 z-10 w-px bg-white/85"
                  style={{ left: `${sliderPos}%` }}
                >
                  <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-white/35 text-white shadow-md backdrop-blur-md">
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                </div>

                <input
                  type="range"
                  min={20}
                  max={80}
                  value={sliderPos}
                  aria-label="Adjust before and after skin journey comparison"
                  onChange={(e) => setSliderPos(Number(e.target.value))}
                  className="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
                />

                {/* Top Before / After Badges */}
                <div className="pointer-events-none relative z-10 flex items-center justify-between p-3.5">
                  <span className="rounded-md bg-black/25 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                    Before
                  </span>
                  <span className="rounded-md bg-black/25 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                    After
                  </span>
                </div>

                {/* Bottom Frosted Caption Overlay */}
                <Link
                  href="/services/acne"
                  className="relative z-30 mx-3 mb-3 rounded-[14px] border border-white/30 bg-[#7A624B]/55 px-4 py-3 text-white backdrop-blur-md transition-colors hover:bg-[#7A624B]/70"
                >
                  <p className="font-heading text-[20px] font-semibold leading-tight tracking-[-0.02em] sm:text-[22px]">
                    Visual skin journey
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/95">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3 w-3" aria-hidden="true" />
                      Visit Timeline
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Acne &amp; Skin Care
                    </span>
                  </div>
                </Link>
              </div>

              {/* Bottom CTA Card */}
              <div className="flex min-h-[160px] flex-[1] flex-col items-center justify-center rounded-[20px] bg-[#F5EFE6] p-4 text-center md:min-h-0">
                <span className="inline-flex items-center justify-center rounded-full bg-white px-3 py-0.5 text-[11px] font-medium text-[#202520] shadow-2xs">
                  ₹800 · In-Clinic
                </span>
                <h3 className="mt-2 font-heading text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[#202520] sm:text-[24px]">
                  Skin evaluation
                </h3>
                <p className="mt-0.5 text-[13.5px] text-[#727A73]">
                  Expert consultation with Dr. Meera Patil
                </p>
                <Link
                  href="/book"
                  className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#96734E] py-1.5 pl-1.5 pr-4 text-xs font-semibold text-white shadow-xs transition-all hover:-translate-y-0.5 hover:bg-[#7F5F3E]"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#96734E]">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                  </span>
                  Book now
                </Link>
              </div>
            </div>

            {/* COLUMN 2 */}
            <div className="flex min-h-0 flex-col gap-3.5">
              {/* Top Card: Seamless patient experience */}
              <Link
                href="/clinic-info"
                className="group relative flex min-h-[175px] flex-1 flex-col justify-between overflow-hidden rounded-[20px] bg-[#F5EFE6] px-5 pt-5 transition-colors hover:bg-[#F1E9DD] md:min-h-0"
              >
                <h3 className="relative z-10 font-heading text-[20px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#202520] sm:text-[22px]">
                  Seamless patient
                  <br />
                  experience
                </h3>
                <div className="relative -mx-5 mt-1 h-[62%] w-[calc(100%+2.5rem)] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/bento-seamless-care.jpg"
                    alt="Doctor and patient hand care at Dermacare"
                    onError={handleImgError}
                    className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
              </Link>

              {/* Middle Card: Tailored to your skin + 3 Overlapping Circles */}
              <Link
                href="/services"
                className="group flex min-h-[170px] flex-1 flex-col items-center justify-center rounded-[20px] bg-[#F5EFE6] p-4 text-center transition-colors hover:bg-[#F1E9DD] md:min-h-0"
              >
                <div className="flex items-center justify-center -space-x-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/skincare-care.jpg"
                    alt="Skincare formulation"
                    onError={handleImgError}
                    className="h-11 w-11 rounded-full border-2 border-[#F5EFE6] object-cover shadow-xs"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/bento-before-after.jpg"
                    alt="Personalized skin evaluation"
                    onError={handleImgError}
                    className="z-10 h-13 w-13 rounded-full border-2 border-[#F5EFE6] object-cover shadow-sm transition-transform duration-300 group-hover:scale-105"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/bento-laser-treatment.jpg"
                    alt="Clinical skin care"
                    onError={handleImgError}
                    className="h-11 w-11 rounded-full border-2 border-[#F5EFE6] object-cover shadow-xs"
                  />
                </div>
                <h3 className="mt-2.5 font-heading text-[20px] font-semibold leading-tight tracking-[-0.02em] text-[#202520] sm:text-[22px]">
                  Tailored to your skin
                </h3>
                <p className="mt-1 max-w-[245px] text-[13px] leading-snug text-[#727A73]">
                  Customized treatment plans for every skin type and concern
                </p>
              </Link>

              {/* Bottom Card: Clean Clinical Procedure Photo */}
              <Link
                href="/services/laser-procedures"
                aria-label="Explore laser and skin procedures"
                className="group relative min-h-[170px] flex-1 overflow-hidden rounded-[20px] bg-[#E8DFD3] md:min-h-0"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/bento-laser-treatment.jpg"
                  alt="Dermatologist performing gentle non-invasive laser treatment"
                  onError={handleImgError}
                  className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                />
              </Link>
            </div>

            {/* COLUMN 3 */}
            <div className="flex min-h-0 flex-col gap-3.5">
              {/* Top Card: 11+ Years + Since 2015 Watermark */}
              <Link
                href="/about"
                className="group relative flex min-h-[175px] flex-[1] flex-col justify-between overflow-hidden rounded-[20px] bg-[#F5EFE6] px-5 pt-5 pb-0 transition-colors hover:bg-[#F1E9DD] md:min-h-0"
              >
                <div className="relative z-10">
                  <p className="font-heading text-[32px] font-bold leading-none tracking-[-0.03em] text-[#202520] sm:text-[36px]">
                    11+
                  </p>
                  <p className="mt-1 text-[13px] font-normal text-[#727A73]">
                    Years of clinical excellence
                  </p>
                  <div className="mt-2.5 flex flex-col items-start gap-1.5">
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-[#202520] shadow-2xs">
                      {serviceCount} Services &amp; Protocols
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-[#202520] shadow-2xs">
                      KMC-89412 Verified
                    </span>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none text-right font-heading text-[32px] font-semibold leading-[0.95] tracking-[-0.03em] text-[#E5DCCE] sm:text-[36px]"
                >
                  Since 2015
                </span>
              </Link>

              {/* Bottom Tall Card: Verified Protocols Stack */}
              <div className="flex min-h-[320px] flex-[2] flex-col justify-between overflow-hidden rounded-[20px] bg-[#F5EFE6] p-4 pb-3 md:min-h-0">
                <div className="pt-1 text-center">
                  <div className="inline-flex items-center gap-1 text-[#96734E]">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <p className="mt-0.5 font-heading text-[34px] font-bold leading-none tracking-[-0.03em] text-[#202520] sm:text-[38px]">
                    {serviceCount}
                  </p>
                  <p className="mt-1 text-[13px] font-normal text-[#727A73]">
                    Doctor-reviewed skin &amp; hair protocols
                  </p>
                </div>

                {/* Stacked White Cards inside Column 3 */}
                <div className="mt-2.5 space-y-2">
                  {/* Soft faded top preview card matching Image 1 */}
                  <div className="flex items-center justify-between rounded-[14px] bg-white/55 px-3.5 py-2 opacity-60">
                    <span className="text-[11px] text-[#6B5E50]">
                      Eczema, Psoriasis &amp; Allergies
                    </span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/skincare-care.jpg"
                      alt="Barrier care"
                      onError={handleImgError}
                      className="h-6 w-6 rounded-full object-cover opacity-70"
                    />
                  </div>

                  {/* Crisp White Card 1 */}
                  <Link
                    href="/services/acne"
                    className="flex items-end justify-between gap-2.5 rounded-[14px] bg-white p-3.5 shadow-[0_2px_10px_rgba(42,33,24,0.04)] transition-transform hover:-translate-y-0.5"
                  >
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#96734E]">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        Skin Care
                      </div>
                      <p className="mt-1 text-[11.5px] leading-snug text-[#4A3F35]">
                        Diagnosis-first care for comedonal acne, hormonal breakouts, and scar protocols.
                      </p>
                      <p className="mt-2 text-xs font-semibold text-[#2A2118]">
                        Acne &amp; Acne Scars
                      </p>
                      <p className="text-[10.5px] text-[#6B5E50]">
                        Dr. Meera Patil · MD Dermatology
                      </p>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/bento-before-after.jpg"
                      alt="Acne treatment"
                      onError={handleImgError}
                      className="h-8 w-8 shrink-0 rounded-full object-cover"
                    />
                  </Link>

                  {/* Crisp White Card 2 */}
                  <Link
                    href="/services/pigmentation"
                    className="flex items-end justify-between gap-2.5 rounded-[14px] bg-white p-3.5 shadow-[0_2px_10px_rgba(42,33,24,0.04)] transition-transform hover:-translate-y-0.5"
                  >
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#96734E]">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        Skin &amp; Hair
                      </div>
                      <p className="mt-1 text-[11.5px] leading-snug text-[#4A3F35]">
                        Targeted melasma toning and root-cause hair &amp; scalp management tailored for Indian skin.
                      </p>
                      <p className="mt-2 text-xs font-semibold text-[#2A2118]">
                        Pigmentation &amp; Hair Loss
                      </p>
                      <p className="text-[10.5px] text-[#6B5E50]">
                        In-Clinic &amp; Video Care
                      </p>
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/bento-laser-treatment.jpg"
                      alt="Pigmentation and hair care"
                      onError={handleImgError}
                      className="h-8 w-8 shrink-0 rounded-full object-cover"
                    />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FeatureBento;
