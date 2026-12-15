"use client";

import React, { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { ServiceCard } from "@/components/public/ServiceCard";
import { DERMATOLOGY_SERVICES } from "@/data/public-site";
import { cn } from "@/utils/cn";

export function ServicesDirectoryClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramCategory = searchParams.get("category");
  const category: "all" | "skin" | "hair" =
    paramCategory === "skin" || paramCategory === "hair" ? paramCategory : "all";

  const [query, setQuery] = useState("");

  const handleSelectCategory = (next: "all" | "skin" | "hair") => {
    const href = next === "all" ? "/services" : `/services?category=${next}`;
    router.replace(href, { scroll: false });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DERMATOLOGY_SERVICES.filter((s) => {
      if (category !== "all" && s.category !== category) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.shortDescription.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-[10px] border border-[#E6E2D9] bg-white p-1">
          {(
            [
              { key: "all", label: "All Services (16)" },
              { key: "skin", label: "Skin Treatments (10)" },
              { key: "hair", label: "Hair & Scalp (6)" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleSelectCategory(tab.key)}
              className={cn(
                "rounded-[8px] px-3.5 py-1.5 text-xs font-semibold transition-colors",
                category === tab.key
                  ? "bg-[#1F4D3A] text-white"
                  : "text-[#5E6661] hover:text-[#1F2421]"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5E6661]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search skin or hair treatments..."
            className="h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-white pl-9 pr-3 text-sm focus:border-[#1F4D3A] focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-10 text-center text-sm text-[#5E6661]">
          No dermatology services matched &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((service) => (
            <ServiceCard key={service.slug} service={service} />
          ))}
        </div>
      )}
    </div>
  );
}
