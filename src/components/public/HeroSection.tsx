"use client";

import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck2,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import HeroSectionNine from "@/components/ui/hero-section-9";

export function HeroSection() {
  const router = useRouter();

  return (
    <HeroSectionNine
      badge={
        <div className="inline-flex items-center gap-2 rounded-full border border-[#A9C3B0] bg-[#E3EEE8] px-4 py-1.5 text-sm font-semibold text-[#1F4D3A]">
          <Stethoscope className="h-4 w-4" aria-hidden="true" />
          Dr. Meera Patil&apos;s Dermatology &amp; Hair Clinic
        </div>
      }
      title={
        <>
          Healthy Skin Begins <br />
          With Expert Care.
        </>
      }
      subtitle="Consult directly with Dr. Meera Patil (MD Dermatology), explore personalized skin and hair treatments, and manage your appointments online."
      actions={[
        {
          text: "Book Consultation",
          icon: <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />,
          onClick: () => router.push("/book"),
          variant: "default",
        },
        {
          text: "About Dr. Meera Patil",
          icon: <ArrowRight className="h-4 w-4 text-[#1F4D3A]" aria-hidden="true" />,
          onClick: () => router.push("/about"),
          variant: "outline",
        },
      ]}
      ctaNotice={
        <p className="inline-flex items-center gap-2 text-xs font-medium text-[#5E6661]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#1F4D3A]" aria-hidden="true" />
          Consultations only — every diagnosis and treatment plan is personally evaluated by Dr. Meera Patil.
        </p>
      }
      stats={[
        {
          value: "KMC-89412",
          label: "MD Dermatology Verified",
          icon: <BadgeCheck className="h-5 w-5" aria-hidden="true" />,
        },
        {
          value: "11+ Years",
          label: "Clinical Experience",
          icon: <Stethoscope className="h-5 w-5" aria-hidden="true" />,
        },
        {
          value: "In-Clinic & Online",
          label: "Bengaluru & Video Care",
          icon: <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />,
        },
      ]}
      images={[
        "/images/hero-dermatology.jpg",
        "/images/skincare-care.jpg",
        "https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?auto=format&fit=crop&w=800&q=80",
      ]}
      imageAlts={[
        "Sunlit dermatology consultation room at Dermacare Clinic",
        "Personalized clinical skincare formulation and treatment",
        "Dermatology patient care and skin assessment",
      ]}
    />
  );
}
