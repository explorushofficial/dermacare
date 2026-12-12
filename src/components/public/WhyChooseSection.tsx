import Image from "next/image";
import {
  BadgeCheck,
  BellRing,
  CalendarCheck,
  FileText,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { WHY_CHOOSE_ITEMS } from "@/data/public-site";

const ICONS = [
  Sparkles,
  BadgeCheck,
  CalendarCheck,
  FileText,
  BellRing,
  Smartphone,
];

export function WhyChooseSection() {
  return (
    <section className="bg-white py-16 sm:py-20 border-b border-[#E6E2D9]">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
            Why Choose Dermacare
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-[#1F2421] sm:text-[32px]">
            Designed for thoughtful dermatology care
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#5E6661]">
            From your initial skin or hair assessment through structured
            treatment sessions and follow-ups, every detail stays clear and
            organized.
          </p>

          <div className="mt-6 overflow-hidden rounded-[16px] border border-[#E6E2D9] bg-[#FAF8F4] p-2 shadow-card">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[12px]">
              <Image
                src="/images/skincare-care.jpg"
                alt="Minimalist dermatology studio apothecary bottles and eucalyptus leaves on warm stone"
                fill
                sizes="(max-width: 1024px) 100vw, 480px"
                className="object-cover"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
          {WHY_CHOOSE_ITEMS.map((item, idx) => {
            const Icon = ICONS[idx] ?? Sparkles;
            return (
              <div
                key={item.title}
                className="rounded-[14px] border border-[#E6E2D9] bg-[#FAF8F4] p-5"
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
