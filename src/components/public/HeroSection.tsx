"use client";

import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck2,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import HeroSectionwithCards from "@/components/ui/hero-with-cards";

export function HeroSection() {
  const router = useRouter();

  return (
    <HeroSectionwithCards
      badge={
        <div className="inline-flex items-center gap-2 rounded-full border border-[#A9C3B0] bg-[#DCEAE2] px-4 py-1.5 text-[13.5px] font-medium text-[#194E3D]">
          <Stethoscope className="h-4 w-4" aria-hidden="true" />
          Dr. Meera Patil&apos;s Dermatology &amp; Hair Clinic
        </div>
      }
      title={
        <>
          Healthy Skin Begins <br />
          With{" "}
          <span className="text-[#194E3D]">
            Expert Care.
          </span>
        </>
      }
      subtitle="Consult directly with Dr. Meera Patil (MD Dermatology), explore personalized skin and hair treatments, and manage your appointments online."
      primaryAction={{
        text: "Book Consultation",
        icon: <CalendarCheck2 className="h-4 w-4" aria-hidden="true" />,
        onClick: () => router.push("/book"),
      }}
      secondaryAction={{
        text: "About Dr. Meera Patil",
        icon: (
          <ArrowRight
            className="h-4 w-4 text-[#1F4D3A]"
            aria-hidden="true"
          />
        ),
        onClick: () => router.push("/about"),
      }}
      notice={
        <p className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#727A73]">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-[#194E3D]"
            aria-hidden="true"
          />
          Consultations only — every diagnosis and treatment plan is personally evaluated by Dr. Meera Patil.
        </p>
      }
      stats={[
        {
          value: "KMC-89412",
          label: "MD Dermatology Verified",
          icon: (
            <BadgeCheck
              className="h-3.5 w-3.5 text-[#1F4D3A]"
              aria-hidden="true"
            />
          ),
        },
        {
          value: "11+ Years",
          label: "Clinical Experience",
          icon: (
            <Stethoscope
              className="h-3.5 w-3.5 text-[#1F4D3A]"
              aria-hidden="true"
            />
          ),
        },
        {
          value: "In-Clinic & Online",
          label: "Bengaluru & Video Care",
          icon: (
            <CalendarCheck2
              className="h-3.5 w-3.5 text-[#1F4D3A]"
              aria-hidden="true"
            />
          ),
        },
      ]}
    />
  );
}
