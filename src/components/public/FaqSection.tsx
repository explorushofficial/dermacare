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
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
            Questions &amp; Answers
          </p>
          <h2 className="mt-2 text-[28px] font-semibold tracking-tight text-[#1F2421] sm:text-[32px]">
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
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold text-[#1F2421]"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={cn(
                      "h-4.5 w-4.5 shrink-0 text-[#5E6661] transition-transform",
                      isOpen && "rotate-180 text-[#1F4D3A]"
                    )}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#F3F1EC] px-5 py-4 text-[14px] leading-relaxed text-[#5E6661]">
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
