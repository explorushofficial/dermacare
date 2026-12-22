import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DERMATOLOGY_SERVICES } from "@/data/public-site";

const POPULAR_SLUGS = [
  "acne-scars",
  "melasma",
  "chemical-peels",
  "alopecia",
  "dandruff",
  "hair-restoration",
];

export function PopularServicesSection() {
  const popular = DERMATOLOGY_SERVICES.filter((s) =>
    POPULAR_SLUGS.includes(s.slug)
  );

  return (
    <section className="bg-[#FAF8F4] py-16 sm:py-20 border-b border-[#E6E2D9]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
              Popular Dermatology Services
            </p>
            <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-[#1F2421] sm:text-[32px]">
              Evidence-guided skin &amp; hair procedures
            </h2>
          </div>
          <Link
            href="/services"
            className="text-sm font-semibold text-[#1F4D3A] hover:underline"
          >
            All 16 services →
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {popular.map((service) => (
            <Link
              key={service.slug}
              href={`/services/${service.slug}`}
              className="group flex items-start justify-between gap-4 rounded-[16px] border border-[#E6E2D9] bg-white p-5 shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:border-[#A9C3B0] hover:shadow-elevated"
            >
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#3E8E8A]">
                  {service.category === "skin" ? "Skin" : "Hair"}
                </span>
                <h3 className="mt-1 text-[15.5px] font-semibold text-[#1F2421] group-hover:text-[#1F4D3A]">
                  {service.title}
                </h3>
                <p className="mt-1 text-[13px] text-[#5E6661]">
                  {service.shortDescription}
                </p>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#5E6661] transition-transform group-hover:translate-x-0.5 group-hover:text-[#1F4D3A]" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
