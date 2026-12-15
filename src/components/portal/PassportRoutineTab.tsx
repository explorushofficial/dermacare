"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Moon, RefreshCw, Sparkles, Sun } from "lucide-react";
import type { SkinPassportPayload } from "@/lib/repositories/passport";
import { cn } from "@/utils/cn";

export function PassportRoutineTab({
  patientId,
  routinesData,
  onRefresh,
}: {
  patientId: string;
  routinesData: SkinPassportPayload["routines"];
  onRefresh: () => Promise<void>;
}) {
  const [period, setPeriod] = useState<"AM" | "PM">("AM");
  const [savingStepId, setSavingStepId] = useState<string | null>(null);
  const [refillBusyId, setRefillBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const activeRoutine = useMemo(() => {
    const targetSchedule = period === "AM" ? "morning" : "evening";
    return (
      routinesData.items.find(
        (r) => r.scheduleType === targetSchedule && r.status === "published"
      ) ??
      routinesData.items.find((r) =>
        r.steps.some((s) => s.timeSlot === period)
      ) ??
      null
    );
  }, [period, routinesData.items]);

  const periodSteps = useMemo(() => {
    if (!activeRoutine) return [];
    return activeRoutine.steps
      .filter((s) => s.active && (s.timeSlot === period || s.timeSlot === "Custom"))
      .sort((a, b) => a.applicationOrder - b.applicationOrder);
  }, [activeRoutine, period]);

  const todayCompletedSet = useMemo(() => {
    const ids = new Set<string>();
    for (const c of routinesData.completions) {
      if (
        c.scheduledDate === todayIso &&
        c.status === "completed" &&
        (!activeRoutine || c.routineId === activeRoutine.id)
      ) {
        ids.add(c.stepId);
      }
    }
    return ids;
  }, [activeRoutine, routinesData.completions, todayIso]);

  const completedCount = periodSteps.filter((s) =>
    todayCompletedSet.has(s.id)
  ).length;
  const pct =
    periodSteps.length > 0
      ? Math.round((completedCount / periodSteps.length) * 100)
      : 0;

  const handleCompleteStep = async (stepId: string) => {
    if (!activeRoutine) return;
    setSavingStepId(stepId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/routines/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          routineId: activeRoutine.id,
          stepId,
          timeSlot: period,
          scheduledDate: todayIso,
          status: "completed",
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not save step completion");
      }
      setFeedback("Routine step marked completed.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save completion");
    } finally {
      setSavingStepId(null);
    }
  };

  const handleRefillResponse = async (
    productUsageId: string,
    response: "need_refill" | "still_have_product"
  ) => {
    setRefillBusyId(productUsageId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/routines/refills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          productUsageId,
          response,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not submit refill update");
      }
      setFeedback(
        response === "need_refill"
          ? "Refill request sent to Dr. Meera Patil's clinic."
          : "Updated product status."
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refill update failed");
    } finally {
      setRefillBusyId(null);
    }
  };

  if (routinesData.items.length === 0) {
    return (
      <div className="rounded-[14px] border border-dashed border-[#E6E2D9] bg-white p-10 text-center shadow-card">
        <Sparkles className="mx-auto h-8 w-8 text-[#A9C3B0]" />
        <h2 className="mt-3 text-base font-semibold text-[#1F2421]">
          Your doctor has not shared a skincare routine yet.
        </h2>
        <p className="mt-1 text-xs text-[#5E6661]">
          Once Dr. Meera Patil publishes your AM/PM regimen, each step and
          usage instruction will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-4 py-2.5 text-xs text-[#8F3737]">
          {error}
        </div>
      )}
      {feedback && (
        <div className="flex items-center gap-2 rounded-[10px] border border-[#BBE0CD] bg-[#E5F3EC] px-4 py-2.5 text-xs font-medium text-[#236247]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{feedback}</span>
        </div>
      )}

      {/* AM / PM Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[12px] border border-[#E6E2D9] bg-white p-1 shadow-card">
          {(["AM", "PM"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setPeriod(tab)}
              className={cn(
                "inline-flex items-center gap-2 rounded-[9px] px-4 py-2 text-xs font-semibold transition-colors",
                period === tab
                  ? "bg-[#1F4D3A] text-white"
                  : "text-[#5E6661] hover:text-[#1F2421]"
              )}
            >
              {tab === "AM" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {tab === "AM" ? "Morning (AM)" : "Evening (PM)"}
            </button>
          ))}
        </div>

        <div className="text-xs text-[#5E6661]">
          7-day adherence:{" "}
          <strong className="tabular-nums text-[#1F4D3A]">
            {routinesData.adherence.weeklyAdherencePct !== null
              ? `${routinesData.adherence.weeklyAdherencePct}%`
              : "—"}
          </strong>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={period}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="space-y-4"
        >
          {!activeRoutine || periodSteps.length === 0 ? (
            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-center text-sm text-[#5E6661]">
              Your doctor has not shared a {period} skincare routine yet.
            </div>
          ) : (
            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#1F2421]">
                    {activeRoutine.title}
                  </h2>
                  <p className="text-xs text-[#5E6661]">
                    Prescribed by {activeRoutine.doctorName} · Version{" "}
                    {activeRoutine.publishedVersion ?? activeRoutine.currentVersion}
                  </p>
                </div>
                <div className="text-right">
                  <p className="tabular-nums text-base font-semibold text-[#1F4D3A]">
                    {completedCount}/{periodSteps.length} completed today
                  </p>
                  <p className="text-[11px] text-[#5E6661]">{pct}%</p>
                </div>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E6E2D9]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                  className="h-full rounded-full bg-[#1F4D3A]"
                />
              </div>

              <div className="space-y-3">
                {periodSteps.map((step) => {
                  const done = todayCompletedSet.has(step.id);
                  const busy = savingStepId === step.id;
                  return (
                    <div
                      key={step.id}
                      className={cn(
                        "rounded-[12px] border p-4 transition-colors",
                        done
                          ? "border-[#BBE0CD] bg-[#E5F3EC]/45"
                          : "border-[#E6E2D9] bg-[#FAF8F4]"
                      )}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-[#1F4D3A]">
                              Step {step.applicationOrder}
                            </span>
                            <span className="text-sm font-semibold text-[#1F2421]">
                              {step.productName}
                            </span>
                            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#5E6661] border border-[#E6E2D9]">
                              {step.productCategory}
                            </span>
                          </div>
                          <p className="text-xs text-[#1F2421]">
                            <strong>How much:</strong> {step.quantityOrAmount} ·{" "}
                            <strong>Frequency:</strong>{" "}
                            {step.frequency.replace("_", " ")}
                            {step.durationDays
                              ? ` · ${step.durationDays} days`
                              : ""}
                          </p>
                          <p className="text-xs text-[#5E6661]">
                            {step.patientInstructions || step.applicationInstructions}
                          </p>
                          {step.doctorNotes && (
                            <p className="text-[11.5px] font-medium text-[#1F4D3A]">
                              Doctor note: {step.doctorNotes}
                            </p>
                          )}
                        </div>

                        {done ? (
                          <motion.span
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] bg-[#E5F3EC] px-3 py-1.5 text-xs font-semibold text-[#236247]"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Done Today
                          </motion.span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleCompleteStep(step.id)}
                            className="shrink-0 rounded-[8px] bg-[#1F4D3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
                          >
                            {busy ? "Saving..." : "Mark Completed"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Product Depletion & Refill Reminders */}
      {routinesData.productUsages.length > 0 && (
        <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-[#1F4D3A]" />
            <h3 className="text-base font-semibold text-[#1F2421]">
              Product Supply &amp; Refill Reminders
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {routinesData.productUsages.map((usage) => (
              <div
                key={usage.id}
                className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#1F2421]">
                    {usage.productName}
                  </p>
                  <span className="rounded-full border border-[#E6E2D9] bg-white px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#1F4D3A]">
                    {usage.status}
                  </span>
                </div>
                <p className="text-xs text-[#5E6661]">
                  Size: {usage.productSize}
                  {usage.expectedDepletionDate
                    ? ` · Est. runs out ${usage.expectedDepletionDate}`
                    : ""}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={refillBusyId === usage.id}
                    onClick={() =>
                      void handleRefillResponse(usage.id, "need_refill")
                    }
                    className="rounded-[8px] bg-[#1F4D3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
                  >
                    I Need a Refill
                  </button>
                  <button
                    type="button"
                    disabled={refillBusyId === usage.id}
                    onClick={() =>
                      void handleRefillResponse(usage.id, "still_have_product")
                    }
                    className="rounded-[8px] border border-[#E6E2D9] bg-white px-3 py-1.5 text-xs font-medium text-[#1F2421]"
                  >
                    Still Have Supply
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent completion history */}
      {routinesData.completions.length > 0 && (
        <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
          <h3 className="text-base font-semibold text-[#1F2421]">
            Recent Routine History
          </h3>
          <div className="space-y-2">
            {routinesData.completions.slice(0, 8).map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-[8px] border border-[#F3F1EC] bg-[#FAF8F4] px-3 py-2 text-xs"
              >
                <span className="font-medium text-[#1F2421]">
                  {c.scheduledDate} · {c.timeSlot}
                </span>
                <span className="rounded-full bg-[#E5F3EC] px-2 py-0.5 text-[11px] font-semibold text-[#236247]">
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
