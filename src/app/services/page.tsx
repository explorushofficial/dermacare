import { Suspense } from "react";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { ServicesDirectoryClient } from "@/components/public/ServicesDirectoryClient";

export default function ServicesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
              Dermatology Services
            </p>
            <h1 className="mt-2 text-[32px] font-semibold tracking-tight text-[#1F2421] sm:text-[38px]">
              Skin, hair &amp; scalp conditions
            </h1>
            <p className="mt-2 text-[15px] text-[#5E6661]">
              Explore educational overviews, common symptoms, and treatment
              pathways reviewed for clinical accuracy. Individual plans are
              always tailored by your dermatologist.
            </p>
          </div>

          <Suspense
            fallback={
              <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-sm text-[#5E6661]">
                Loading dermatology services...
              </div>
            }
          >
            <ServicesDirectoryClient />
          </Suspense>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
