import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/utils/cn";

interface KpiCardProps {
  label: string;
  value: number | string;
  sublabel: string;
  href: string;
  icon: LucideIcon;
  accent?: "forest" | "sage" | "teal" | "amber";
  badgeText?: string;
}

const ACCENT_MAP = {
  forest: "bg-[#E3EEE8] text-[#1F4D3A]",
  sage: "bg-[#E9F0EB] text-[#2F6148]",
  teal: "bg-[#E2F1F0] text-[#2C6F6B]",
  amber: "bg-[#FBF3E2] text-[#A26E12]",
};

export function KpiCard({
  label,
  value,
  sublabel,
  href,
  icon: Icon,
  accent = "forest",
  badgeText,
}: KpiCardProps) {
  return (
    <Link
      href={href}
      className="group relative flex flex-col justify-between rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card transition-all duration-150 hover:border-[#A9C3B0] hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[13px] font-medium text-[#5E6661]">{label}</p>
          <p className="tabular-nums text-[28px] font-semibold leading-tight tracking-tight text-[#1F2421]">
            {value}
          </p>
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]",
            ACCENT_MAP[accent]
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F3F1EC] pt-3">
        <span className="text-xs text-[#5E6661]">{sublabel}</span>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F4D3A] group-hover:translate-x-0.5 transition-transform">
          {badgeText ?? "View"}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
