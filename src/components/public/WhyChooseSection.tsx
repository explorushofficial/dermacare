import {
  BadgeCheck,
  CalendarCheck,
  FileText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { WHY_CHOOSE_ITEMS } from "@/data/public-site";

const ICONS = [
  BadgeCheck,
  CalendarCheck,
  FileText,
  ShieldCheck,
];

export function WhyChooseSection() {
  return (
    <section className="border-b border-[#E6E2D9] bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
            Thoughtful Dermatology Care
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-[#1F2421] sm:text-[32px]">
            Why choose Dermacare
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-[#5E6661]">
            From your initial consultation through structured skincare routines
            and follow-ups, every step stays organized in one place.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {WHY_CHOOSE_ITEMS.map((item, idx) => {
            const Icon = ICONS[idx] ?? Sparkles;
            return (
              <div
                key={item.title}
                className="rounded-[16px] border border-[#E6E2D9] bg-[#FAF8F4] p-6 shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:border-[#A9C3B0] hover:shadow-elevated"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#E3EEE8] text-[#1F4D3A]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-[15.5px] font-semibold text-[#1F2421]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#5E6661]">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
