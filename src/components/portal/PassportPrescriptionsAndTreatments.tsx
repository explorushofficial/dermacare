"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Download, Eye, FileText, Layers, X } from "lucide-react";
import type { SkinPassportPayload } from "@/lib/repositories/passport";
import type { Prescription } from "@/types/domain";

export function PassportPrescriptionsTab({
  prescriptions,
}: {
  prescriptions: SkinPassportPayload["prescriptions"];
}) {
  const [previewRx, setPreviewRx] = useState<Prescription | null>(null);

  if (prescriptions.length === 0) {
    return (
      <div className="rounded-[14px] border border-dashed border-[#E6E2D9] bg-white p-10 text-center shadow-card">
        <FileText className="mx-auto h-8 w-8 text-[#A9C3B0]" />
        <h2 className="mt-3 text-base font-semibold text-[#1F2421]">
          No prescriptions have been shared with you yet.
        </h2>
        <p className="mt-1 text-xs text-[#5E6661]">
          Only prescriptions issued and explicitly shared by Dr. Meera Patil
          appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {prescriptions.map((rx) => (
        <article
          key={rx.id}
          className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F3F1EC] pb-3">
            <div>
              <h2 className="text-base font-semibold text-[#1F2421]">
                Prescription · {rx.prescribedDate}
              </h2>
              <p className="text-xs text-[#5E6661]">
                Prescribed by {rx.doctorName}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPreviewRx(rx)}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E6E2D9] bg-white px-3 py-1.5 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
              >
                <Eye className="h-3.5 w-3.5 text-[#1F4D3A]" />
                Preview
              </button>
              <a
                href={`/api/portal/prescriptions/${encodeURIComponent(rx.id)}?download=1`}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#E3EEE8]"
              >
                <Download className="h-3.5 w-3.5" />
                Download Copy
              </a>
            </div>
          </div>

          <div className="space-y-2">
            {rx.items.map((item, idx) => (
              <div
                key={`${item.medication}-${idx}`}
                className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 text-xs"
              >
                <p className="font-semibold text-[#1F2421]">
                  {idx + 1}. {item.medication}
                  {item.strength ? ` (${item.strength})` : ""}
                </p>
                <p className="mt-0.5 text-[#5E6661]">
                  {item.dosage} · {item.frequency} · {item.duration}
                  {item.instructions ? ` — ${item.instructions}` : ""}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-[10px] bg-[#E3EEE8]/50 px-3.5 py-2.5 text-xs text-[#1F2421]">
            <strong>Instructions:</strong> {rx.treatmentInstructions}
            {rx.followUpAdvice ? ` · Follow-up: ${rx.followUpAdvice}` : ""}
          </div>
        </article>
      ))}

      {/* Document Preview Modal */}
      {previewRx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Prescription Document Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 px-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-xl rounded-[16px] border border-[#E6E2D9] bg-white p-6 shadow-elevated space-y-4">
            <div className="flex items-start justify-between border-b border-[#E6E2D9] pb-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]">
                  Dermacare Skin &amp; Hair Clinic
                </p>
                <h3 className="text-lg font-semibold text-[#1F2421]">
                  {previewRx.doctorName}
                </h3>
                <p className="text-xs text-[#5E6661]">
                  Patient: {previewRx.patientName} · Date: {previewRx.prescribedDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRx(null)}
                aria-label="Close prescription preview"
                className="rounded-lg p-1 text-[#5E6661] hover:bg-[#F3F1EC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {previewRx.items.map((item, idx) => (
                <div
                  key={`${item.medication}-modal-${idx}`}
                  className="rounded-[8px] border border-[#F3F1EC] bg-[#FAF8F4] p-3"
                >
                  <p className="font-semibold text-[#1F2421]">
                    {idx + 1}. {item.medication}
                    {item.strength ? ` (${item.strength})` : ""}
                  </p>
                  <p className="text-[#5E6661]">
                    {item.dosage} · {item.frequency} · {item.duration}
                  </p>
                  {item.instructions && (
                    <p className="mt-0.5 text-[#1F4D3A]">{item.instructions}</p>
                  )}
                </div>
              ))}
            </div>

            <div className="rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-3 text-xs">
              <p>
                <strong>Treatment Instructions:</strong>{" "}
                {previewRx.treatmentInstructions}
              </p>
              {previewRx.followUpAdvice && (
                <p className="mt-1">
                  <strong>Follow-up Advice:</strong> {previewRx.followUpAdvice}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewRx(null)}
                className="rounded-[8px] border border-[#E6E2D9] px-4 py-2 text-xs font-medium"
              >
                Close
              </button>
              <a
                href={`/api/portal/prescriptions/${encodeURIComponent(previewRx.id)}?download=1`}
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Download Copy
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function PassportTreatmentsTab({
  treatments,
}: {
  treatments: SkinPassportPayload["treatments"];
}) {
  if (treatments.plans.length === 0 && treatments.packages.length === 0) {
    return (
      <div className="rounded-[14px] border border-dashed border-[#E6E2D9] bg-white p-10 text-center shadow-card">
        <Layers className="mx-auto h-8 w-8 text-[#A9C3B0]" />
        <h2 className="mt-3 text-base font-semibold text-[#1F2421]">
          No active treatment plan has been shared with you yet.
        </h2>
        <p className="mt-1 text-xs text-[#5E6661]">
          Your ongoing procedure packages and session milestones will appear
          here once initiated by Dr. Meera Patil.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {treatments.plans.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-[#1F2421]">
            Treatment Plans ({treatments.plans.length})
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {treatments.plans.map((plan) => (
              <div
                key={plan.id}
                className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#1F2421]">
                      {plan.title}
                    </h3>
                    <p className="text-xs text-[#5E6661]">
                      {plan.condition} · {plan.doctorName}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#E3EEE8] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F4D3A]">
                    {plan.status}
                  </span>
                </div>
                {plan.notes && (
                  <p className="text-xs text-[#5E6661]">{plan.notes}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {treatments.packages.map((pkg) => {
        const pct =
          pkg.totalSessions > 0
            ? Math.round((pkg.completedSessions / pkg.totalSessions) * 100)
            : 0;
        const pkgSessions = treatments.sessions.filter(
          (s) => s.packageId === pkg.id
        );

        return (
          <div
            key={pkg.id}
            className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#1F2421]">
                  {pkg.packageName}
                </h2>
                <p className="text-xs text-[#5E6661]">
                  {pkg.treatmentType} · {pkg.assignedDoctorName}
                </p>
              </div>
              <span className="rounded-full bg-[#E3EEE8] px-3 py-0.5 text-xs font-semibold text-[#1F4D3A]">
                {pkg.status}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 text-center">
              <div>
                <p className="text-[11px] text-[#5E6661]">Total Sessions</p>
                <p className="tabular-nums text-lg font-semibold">
                  {pkg.totalSessions}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#5E6661]">Completed</p>
                <p className="tabular-nums text-lg font-semibold text-[#1F4D3A]">
                  {pkg.completedSessions}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#5E6661]">Remaining</p>
                <p className="tabular-nums text-lg font-semibold">
                  {pkg.remainingSessions}
                </p>
              </div>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E6E2D9]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="h-full rounded-full bg-[#1F4D3A]"
              />
            </div>

            {pkg.nextExpectedSessionDate && (
              <p className="text-xs text-[#5E6661]">
                Next expected session:{" "}
                <strong className="text-[#1F2421]">
                  {pkg.nextExpectedSessionDate}
                </strong>
              </p>
            )}

            {pkgSessions.length > 0 && (
              <div className="space-y-2 border-t border-[#F3F1EC] pt-3">
                <p className="text-xs font-semibold text-[#1F2421]">
                  Session History
                </p>
                {pkgSessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#F3F1EC] bg-[#FAF8F4] px-3 py-2 text-xs"
                  >
                    <span>
                      <strong>Session {s.sessionNumber}</strong> ·{" "}
                      {s.scheduledDate}
                      {s.bodyArea ? ` (${s.bodyArea})` : ""}
                    </span>
                    <span className="capitalize font-medium text-[#1F4D3A]">
                      {s.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
