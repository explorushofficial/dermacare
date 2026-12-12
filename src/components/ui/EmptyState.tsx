import Link from "next/link";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[#E6E2D9] bg-[#FAF8F4] px-6 py-10 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E3EEE8] text-[#1F4D3A]">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#1F2421]">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] text-[#5E6661]">{description}</p>
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className="mt-4 inline-flex items-center rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#183D2E]"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
