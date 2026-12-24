"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { ComputedTimeSlot } from "@/lib/scheduling/availability";
import type { ReschedulingProposal } from "@/types/scheduling";
import { cn } from "@/utils/cn";

export function PatientReschedulingAlerts({
  onUpdated,
}: {
  onUpdated?: () => Promise<void> | void;
}) {
  const [proposals, setProposals] = useState<ReschedulingProposal[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [choosingFor, setChoosingFor] = useState<ReschedulingProposal | null>(null);
  const [altDate, setAltDate] = useState("");
  const [altSlots, setAltSlots] = useState<ComputedTimeSlot[]>([]);
  const [selectedSlotUtc, setSelectedSlotUtc] = useState("");
  const [loadingSlots, setLoadingSlots] = useState(false);

  const loadProposals = useCallback(async () => {
    try {
      const res = await fetch("/api/scheduling/smart-reschedule", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        data?: { proposals?: ReschedulingProposal[] };
      };
      setProposals(json.data?.proposals ?? []);
    } catch {
      // Do not break existing portal if unavailable
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadProposals();
    }, 0);
    return () => clearTimeout(t);
  }, [loadProposals]);

  const loadSlotsForDate = async (proposal: ReschedulingProposal, ymd: string) => {
    setAltDate(ymd);
    setSelectedSlotUtc("");
    setLoadingSlots(true);
    try {
      const res = await fetch(
        `/api/scheduling/smart-reschedule?action=alternatives&proposalId=${encodeURIComponent(proposal.id)}&date=${encodeURIComponent(ymd)}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as {
        data?: { slots?: ComputedTimeSlot[] };
      };
      setAltSlots(json.data?.slots ?? []);
    } catch {
      setAltSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  const respond = async (
    proposalId: string,
    decision: "accept" | "reject" | "choose_another",
    selectedStartAtUtc?: string
  ) => {
    setBusyId(proposalId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/scheduling/smart-reschedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "respond",
          payload: {
            proposalId,
            decision,
            selectedStartAtUtc,
          },
        }),
      });
      const json = (await res.json()) as {
        data?: {
          appointment?: { localDate?: string; localTimeLabel?: string };
        };
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message || "Could not update appointment.");
      }

      if (decision === "reject") {
        setNotice(
          "You declined the proposed slot. Our reception desk has been notified to contact you with more options."
        );
      } else {
        setNotice(
          `Confirmed! Your appointment is now scheduled for ${json.data?.appointment?.localDate ?? ""} at ${json.data?.appointment?.localTimeLabel ?? ""}. Your consultation fee remains unchanged.`
        );
      }
      setChoosingFor(null);
      await loadProposals();
      await onUpdated?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save your response."
      );
    } finally {
      setBusyId(null);
    }
  };

  const actionable = proposals.filter(
    (p) =>
      p.proposalStatus === "pending_patient_confirmation" ||
      p.proposalStatus === "needs_receptionist" ||
      p.proposalStatus === "rejected" ||
      p.proposalStatus === "availability_restored"
  );
  const recentConfirmed = proposals.filter(
    (p) =>
      p.proposalStatus === "accepted" ||
      p.proposalStatus === "manually_resolved"
  );

  if (actionable.length === 0 && recentConfirmed.length === 0 && !notice) {
    return null;
  }

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-[12px] border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-[12px] border border-[#BBE0CD] bg-[#E5F3EC] px-4 py-3 text-xs text-[#236247]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {actionable.map((p) => (
        <div
          key={p.id}
          className="rounded-[14px] border border-[#EED6A1] bg-[#FBF3E2]/70 p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#9A670E]" />
              <div>
                <p className="text-sm font-semibold text-[#1F2421]">
                  {p.proposalStatus === "availability_restored"
                    ? `${p.doctorName} is available again for your original slot`
                    : "Your appointment has changed due to doctor unavailability"}
                </p>
                <p className="mt-0.5 text-xs text-[#5E6661]">
                  Ref <span className="font-mono">{p.bookingReference}</span> ·{" "}
                  {p.unavailabilityReason}
                </p>
              </div>
            </div>
            <StatusBadge
              status={
                p.proposalStatus === "availability_restored"
                  ? "Confirmed"
                  : p.proposalStatus === "pending_patient_confirmation"
                    ? "Awaiting Patient Confirmation"
                    : "Rescheduling Pending"
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-[10px] border border-[#E6E2D9] bg-white p-3 text-xs sm:grid-cols-2">
            <div>
              <p className="text-[#5E6661]">Original Appointment</p>
              <p className="mt-0.5 font-semibold text-[#1F2421]">
                {p.originalLocalDate} at {p.originalLocalTimeLabel}
              </p>
              <p className="text-[11px] text-[#5E6661]">
                {p.appointmentTypeName} · {p.branchName}
              </p>
            </div>
            <div>
              <p className="text-[#5E6661]">Proposed Replacement Slot</p>
              {p.proposedSlot ? (
                <>
                  <p className="mt-0.5 font-semibold text-[#1F4D3A]">
                    {p.proposedSlot.localDate} at {p.proposedSlot.localTimeLabel}
                  </p>
                  <p className="text-[11px] text-[#5E6661]">
                    Requires your explicit confirmation (consultation fee unchanged).
                  </p>
                </>
              ) : (
                <p className="mt-0.5 font-medium text-[#9A670E]">
                  No immediate slot available — our reception desk will contact you shortly.
                </p>
              )}
            </div>
          </div>

          {p.proposalStatus !== "availability_restored" && (
            <div className="flex flex-wrap gap-2">
              {p.proposedSlot &&
                p.proposalStatus === "pending_patient_confirmation" && (
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => void respond(p.id, "accept")}
                    className="rounded-[9px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-50"
                  >
                    Accept New Appointment
                  </button>
                )}
              <button
                type="button"
                disabled={busyId === p.id}
                onClick={() => {
                  setChoosingFor(p);
                  setSelectedSlotUtc("");
                  const seedDate =
                    p.proposedSlot?.localDate || p.originalLocalDate;
                  void loadSlotsForDate(p, seedDate);
                }}
                className="inline-flex items-center gap-1.5 rounded-[9px] border border-[#1F4D3A]/30 bg-white px-4 py-2 text-xs font-semibold text-[#1F4D3A] hover:bg-[#E3EEE8]"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                Choose Another Slot
              </button>
              {p.proposalStatus === "pending_patient_confirmation" && (
                <button
                  type="button"
                  disabled={busyId === p.id}
                  onClick={() => void respond(p.id, "reject")}
                  className="rounded-[9px] border border-[#E4BFBF] bg-white px-3.5 py-2 text-xs font-medium text-[#8F3737] hover:bg-[#F8EAEA]"
                >
                  Decline Proposed Time
                </button>
              )}
            </div>
          )}
        </div>
      ))}

      {recentConfirmed.slice(0, 2).map((p) => (
        <div
          key={p.id}
          className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#BBDAD8] bg-[#E2F1F0]/60 px-4 py-3 text-xs"
        >
          <div className="flex items-center gap-2 text-[#1F2421]">
            <CheckCircle2 className="h-4 w-4 text-[#286865] shrink-0" />
            <span>
              <strong>{p.bookingReference}</strong> rescheduled to{" "}
              <strong>
                {p.finalLocalDate} at {p.finalLocalTimeLabel}
              </strong>{" "}
              (originally {p.originalLocalDate} {p.originalLocalTimeLabel})
            </span>
          </div>
          <StatusBadge status="Rescheduled" />
        </div>
      ))}

      {/* Choose Another Slot Modal */}
      {choosingFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-4 rounded-[16px] border border-[#E6E2D9] bg-white p-5 text-xs shadow-xl">
            <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-2.5">
              <h3 className="text-base font-semibold text-[#1F2421]">
                Choose Another Slot ({choosingFor.bookingReference})
              </h3>
              <button
                type="button"
                onClick={() => setChoosingFor(null)}
                className="text-[#5E6661]"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            {choosingFor.alternativeSlots.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-medium text-[#5E6661]">
                  Earliest Recommended Alternatives
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {choosingFor.alternativeSlots.map((alt) => (
                    <button
                      key={alt.startAtUtc}
                      type="button"
                      onClick={() => setSelectedSlotUtc(alt.startAtUtc)}
                      className={cn(
                        "rounded-[8px] border px-2.5 py-1.5 text-[11px] font-semibold",
                        selectedSlotUtc === alt.startAtUtc
                          ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                          : "border-[#E6E2D9] bg-[#FAF8F4] text-[#1F2421]"
                      )}
                    >
                      {alt.localDate} · {alt.localTimeLabel}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label className="block font-medium text-[#5E6661]">
              Or Browse Another Date
              <input
                type="date"
                value={altDate}
                onChange={(e) => void loadSlotsForDate(choosingFor, e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-3 py-2 text-[#1F2421]"
              />
            </label>

            <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
              {loadingSlots ? (
                <p className="text-[#5E6661]">Checking available slots...</p>
              ) : altSlots.length === 0 ? (
                <p className="text-[#5E6661]">
                  No open slots on this date. Try another day.
                </p>
              ) : (
                altSlots.map((slot) => (
                  <button
                    key={slot.startAtUtc}
                    type="button"
                    onClick={() => setSelectedSlotUtc(slot.startAtUtc)}
                    className={cn(
                      "rounded-[8px] border px-2.5 py-1.5 font-semibold",
                      selectedSlotUtc === slot.startAtUtc
                        ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                        : "border-[#E6E2D9] bg-[#FAF8F4] text-[#1F2421]"
                    )}
                  >
                    {slot.label}
                  </button>
                ))
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-[#F3F1EC] pt-3">
              <button
                type="button"
                onClick={() => setChoosingFor(null)}
                className="rounded-[9px] border border-[#E6E2D9] px-3.5 py-2 font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedSlotUtc || busyId === choosingFor.id}
                onClick={() =>
                  void respond(choosingFor.id, "choose_another", selectedSlotUtc)
                }
                className="rounded-[9px] bg-[#1F4D3A] px-4 py-2 font-semibold text-white disabled:opacity-50"
              >
                {busyId === choosingFor.id
                  ? "Confirming..."
                  : "Confirm New Slot"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
