"use client";

import React, { useState } from "react";
import { ArrowLeftRight, Calendar, Camera, Eye, SlidersHorizontal } from "lucide-react";
import type { SkinPassportPayload } from "@/lib/repositories/passport";
import { cn } from "@/utils/cn";

export function PassportProgressTab({
  skinJourney,
}: {
  skinJourney: SkinPassportPayload["skinJourney"];
}) {
  const photos = skinJourney.photos;
  const [leftId, setLeftId] = useState(photos[photos.length - 1]?.id ?? "");
  const [rightId, setRightId] = useState(photos[0]?.id ?? "");
  const [sliderPct, setSliderPct] = useState(50);
  const [compareMode, setCompareMode] = useState<"slider" | "side-by-side">("slider");

  if (photos.length === 0 && skinJourney.approvedObservations.length === 0) {
    return (
      <div className="rounded-[14px] border border-dashed border-[#E6E2D9] bg-white p-10 text-center shadow-card">
        <Camera className="mx-auto h-8 w-8 text-[#A9C3B0]" />
        <h2 className="mt-3 text-base font-semibold text-[#1F2421]">
          Your doctor will share your progress here after your review.
        </h2>
        <p className="mt-1 text-xs text-[#5E6661]">
          Only photographs and observations explicitly approved by Dr. Meera
          Patil appear in your Skin Passport.
        </p>
      </div>
    );
  }

  const leftPhoto = photos.find((p) => p.id === leftId) ?? photos[photos.length - 1];
  const rightPhoto = photos.find((p) => p.id === rightId) ?? photos[0];

  return (
    <div className="space-y-6">
      {/* Before & After Comparison */}
      {photos.length >= 2 && leftPhoto?.signedUrl && rightPhoto?.signedUrl && (
        <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#1F2421]">
                Before &amp; After Progress Comparison
              </h2>
              <p className="text-xs text-[#5E6661]">
                Doctor-approved comparison view
              </p>
            </div>
            <div className="inline-flex rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-0.5">
              <button
                type="button"
                onClick={() => setCompareMode("slider")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-[8px] px-3 py-1.5 text-xs font-semibold",
                  compareMode === "slider"
                    ? "bg-white text-[#1F4D3A] shadow-sm"
                    : "text-[#5E6661]"
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Slider
              </button>
              <button
                type="button"
                onClick={() => setCompareMode("side-by-side")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-[8px] px-3 py-1.5 text-xs font-semibold",
                  compareMode === "side-by-side"
                    ? "bg-white text-[#1F4D3A] shadow-sm"
                    : "text-[#5E6661]"
                )}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Side-by-Side
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <select
              value={leftPhoto.id}
              onChange={(e) => setLeftId(e.target.value)}
              aria-label="Select baseline photo"
              className="h-9 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3"
            >
              {photos.map((p) => (
                <option key={p.id} value={p.id}>
                  Before: {p.captureDate.slice(0, 10)} ({p.anatomicalView})
                </option>
              ))}
            </select>
            <select
              value={rightPhoto.id}
              onChange={(e) => setRightId(e.target.value)}
              aria-label="Select follow-up photo"
              className="h-9 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3"
            >
              {photos.map((p) => (
                <option key={p.id} value={p.id}>
                  After: {p.captureDate.slice(0, 10)} ({p.anatomicalView})
                </option>
              ))}
            </select>
          </div>

          {compareMode === "slider" ? (
            <>
              <div className="relative h-72 sm:h-80 w-full overflow-hidden rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={rightPhoto.signedUrl}
                  alt={`Follow-up progress ${rightPhoto.captureDate.slice(0, 10)}`}
                  className="h-full w-full object-contain"
                />
                <div
                  className="absolute inset-y-0 left-0 overflow-hidden bg-[#FAF8F4]"
                  style={{ width: `${sliderPct}%` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={leftPhoto.signedUrl}
                    alt={`Baseline progress ${leftPhoto.captureDate.slice(0, 10)}`}
                    className="h-full w-full max-w-none object-contain"
                  />
                </div>
                <div
                  className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#1F4D3A]"
                  style={{ left: `${sliderPct}%` }}
                >
                  <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#1F4D3A] text-white shadow">
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                  </div>
                </div>
              </div>

              <input
                type="range"
                min={5}
                max={95}
                value={sliderPct}
                aria-label="Slide to compare before and after photos"
                onChange={(e) => setSliderPct(Number(e.target.value))}
                className="w-full accent-[#1F4D3A]"
              />
            </>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <div className="h-60 overflow-hidden rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={leftPhoto.signedUrl}
                    alt={`Before ${leftPhoto.captureDate.slice(0, 10)}`}
                    className="h-full w-full object-contain"
                  />
                </div>
                <p className="text-xs font-semibold text-[#1F2421]">
                  Before: {leftPhoto.captureDate.slice(0, 10)} ({leftPhoto.anatomicalView})
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="h-60 overflow-hidden rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={rightPhoto.signedUrl}
                    alt={`After ${rightPhoto.captureDate.slice(0, 10)}`}
                    className="h-full w-full object-contain"
                  />
                </div>
                <p className="text-xs font-semibold text-[#1F2421]">
                  After: {rightPhoto.captureDate.slice(0, 10)} ({rightPhoto.anatomicalView})
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Approved Gallery */}
      {photos.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-semibold text-[#1F2421]">
            Doctor-Approved Progress Photographs ({photos.length})
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((photo) => (
              <div
                key={photo.id}
                className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card space-y-2.5"
              >
                <div className="h-48 w-full overflow-hidden rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] flex items-center justify-center">
                  {photo.signedUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photo.signedUrl}
                      alt={`${photo.bodyArea} ${photo.anatomicalView} on ${photo.captureDate.slice(0, 10)}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Camera className="h-6 w-6 text-[#A9C3B0]" />
                  )}
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1F2421] capitalize">
                    {photo.bodyArea} · {photo.anatomicalView}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F3EC] px-2 py-0.5 text-[11px] font-medium text-[#236247]">
                    <Eye className="h-3 w-3" />
                    Approved
                  </span>
                </div>
                <p className="text-xs text-[#5E6661]">
                  Captured: {photo.captureDate.slice(0, 10)}
                </p>
                {photo.description && (
                  <p className="text-xs text-[#1F2421]">{photo.description}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Doctor-approved observations */}
      {skinJourney.approvedObservations.length > 0 && (
        <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
          <h2 className="text-base font-semibold text-[#1F2421]">
            Doctor-Approved Progress Notes
          </h2>
          <div className="space-y-2.5">
            {skinJourney.approvedObservations.map((obs) => (
              <div
                key={obs.id}
                className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 text-xs"
              >
                <div className="flex items-center justify-between font-semibold text-[#1F2421]">
                  <span>
                    {obs.regionLabel} · {obs.condition} ({obs.severity})
                  </span>
                  <span className="font-normal text-[#5E6661]">
                    {obs.observedAt.slice(0, 10)}
                  </span>
                </div>
                {obs.patientNote && (
                  <p className="mt-1 text-[#5E6661]">{obs.patientNote}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Progress Timeline */}
      {skinJourney.timeline.length > 0 && (
        <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
          <h2 className="text-base font-semibold text-[#1F2421]">
            Treatment Progress Timeline
          </h2>
          <ol className="space-y-3">
            {skinJourney.timeline.map((ev) => (
              <li
                key={ev.id}
                className="flex items-start gap-3 rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 text-xs"
              >
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
                <div>
                  <p className="font-semibold text-[#1F2421]">{ev.title}</p>
                  <p className="text-[#5E6661]">{ev.subtitle}</p>
                  <p className="mt-0.5 text-[11px] text-[#5E6661]">
                    {ev.occurredAt.slice(0, 10)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
