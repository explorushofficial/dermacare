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
            <p className="text-[13px] font-medium text-[#194E3D]">
              Popular Dermatology Services
            </p>
            <h2 className="mt-1.5 font-heading text-[clamp(30px,3.4vw,48px)] font-semibold leading-[1.15] tracking-[-0.03em] text-[#202520]">
              Evidence-guided skin &amp; hair procedures
            </h2>
          </div>
          <Link
            href="/services"
            className="text-[14.5px] font-semibold text-[#194E3D] hover:underline"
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
                <span className="text-[12.5px] font-medium text-[#3E8E8A]">
                  {service.category === "skin" ? "Skin Care" : "Hair & Scalp"}
                </span>
                <h3 className="mt-1 font-heading text-[19px] font-semibold leading-[1.3] tracking-[-0.02em] text-[#202520] group-hover:text-[#194E3D]">
                  {service.title}
                </h3>
                <p className="mt-1.5 text-[14.5px] font-normal leading-[1.55] text-[#727A73]">
                  {service.shortDescription}
                </p>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#727A73] transition-transform group-hover:translate-x-0.5 group-hover:text-[#194E3D]" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
