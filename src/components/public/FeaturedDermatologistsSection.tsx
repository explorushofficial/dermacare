import Link from "next/link";
import { PUBLIC_DOCTORS } from "@/data/public-site";
import { DoctorCard } from "./DoctorCard";

export function FeaturedDermatologistsSection() {
  return (
    <section className="bg-[#FAF8F4] py-16 sm:py-20 border-b border-[#E6E2D9]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
              Featured Dermatologists
            </p>
            <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-[#1F2421] sm:text-[32px]">
              Consult skin &amp; hair specialists
            </h2>
            <p className="mt-2 text-[15px] text-[#5E6661]">
              Verified credential badges appear only when a medical registration
              number has been confirmed on record. Currently showing clearly
              marked demo clinic specialists.
            </p>
          </div>
          <Link
            href="/doctors"
            className="text-sm font-semibold text-[#1F4D3A] hover:underline"
          >
            Browse all dermatologists →
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {PUBLIC_DOCTORS.map((doc) => (
            <DoctorCard key={doc.id} doctor={doc} />
          ))}
        </div>
      </div>
    </section>
  );
}
