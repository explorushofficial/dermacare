"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Camera,
  FileText,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  SunMoon,
  X,
} from "lucide-react";
import { CLINIC_DOCTOR } from "@/data/public-site";
import { useClinicState } from "./ClinicStateProvider";

export function ClinicPatientsView() {
  const {
    session,
    patients,
    selectedPatientId,
    setSelectedPatientId,
    loading,
    refreshPatients,
  } = useClinicState();
  const isDoctor = session.role === "doctor";

  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("28");
  const [gender, setGender] = useState<"Female" | "Male" | "Other">("Female");
  const [mobile, setMobile] = useState("+91 ");
  const [email, setEmail] = useState("");
  const [concern, setConcern] = useState("Acne");
  const [allergiesText, setAllergiesText] = useState("");
  const [fitzpatrick, setFitzpatrick] = useState<"I" | "II" | "III" | "IV" | "V" | "VI">("IV");
  const [commConsent, setCommConsent] = useState(true);
  const [dupWarning, setDupWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.patientCode.toLowerCase().includes(q) ||
        p.mobile.toLowerCase().includes(q) ||
        (p.email?.toLowerCase().includes(q) ?? false)
    );
  }, [patients, query]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const digits = mobile.replace(/\D/g, "").slice(-10);
    const duplicate = patients.find(
      (p) =>
        p.mobile.replace(/\D/g, "").slice(-10) === digits ||
        (email && p.email?.toLowerCase() === email.trim().toLowerCase())
    );
    if (duplicate && !dupWarning) {
      setDupWarning(
        `Possible duplicate found: ${duplicate.fullName} (${duplicate.patientCode}). Click Register Patient again to confirm creating a separate record.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const allergies = allergiesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: "indiranagar-main",
          fullName: fullName.trim(),
          age: Number(age) || undefined,
          gender,
          mobile: mobile.trim(),
          email: email.trim() || undefined,
          assignedDoctorId: CLINIC_DOCTOR.id,
          assignedDoctorName: CLINIC_DOCTOR.displayName,
          primaryConcern: concern.trim() || undefined,
          allergies,
          fitzpatrickType: fitzpatrick,
          communicationConsent: commConsent,
          marketingConsent: false,
        }),
      });
      const json = (await res.json()) as {
        patient?: { id: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.patient) {
        throw new Error(json.error?.message ?? "Could not save patient to Firestore.");
      }

      await refreshPatients();
      setSelectedPatientId(json.patient.id);
      setFullName("");
      setMobile("+91 ");
      setEmail("");
      setAllergiesText("");
      setDupWarning(null);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to register patient.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1F2421]">
            Central Patient Directory
          </h1>
          <p className="text-xs text-[#5E6661]">
            Live Firestore patient records shared across Skin Journey, Routine CRM, Prescriptions, Treatments &amp; Patient Portal
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshPatients()}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setDupWarning(null);
              setError(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
          >
            <Plus className="h-4 w-4" />
            Register Patient
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5E6661]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, PT-YYYY-XXXXXX code, email, or mobile..."
          className="h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-white pl-9 pr-3 text-sm focus:border-[#1F4D3A] focus:outline-none"
        />
      </div>

      {/* Patient Cards */}
      {loading && patients.length === 0 ? (
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-center text-xs text-[#5E6661]">
          Loading patients from Firebase...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[#1F2421]">No patients found in Firestore yet</p>
          <p className="text-xs text-[#5E6661]">
            Register a patient using the button above, or have a patient self-register at /register.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((p) => {
            const active = p.id === selectedPatientId;
            return (
              <div
                key={p.id}
                onClick={() => setSelectedPatientId(p.id)}
                className={`cursor-pointer rounded-[14px] border bg-white p-5 shadow-card transition-all ${
                  active
                    ? "border-[#1F4D3A] ring-1 ring-[#1F4D3A]"
                    : "border-[#E6E2D9] hover:border-[#A9C3B0]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-[#1F2421]">
                        {p.fullName}
                      </h2>
                      <span className="font-mono text-xs text-[#5E6661]">
                        {p.patientCode}
                      </span>
                      {p.allergies && p.allergies.length > 0 && (
                        <span className="rounded-full border border-[#E4BFBF] bg-[#F8EAEA] px-2 py-0.5 text-[11px] font-semibold text-[#9E3434]">
                          Allergy: {p.allergies.join(", ")}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#5E6661]">
                      {p.age ? `${p.age} yrs · ` : ""}
                      {p.gender} · {p.mobile}
                      {p.email ? ` · ${p.email}` : ""}
                    </p>
                    {isDoctor && (p.primaryConcern || p.fitzpatrickType) && (
                      <p className="mt-1 text-xs font-medium text-[#1F4D3A]">
                        {p.primaryConcern ? `Concern: ${p.primaryConcern}` : ""}
                        {p.primaryConcern && p.fitzpatrickType ? " · " : ""}
                        {p.fitzpatrickType ? `Fitzpatrick ${p.fitzpatrickType}` : ""}
                      </p>
                    )}
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      p.communicationConsent
                        ? "bg-[#E5F3EC] text-[#236247]"
                        : "bg-[#F8EAEA] text-[#9E3434]"
                    }`}
                  >
                    {p.communicationConsent ? "Outreach Consented" : "No Comms Consent"}
                  </span>
                </div>

                {/* Module links */}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#F3F1EC] pt-3">
                  {isDoctor && (
                    <>
                      <Link
                        href="/clinic/skin-journey"
                        onClick={() => setSelectedPatientId(p.id)}
                        className="inline-flex items-center gap-1 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1 text-xs font-medium text-[#1F4D3A] hover:bg-[#E3EEE8]"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Skin Journey
                      </Link>
                      <Link
                        href="/clinic/routine-crm"
                        onClick={() => setSelectedPatientId(p.id)}
                        className="inline-flex items-center gap-1 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1 text-xs font-medium text-[#1F4D3A] hover:bg-[#E3EEE8]"
                      >
                        <SunMoon className="h-3.5 w-3.5" />
                        Routine CRM
                      </Link>
                      <Link
                        href="/clinic/prescriptions"
                        onClick={() => setSelectedPatientId(p.id)}
                        className="inline-flex items-center gap-1 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1 text-xs font-medium text-[#1F4D3A] hover:bg-[#E3EEE8]"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Rx &amp; Treatments
                      </Link>
                    </>
                  )}
                  <Link
                    href="/clinic/messages"
                    onClick={() => setSelectedPatientId(p.id)}
                    className="inline-flex items-center gap-1 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1 text-xs font-medium text-[#1F2421] hover:bg-[#F3F1EC]"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Messages
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Register Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 p-4">
          <div className="w-full max-w-md rounded-[16px] border border-[#E6E2D9] bg-white p-6 shadow-elevated max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-3">
              <h2 className="text-base font-semibold">Register Clinic Patient</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[#5E6661] hover:bg-[#F3F1EC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleRegister} className="mt-4 space-y-3.5">
              {error && (
                <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] p-3 text-xs text-[#8F3737]">
                  {error}
                </div>
              )}
              {dupWarning && (
                <div className="flex items-start gap-2 rounded-[10px] border border-[#EED6A1] bg-[#FBF3E2] p-3 text-xs text-[#9A670E]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{dupWarning}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium">Age</label>
                  <input
                    type="number"
                    min={1}
                    max={110}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) =>
                      setGender(e.target.value as "Female" | "Male" | "Other")
                    }
                    className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-sm"
                  >
                    <option>Female</option>
                    <option>Male</option>
                    <option>Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium">Mobile (+91)</label>
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium">
                  Email (links to Patient Portal account)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium">Primary Concern</label>
                  <input
                    type="text"
                    value={concern}
                    onChange={(e) => setConcern(e.target.value)}
                    className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium">Fitzpatrick Type</label>
                  <select
                    value={fitzpatrick}
                    onChange={(e) =>
                      setFitzpatrick(e.target.value as typeof fitzpatrick)
                    }
                    className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-sm"
                  >
                    {(["I", "II", "III", "IV", "V", "VI"] as const).map((t) => (
                      <option key={t} value={t}>
                        Type {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium">
                  Known Allergies (comma-separated)
                </label>
                <input
                  type="text"
                  value={allergiesText}
                  onChange={(e) => setAllergiesText(e.target.value)}
                  placeholder="e.g. Sulfa, Benzoyl Peroxide"
                  className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#1F2421]">
                <input
                  type="checkbox"
                  checked={commConsent}
                  onChange={(e) => setCommConsent(e.target.checked)}
                />
                Patient consents to appointment &amp; routine reminders
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-[10px] border border-[#E6E2D9] px-4 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
                >
                  {submitting ? "Saving..." : "Register Patient"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
