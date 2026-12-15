"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Play,
  RefreshCw,
  Stethoscope,
  Trash2,
  UserCheck,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { QueueEntry } from "@/types/scheduling";
import { cn } from "@/utils/cn";

interface QueuePayload {
  localDate: string;
  summary: {
    totalToday: number;
    waitingCount: number;
    checkedInCount: number;
    inConsultationCount: number;
    completedCount: number;
    noShowCount: number;
  };
  queue: QueueEntry[];
}

export function LiveQueueBoard({ branchId }: { branchId?: string }) {
  const [data, setData] = useState<QueuePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<QueueEntry | null>(null);
  const [removeReason, setRemoveReason] = useState("");

  const loadQueue = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (branchId) params.set("branchId", branchId);
      const res = await fetch(`/api/scheduling/queue?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401 || res.status === 403) {
        setAuthRequired(true);
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not load live queue.");
      }
      setAuthRequired(false);
      setData(json.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Live queue error.");
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    const initTimer = setTimeout(() => {
      void loadQueue();
    }, 0);
    const timer = setInterval(loadQueue, 12000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, [loadQueue]);

  const queueAction = async (
    action: "call_next" | "complete" | "remove",
    appointmentId: string,
    reason?: string
  ) => {
    setBusyId(appointmentId);
    setError(null);
    try {
      const res = await fetch("/api/scheduling/queue", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, appointmentId, reason }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Queue update failed.");
      }
      setRemoveTarget(null);
      setRemoveReason("");
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update queue.");
    } finally {
      setBusyId(null);
    }
  };

  const quickCheckIn = async (appointmentId: string) => {
    setBusyId(appointmentId);
    setError(null);
    try {
      const res = await fetch("/api/scheduling/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "transition",
          payload: { appointmentId, nextStatus: "Checked In" },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Check-in failed.");
      }
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to check in patient.");
    } finally {
      setBusyId(null);
    }
  };

  if (authRequired) {
    return (
      <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1F2421]">Live Queue Board</h2>
            <p className="text-xs text-[#5E6661]">
              Sign in as clinic staff to manage real-time patient check-ins and tokens.
            </p>
          </div>
          <Link
            href="/clinic/login?next=/clinic/appointments"
            className="rounded-[9px] bg-[#1F4D3A] px-3.5 py-2 text-xs font-semibold text-white"
          >
            Staff Sign In
          </Link>
        </div>
      </section>
    );
  }

  const summary = data?.summary;

  return (
    <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F1EC] pb-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1F4D3A]">
            Real-Time Clinic Flow · {data?.localDate ?? "Today"}
          </p>
          <h2 className="text-base font-semibold text-[#1F2421]">
            Live Waiting Queue Board
          </h2>
          <p className="text-[11px] text-[#5E6661]">
            Ordered by priority &amp; check-in time · Clinical diagnoses are hidden on operational boards.
          </p>
        </div>
        <button
          type="button"
          onClick={loadQueue}
          className="inline-flex items-center gap-1 rounded-[8px] border border-[#E6E2D9] px-2.5 py-1.5 text-xs font-medium text-[#1F2421] hover:bg-[#FAF8F4]"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
          Sync
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-2.5">
            <p className="text-[11px] text-[#5E6661]">Total Today</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums">{summary.totalToday}</p>
          </div>
          <div className="rounded-[10px] border border-amber-200 bg-amber-50/60 p-2.5">
            <p className="text-[11px] text-[#5E6661]">Waiting</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums">{summary.waitingCount}</p>
          </div>
          <div className="rounded-[10px] border border-teal-200 bg-teal-50/60 p-2.5">
            <p className="text-[11px] text-[#5E6661]">Checked In</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums">{summary.checkedInCount}</p>
          </div>
          <div className="rounded-[10px] border border-emerald-300 bg-emerald-50/70 p-2.5">
            <p className="text-[11px] text-[#5E6661]">In Consult</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums">{summary.inConsultationCount}</p>
          </div>
          <div className="rounded-[10px] border border-[#E6E2D9] bg-white p-2.5">
            <p className="text-[11px] text-[#5E6661]">Completed</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums">{summary.completedCount}</p>
          </div>
          <div className="rounded-[10px] border border-orange-200 bg-orange-50/50 p-2.5">
            <p className="text-[11px] text-[#5E6661]">No Shows</p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums">{summary.noShowCount}</p>
          </div>
        </div>
      )}

      {/* Queue Rows */}
      <div className="space-y-2">
        {(data?.queue ?? []).length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-[#E6E2D9] bg-[#FAF8F4] p-6 text-center text-xs text-[#5E6661]">
            <BellRing className="mx-auto mb-1.5 h-4 w-4 text-[#1F4D3A]" />
            No patients currently queued for this date.
          </div>
        ) : (
          data?.queue.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col gap-3 rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <span className="inline-flex min-w-[58px] items-center justify-center rounded-[8px] bg-[#1F4D3A] px-2.5 py-1.5 font-mono text-xs font-semibold text-white">
                  {entry.tokenNo}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#1F2421]">
                      {entry.patientName}
                    </span>
                    <StatusBadge status={entry.status} />
                    {entry.priority === "Walk-In" && (
                      <span className="rounded-full border border-[#3E8E8A]/40 bg-[#E3EEE8] px-2 py-0.5 text-[10px] font-semibold text-[#1F4D3A]">
                        Walk-In
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#5E6661]">
                    {entry.patientCode} · {entry.doctorName} · Branch {entry.branchId}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {entry.status === "Waiting" && (
                  <button
                    type="button"
                    disabled={busyId === entry.appointmentId}
                    onClick={() => quickCheckIn(entry.appointmentId)}
                    className="inline-flex items-center gap-1 rounded-[8px] bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Check In
                  </button>
                )}
                {entry.status === "Checked In" && (
                  <button
                    type="button"
                    disabled={busyId === entry.appointmentId}
                    onClick={() => queueAction("call_next", entry.appointmentId)}
                    className="inline-flex items-center gap-1 rounded-[8px] bg-[#1F4D3A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Call Next
                  </button>
                )}
                {entry.status === "In Consultation" && (
                  <>
                    <Link
                      href={`/consultations/${entry.appointmentId}`}
                      className="inline-flex items-center gap-1 rounded-[8px] border border-[#1F4D3A] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1F4D3A]"
                    >
                      <Stethoscope className="h-3.5 w-3.5" />
                      Workspace
                    </Link>
                    <button
                      type="button"
                      disabled={busyId === entry.appointmentId}
                      onClick={() => queueAction("complete", entry.appointmentId)}
                      className="inline-flex items-center gap-1 rounded-[8px] bg-[#1F4D3A] px-2.5 py-1.5 text-xs font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Complete
                    </button>
                  </>
                )}
                {entry.status !== "Completed" && entry.status !== "Removed" && (
                  <button
                    type="button"
                    disabled={busyId === entry.appointmentId}
                    onClick={() => {
                      setRemoveTarget(entry);
                      setRemoveReason("Patient stepped out / rescheduled");
                    }}
                    className="inline-flex items-center gap-1 rounded-[8px] border border-rose-200 bg-white px-2 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    aria-label="Remove from queue"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Mandatory Reason Prompt for Queue Removal */}
      {removeTarget && (
        <div className="rounded-[12px] border border-rose-200 bg-rose-50 p-3.5 space-y-2.5 text-xs">
          <p className="font-semibold text-rose-900">
            Remove Token {removeTarget.tokenNo} ({removeTarget.patientName})
          </p>
          <input
            type="text"
            value={removeReason}
            onChange={(e) => setRemoveReason(e.target.value)}
            placeholder="Mandatory reason for queue removal..."
            className="w-full rounded border border-rose-200 bg-white px-3 py-1.5 text-xs"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!removeReason.trim() || Boolean(busyId)}
              onClick={() => queueAction("remove", removeTarget.appointmentId, removeReason.trim())}
              className="rounded bg-rose-700 px-3 py-1.5 font-semibold text-white disabled:opacity-50"
            >
              Confirm Removal
            </button>
            <button
              type="button"
              onClick={() => setRemoveTarget(null)}
              className="rounded border border-rose-200 bg-white px-3 py-1.5 font-semibold text-rose-900"
            >
              Keep in Queue
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
