import Link from "next/link";
import { DERMATOLOGY_SERVICES } from "@/data/public-site";
import { ServiceCard } from "./ServiceCard";

const SPECIALIZATION_CARDS: { slug: string; title: string }[] = [
  { slug: "acne", title: "Acne and acne scars" },
  { slug: "pigmentation", title: "Pigmentation and melasma" },
  { slug: "hair-loss", title: "Hair loss" },
  { slug: "scalp-conditions", title: "Scalp conditions" },
  { slug: "eczema", title: "Eczema and psoriasis" },
  { slug: "skin-allergies", title: "Skin allergies" },
  { slug: "laser-procedures", title: "Laser treatments" },
  { slug: "skin-rejuvenation", title: "Skin rejuvenation" },
];

export function SpecializationSection() {
  const bySlug = new Map(DERMATOLOGY_SERVICES.map((s) => [s.slug, s]));

  return (
    <section className="bg-white py-16 sm:py-20 border-b border-[#E6E2D9]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
              Dermatology Specializations
            </p>
            <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-[#1F2421] sm:text-[32px]">
              Focused clinical care for skin, hair, and scalp
            </h2>
            <p className="mt-2 text-[15px] text-[#5E6661]">
              Select a condition or treatment area to read dermatologist-reviewed
              guidance, common symptoms, and consultation options.
            </p>
          </div>
          <Link
            href="/services"
            className="text-sm font-semibold text-[#1F4D3A] hover:underline"
          >
            View all skin &amp; hair services →
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SPECIALIZATION_CARDS.map((item) => {
            const service = bySlug.get(item.slug);
            if (!service) return null;
            return (
              <ServiceCard
                key={item.slug}
                service={service}
                displayTitle={item.title}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
