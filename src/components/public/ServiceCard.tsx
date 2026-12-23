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
        <span className="inline-block rounded-full bg-[#DCEAE2] px-2.5 py-0.5 text-[12px] font-medium text-[#194E3D]">
          {service.category === "skin" ? "Skin Care" : "Hair & Scalp"}
        </span>
        <h3 className="mt-3 font-heading text-[20px] font-semibold leading-[1.25] tracking-[-0.02em] text-[#202520] group-hover:text-[#194E3D]">
          {displayTitle ?? service.title}
        </h3>
        <p className="mt-1.5 text-[15px] font-normal leading-[1.6] text-[#727A73]">
          {service.shortDescription}
        </p>
      </div>

      <div className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#194E3D]">
        <span>Explore treatment</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}
