import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarCheck2, CheckCircle2, Info, Stethoscope } from "lucide-react";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { DERMATOLOGY_SERVICES } from "@/data/public-site";

export function generateStaticParams() {
  return DERMATOLOGY_SERVICES.map((s) => ({ slug: s.slug }));
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const service = DERMATOLOGY_SERVICES.find((s) => s.slug === slug);
  if (!service) notFound();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-[960px] px-4 sm:px-6 space-y-8">
          <Link
            href="/services"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4D3A] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Dermatology Services
          </Link>

          <header className="rounded-[18px] border border-[#E6E2D9] bg-white p-8 shadow-card">
            <span className="inline-block rounded-full bg-[#E3EEE8] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
              {service.category === "skin" ? "Skin Dermatology" : "Hair & Scalp"}
            </span>
            <h1 className="mt-3 text-[32px] font-semibold tracking-tight text-[#1F2421] sm:text-[38px]">
              {service.title}
            </h1>
            <p className="mt-3 text-[16px] leading-relaxed text-[#5E6661]">
              {service.overview}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={`/book?concern=${encodeURIComponent(service.title)}`}
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E]"
              >
                <CalendarCheck2 className="h-4 w-4" />
                Book Consultation
              </Link>
              <Link
                href="/about"
                className="inline-flex items-center gap-2 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-5 py-2.5 text-sm font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
              >
                <Stethoscope className="h-4 w-4 text-[#1F4D3A]" />
                About Dr. Meera Patil
              </Link>
            </div>
          </header>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card">
              <h2 className="text-lg font-semibold text-[#1F2421]">
                Common Symptoms
              </h2>
              <ul className="mt-4 space-y-2.5 text-[14px] text-[#5E6661]">
                {service.commonSymptoms.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card">
              <h2 className="text-lg font-semibold text-[#1F2421]">
                When to Consult a Dermatologist
              </h2>
              <ul className="mt-4 space-y-2.5 text-[14px] text-[#5E6661]">
                {service.whenToConsult.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#3E8E8A]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card">
            <h2 className="text-lg font-semibold text-[#1F2421]">
              Available Treatment Options
            </h2>
            <p className="mt-1 text-xs text-[#5E6661]">
              Selected and tailored after clinical examination; individual responses vary.
            </p>
            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {service.treatmentOptions.map((opt) => (
                <li
                  key={opt}
                  className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] px-4 py-3 text-[13.5px] font-medium text-[#1F2421]"
                >
                  {opt}
                </li>
              ))}
            </ul>
          </section>

          {service.faqs.length > 0 && (
            <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card space-y-4">
              <h2 className="text-lg font-semibold text-[#1F2421]">
                Frequently Asked Questions
              </h2>
              <div className="space-y-4">
                {service.faqs.map((faq) => (
                  <div
                    key={faq.q}
                    className="border-t border-[#F3F1EC] pt-4 first:border-0 first:pt-0"
                  >
                    <h3 className="text-[14.5px] font-semibold text-[#1F2421]">
                      {faq.q}
                    </h3>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-[#5E6661]">
                      {faq.a}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="flex items-start gap-3 rounded-[12px] border border-[#E6E2D9] bg-[#F3F1EC] p-4 text-xs text-[#5E6661]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
            <p>
              Medical information on Dermacare is intended for patient education
              and clinical review, and does not constitute a diagnosis or
              guarantee treatment outcomes.
            </p>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
