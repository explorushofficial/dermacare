"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  PhoneCall,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { ComputedTimeSlot } from "@/lib/scheduling/availability";
import type { ReschedulingProposal } from "@/types/scheduling";
import { cn } from "@/utils/cn";

interface ReschedulingSummary {
  totalAffected: number;
  pendingConfirmation: number;
  rejectedCount: number;
  needsIntervention: number;
  unresolvedCount: number;
}

const CHANNEL_STYLE: Record<string, string> = {
  delivered: "bg-[#E5F3EC] text-[#236247] border-[#BBE0CD]",
  queued_pending_provider: "bg-[#FBF3E2] text-[#9A670E] border-[#EED6A1]",
  unavailable: "bg-[#F3F1EC] text-[#5E6661] border-[#E6E2D9]",
  failed: "bg-[#F8EAEA] text-[#8F3737] border-[#E4BFBF]",
};

export function ReceptionReschedulingPanel({
  onChanged,
}: {
  onChanged?: () => Promise<void> | void;
}) {
  const [proposals, setProposals] = useState<ReschedulingProposal[]>([]);
  const [summary, setSummary] = useState<ReschedulingSummary>({
    totalAffected: 0,
    pendingConfirmation: 0,
    rejectedCount: 0,
    needsIntervention: 0,
    unresolvedCount: 0,
  });
  const [filter, setFilter] = useState<"all" | "unresolved" | "rejected" | "needs_receptionist">("unresolved");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [activeProposal, setActiveProposal] =
    useState<ReschedulingProposal | null>(null);
  const [mode, setMode] = useState<"propose" | "resolve">("propose");
  const [pickDate, setPickDate] = useState("");
  const [slots, setSlots] = useState<ComputedTimeSlot[]>([]);
  const [chosenSlotUtc, setChosenSlotUtc] = useState("");
  const [note, setNote] = useState("");

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/scheduling/smart-reschedule", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        data?: {
          proposals?: ReschedulingProposal[];
          summary?: ReschedulingSummary;
        };
      };
      setProposals(json.data?.proposals ?? []);
      if (json.data?.summary) setSummary(json.data.summary);
    } catch {
      // Quiet fallback if unauthorized/empty
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const loadSlots = async (prop: ReschedulingProposal, ymd: string) => {
    setPickDate(ymd);
    setChosenSlotUtc("");
    const res = await fetch(
      `/api/scheduling/smart-reschedule?action=alternatives&proposalId=${encodeURIComponent(prop.id)}&date=${encodeURIComponent(ymd)}`,
      { cache: "no-store" }
    );
    const json = (await res.json()) as {
      data?: { slots?: ComputedTimeSlot[] };
    };
    setSlots(json.data?.slots ?? []);
  };

  const handleSubmitModal = async () => {
    if (!activeProposal) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const body =
        mode === "propose"
          ? {
              action: "receptionist_propose",
              payload: {
                proposalId: activeProposal.id,
                proposedStartAtUtc: chosenSlotUtc,
                note: note.trim() || undefined,
              },
            }
          : {
              action: "receptionist_resolve",
              payload: {
                proposalId: activeProposal.id,
                outcome: chosenSlotUtc ? "rescheduled" : "contacted",
                resolvedStartAtUtc: chosenSlotUtc || undefined,
                contactNote: note.trim() || undefined,
              },
            };

      const res = await fetch("/api/scheduling/smart-reschedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || "Action failed.");
      }
      setNotice(
        mode === "propose"
          ? "Replacement slot sent to patient for explicit confirmation."
          : chosenSlotUtc
            ? "Appointment manually resolved and rescheduled (fee preserved)."
            : "Patient contact outcome logged."
      );
      setActiveProposal(null);
      setNote("");
      await loadData();
      await onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save update.");
    } finally {
      setBusy(false);
    }
  };

  const visible = proposals.filter((p) => {
    if (filter === "all") return true;
    if (filter === "rejected") return p.proposalStatus === "rejected";
    if (filter === "needs_receptionist") {
      return p.proposalStatus === "needs_receptionist";
    }
    return (
      p.proposalStatus === "pending_patient_confirmation" ||
      p.proposalStatus === "rejected" ||
      p.proposalStatus === "choose_another" ||
      p.proposalStatus === "needs_receptionist"
    );
  });

  return (
    <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3F1EC] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4.5 w-4.5 text-[#1F4D3A]" />
            <h2 className="text-base font-semibold text-[#1F2421]">
              Rescheduling &amp; Unavailability Intervention Queue
            </h2>
          </div>
          <p className="text-xs text-[#5E6661]">
            Track affected patients, pending confirmations, rejected proposals, and honest channel delivery statuses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 rounded-[9px] border border-[#E6E2D9] px-3 py-1.5 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-3">
          <p className="text-[11px] text-[#5E6661]">Pending Confirmations</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[#1F4D3A]">
            {summary.pendingConfirmation}
          </p>
        </div>
        <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA]/60 p-3">
          <p className="text-[11px] text-[#8F3737]">Rejected Proposals</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[#8F3737]">
            {summary.rejectedCount}
          </p>
        </div>
        <div className="rounded-[10px] border border-[#EED6A1] bg-[#FBF3E2]/70 p-3">
          <p className="text-[11px] text-[#9A670E]">Needs Desk Intervention</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[#9A670E]">
            {summary.needsIntervention}
          </p>
        </div>
        <div className="rounded-[10px] border border-[#E6E2D9] bg-white p-3">
          <p className="text-[11px] text-[#5E6661]">Total Unresolved</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[#1F2421]">
            {summary.unresolvedCount}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-[10px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 text-xs">
        {(
          [
            ["unresolved", "Unresolved"],
            ["needs_receptionist", "Needs Intervention"],
            ["rejected", "Rejected"],
            ["all", "All Records"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={cn(
              "rounded-[8px] border px-3 py-1.5 font-semibold",
              filter === k
                ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                : "border-[#E6E2D9] bg-white text-[#5E6661]"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] px-4 py-6 text-center text-xs text-[#5E6661]">
          No rescheduling records match this filter.
        </p>
      ) : (
        <div className="space-y-2.5">
          {visible.map((p) => (
            <div
              key={p.id}
              className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3.5 text-xs space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#1F2421]">
                      {p.patientName}
                    </span>
                    <span className="font-mono text-[11px] text-[#1F4D3A]">
                      {p.bookingReference}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#5E6661]">
                      <PhoneCall className="h-3 w-3" />
                      {p.patientMobile}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#5E6661]">
                    {p.doctorName} · {p.unavailabilityReason}
                  </p>
                </div>
                <StatusBadge
                  status={
                    p.proposalStatus === "pending_patient_confirmation"
                      ? "Awaiting Patient Confirmation"
                      : p.proposalStatus === "accepted" ||
                          p.proposalStatus === "manually_resolved"
                        ? "Rescheduled"
                        : p.proposalStatus === "availability_restored"
                          ? "Confirmed"
                          : "Rescheduling Pending"
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-[11px]">
                <div>
                  <span className="text-[#5E6661]">Original: </span>
                  <strong>
                    {p.originalLocalDate} {p.originalLocalTimeLabel}
                  </strong>
                </div>
                <div>
                  <span className="text-[#5E6661]">Proposed / Final: </span>
                  <strong>
                    {p.finalLocalDate
                      ? `${p.finalLocalDate} ${p.finalLocalTimeLabel}`
                      : p.proposedSlot
                        ? `${p.proposedSlot.localDate} ${p.proposedSlot.localTimeLabel}`
                        : "None available"}
                  </strong>
                </div>
                <div>
                  <span className="text-[#5E6661]">Fee: </span>
                  <strong>
                    {p.originalFeePaise !== undefined
                      ? `₹${(p.originalFeePaise / 100).toFixed(0)} (preserved)`
                      : "Unchanged"}
                  </strong>
                </div>
              </div>

              {/* Honest notification delivery badges */}
              <div className="flex flex-wrap items-center gap-1.5">
                {p.channelStatuses.map((ch) => (
                  <span
                    key={ch.channel}
                    title={ch.detail}
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                      CHANNEL_STYLE[ch.status] ?? CHANNEL_STYLE.unavailable
                    )}
                  >
                    {ch.channel.replace("_", "-")}: {ch.status.replace(/_/g, " ")}
                  </span>
                ))}
              </div>

              {(p.proposalStatus === "needs_receptionist" ||
                p.proposalStatus === "rejected" ||
                p.proposalStatus === "pending_patient_confirmation") && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveProposal(p);
                      setMode("propose");
                      setNote("");
                      void loadSlots(
                        p,
                        p.proposedSlot?.localDate || p.originalLocalDate
                      );
                    }}
                    className="rounded-[8px] border border-[#1F4D3A]/30 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#1F4D3A] hover:bg-[#E3EEE8]"
                  >
                    Propose Another Slot
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveProposal(p);
                      setMode("resolve");
                      setNote(p.receptionistNote || "");
                      void loadSlots(
                        p,
                        p.proposedSlot?.localDate || p.originalLocalDate
                      );
                    }}
                    className="rounded-[8px] bg-[#1F4D3A] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#183D2E]"
                  >
                    Log Contact / Resolve
                  </button>
                </div>
              )}

              {p.receptionistNote && (
                <p className="flex items-center gap-1 text-[11px] text-[#5E6661]">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  Desk note: {p.receptionistNote}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Propose / Resolve Modal */}
      {activeProposal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-3 rounded-[16px] border border-[#E6E2D9] bg-white p-5 text-xs shadow-xl">
            <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-2">
              <h3 className="text-base font-semibold text-[#1F2421]">
                {mode === "propose"
                  ? `Propose Slot (${activeProposal.bookingReference})`
                  : `Resolve (${activeProposal.bookingReference})`}
              </h3>
              <button
                type="button"
                onClick={() => setActiveProposal(null)}
                className="text-[#5E6661]"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <label className="block font-medium text-[#5E6661]">
              {mode === "propose"
                ? "Select Date *"
                : "Optional Slot (leave empty to log contact only)"}
              <input
                type="date"
                value={pickDate}
                onChange={(e) => void loadSlots(activeProposal, e.target.value)}
                className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] px-3 py-1.5 text-[#1F2421]"
              />
            </label>

            <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
              {slots.length === 0 ? (
                <p className="text-[#5E6661]">No open slots on this date.</p>
              ) : (
                slots.map((slot) => (
                  <button
                    key={slot.startAtUtc}
                    type="button"
                    onClick={() => setChosenSlotUtc(slot.startAtUtc)}
                    className={cn(
                      "rounded-[8px] border px-2.5 py-1 font-semibold",
                      chosenSlotUtc === slot.startAtUtc
                        ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                        : "border-[#E6E2D9] bg-[#FAF8F4]"
                    )}
                  >
                    {slot.label}
                  </button>
                ))
              )}
            </div>

            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contact outcome or note for audit trail..."
              className="w-full rounded-[8px] border border-[#E6E2D9] px-3 py-2"
            />

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setActiveProposal(null)}
                className="rounded-[9px] border border-[#E6E2D9] px-3 py-1.5 font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || (mode === "propose" && !chosenSlotUtc)}
                onClick={() => void handleSubmitModal()}
                className="rounded-[9px] bg-[#1F4D3A] px-4 py-1.5 font-semibold text-white disabled:opacity-50"
              >
                {busy
                  ? "Saving..."
                  : mode === "propose"
                    ? "Send Proposal to Patient"
                    : chosenSlotUtc
                      ? "Confirm Rescheduled Slot"
                      : "Save Contact Note"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
