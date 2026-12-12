"use client";

import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { DoctorCard } from "@/components/public/DoctorCard";
import { PUBLIC_DOCTORS } from "@/data/public-site";

export function DoctorsDirectoryClient() {
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("all");
  const [specialization, setSpecialization] = useState("all");
  const [consultType, setConsultType] = useState<"all" | "In-clinic" | "Online">("all");
  const [maxFeeInr, setMaxFeeInr] = useState<string>("all");

  const cities = useMemo(
    () => Array.from(new Set(PUBLIC_DOCTORS.map((d) => d.city))),
    []
  );
  const specializations = useMemo(
    () => Array.from(new Set(PUBLIC_DOCTORS.flatMap((d) => d.specializations))),
    []
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PUBLIC_DOCTORS.filter((doc) => {
      if (city !== "all" && doc.city !== city) return false;
      if (
        specialization !== "all" &&
        !doc.specializations.includes(specialization)
      ) {
        return false;
      }
      if (
        consultType !== "all" &&
        !doc.consultationTypes.includes(consultType)
      ) {
        return false;
      }
      if (maxFeeInr !== "all" && doc.feePaise > Number(maxFeeInr) * 100) {
        return false;
      }
      if (!q) return true;
      return (
        doc.displayName.toLowerCase().includes(q) ||
        doc.clinicName.toLowerCase().includes(q) ||
        doc.clinicBranch.toLowerCase().includes(q) ||
        doc.specializations.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [city, consultType, maxFeeInr, search, specialization]);

  return (
    <div className="space-y-8">
      {/* Search & Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5E6661]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search doctor name, clinic, or specialization..."
            className="h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] pl-9 pr-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          aria-label="Filter by location"
          className="h-9 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm text-[#1F2421] focus:border-[#1F4D3A] focus:outline-none"
        >
          <option value="all">All Locations</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={specialization}
          onChange={(e) => setSpecialization(e.target.value)}
          aria-label="Filter by specialization"
          className="h-9 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm text-[#1F2421] focus:border-[#1F4D3A] focus:outline-none"
        >
          <option value="all">All Specializations</option>
          {specializations.map((spec) => (
            <option key={spec} value={spec}>
              {spec}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={consultType}
            onChange={(e) =>
              setConsultType(e.target.value as "all" | "In-clinic" | "Online")
            }
            aria-label="Filter by consultation type"
            className="h-9 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2 text-xs text-[#1F2421] focus:border-[#1F4D3A] focus:outline-none"
          >
            <option value="all">Any Type</option>
            <option value="In-clinic">In-clinic</option>
            <option value="Online">Online</option>
          </select>

          <select
            value={maxFeeInr}
            onChange={(e) => setMaxFeeInr(e.target.value)}
            aria-label="Filter by consultation fee"
            className="h-9 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2 text-xs text-[#1F2421] focus:border-[#1F4D3A] focus:outline-none"
          >
            <option value="all">Any Fee</option>
            <option value="700">Up to ₹700</option>
            <option value="800">Up to ₹800</option>
            <option value="1000">Up to ₹1,000</option>
          </select>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-10 text-center text-sm text-[#5E6661]">
          No dermatologists match your current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((doc) => (
            <DoctorCard key={doc.id} doctor={doc} />
          ))}
        </div>
      )}
    </div>
  );
}
