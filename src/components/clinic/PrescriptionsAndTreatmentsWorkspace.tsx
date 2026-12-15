"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Plus,
  Trash2,
} from "lucide-react";
import type {
  Prescription,
  TreatmentPackage,
  TreatmentSession,
} from "@/types/domain";
import { cn } from "@/utils/cn";
import { useClinicState } from "./ClinicStateProvider";

interface RxLineDraft {
  medication: string;
  strength: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export function PrescriptionsAndTreatmentsWorkspace() {
  const { patients, selectedPatientId, setSelectedPatientId } = useClinicState();
  const patient =
    patients.find((p) => p.id === selectedPatientId) ?? patients[0] ?? null;

  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [packages, setPackages] = useState<TreatmentPackage[]>([]);
  const [sessions, setSessions] = useState<TreatmentSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Rx Form
  const [rxLines, setRxLines] = useState<RxLineDraft[]>([
    {
      medication: "",
      strength: "",
      dosage: "Pea-sized",
      frequency: "Once nightly",
      duration: "8 weeks",
      instructions: "Apply on dry skin after moisturizer",
    },
  ]);
  const [treatmentInstructions, setTreatmentInstructions] = useState(
    "Avoid harsh scrubs and apply broad-spectrum SPF 50 every morning."
  );
  const [followUpAdvice, setFollowUpAdvice] = useState(
    "Review after 4 weeks with progress photos."
  );
  const [shareRx, setShareRx] = useState(true);

  // Treatment Package Form
  const [pkgTitle, setPkgTitle] = useState("Acne Scar & Pigmentation Plan");
  const [pkgCondition, setPkgCondition] = useState("Acne Scars");
  const [pkgName, setPkgName] = useState("Salicylic + Mandelic Peel Package");
  const [pkgType, setPkgType] = useState("Chemical Peel");
  const [pkgSessions, setPkgSessions] = useState("6");
  const [pkgInterval, setPkgInterval] = useState("14");
  const [pkgStartDate, setPkgStartDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  // Session completion note
  const [sessionPostCare, setSessionPostCare] = useState(
    "Avoid direct sun exposure for 48 hours and use gentle cleanser."
  );

  const loadData = useCallback(async (pid: string) => {
    if (!pid) return;
    setLoading(true);
    setError(null);
    try {
      const [rxRes, pkgRes] = await Promise.all([
        fetch(`/api/prescriptions?patientId=${encodeURIComponent(pid)}`, {
          cache: "no-store",
        }),
        fetch(`/api/treatments/packages?patientId=${encodeURIComponent(pid)}`, {
          cache: "no-store",
        }),
      ]);
      const rxJson = (await rxRes.json()) as {
        prescriptions?: Prescription[];
        error?: { message?: string };
      };
      const pkgJson = (await pkgRes.json()) as {
        packages?: TreatmentPackage[];
        sessions?: TreatmentSession[];
        error?: { message?: string };
      };
      if (!rxRes.ok) {
        throw new Error(rxJson.error?.message ?? "Could not load prescriptions.");
      }
      if (!pkgRes.ok) {
        throw new Error(pkgJson.error?.message ?? "Could not load packages.");
      }
      setPrescriptions(rxJson.prescriptions ?? []);
      setPackages(pkgJson.packages ?? []);
      setSessions(pkgJson.sessions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!patient?.id) return;
    const pid = patient.id;
    const t = setTimeout(() => {
      void loadData(pid);
    }, 0);
    return () => clearTimeout(t);
  }, [loadData, patient?.id]);

  const handleIssueRx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient) return;
    const validItems = rxLines.filter((l) => l.medication.trim());
    if (validItems.length === 0) {
      setError("Enter at least one medication.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/prescriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          items: validItems.map((l) => ({
            medication: l.medication.trim(),
            strength: l.strength.trim() || undefined,
            dosage: l.dosage.trim() || "As directed",
            frequency: l.frequency.trim() || "Daily",
            duration: l.duration.trim() || "4 weeks",
            instructions: l.instructions.trim() || undefined,
          })),
          treatmentInstructions: treatmentInstructions.trim(),
          followUpAdvice: followUpAdvice.trim() || undefined,
          status: "issued",
          sharedWithPatient: shareRx,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Failed to issue prescription.");
      }
      setRxLines([
        {
          medication: "",
          strength: "",
          dosage: "Pea-sized",
          frequency: "Once nightly",
          duration: "8 weeks",
          instructions: "Apply on dry skin after moisturizer",
        },
      ]);
      setNotice("Prescription saved to Firestore" + (shareRx ? " & shared to /portal." : "."));
      await loadData(patient.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not issue Rx.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleShareRx = async (rx: Prescription) => {
    if (!patient) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/prescriptions/${encodeURIComponent(rx.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "issued",
          sharedWithPatient: !rx.sharedWithPatient,
        }),
      });
      if (!res.ok) {
        const j = (await res.json()) as { error?: { message?: string } };
        throw new Error(j.error?.message ?? "Failed to update sharing.");
      }
      await loadData(patient.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/treatments/packages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          branchId: patient.branchId || "indiranagar-main",
          title: pkgTitle.trim(),
          condition: pkgCondition.trim(),
          packageName: pkgName.trim(),
          treatmentType: pkgType.trim(),
          totalSessions: Number(pkgSessions) || 6,
          startDate: pkgStartDate,
          recommendedIntervalDays: Number(pkgInterval) || 14,
          activateNow: true,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Failed to create treatment package.");
      }
      setNotice("Treatment plan & sessions created in Firestore (visible in /portal).");
      await loadData(patient.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Package creation failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteSession = async (sessionId: string) => {
    if (!patient) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/treatments/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          postCare: sessionPostCare.trim() || undefined,
          observations: "Session completed smoothly in clinic.",
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not complete session.");
      }
      setNotice("Session marked completed & package progress updated.");
      await loadData(patient.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Session completion failed.");
    } finally {
      setBusy(false);
    }
  };

  if (!patient) {
    return (
      <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-center text-xs text-[#5E6661]">
        Register a patient in the Patients module first to issue prescriptions and treatment packages.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1F2421]">
            Prescriptions &amp; Treatment Packages
          </h1>
          <p className="text-xs text-[#5E6661]">
            Issue prescriptions and manage procedure packages directly synced with the patient&apos;s Skin Passport (/portal)
          </p>
        </div>

        <select
          value={patient.id}
          onChange={(e) => setSelectedPatientId(e.target.value)}
          className="h-9 rounded-[9px] border border-[#E6E2D9] bg-white px-3 text-sm font-medium"
        >
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.fullName} ({p.patientCode})
            </option>
          ))}
        </select>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT: PRESCRIPTIONS */}
        <section className="lg:col-span-6 space-y-5">
          <form
            onSubmit={handleIssueRx}
            className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#1F4D3A]" />
                <h2 className="text-sm font-semibold">Issue Prescription — {patient.fullName}</h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  setRxLines((prev) => [
                    ...prev,
                    {
                      medication: "",
                      strength: "",
                      dosage: "Thin layer",
                      frequency: "Twice daily",
                      duration: "4 weeks",
                      instructions: "",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#E6E2D9] px-2.5 py-1 text-xs font-medium"
              >
                <Plus className="h-3 w-3" />
                Add Med
              </button>
            </div>

            {rxLines.map((line, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 sm:grid-cols-2"
              >
                <input
                  type="text"
                  required
                  value={line.medication}
                  onChange={(e) =>
                    setRxLines((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, medication: e.target.value } : x))
                    )
                  }
                  placeholder="Medication (e.g. Adapalene Gel)"
                  className="h-8 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
                />
                <input
                  type="text"
                  value={line.strength}
                  onChange={(e) =>
                    setRxLines((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, strength: e.target.value } : x))
                    )
                  }
                  placeholder="Strength (e.g. 0.1%)"
                  className="h-8 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
                />
                <input
                  type="text"
                  value={line.dosage}
                  onChange={(e) =>
                    setRxLines((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, dosage: e.target.value } : x))
                    )
                  }
                  placeholder="Dosage"
                  className="h-8 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
                />
                <input
                  type="text"
                  value={line.frequency}
                  onChange={(e) =>
                    setRxLines((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, frequency: e.target.value } : x))
                    )
                  }
                  placeholder="Frequency"
                  className="h-8 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
                />
                <input
                  type="text"
                  value={line.duration}
                  onChange={(e) =>
                    setRxLines((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, duration: e.target.value } : x))
                    )
                  }
                  placeholder="Duration"
                  className="h-8 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={line.instructions}
                    onChange={(e) =>
                      setRxLines((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, instructions: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Instructions"
                    className="h-8 flex-1 rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
                  />
                  {rxLines.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRxLines((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="px-2 text-[#8F3737]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            <textarea
              rows={2}
              required
              value={treatmentInstructions}
              onChange={(e) => setTreatmentInstructions(e.target.value)}
              placeholder="Treatment instructions..."
              className="w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] p-2.5 text-xs"
            />
            <input
              type="text"
              value={followUpAdvice}
              onChange={(e) => setFollowUpAdvice(e.target.value)}
              placeholder="Follow-up advice..."
              className="h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={shareRx}
                  onChange={(e) => setShareRx(e.target.checked)}
                />
                Share immediately to Patient Portal (/portal)
              </label>
              <button
                type="submit"
                disabled={busy}
                className="rounded-[9px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
              >
                {busy ? "Saving..." : "Issue Prescription"}
              </button>
            </div>
          </form>

          <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
            <h3 className="text-sm font-semibold">Issued Prescriptions ({prescriptions.length})</h3>
            {loading ? (
              <p className="text-xs text-[#5E6661]">Loading...</p>
            ) : prescriptions.length === 0 ? (
              <p className="text-xs text-[#5E6661]">No prescriptions issued for this patient yet.</p>
            ) : (
              prescriptions.map((rx) => (
                <div
                  key={rx.id}
                  className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {rx.prescribedDate} · {rx.items.map((i) => i.medication).join(", ")}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleShareRx(rx)}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                        rx.sharedWithPatient
                          ? "bg-[#E5F3EC] text-[#236247]"
                          : "bg-white border border-[#E6E2D9] text-[#5E6661]"
                      )}
                    >
                      {rx.sharedWithPatient ? (
                        <>
                          <Eye className="h-3 w-3" />
                          Shared to /portal
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" />
                          Share to Portal
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[#5E6661]">{rx.treatmentInstructions}</p>
                </div>
              ))
            )}
          </div>
        </section>

        {/* RIGHT: TREATMENT PACKAGES & SESSIONS */}
        <section className="lg:col-span-6 space-y-5">
          <form
            onSubmit={handleCreatePackage}
            className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3.5"
          >
            <div className="flex items-center gap-2 border-b border-[#F3F1EC] pb-3">
              <Layers className="h-4 w-4 text-[#1F4D3A]" />
              <h2 className="text-sm font-semibold">Create Treatment Plan &amp; Session Package</h2>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={pkgTitle}
                onChange={(e) => setPkgTitle(e.target.value)}
                placeholder="Plan title"
                className="h-9 rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
              />
              <input
                type="text"
                required
                value={pkgCondition}
                onChange={(e) => setPkgCondition(e.target.value)}
                placeholder="Condition (e.g. Acne Scars)"
                className="h-9 rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
              />
              <input
                type="text"
                required
                value={pkgName}
                onChange={(e) => setPkgName(e.target.value)}
                placeholder="Package name"
                className="h-9 rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
              />
              <input
                type="text"
                required
                value={pkgType}
                onChange={(e) => setPkgType(e.target.value)}
                placeholder="Procedure type (Chemical Peel, PRP, Laser)"
                className="h-9 rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
              />
              <div>
                <label className="block text-[11px] text-[#5E6661]">Total Sessions</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={pkgSessions}
                  onChange={(e) => setPkgSessions(e.target.value)}
                  className="mt-0.5 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5E6661]">Interval (days)</label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={pkgInterval}
                  onChange={(e) => setPkgInterval(e.target.value)}
                  className="mt-0.5 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <input
                type="date"
                value={pkgStartDate}
                onChange={(e) => setPkgStartDate(e.target.value)}
                className="h-9 rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-[9px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
              >
                Create Package &amp; Sessions
              </button>
            </div>
          </form>

          <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
            <h3 className="text-sm font-semibold">Active Packages &amp; Sessions ({packages.length})</h3>
            <input
              type="text"
              value={sessionPostCare}
              onChange={(e) => setSessionPostCare(e.target.value)}
              placeholder="Post-care note when marking next session complete..."
              className="h-8 w-full rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
            />
            {packages.length === 0 ? (
              <p className="text-xs text-[#5E6661]">No treatment packages created yet.</p>
            ) : (
              packages.map((pkg) => {
                const pkgSessionsList = sessions.filter(
                  (s) => s.packageId === pkg.id
                );
                return (
                  <div
                    key={pkg.id}
                    className="rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-3.5 text-xs space-y-2"
                  >
                    <div className="flex justify-between font-semibold text-[#1F2421]">
                      <span>{pkg.packageName}</span>
                      <span className="text-[#1F4D3A]">
                        {pkg.completedSessions}/{pkg.totalSessions} completed (
                        {Math.round(
                          (pkg.completedSessions / Math.max(pkg.totalSessions, 1)) * 100
                        )}
                        %)
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {pkgSessionsList.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          disabled={busy || s.status === "completed"}
                          onClick={() => void handleCompleteSession(s.id)}
                          className={cn(
                            "rounded-lg border px-2.5 py-1 text-[11px] font-medium",
                            s.status === "completed"
                              ? "border-[#BBE0CD] bg-[#E5F3EC] text-[#236247]"
                              : "border-[#E6E2D9] bg-white text-[#1F2421] hover:border-[#1F4D3A]"
                          )}
                        >
                          S{s.sessionNumber} ({s.scheduledDate}){" "}
                          {s.status === "completed" ? "✓" : "· Complete"}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
