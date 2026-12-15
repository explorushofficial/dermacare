"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Moon,
  PackageCheck,
  Plus,
  RefreshCw,
  Sun,
  Trash2,
} from "lucide-react";
import type {
  ProductUsage,
  RefillRequest,
  RoutineStepFrequency,
  RoutineTimeSlot,
  SkincareRoutine,
} from "@/types/domain";
import { cn } from "@/utils/cn";
import { useClinicState } from "./ClinicStateProvider";

interface DraftStep {
  productName: string;
  productCategory: string;
  brand: string;
  quantityOrAmount: string;
  applicationInstructions: string;
  frequency: RoutineStepFrequency;
  durationDays: number;
  productVolume?: number;
  unitLabel: "ml" | "g" | "drops" | "pumps" | "tablets" | "units";
  estimatedDailyUsage?: number;
}

export function RoutineCrmWorkspace() {
  const { patients, selectedPatientId, setSelectedPatientId } = useClinicState();
  const patient =
    patients.find((p) => p.id === selectedPatientId) ?? patients[0] ?? null;

  const [period, setPeriod] = useState<"AM" | "PM">("AM");
  const [routines, setRoutines] = useState<SkincareRoutine[]>([]);
  const [productUsages, setProductUsages] = useState<ProductUsage[]>([]);
  const [refills, setRefills] = useState<RefillRequest[]>([]);
  const [adherencePct, setAdherencePct] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Builder state
  const [builderOpen, setBuilderOpen] = useState(false);
  const [title, setTitle] = useState("Morning Barrier & SPF Routine");
  const [steps, setSteps] = useState<DraftStep[]>([]);
  const [productName, setProductName] = useState("");
  const [productCategory, setProductCategory] = useState("Serum");
  const [quantityOrAmount, setQuantityOrAmount] = useState("2 drops");
  const [frequency, setFrequency] = useState<RoutineStepFrequency>("daily");
  const [durationDays] = useState("60");
  const [productVolume, setProductVolume] = useState("30");
  const [unitLabel, setUnitLabel] = useState<DraftStep["unitLabel"]>("ml");
  const [dailyUsage, setDailyUsage] = useState("1");
  const [instructions, setInstructions] = useState("");

  const loadPatientRoutines = useCallback(async (pid: string) => {
    if (!pid) return;
    setLoading(true);
    setError(null);
    try {
      const [patRes, crmRes] = await Promise.all([
        fetch(`/api/routines?patientId=${encodeURIComponent(pid)}`, {
          cache: "no-store",
        }),
        fetch(`/api/routines?scope=crm&patientId=${encodeURIComponent(pid)}`, {
          cache: "no-store",
        }),
      ]);
      const patJson = (await patRes.json()) as {
        routines?: SkincareRoutine[];
        productUsages?: ProductUsage[];
        adherence?: { weeklyAdherencePct?: number | null };
        error?: { message?: string };
      };
      if (!patRes.ok) {
        throw new Error(patJson.error?.message ?? "Failed to load routines.");
      }
      setRoutines(patJson.routines ?? []);
      setProductUsages(patJson.productUsages ?? []);
      setAdherencePct(patJson.adherence?.weeklyAdherencePct ?? null);

      if (crmRes.ok) {
        const crmJson = (await crmRes.json()) as {
          refillRequests?: RefillRequest[];
        };
        setRefills(crmJson.refillRequests ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load routines.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!patient?.id) return;
    const pid = patient.id;
    const t = setTimeout(() => {
      void loadPatientRoutines(pid);
    }, 0);
    return () => clearTimeout(t);
  }, [loadPatientRoutines, patient?.id]);

  const activeRoutine = useMemo(() => {
    const scheduleType = period === "AM" ? "morning" : "evening";
    return (
      routines.find(
        (r) => r.scheduleType === scheduleType && r.status === "published"
      ) ??
      routines.find((r) => r.scheduleType === scheduleType) ??
      null
    );
  }, [period, routines]);

  const handleAddStep = () => {
    if (!productName.trim()) return;
    setSteps((prev) => [
      ...prev,
      {
        productName: productName.trim(),
        productCategory,
        brand: "",
        quantityOrAmount: quantityOrAmount.trim() || "Pea-sized",
        applicationInstructions:
          instructions.trim() || "Apply evenly on clean skin.",
        frequency,
        durationDays: Number(durationDays) || 60,
        productVolume: productVolume ? Number(productVolume) : undefined,
        unitLabel,
        estimatedDailyUsage: dailyUsage ? Number(dailyUsage) : undefined,
      },
    ]);
    setProductName("");
    setInstructions("");
  };

  const handlePublishRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient || steps.length === 0) {
      setError("Add at least one skincare step before publishing.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const today = new Date().toISOString().slice(0, 10);
    const slot: RoutineTimeSlot = period === "AM" ? "AM" : "PM";

    try {
      const res = await fetch("/api/routines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          branchId: patient.branchId || "indiranagar-main",
          title:
            title.trim() ||
            `${period} Skincare Routine — ${patient.fullName}`,
          scheduleType: period === "AM" ? "morning" : "evening",
          publishImmediately: true,
          steps: steps.map((s, idx) => ({
            productName: s.productName,
            productCategory: s.productCategory,
            brand: s.brand,
            applicationOrder: idx + 1,
            quantityOrAmount: s.quantityOrAmount,
            applicationInstructions: s.applicationInstructions,
            frequency: s.frequency,
            durationDays: s.durationDays,
            startDate: today,
            timeSlot: slot,
            daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
            patientInstructions: s.applicationInstructions,
            active: true,
            productVolume: s.productVolume,
            unitLabel: s.unitLabel,
            estimatedDailyUsage: s.estimatedDailyUsage,
          })),
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not publish routine.");
      }
      setBuilderOpen(false);
      setSteps([]);
      setNotice(`Published ${period} routine to Firestore & Patient Skin Passport (/portal).`);
      await loadPatientRoutines(patient.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish routine.");
    } finally {
      setBusy(false);
    }
  };

  const handleEvaluateRefills = async () => {
    if (!patient) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/routines/refills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "evaluate_reminders" }),
      });
      const json = (await res.json()) as {
        lowProductsCount?: number;
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Evaluation failed.");
      }
      setNotice(
        `Refill check completed (${json.lowProductsCount ?? 0} low/depleted item(s) flagged).`
      );
      await loadPatientRoutines(patient.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run refill check.");
    } finally {
      setBusy(false);
    }
  };

  if (!patient) {
    return (
      <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-center text-xs text-[#5E6661]">
        Register a patient in the Patients module first to publish AM/PM routines.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1F2421]">
            AM / PM Skincare Routine &amp; Refill CRM
          </h1>
          <p className="text-xs text-[#5E6661]">
            Published routines appear live in the patient&apos;s Skin Passport (/portal) with daily completion &amp; depletion tracking
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleEvaluateRefills()}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", (loading || busy) && "animate-spin")} />
            Check Product Refills
          </button>
          <button
            type="button"
            onClick={() => {
              setTitle(
                period === "AM"
                  ? "Morning Barrier & Sunscreen Routine"
                  : "Evening Active & Repair Routine"
              );
              setBuilderOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
          >
            <Plus className="h-4 w-4" />
            New {period} Routine
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-[12px] border border-[#E4BFBF] bg-[#F8EAEA] px-4 py-3 text-xs text-[#8F3737]">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-[12px] border border-[#BBE0CD] bg-[#E5F3EC] px-4 py-3 text-xs text-[#236247]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Patient + Period selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card">
        <div className="flex items-center gap-3">
          <select
            value={patient.id}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="h-9 rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm font-medium"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} ({p.patientCode})
              </option>
            ))}
          </select>
          <span className="text-xs text-[#5E6661]">
            7-day adherence:{" "}
            <strong className="text-[#1F2421]">
              {adherencePct !== null ? `${adherencePct}%` : "No check-ins yet"}
            </strong>
          </span>
        </div>

        <div className="inline-flex rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-1">
          <button
            type="button"
            onClick={() => setPeriod("AM")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-semibold",
              period === "AM" ? "bg-[#1F4D3A] text-white" : "text-[#5E6661]"
            )}
          >
            <Sun className="h-3.5 w-3.5" />
            Morning (AM)
          </button>
          <button
            type="button"
            onClick={() => setPeriod("PM")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-semibold",
              period === "PM" ? "bg-[#1F4D3A] text-white" : "text-[#5E6661]"
            )}
          >
            <Moon className="h-3.5 w-3.5" />
            Evening (PM)
          </button>
        </div>
      </div>

      {/* Routine Builder */}
      {builderOpen && (
        <form
          onSubmit={handlePublishRoutine}
          className="rounded-[14px] border border-[#A9C3B0] bg-white p-5 shadow-card space-y-4"
        >
          <h2 className="text-sm font-semibold">
            Build &amp; Publish {period} Routine for {patient.fullName}
          </h2>
          <div>
            <label className="block text-xs font-medium">Routine Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-[12px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 sm:grid-cols-6">
            <input
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="Product name (e.g. Niacinamide 5%)"
              className="sm:col-span-2 h-9 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
            />
            <select
              value={productCategory}
              onChange={(e) => setProductCategory(e.target.value)}
              className="h-9 rounded-[8px] border border-[#E6E2D9] bg-white px-2 text-xs"
            >
              <option>Cleanser</option>
              <option>Serum</option>
              <option>Treatment</option>
              <option>Moisturizer</option>
              <option>Sunscreen</option>
            </select>
            <input
              type="text"
              value={quantityOrAmount}
              onChange={(e) => setQuantityOrAmount(e.target.value)}
              placeholder="Dose (2 drops)"
              className="h-9 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
            />
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as RoutineStepFrequency)}
              className="h-9 rounded-[8px] border border-[#E6E2D9] bg-white px-2 text-xs"
            >
              <option value="daily">Daily</option>
              <option value="alternate_days">Alternate days</option>
              <option value="weekly">Weekly</option>
            </select>
            <button
              type="button"
              onClick={handleAddStep}
              className="h-9 rounded-[8px] bg-[#1F4D3A] px-3 text-xs font-semibold text-white"
            >
              + Add Step
            </button>
            <input
              type="text"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Application instructions (e.g. Apply on damp skin before moisturizer)"
              className="sm:col-span-3 h-9 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
            />
            <input
              type="number"
              min={1}
              value={productVolume}
              onChange={(e) => setProductVolume(e.target.value)}
              placeholder="Size (30)"
              className="h-9 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
            />
            <select
              value={unitLabel}
              onChange={(e) => setUnitLabel(e.target.value as DraftStep["unitLabel"])}
              className="h-9 rounded-[8px] border border-[#E6E2D9] bg-white px-2 text-xs"
            >
              <option value="ml">ml</option>
              <option value="g">g</option>
              <option value="drops">drops</option>
              <option value="pumps">pumps</option>
            </select>
            <input
              type="number"
              step="0.5"
              min={0.1}
              value={dailyUsage}
              onChange={(e) => setDailyUsage(e.target.value)}
              placeholder="Daily use (1)"
              className="h-9 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
            />
          </div>

          {steps.length > 0 && (
            <div className="space-y-2">
              {steps.map((s, idx) => (
                <div
                  key={`${s.productName}-${idx}`}
                  className="flex items-center justify-between rounded-[9px] border border-[#E6E2D9] px-3 py-2 text-xs"
                >
                  <span>
                    <strong>#{idx + 1} {s.productName}</strong> ({s.productCategory}) · {s.quantityOrAmount} · {s.frequency}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-[#8F3737]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBuilderOpen(false)}
              className="rounded-[9px] border border-[#E6E2D9] px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || steps.length === 0}
              className="rounded-[9px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {busy ? "Publishing..." : `Publish ${period} Routine to Portal`}
            </button>
          </div>
        </form>
      )}

      {/* Active Routine & Depletion */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-3">
            <div>
              <h2 className="text-sm font-semibold">
                {activeRoutine?.title ?? `No ${period} Routine Published Yet`}
              </h2>
              {activeRoutine && (
                <p className="text-xs text-[#5E6661]">
                  v{activeRoutine.currentVersion} · Status: {activeRoutine.status}
                </p>
              )}
            </div>
          </div>
          {!activeRoutine ? (
            <p className="text-xs text-[#5E6661]">
              Click &ldquo;New {period} Routine&rdquo; above to create and publish steps to {patient.fullName}&apos;s Skin Passport.
            </p>
          ) : (
            <div className="space-y-2.5">
              {activeRoutine.steps.map((step) => (
                <div
                  key={step.id}
                  className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 text-xs"
                >
                  <p className="font-semibold text-[#1F2421]">
                    Step {step.applicationOrder}: {step.productName}{" "}
                    <span className="font-normal text-[#5E6661]">
                      ({step.productCategory} · {step.quantityOrAmount} · {step.frequency})
                    </span>
                  </p>
                  <p className="mt-1 text-[#5E6661]">{step.patientInstructions}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
          <div className="flex items-center gap-2 border-b border-[#F3F1EC] pb-3">
            <PackageCheck className="h-4 w-4 text-[#1F4D3A]" />
            <h2 className="text-sm font-semibold">Product Depletion &amp; Refill Requests</h2>
          </div>
          {productUsages.length === 0 && refills.length === 0 ? (
            <p className="text-xs text-[#5E6661]">No tracked products or refill responses yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {productUsages.map((u) => (
                <div
                  key={u.id}
                  className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3"
                >
                  <div className="flex justify-between font-semibold">
                    <span>{u.productName}</span>
                    <span className="capitalize text-[#1F4D3A]">{u.status}</span>
                  </div>
                  <p className="mt-0.5 text-[#5E6661]">
                    Est. remaining: {u.estimatedRemainingQuantity ?? u.totalQuantity} {u.unitLabel}
                    {u.expectedDepletionDate ? ` · Depletes ${u.expectedDepletionDate}` : ""}
                  </p>
                </div>
              ))}
              {refills.map((r) => (
                <div
                  key={r.id}
                  className="rounded-[10px] border border-[#EED6A1] bg-[#FBF3E2] p-3"
                >
                  <p className="font-semibold text-[#9A670E]">
                    Refill Response: {r.response.replaceAll("_", " ")}
                  </p>
                  <p className="text-[#5E6661]">{r.productName} · {r.respondedAt.slice(0, 10)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
