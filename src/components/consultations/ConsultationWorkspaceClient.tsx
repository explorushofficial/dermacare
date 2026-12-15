"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Stethoscope,
  User,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type {
  AppointmentHistoryEntry,
  AppointmentRecord,
  AppointmentStatus,
} from "@/types/scheduling";

interface ConsultationDetail {
  appointment: AppointmentRecord;
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
    mobile: string;
    email?: string;
    allergies?: string[];
    medicalHistorySummary?: string;
  } | null;
  history: AppointmentHistoryEntry[];
}

export function ConsultationWorkspaceClient({
  appointmentId,
}: {
  appointmentId: string;
}) {
  const [data, setData] = useState<ConsultationDetail | null>(null);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/scheduling/appointments?appointmentId=${encodeURIComponent(appointmentId)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Unable to load consultation.");
      }
      setData(json.data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Consultation load error.");
    } finally {
      setLoading(false);
    }
  }, [appointmentId]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadDetail();
    }, 0);
    return () => clearTimeout(t);
  }, [loadDetail]);

  const handleTransition = async (nextStatus: AppointmentStatus) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/scheduling/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "transition",
          payload: {
            appointmentId,
            nextStatus,
            reason: notes.trim() || undefined,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not update status.");
      }
      setNotice(`Appointment status updated to ${nextStatus}.`);
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transition failed.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 text-xs text-[#5E6661]">
        Loading chairside consultation workspace...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <Link
          href="/doctor/appointments"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F4D3A] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Doctor Schedule
        </Link>
        <div className="rounded-[14px] border border-rose-200 bg-rose-50 p-5 text-xs text-rose-800">
          {error}
        </div>
      </div>
    );
  }

  const appt = data?.appointment;
  const patient = data?.patient;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3 text-xs">
            <Link
              href="/doctor/appointments"
              className="inline-flex items-center gap-1 font-semibold text-[#1F4D3A] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Doctor Calendar
            </Link>
            <span className="text-[#E6E2D9]">|</span>
            <Link href="/clinic/appointments" className="text-[#5E6661] hover:underline">
              Clinic Queue
            </Link>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold text-[#1F2421]">
            Consultation Workspace · {appt?.patientName}
          </h1>
          <p className="text-xs text-[#5E6661]">
            Ref {appt?.bookingReference} · {appt?.appointmentTypeName} ({appt?.durationMin}m) ·{" "}
            {appt?.localDate} at {appt?.localTimeLabel} · {appt?.branchName}
          </p>
        </div>

        {appt && (
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={appt.status} />
            {appt.status === "Checked In" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTransition("In Consultation")}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
              >
                <Stethoscope className="h-3.5 w-3.5" />
                Begin Consultation
              </button>
            )}
            {appt.status === "In Consultation" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleTransition("Completed")}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Complete Consultation
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-[12px] border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-[12px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Patient Context */}
        <section className="lg:col-span-4 rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
          <div className="flex items-center justify-between border-b border-[#F3F1EC] pb-3">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-[#1F4D3A]" />
              <h2 className="text-sm font-semibold text-[#1F2421]">Patient Context</h2>
            </div>
            {appt?.patientId && (
              <Link
                href="/clinic/patients"
                className="text-xs font-semibold text-[#1F4D3A] hover:underline"
              >
                Patient Directory &rarr;
              </Link>
            )}
          </div>

          <dl className="space-y-2 text-xs">
            <div>
              <dt className="text-[#5E6661]">Patient Name</dt>
              <dd className="font-semibold text-[#1F2421]">{patient?.fullName ?? appt?.patientName}</dd>
            </div>
            <div>
              <dt className="text-[#5E6661]">Patient Code</dt>
              <dd className="font-mono text-[#1F2421]">{patient?.patientCode ?? appt?.patientId}</dd>
            </div>
            <div>
              <dt className="text-[#5E6661]">Mobile</dt>
              <dd className="text-[#1F2421]">{patient?.mobile ?? appt?.patientMobile}</dd>
            </div>
            {patient?.allergies && patient.allergies.length > 0 && (
              <div className="rounded bg-rose-50 p-2 text-rose-800">
                <dt className="font-semibold">Recorded Allergies</dt>
                <dd>{patient.allergies.join(", ")}</dd>
              </div>
            )}
            {patient?.medicalHistorySummary && (
              <div>
                <dt className="text-[#5E6661]">History Summary</dt>
                <dd className="text-[#1F2421]">{patient.medicalHistorySummary}</dd>
              </div>
            )}
          </dl>
        </section>

        {/* Center: Chairside Notes & Completion */}
        <section className="lg:col-span-5 rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
          <h2 className="border-b border-[#F3F1EC] pb-3 text-sm font-semibold text-[#1F2421]">
            Consultation Summary &amp; Clinical Close-out
          </h2>

          {appt?.bookingNotes && (
            <div className="rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-3 text-xs">
              <p className="font-semibold text-[#1F2421]">Patient Intake / Booking Notes</p>
              <p className="mt-1 text-[#5E6661]">{appt.bookingNotes}</p>
            </div>
          )}

          <label className="block text-xs">
            <span className="font-medium text-[#5E6661]">
              Consultation Completion Note / Transition Remark
            </span>
            <textarea
              rows={5}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Document final clinical handover summary or transition remark before completing the consultation..."
              className="mt-1.5 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-3 text-xs"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/clinic/prescriptions"
              className="rounded-[9px] bg-[#1F4D3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E]"
            >
              Issue Rx / Package
            </Link>
            <Link
              href="/clinic/skin-journey"
              className="rounded-[9px] border border-[#E6E2D9] px-3 py-1.5 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
            >
              Skin Journey Photos
            </Link>
            <Link
              href="/clinic/routine-crm"
              className="rounded-[9px] border border-[#E6E2D9] px-3 py-1.5 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
            >
              AM/PM Routine
            </Link>
            <Link
              href="/clinic/messages"
              className="rounded-[9px] border border-[#E6E2D9] px-3 py-1.5 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
            >
              Message Patient
            </Link>
          </div>
        </section>

        {/* Right: Appointment Audit Trail */}
        <section className="lg:col-span-3 rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
          <div className="flex items-center gap-2 border-b border-[#F3F1EC] pb-3">
            <Calendar className="h-4 w-4 text-[#1F4D3A]" />
            <h2 className="text-sm font-semibold text-[#1F2421]">Status Timeline</h2>
          </div>
          <div className="space-y-2 text-xs">
            {data?.history.map((h) => (
              <div key={h.id} className="rounded-[9px] border border-[#F3F1EC] bg-[#FAF8F4] p-2.5">
                <p className="font-semibold text-[#1F2421]">
                  {h.previousStatus ?? "Created"} &rarr; {h.newStatus}
                </p>
                <p className="text-[11px] text-[#5E6661]">
                  {h.actorRole} · {h.at.slice(0, 16).replace("T", " ")}
                </p>
                {h.reason && <p className="mt-1 text-[11px] text-[#5E6661]">{h.reason}</p>}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
