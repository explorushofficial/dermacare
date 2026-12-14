import Link from "next/link";
import { BadgeCheck, CalendarCheck2, Languages, MapPin, ShieldCheck, Stethoscope } from "lucide-react";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { CLINIC_DOCTOR } from "@/data/public-site";
import { formatInrFromPaise } from "@/utils/format";

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1 py-14 sm:py-20">
        <div className="mx-auto max-w-[960px] px-4 sm:px-6 space-y-8">
          <div className="rounded-[18px] border border-[#E6E2D9] bg-white p-8 shadow-card">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-5">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[16px] border border-[#E6E2D9] bg-[#E3EEE8] text-2xl font-semibold text-[#1F4D3A]">
                  {CLINIC_DOCTOR.initials}
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
                    About Dr. Meera Patil
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2.5">
                    <h1 className="text-[28px] font-semibold tracking-tight sm:text-[34px]">
                      {CLINIC_DOCTOR.displayName}
                    </h1>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#BBE0CD] bg-[#E5F3EC] px-3 py-0.5 text-xs font-semibold text-[#236247]">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Credentials verified · {CLINIC_DOCTOR.registrationNo}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-[#1F4D3A]">
                    {CLINIC_DOCTOR.qualifications.join(" · ")} ·{" "}
                    {CLINIC_DOCTOR.experienceYears} years experience
                  </p>
                </div>
              </div>

              <Link
                href="/book"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E]"
              >
                <CalendarCheck2 className="h-4 w-4" />
                Book Consultation
              </Link>
            </div>

            <p className="mt-6 border-t border-[#F3F1EC] pt-6 text-[15.5px] leading-relaxed text-[#5E6661]">
              {CLINIC_DOCTOR.bio}
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#F3F1EC] pt-6 sm:grid-cols-2 text-sm">
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-[#1F4D3A]" />
                <span>
                  <strong>{CLINIC_DOCTOR.clinicName}</strong> ·{" "}
                  {CLINIC_DOCTOR.clinicBranch}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Stethoscope className="h-4 w-4 text-[#1F4D3A]" />
                <span>
                  Consultation Fee:{" "}
                  <strong className="tabular-nums">
                    {formatInrFromPaise(CLINIC_DOCTOR.feePaise)}
                  </strong>
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <Languages className="h-4 w-4 text-[#1F4D3A]" />
                <span>Languages: {CLINIC_DOCTOR.languages.join(", ")}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-[#1F4D3A]" />
                <span>In-clinic &amp; Online consultations supported</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card">
              <h2 className="text-lg font-semibold">Clinical Focus Areas</h2>
              <ul className="mt-3 space-y-2 text-sm text-[#5E6661]">
                {CLINIC_DOCTOR.specializations.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#1F4D3A]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card">
              <h2 className="text-lg font-semibold">Care Philosophy</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#5E6661]">
                Every patient receives a structured dermatological assessment,
                clear written AM/PM skincare guidance, and doctor-approved
                photographic progress tracking without rushed multi-specialist
                handoffs.
              </p>
              <Link
                href="/clinic-info"
                className="mt-4 inline-block text-xs font-semibold text-[#1F4D3A] hover:underline"
              >
                Explore Our Clinic →
              </Link>
            </div>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
