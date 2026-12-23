"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { HOMEPAGE_FAQS } from "@/data/public-site";
import { cn } from "@/utils/cn";

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="bg-[#FAF8F4] py-16 sm:py-20 border-b border-[#E6E2D9]">
      <div className="mx-auto max-w-[960px] px-4 sm:px-6">
        <div className="text-center">
          <p className="text-[13px] font-medium text-[#194E3D]">
            Questions &amp; Answers
          </p>
          <h2 className="mt-1.5 font-heading text-[clamp(30px,3.4vw,48px)] font-semibold leading-[1.15] tracking-[-0.03em] text-[#202520]">
            Frequently asked questions
          </h2>
        </div>

        <div className="mt-10 space-y-3">
          {HOMEPAGE_FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.q}
                className="rounded-[16px] border border-[#E6E2D9] bg-white shadow-card transition-colors duration-150 hover:border-[#A9C3B0]"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[16px] font-semibold text-[#202520]"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={cn(
                      "h-4.5 w-4.5 shrink-0 text-[#727A73] transition-transform",
                      isOpen && "rotate-180 text-[#194E3D]"
                    )}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#F3F1EC] px-5 py-4 text-[15.5px] font-normal leading-[1.65] text-[#727A73]">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
