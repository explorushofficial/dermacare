import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarCheck2,
  Languages,
  MapPin,
  Stethoscope,
  Video,
} from "lucide-react";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PUBLIC_DOCTORS } from "@/data/public-site";
import { formatInrFromPaise } from "@/utils/format";

export function generateStaticParams() {
  return PUBLIC_DOCTORS.map((d) => ({ slug: d.slug }));
}

export default async function DoctorProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doctor = PUBLIC_DOCTORS.find((d) => d.slug === slug);
  if (!doctor) notFound();

  const isVerified =
    doctor.verificationStatus === "verified" && Boolean(doctor.registrationNo);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-[960px] px-4 sm:px-6 space-y-6">
          <Link
            href="/doctors"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4D3A] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Dermatologists
          </Link>

          <section className="rounded-[18px] border border-[#E6E2D9] bg-white p-8 shadow-card">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-5">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[16px] border border-[#E6E2D9] bg-[#E3EEE8] text-2xl font-semibold text-[#1F4D3A]">
                  {doctor.initials}
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-[26px] font-semibold tracking-tight text-[#1F2421]">
                      {doctor.displayName}
                    </h1>
                    {isVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#BBE0CD] bg-[#E5F3EC] px-3 py-0.5 text-xs font-semibold text-[#236247]">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        Credentials verified
                      </span>
                    ) : (
                      <span className="rounded-full border border-[#E6E2D9] bg-[#F3F1EC] px-3 py-0.5 text-xs font-medium text-[#5E6661]">
                        Verification pending
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-sm font-medium text-[#1F4D3A]">
                    {doctor.qualifications.join(" · ")}
                  </p>
                  <p className="mt-1 text-xs text-[#5E6661]">
                    {doctor.experienceYears} years clinical experience
                    {doctor.registrationNo
                      ? ` · Reg No: ${doctor.registrationNo}`
                      : ""}
                    {" · "}Demo Specialist Profile
                  </p>
                </div>
              </div>

              <Link
                href={`/book?doctor=${doctor.slug}`}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[#1F4D3A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#183D2E]"
              >
                <CalendarCheck2 className="h-4 w-4" />
                Book Appointment
              </Link>
            </div>

            <p className="mt-6 border-t border-[#F3F1EC] pt-6 text-[15px] leading-relaxed text-[#5E6661]">
              {doctor.bio}
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#F3F1EC] pt-6 sm:grid-cols-2">
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-[#1F4D3A]" />
                  <span>
                    <strong>{doctor.clinicName}</strong> · {doctor.clinicBranch}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Stethoscope className="h-4 w-4 text-[#1F4D3A]" />
                  <span>
                    Consultation Fee:{" "}
                    <strong className="tabular-nums">
                      {formatInrFromPaise(doctor.feePaise)}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 text-sm">
                <div className="flex items-center gap-2.5">
                  <Languages className="h-4 w-4 text-[#1F4D3A]" />
                  <span>Languages: {doctor.languages.join(", ")}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Video className="h-4 w-4 text-[#3E8E8A]" />
                  <span>
                    Consultation Types: {doctor.consultationTypes.join(" · ")}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-[#F3F1EC] pt-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5E6661]">
                Areas of Specialization
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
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
          </section>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
