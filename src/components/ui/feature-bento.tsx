"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, Sparkles, Stethoscope, ShieldCheck } from "lucide-react";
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
  subheading = "Explore dermatologist-reviewed guidance, common symptoms, and personalized consultation options.",
  viewAllHref = "/services",
  viewAllLabel = "View all 16 services",
  serviceCount = 16,
  className,
}) => {
  return (
    <section
      className={cn(
        "flex w-full items-center border-b border-border bg-white py-6 sm:py-8 lg:min-h-[calc(100svh-4.5rem)]",
        className
      )}
    >
      <div className="mx-auto flex w-full max-w-[1480px] flex-col px-5 sm:px-8 xl:px-14">
        <div className="mb-4 flex flex-col gap-2 sm:mb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1F4D3A]">
              {eyebrow}
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#1F2421] sm:text-3xl lg:text-[34px] lg:leading-[1.12]">
              {heading}
            </h2>
            <p className="mt-1 text-sm text-[#5E6661] sm:text-[15px]">
              {subheading}
            </p>
          </div>
          <Link
            href={viewAllHref}
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-[#1F4D3A] transition-colors hover:underline"
          >
            {viewAllLabel}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:h-[calc(100svh-13.5rem)] md:min-h-[500px] md:max-h-[760px] md:grid-cols-3 md:grid-rows-3 lg:gap-4">
          {/* Hero Card - Large */}
          <Link
            href="/services/acne"
            className="group relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-2xl bg-linear-to-br from-[#2D6A4F] via-[#1F4D3A] to-[#132F23] p-6 text-white shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:shadow-elevated md:col-span-2 md:row-span-2 md:min-h-0 sm:rounded-3xl sm:p-8"
          >
            <div
              className="absolute inset-0 bg-cover bg-center opacity-35 transition-transform duration-700 group-hover:scale-105"
              style={{ backgroundImage: "url('/images/hero-dermatology.jpg')" }}
            />
            <div className="absolute inset-0 bg-linear-to-t from-[#0F241B]/90 via-[#1F4D3A]/45 to-transparent" />

            <div className="relative z-10 space-y-2.5">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold backdrop-blur-sm">
                <span className="size-2 animate-pulse rounded-full bg-[#A9C3B0]" />
                Clinical Dermatology &amp; Hair Care
              </div>
              <h3 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl lg:leading-[1.1]">
                Acne, Pigmentation
                <br />
                &amp; Barrier Care
              </h3>
              <p className="max-w-lg text-sm text-white/90 sm:text-[15px]">
                Structured medical evaluation for comedonal and hormonal acne,
                melasma, post-inflammatory hyperpigmentation, and sensitive skin.
              </p>
            </div>
          </Link>

          {/* Verified Services Count Card */}
          <Link
            href="/services"
            className="group relative flex min-h-[160px] flex-col justify-between overflow-hidden rounded-2xl bg-linear-to-br from-[#2B6B51] to-[#1F4D3A] p-5 text-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated md:min-h-0 sm:rounded-3xl sm:p-6"
          >
            <div className="absolute -right-8 -top-8 size-32 rounded-full bg-white/15 blur-2xl transition-transform duration-500 group-hover:scale-110" />
            <div className="relative z-10 flex h-full flex-col justify-between">
              <div className="flex size-10 items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-sm">
                <Stethoscope className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h4 className="text-3xl font-bold tracking-tight text-white lg:text-4xl">
                  {serviceCount}
                </h4>
                <p className="mt-1 text-sm font-medium text-[#E3EEE8]">
                  Specialized Skin &amp; Hair Conditions
                </p>
              </div>
            </div>
          </Link>

          {/* Feature Card: Laser & Rejuvenation */}
          <Link
            href="/services/laser-procedures"
            className="group flex min-h-[160px] flex-col justify-between rounded-2xl border border-[#E6E2D9] bg-[#FAF8F4] p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-[#A9C3B0] hover:shadow-elevated md:min-h-0 sm:rounded-3xl sm:p-6"
          >
            <div className="flex size-10 items-center justify-center rounded-xl bg-linear-to-br from-[#1F4D3A] to-[#3E8E8A] text-white">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h4 className="text-lg font-bold text-[#1F2421] group-hover:text-[#1F4D3A] lg:text-xl">
                Laser &amp; Skin Renewal
              </h4>
              <p className="text-xs leading-relaxed text-[#5E6661] sm:text-sm">
                Dermatologist-supervised laser toning, scar protocols, and
                barrier restoration.
              </p>
            </div>
          </Link>

          {/* CTA Card: Book Consultation */}
          <Link
            href="/book"
            className="group flex min-h-[160px] cursor-pointer flex-col justify-between rounded-2xl bg-linear-to-br from-[#1F2421] to-[#132F23] p-5 text-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated md:min-h-0 sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between">
              <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider backdrop-blur-sm">
                Book Visit
              </span>
              <div className="flex size-9 items-center justify-center rounded-full bg-white/15 transition-all group-hover:rotate-45 group-hover:bg-white/25">
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
            <h4 className="text-xl font-bold leading-tight lg:text-2xl">
              Book Your
              <br />
              Consultation
            </h4>
          </Link>

          {/* Hair & Scalp Card */}
          <Link
            href="/services/hair-loss"
            className="group relative flex min-h-[160px] flex-col justify-center gap-2 overflow-hidden rounded-2xl bg-[#1F2421] p-5 text-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated md:min-h-0 sm:rounded-3xl sm:p-6"
          >
            <div className="absolute inset-0 bg-linear-to-br from-[#3E8E8A]/25 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
            <span className="absolute right-5 top-5 flex size-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#A9C3B0] opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-[#3E8E8A]" />
            </span>
            <div className="relative z-10">
              <span className="bg-linear-to-r from-[#E3EEE8] to-[#A9C3B0] bg-clip-text text-2xl font-bold text-transparent lg:text-3xl">
                Hair &amp; Scalp
              </span>
              <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#A9C3B0]">
                Alopecia, Dandruff &amp; Restoration
              </p>
            </div>
          </Link>

          {/* Eczema & Allergies Card */}
          <Link
            href="/services/eczema"
            className="group relative flex min-h-[160px] flex-col justify-center gap-2 overflow-hidden rounded-2xl bg-linear-to-br from-[#3E8E8A] to-[#1F4D3A] p-5 text-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-elevated md:min-h-0 sm:rounded-3xl sm:p-6"
          >
            <div className="absolute -bottom-10 -right-10 size-36 rounded-full bg-white/10 blur-3xl" />
            <div className="relative z-10">
              <div className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#E3EEE8]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Barrier &amp; Allergy Care
              </div>
              <h4 className="text-xl font-bold text-white lg:text-2xl">
                Eczema, Psoriasis &amp; Allergies
              </h4>
              <p className="mt-1 text-xs text-[#E3EEE8] sm:text-sm">
                Calming flares and identifying triggers with medical guidance.
              </p>
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default FeatureBento;
