import { DoctorsDirectoryClient } from "@/components/public/DoctorsDirectoryClient";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";

export default function DoctorsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
              Specialist Discovery
            </p>
            <h1 className="mt-2 text-[32px] font-semibold tracking-tight text-[#1F2421] sm:text-[38px]">
              Find a Dermatologist
            </h1>
            <p className="mt-2 text-[15px] text-[#5E6661]">
              Search verified skin, hair, and scalp specialists by location,
              specialization, consultation type, and fee. Demo listings are
              labeled clearly until live clinics onboard.
            </p>
          </div>

          <DoctorsDirectoryClient />
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
