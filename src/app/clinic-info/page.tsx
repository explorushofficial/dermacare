import Link from "next/link";
import { CalendarCheck2, Clock, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { SINGLE_CLINIC_INFO } from "@/data/public-site";

export default function OurClinicPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1 py-14 sm:py-20">
        <div className="mx-auto max-w-[960px] px-4 sm:px-6 space-y-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
              Our Clinic
            </p>
            <h1 className="mt-2 text-[32px] font-semibold tracking-tight sm:text-[38px]">
              {SINGLE_CLINIC_INFO.name}
            </h1>
            <p className="mt-2 text-[15.5px] text-[#5E6661]">
              A calm, dedicated dermatology practice in {SINGLE_CLINIC_INFO.branchName} led by Dr. Meera Patil.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card space-y-4">
              <h2 className="text-lg font-semibold">Location &amp; Hours</h2>
              <div className="space-y-3 text-sm text-[#5E6661]">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
                  <span>{SINGLE_CLINIC_INFO.address}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-[#1F4D3A]" />
                  <span>{SINGLE_CLINIC_INFO.workingHours}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-[#1F4D3A]" />
                  <span>{SINGLE_CLINIC_INFO.phone}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#1F4D3A]" />
                  <span>{SINGLE_CLINIC_INFO.email}</span>
                </div>
              </div>
            </div>

            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card space-y-4">
              <h2 className="text-lg font-semibold">Clinical Facilities &amp; Privacy</h2>
              <ul className="space-y-2.5 text-sm text-[#5E6661]">
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
                  <span>Dedicated consultation suite &amp; standardized dermatology photography lighting</span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
                  <span>Private medical records with explicit consent for photography and portal sharing</span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
                  <span>Structured AM/PM skincare routines and follow-up continuity support</span>
                </li>
              </ul>

              <div className="pt-2">
                <Link
                  href="/book"
                  className="inline-flex items-center gap-2 rounded-[10px] bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E]"
                >
                  <CalendarCheck2 className="h-4 w-4" />
                  Book Consultation
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
