import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { DermatologyService } from "@/data/public-site";

export function ServiceCard({
  service,
  displayTitle,
}: {
  service: DermatologyService;
  displayTitle?: string;
}) {
  return (
    <Link
      href={`/services/${service.slug}`}
      className="group flex flex-col justify-between rounded-[16px] border border-[#E6E2D9] bg-white p-5 shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:border-[#A9C3B0] hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A]"
    >
      <div>
        <span className="inline-block rounded-full bg-[#E3EEE8] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#1F4D3A]">
          {service.category === "skin" ? "Skin Care" : "Hair & Scalp"}
        </span>
        <h3 className="mt-3 text-[16px] font-semibold text-[#1F2421] group-hover:text-[#1F4D3A]">
          {displayTitle ?? service.title}
        </h3>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#5E6661]">
          {service.shortDescription}
        </p>
      </div>

      <div className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1F4D3A]">
        <span>Explore treatment</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}
