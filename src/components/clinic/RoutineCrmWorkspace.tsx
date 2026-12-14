"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Moon,
  PackageCheck,
  Plus,
  RefreshCw,
  Sun,
  Trash2,
} from "lucide-react";
import { calculateProductRefill, type StepFrequency } from "@/lib/refill";
import type { RoutineStepRecord } from "@/data/clinic-features-demo";
import { cn } from "@/utils/cn";
import { useClinicState } from "./ClinicStateProvider";

export function RoutineCrmWorkspace() {
  const {
    patients,
    selectedPatientId,
    setSelectedPatientId,
    routines,
    completions,
    refills,
    publishRoutineVersion,
    toggleCompletionStep,
    updateRefillStatus,
  } = useClinicState();

  const [period, setPeriod] = useState<"AM" | "PM">("AM");
  const [builderOpen, setBuilderOpen] = useState(false);

  const patient =
    patients.find((p) => p.id === selectedPatientId) ?? patients[0];

  const publishedRoutine = useMemo(
    () =>
      routines.find(
        (r) =>
          r.patientId === patient.id &&
          r.period === period &&
          r.status === "published"
      ) ?? null,
    [patient.id, period, routines]
  );

  // Builder draft state initialized on open
  const [draftSteps, setDraftSteps] = useState<RoutineStepRecord[]>([]);
  const [draftInstructions, setDraftInstructions] = useState("");
  const [draftDuration, setDraftDuration] = useState("60");
  const [newProduct, setNewProduct] = useState("");
  const [newCategory, setNewCategory] =
    useState<RoutineStepRecord["category"]>("Treatment");
  const [newQty, setNewQty] = useState("1");
  const [newUnit, setNewUnit] = useState("mL");
  const [newSize, setNewSize] = useState("30");
  const [newFreqKind, setNewFreqKind] = useState<"daily" | "everyNDays">("daily");
  const [newEveryN, setNewEveryN] = useState("2");
  const [newInstr, setNewInstr] = useState("");
  const [publishConfirm, setPublishConfirm] = useState(false);

  const openBuilder = () => {
    setDraftSteps(publishedRoutine?.steps ? [...publishedRoutine.steps] : []);
    setDraftInstructions(
      publishedRoutine?.doctorInstructions ??
        "Apply steps in order on cleansed skin."
    );
    setDraftDuration(String(publishedRoutine?.durationDays ?? 60));
    setPublishConfirm(false);
    setBuilderOpen(true);
  };

  const handleAddDraftStep = () => {
    if (!newProduct.trim()) return;
    const freq: StepFrequency =
      newFreqKind === "daily"
        ? { kind: "daily" }
        : { kind: "everyNDays", n: Math.max(2, Number(newEveryN) || 2) };

    const step: RoutineStepRecord = {
      order: draftSteps.length + 1,
      productName: newProduct.trim(),
      category: newCategory,
      quantityPerUse: Number(newQty) || 1,
      quantityUnit: newUnit,
      instructions: newInstr.trim() || "Apply evenly as directed.",
      frequency: freq,
      productSizeAmount: newSize ? Number(newSize) : undefined,
      productSizeUnit: newUnit,
    };
    setDraftSteps((prev) => [...prev, step]);
    setNewProduct("");
    setNewInstr("");
  };

  const moveStep = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= draftSteps.length) return;
    const copy = [...draftSteps];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setDraftSteps(copy.map((s, idx) => ({ ...s, order: idx + 1 })));
  };

  const completedOrders = publishedRoutine
    ? completions[publishedRoutine.id] ?? []
    : [];
  const totalSteps = publishedRoutine?.steps.length ?? 0;
  const progressPct =
    totalSteps > 0 ? Math.round((completedOrders.length / totalSteps) * 100) : 0;

  const patientRefills = useMemo(
    () => refills.filter((r) => r.patientId === patient.id),
    [patient.id, refills]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#1F2421]">
            AM / PM Skincare Routine &amp; Smart Refill CRM
          </h1>
          <p className="text-xs text-[#5E6661]">
            Doctor-controlled routine builder, daily adherence progress, and depletion-based refill alerts
          </p>
        </div>

        <select
          value={patient.id}
          onChange={(e) => {
            setSelectedPatientId(e.target.value);
            setBuilderOpen(false);
          }}
          aria-label="Select patient for Routine CRM"
          className="h-9 rounded-[10px] border border-[#E6E2D9] bg-white px-3 text-xs font-semibold text-[#1F2421]"
        >
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.fullName} ({p.patientCode})
            </option>
          ))}
        </select>
      </div>

      {/* Patient allergy reminder bar */}
      <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm font-semibold text-[#1F2421]">
            {patient.fullName}
          </span>
          <span className="font-mono text-xs text-[#5E6661]">
            {patient.patientCode}
          </span>
          {patient.allergies.length > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E4BFBF] bg-[#F8EAEA] px-2.5 py-0.5 text-xs font-semibold text-[#8F3737]">
              <AlertTriangle className="h-3.5 w-3.5" />
              Allergy Reminder: {patient.allergies.join(", ")}
            </span>
          ) : (
            <span className="rounded-full bg-[#E5F3EC] px-2.5 py-0.5 text-xs font-medium text-[#236247]">
              No recorded allergies
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={openBuilder}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
        >
          <Plus className="h-3.5 w-3.5" />
          {publishedRoutine ? `Edit ${period} Routine (New Version)` : `Create ${period} Routine`}
        </button>
      </div>

      {/* AM / PM Tabs */}
      <div className="inline-flex rounded-[12px] border border-[#E6E2D9] bg-white p-1 shadow-card">
        {(["AM", "PM"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setPeriod(tab);
              setBuilderOpen(false);
            }}
            className={cn(
              "inline-flex items-center gap-2 rounded-[9px] px-5 py-2 text-xs font-semibold transition-colors",
              period === tab
                ? "bg-[#1F4D3A] text-white"
                : "text-[#5E6661] hover:text-[#1F2421]"
            )}
          >
            {tab === "AM" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {tab} Routine
          </button>
        ))}
      </div>

      {/* Doctor Builder Drawer */}
      <AnimatePresence>
        {builderOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="rounded-[14px] border border-[#A9C3B0] bg-white p-5 shadow-elevated space-y-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#1F2421]">
                  Doctor Routine Builder — {period} Regimen
                </h2>
                <p className="text-xs text-[#5E6661]">
                  Only Dr. Meera Patil can publish routines. Publishing creates version{" "}
                  {(publishedRoutine?.version ?? 0) + 1} and archives the previous version.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBuilderOpen(false)}
                className="text-xs text-[#5E6661] hover:text-[#1F2421]"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <div className="md:col-span-3">
                <label className="block text-xs font-medium">Doctor Instructions</label>
                <input
                  type="text"
                  value={draftInstructions}
                  onChange={(e) => setDraftInstructions(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium">Duration (Days)</label>
                <input
                  type="number"
                  value={draftDuration}
                  onChange={(e) => setDraftDuration(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
                />
              </div>
            </div>

            {/* Draft steps list */}
            <div className="space-y-2">
              {draftSteps.map((s, idx) => (
                <div
                  key={`${s.productName}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#1F4D3A]">
                      Step {idx + 1}:
                    </span>{" "}
                    <strong className="text-[#1F2421]">{s.productName}</strong> ({s.category}) ·{" "}
                    {s.quantityPerUse} {s.quantityUnit}
                    {s.productSizeAmount
                      ? ` · Bottle ${s.productSizeAmount} ${s.productSizeUnit}`
                      : " · Size not set"}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveStep(idx, -1)}
                      aria-label="Move step up"
                      className="rounded border border-[#E6E2D9] bg-white p-1 hover:bg-[#F3F1EC]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStep(idx, 1)}
                      aria-label="Move step down"
                      className="rounded border border-[#E6E2D9] bg-white p-1 hover:bg-[#F3F1EC]"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSteps((prev) =>
                          prev
                            .filter((_, i) => i !== idx)
                            .map((item, n) => ({ ...item, order: n + 1 }))
                        )
                      }
                      aria-label="Remove step"
                      className="rounded border border-[#E4BFBF] bg-[#F8EAEA] p-1 text-[#8F3737]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add step form */}
            <div className="rounded-[12px] border border-dashed border-[#A9C3B0] bg-[#FAF8F4] p-4 space-y-3">
              <p className="text-xs font-semibold text-[#1F2421]">Add Step</p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
                <input
                  type="text"
                  placeholder="Product name"
                  value={newProduct}
                  onChange={(e) => setNewProduct(e.target.value)}
                  className="h-9 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs lg:col-span-2"
                />
                <select
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as RoutineStepRecord["category"])
                  }
                  className="h-9 rounded-[8px] border border-[#E6E2D9] bg-white px-2 text-xs"
                >
                  <option>Cleanser</option>
                  <option>Treatment</option>
                  <option>Moisturizer</option>
                  <option>Sunscreen</option>
                  <option>Scalp Serum</option>
                </select>
                <div className="flex gap-1">
                  <input
                    type="number"
                    step="0.5"
                    value={newQty}
                    onChange={(e) => setNewQty(e.target.value)}
                    placeholder="Qty"
                    className="h-9 w-16 rounded-[8px] border border-[#E6E2D9] bg-white px-2 text-xs"
                  />
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="h-9 flex-1 rounded-[8px] border border-[#E6E2D9] bg-white px-2 text-xs"
                  >
                    <option value="mL">mL</option>
                    <option value="g">g</option>
                    <option value="drops">drops</option>
                  </select>
                </div>
                <input
                  type="number"
                  value={newSize}
                  onChange={(e) => setNewSize(e.target.value)}
                  placeholder="Size (e.g. 30)"
                  className="h-9 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
                />
                <div className="flex gap-1">
                  <select
                    value={newFreqKind}
                    onChange={(e) =>
                      setNewFreqKind(e.target.value as "daily" | "everyNDays")
                    }
                    className="h-9 flex-1 rounded-[8px] border border-[#E6E2D9] bg-white px-2 text-xs"
                  >
                    <option value="daily">Daily</option>
                    <option value="everyNDays">Every N days</option>
                  </select>
                  {newFreqKind === "everyNDays" && (
                    <input
                      type="number"
                      min={2}
                      value={newEveryN}
                      onChange={(e) => setNewEveryN(e.target.value)}
                      className="h-9 w-14 rounded-[8px] border border-[#E6E2D9] bg-white px-2 text-xs"
                    />
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  placeholder="Step application instructions..."
                  value={newInstr}
                  onChange={(e) => setNewInstr(e.target.value)}
                  className="h-9 flex-1 rounded-[8px] border border-[#E6E2D9] bg-white px-3 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddDraftStep}
                  className="rounded-[8px] border border-[#1F4D3A] bg-white px-4 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#E3EEE8]"
                >
                  + Add to Draft
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#F3F1EC] pt-3">
              {publishConfirm ? (
                <>
                  <span className="text-xs text-[#5E6661]">
                    Confirm publishing {draftSteps.length} steps to patient portal?
                  </span>
                  <button
                    type="button"
                    disabled={draftSteps.length === 0}
                    onClick={() => {
                      publishRoutineVersion(
                        patient.id,
                        period,
                        draftInstructions,
                        Number(draftDuration) || 60,
                        draftSteps
                      );
                      setBuilderOpen(false);
                    }}
                    className="rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Confirm Publish
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={draftSteps.length === 0}
                  onClick={() => setPublishConfirm(true)}
                  className="rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-50"
                >
                  Publish {period} Routine
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content: Routine Checklist + Refill Depletion */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${patient.id}-${period}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="grid grid-cols-1 gap-6 xl:grid-cols-12"
        >
          {/* Left: Product cards & Daily Checklist */}
          <div className="space-y-4 xl:col-span-7">
            {!publishedRoutine ? (
              <div className="rounded-[14px] border border-dashed border-[#E6E2D9] bg-white p-10 text-center text-sm text-[#5E6661]">
                No published {period} routine for {patient.fullName} yet. Use{" "}
                <strong>Create {period} Routine</strong> above to build one.
              </div>
            ) : (
              <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-[#1F2421]">
                        {period} Regimen · Version {publishedRoutine.version}
                      </h2>
                      <span className="rounded-full bg-[#E5F3EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#236247]">
                        Published
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#5E6661]">
                      Started {publishedRoutine.startDateIso} ·{" "}
                      {publishedRoutine.durationDays} days
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="tabular-nums text-lg font-semibold text-[#1F4D3A]">
                      {completedOrders.length}/{totalSteps} steps
                    </p>
                    <p className="text-[11px] text-[#5E6661]">
                      Today&apos;s checklist ({progressPct}%)
                    </p>
                  </div>
                </div>

                {/* Animated progress bar */}
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E6E2D9]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPct}%` }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                    className="h-full rounded-full bg-[#1F4D3A]"
                  />
                </div>

                <div className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] px-3.5 py-2.5 text-xs text-[#1F2421]">
                  <strong>Dr. Meera Patil&apos;s Note:</strong>{" "}
                  {publishedRoutine.doctorInstructions}
                </div>

                {/* Step cards */}
                <div className="space-y-3">
                  {publishedRoutine.steps.map((step) => {
                    const checked = completedOrders.includes(step.order);
                    const refillCalc = calculateProductRefill({
                      productName: step.productName,
                      quantityPerUse: step.quantityPerUse,
                      quantityUnit: step.quantityUnit,
                      frequency: step.frequency,
                      periodsPerDay: 1,
                      productSizeAmount: step.productSizeAmount,
                      productSizeUnit: step.productSizeUnit,
                      startDateIso: publishedRoutine.startDateIso,
                      leadDays: 5,
                    });

                    return (
                      <div
                        key={step.order}
                        className={cn(
                          "rounded-[12px] border p-4 transition-colors",
                          checked
                            ? "border-[#BBE0CD] bg-[#E5F3EC]/45"
                            : "border-[#E6E2D9] bg-white"
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <label className="flex items-start gap-3 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                toggleCompletionStep(
                                  publishedRoutine.id,
                                  step.order
                                )
                              }
                              className="mt-1 h-4 w-4 accent-[#1F4D3A]"
                            />
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-[#1F4D3A]">
                                  #{step.order}
                                </span>
                                <span className="text-sm font-semibold text-[#1F2421]">
                                  {step.productName}
                                </span>
                                <span className="rounded-full bg-[#F3F1EC] px-2 py-0.5 text-[11px] font-medium text-[#5E6661]">
                                  {step.category}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-[#5E6661]">
                                {step.instructions}
                              </p>
                              <p className="mt-1 text-[11.5px] font-medium text-[#1F4D3A]">
                                Dose: {step.quantityPerUse} {step.quantityUnit} ·{" "}
                                {step.frequency.kind === "daily"
                                  ? "Daily"
                                  : step.frequency.kind === "everyNDays"
                                  ? `Every ${step.frequency.n} days`
                                  : "Scheduled"}
                              </p>
                            </div>
                          </label>

                          {checked && (
                            <motion.span
                              initial={{ scale: 0.8, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#236247]"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Done
                            </motion.span>
                          )}
                        </div>

                        {/* Depletion math */}
                        <div className="mt-3 border-t border-[#F3F1EC] pt-2.5 text-[11.5px] text-[#5E6661]">
                          {refillCalc.status === "calculated" ? (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span>
                                Supply math:{" "}
                                <code className="font-mono text-[#1F2421]">
                                  {refillCalc.calculationBasis}
                                </code>
                              </span>
                              <span>
                                Reminder:{" "}
                                <strong className="text-[#1F2421]">
                                  {refillCalc.reminderDateIso}
                                </strong>{" "}
                                (Depletes {refillCalc.estimatedDepletionIso})
                              </span>
                            </div>
                          ) : (
                            <span className="text-[#9A670E]">
                              {refillCalc.reason}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Smart Refill Review Queue */}
          <div className="space-y-4 xl:col-span-5">
            <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[#1F2421]">
                    Smart Refill Review Queue
                  </h2>
                  <p className="text-xs text-[#5E6661]">
                    Doctor review required before clinical product reorders
                  </p>
                </div>
                <RefreshCw className="h-4 w-4 text-[#1F4D3A]" />
              </div>

              {patientRefills.length === 0 ? (
                <p className="text-xs text-[#5E6661]">
                  No active refill reminders for {patient.fullName}.
                </p>
              ) : (
                <div className="space-y-3">
                  {patientRefills.map((ref) => (
                    <div
                      key={ref.id}
                      className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#1F2421]">
                            {ref.productName}
                          </p>
                          <p className="text-xs text-[#5E6661]">
                            Patient: {ref.patientName}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            ref.status === "patientConfirmedNeeded"
                              ? "bg-[#FBF3E2] text-[#9A670E]"
                              : ref.status === "reordered" ||
                                ref.status === "clinicReviewed"
                              ? "bg-[#E5F3EC] text-[#236247]"
                              : "bg-[#F3F1EC] text-[#5E6661]"
                          )}
                        >
                          {ref.status}
                        </span>
                      </div>

                      {ref.clinicNote && (
                        <p className="text-xs text-[#5E6661]">{ref.clinicNote}</p>
                      )}

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateRefillStatus(
                              ref.id,
                              "reordered",
                              "Approved for refill pickup by Dr. Meera Patil"
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-[8px] bg-[#1F4D3A] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#183D2E]"
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          Approve Reorder
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateRefillStatus(
                              ref.id,
                              "clinicReviewed",
                              "Reviewed in clinic; hold until next visit"
                            )
                          }
                          className="rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 py-1 text-xs font-medium text-[#1F2421] hover:bg-[#F3F1EC]"
                        >
                          Mark Reviewed
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
