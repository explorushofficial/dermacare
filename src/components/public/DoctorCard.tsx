import Link from "next/link";
import {
  BadgeCheck,
  Calendar,
  Clock,
  MapPin,
  Stethoscope,
  Video,
} from "lucide-react";
import type { PublicDoctor } from "@/data/public-site";
import { formatInrFromPaise } from "@/utils/format";

export function DoctorCard({ doctor }: { doctor: PublicDoctor }) {
  const isVerified =
    doctor.verificationStatus === "verified" && Boolean(doctor.registrationNo);

  return (
    <article className="flex flex-col justify-between rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card transition-all duration-150 hover:border-[#A9C3B0] hover:shadow-elevated">
      <div>
        {/* Top row: Avatar + Name + Verification */}
        <div className="flex items-start gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[14px] border border-[#E6E2D9] bg-[#E3EEE8] text-lg font-semibold text-[#1F4D3A]">
            {doctor.initials}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[17px] font-semibold text-[#1F2421]">
                {doctor.displayName}
              </h3>
              {isVerified ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#BBE0CD] bg-[#E5F3EC] px-2.5 py-0.5 text-[11px] font-medium text-[#236247]">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Credentials verified
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full border border-[#E6E2D9] bg-[#F3F1EC] px-2.5 py-0.5 text-[11px] font-medium text-[#5E6661]">
                  Verification pending
                </span>
              )}
            </div>

            <p className="mt-1 text-[13px] font-medium text-[#1F4D3A]">
              {doctor.qualifications.join(" · ")}
            </p>
            <p className="mt-0.5 text-xs text-[#5E6661]">
              {doctor.experienceYears} years experience · Demo Profile
            </p>
          </div>
        </div>

        {/* Specializations */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {doctor.specializations.map((spec) => (
            <span
              key={spec}
              className="rounded-full border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1 text-xs font-medium text-[#1F2421]"
            >
              {spec}
            </span>
          ))}
        </div>

        {/* Clinic & Fee metadata */}
        <dl className="mt-5 space-y-2 border-t border-[#F3F1EC] pt-4 text-[13px] text-[#5E6661]">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-[#1F4D3A]" />
            <span className="truncate">
              <strong className="font-medium text-[#1F2421]">
                {doctor.clinicName}
              </strong>{" "}
              · {doctor.clinicBranch}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Stethoscope className="h-4 w-4 shrink-0 text-[#1F4D3A]" />
            <span>
              Consultation fee:{" "}
              <strong className="tabular-nums font-semibold text-[#1F2421]">
                {formatInrFromPaise(doctor.feePaise)}
              </strong>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-[#3E8E8A]" />
              <span>Next slot: {doctor.nextAvailableLabel}</span>
            </span>
            {doctor.consultationTypes.includes("Online") && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#3E8E8A]">
                <Video className="h-3.5 w-3.5" />
                Online
              </span>
            )}
          </div>
        </dl>
      </div>

      {/* Actions */}
      <div className="mt-6 grid grid-cols-2 gap-2.5">
        <Link
          href={`/doctors/${doctor.slug}`}
          className="inline-flex items-center justify-center rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-[13px] font-medium text-[#1F2421] transition-colors hover:border-[#A9C3B0] hover:bg-[#F3F1EC]"
        >
          View Profile
        </Link>
        <Link
          href={`/book?doctor=${doctor.slug}`}
          className="inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-3 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#183D2E]"
        >
          <Calendar className="h-3.5 w-3.5" />
          Book
        </Link>
      </div>
    </article>
  );
}
