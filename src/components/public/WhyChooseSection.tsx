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
          <p className="text-[13px] font-medium text-[#194E3D]">
            Thoughtful Dermatology Care
          </p>
          <h2 className="mt-1.5 font-heading text-[clamp(30px,3.4vw,48px)] font-semibold leading-[1.15] tracking-[-0.03em] text-[#202520]">
            Why choose Dermacare
          </h2>
          <p className="mt-2.5 text-[16px] font-normal leading-[1.6] text-[#727A73] sm:text-[18px]">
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
                className="rounded-[16px] border border-[#E6E2D9] bg-[#F8F7F2] p-6 shadow-card transition-all duration-150 hover:-translate-y-0.5 hover:border-[#A9C3B0] hover:shadow-elevated"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#DCEAE2] text-[#194E3D]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-heading text-[19px] font-semibold leading-[1.3] tracking-[-0.02em] text-[#202520]">
                  {item.title}
                </h3>
                <p className="mt-2 text-[15px] font-normal leading-[1.6] text-[#727A73]">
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
