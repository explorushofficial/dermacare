"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Camera, Plus, Search, SunMoon, X } from "lucide-react";
import { useClinicState } from "./ClinicStateProvider";

export function ClinicPatientsView() {
  const {
    session,
    patients,
    setSelectedPatientId,
    addDemoPatient,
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
  const [dupWarning, setDupWarning] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.patientCode.toLowerCase().includes(q) ||
        p.mobile.toLowerCase().includes(q)
    );
  }, [patients, query]);

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = mobile.replace(/\D/g, "").slice(-10);
    const duplicate = patients.find(
      (p) =>
        p.mobile.replace(/\D/g, "").slice(-10) === digits ||
        (email && p.email.toLowerCase() === email.toLowerCase())
    );
    if (duplicate && !dupWarning) {
      setDupWarning(
        `Possible duplicate found: ${duplicate.fullName} (${duplicate.patientCode}). Submit again to confirm new record.`
      );
      return;
    }

    const created = addDemoPatient({
      fullName: fullName.trim(),
      age: Number(age) || 28,
      gender,
      mobile: mobile.trim(),
      email: email.trim(),
      concern,
    });
    setSelectedPatientId(created.id);
    setFullName("");
    setMobile("+91 ");
    setEmail("");
    setDupWarning(null);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1F2421]">
            Central Patient Directory
          </h1>
          <p className="text-xs text-[#5E6661]">
            One patient record shared across Skin Journey, Routine CRM, and Drop-Off Radar (demo data)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 self-start rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
        >
          <Plus className="h-4 w-4" />
          Register Patient
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5E6661]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by patient name, ID, or mobile..."
          className="h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-white pl-9 pr-3 text-sm focus:border-[#1F4D3A] focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((pat) => (
          <div
            key={pat.id}
            className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[#1F2421]">
                    {pat.fullName}
                  </h2>
                  <p className="font-mono text-xs text-[#5E6661]">
                    {pat.patientCode} · {pat.age}y · {pat.gender}
                  </p>
                </div>

                {pat.allergies.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#E4BFBF] bg-[#F8EAEA] px-2.5 py-0.5 text-[11px] font-semibold text-[#8F3737]">
                    <AlertTriangle className="h-3 w-3" />
                    {isDoctor
                      ? `Allergy: ${pat.allergies.join(", ")}`
                      : "Allergy Flag on File"}
                  </span>
                )}
              </div>

              <p className="mt-2 text-xs text-[#5E6661]">
                {pat.mobile} · {pat.email || "No email"}
              </p>

              {isDoctor && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {pat.concerns.map((c) => (
                    <span
                      key={c}
                      className="rounded-full border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-0.5 text-[11px] font-medium text-[#1F2421]"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              )}

              {pat.activePlan && (
                <div className="mt-3 rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] px-3 py-2 text-xs">
                  <p className="font-semibold text-[#1F2421]">
                    {pat.activePlan.name}
                  </p>
                  <p className="text-[#5E6661]">
                    Sessions: {pat.activePlan.usedSessions} of{" "}
                    {pat.activePlan.totalSessions} completed
                  </p>
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                <span
                  className={`rounded-full px-2 py-0.5 font-medium ${
                    pat.consents.clinicalPhotography
                      ? "bg-[#E5F3EC] text-[#236247]"
                      : "bg-[#FBF3E2] text-[#9A670E]"
                  }`}
                >
                  Photography Consent:{" "}
                  {pat.consents.clinicalPhotography ? "✔" : "✖"}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-medium ${
                    pat.consents.shareWithPatientPortal
                      ? "bg-[#E5F3EC] text-[#236247]"
                      : "bg-[#F3F1EC] text-[#5E6661]"
                  }`}
                >
                  Portal Sharing:{" "}
                  {pat.consents.shareWithPatientPortal ? "✔" : "✖"}
                </span>
              </div>
            </div>

            {isDoctor && (
              <div className="flex flex-wrap gap-2 border-t border-[#F3F1EC] pt-3">
                <Link
                  href="/clinic/skin-journey"
                  onClick={() => setSelectedPatientId(pat.id)}
                  className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#E3EEE8]"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Skin Journey
                </Link>
                <Link
                  href="/clinic/routine-crm"
                  onClick={() => setSelectedPatientId(pat.id)}
                  className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#E3EEE8]"
                >
                  <SunMoon className="h-3.5 w-3.5" />
                  Routine CRM
                </Link>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Register modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2421]/45 px-4">
          <div className="w-full max-w-md rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-elevated">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Register Patient (Demo)</h2>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setDupWarning(null);
                }}
                className="rounded p-1 text-[#5E6661] hover:bg-[#F3F1EC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleRegister} className="mt-4 space-y-3">
              {dupWarning && (
                <div className="rounded-[10px] border border-[#EED6A1] bg-[#FBF3E2] px-3 py-2 text-xs text-[#9A670E]">
                  {dupWarning}
                </div>
              )}
              <input
                required
                placeholder="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  placeholder="Age"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="h-9 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
                />
                <select
                  value={gender}
                  onChange={(e) =>
                    setGender(e.target.value as "Female" | "Male" | "Other")
                  }
                  className="h-9 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2 text-sm"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <input
                required
                placeholder="Mobile (+91 ...)"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
              />
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
              />
              <input
                placeholder="Primary Skin/Hair Concern"
                value={concern}
                onChange={(e) => setConcern(e.target.value)}
                className="h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
              />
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
                  className="rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white"
                >
                  Save Patient
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
