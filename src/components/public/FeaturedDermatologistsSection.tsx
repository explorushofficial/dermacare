import Link from "next/link";
import {
  BadgeCheck,
  CalendarCheck2,
  Languages,
  MapPin,
  Stethoscope,
  Video,
} from "lucide-react";
import { CLINIC_DOCTOR } from "@/data/public-site";
import { formatInrFromPaise } from "@/utils/format";

export function FeaturedDermatologistsSection() {
  const doctor = CLINIC_DOCTOR;
  const isVerified =
    doctor.verificationStatus === "verified" && Boolean(doctor.registrationNo);

  return (
    <section className="bg-[#FAF8F4] py-16 sm:py-20 border-b border-[#E6E2D9]">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-[13px] font-medium text-[#194E3D]">
              Meet Your Dermatologist
            </p>
            <h2 className="mt-1.5 font-heading text-[clamp(30px,3.4vw,48px)] font-semibold leading-[1.15] tracking-[-0.03em] text-[#202520]">
              Care led personally by {doctor.displayName}
            </h2>
          </div>
          <Link
            href="/about"
            className="text-[14.5px] font-semibold text-[#194E3D] hover:underline"
          >
            Full doctor profile →
          </Link>
        </div>

        <article className="mt-10 rounded-[18px] border border-[#E6E2D9] bg-white p-6 shadow-card sm:p-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-5">
              <div className="flex flex-wrap items-start gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[16px] border border-[#E6E2D9] bg-[#E3EEE8] text-2xl font-semibold text-[#1F4D3A]">
                  {doctor.initials}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-heading text-[clamp(24px,2.2vw,30px)] font-semibold tracking-[-0.02em] text-[#202520]">
                      {doctor.displayName}
                    </h3>
                    {isVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#BBE0CD] bg-[#E5F3EC] px-3 py-0.5 text-[12.5px] font-medium text-[#236247]">
                        <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        Credentials verified · {doctor.registrationNo}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[14.5px] font-medium text-[#194E3D]">
                    {doctor.qualifications.join(" · ")}
                  </p>
                  <p className="mt-0.5 text-[13.5px] font-normal text-[#727A73]">
                    {doctor.experienceYears} years clinical dermatology experience
                  </p>
                </div>
              </div>

              <p className="text-[16px] font-normal leading-[1.65] text-[#727A73]">
                {doctor.bio}
              </p>

              <div className="flex flex-wrap gap-2">
                {doctor.specializations.map((spec) => (
                  <span
                    key={spec}
                    className="rounded-full border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-1 text-xs font-medium text-[#1F2421]"
                  >
                    {spec}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-[14px] border border-[#E6E2D9] bg-[#FAF8F4] p-5 space-y-4 lg:col-span-4">
              <dl className="space-y-3 text-[13.5px] text-[#5E6661]">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
                  <span>
                    <strong className="block font-semibold text-[#1F2421]">
                      {doctor.clinicName}
                    </strong>
                    {doctor.clinicBranch}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Stethoscope className="h-4 w-4 shrink-0 text-[#1F4D3A]" />
                  <span>
                    Consultation fee:{" "}
                    <strong className="tabular-nums text-[#1F2421]">
                      {formatInrFromPaise(doctor.feePaise)}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Languages className="h-4 w-4 shrink-0 text-[#1F4D3A]" />
                  <span>{doctor.languages.join(", ")}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Video className="h-4 w-4 shrink-0 text-[#3E8E8A]" />
                  <span>In-clinic &amp; Online consultations</span>
                </div>
              </dl>

              <div className="flex flex-col gap-2 pt-2">
                <Link
                  href="/book"
                  className="inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#1F4D3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E]"
                >
                  <CalendarCheck2 className="h-4 w-4" />
                  Book Consultation
                </Link>
                <Link
                  href="/clinic-info"
                  className="inline-flex items-center justify-center rounded-[10px] border border-[#E6E2D9] bg-white px-4 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
                >
                  View Clinic Timings &amp; Address
                </Link>
              </div>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
