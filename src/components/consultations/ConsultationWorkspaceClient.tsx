"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
  Stethoscope,
  Upload,
  User,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type {
  AppointmentHistoryEntry,
  AppointmentRecord,
  AppointmentStatus,
} from "@/types/scheduling";
import type { BodyAreaCategory, ClinicalPhoto, ConsentRecord } from "@/types/domain";

const AREA_VIEWS: Record<BodyAreaCategory, string[]> = {
  face: ["Front", "Left Profile", "Right Profile", "Left 45°", "Right 45°", "Close-Up"],
  body: ["Front", "Back", "Left Side", "Right Side", "Close-Up"],
  hair: ["Front Hairline", "Top", "Crown", "Back of Scalp", "Close-Up"],
};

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

  // Chairside photo upload & Patient Portal sharing state
  const [photos, setPhotos] = useState<Array<ClinicalPhoto & { signedUrl?: string }>>([]);
  const [hasPhotoConsent, setHasPhotoConsent] = useState<boolean>(false);
  const [showUpload, setShowUpload] = useState(false);
  const [bodyArea, setBodyArea] = useState<BodyAreaCategory>("face");
  const [anatomicalView, setAnatomicalView] = useState<string>("Front");
  const [photoDescription, setPhotoDescription] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [shareToPortal, setShareToPortal] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [consenting, setConsenting] = useState(false);
  const [togglingPhotoId, setTogglingPhotoId] = useState<string | null>(null);

  const loadJourneyForPatient = useCallback(async (patientId: string) => {
    try {
      const res = await fetch(
        `/api/skin-journey/patients/${encodeURIComponent(patientId)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const json = await res.json();
      setPhotos(json.photos ?? []);
      const consents = (json.consents ?? []) as ConsentRecord[];
      const active = consents.some(
        (c) =>
          c.purpose === "clinical_photography" &&
          c.status === "active" &&
          !c.revokedAt
      );
      setHasPhotoConsent(active);
    } catch {
      // non-fatal
    }
  }, []);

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
      const pid = json.data?.appointment?.patientId;
      if (pid) {
        void loadJourneyForPatient(pid);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Consultation load error.");
    } finally {
      setLoading(false);
    }
  }, [appointmentId, loadJourneyForPatient]);

  const handleRecordPhotoConsent = async () => {
    const pid = data?.appointment?.patientId;
    const pname = data?.patient?.fullName ?? data?.appointment?.patientName ?? "Patient";
    if (!pid) return;
    setConsenting(true);
    setError(null);
    try {
      const res = await fetch("/api/skin-journey/consents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: pid,
          purpose: "clinical_photography",
          signerName: pname,
          signerRelation: "self",
          evidenceType: "in_clinic_witness",
          evidenceData: "Witnessed chairside during consultation",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Could not record photography consent.");
      }
      setHasPhotoConsent(true);
      setNotice("Clinical photography consent recorded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Consent recording failed.");
    } finally {
      setConsenting(false);
    }
  };

  const handleUploadPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    const pid = data?.appointment?.patientId;
    if (!pid || !photoFile) return;
    setUploadingPhoto(true);
    setError(null);
    setNotice(null);
    try {
      const form = new FormData();
      form.append("file", photoFile);
      form.append("patientId", pid);
      form.append("consultationId", appointmentId);
      form.append("bodyArea", bodyArea);
      form.append("anatomicalView", anatomicalView);
      if (photoDescription.trim()) {
        form.append("description", photoDescription.trim());
      }
      const uploadRes = await fetch("/api/skin-journey/photos", {
        method: "POST",
        body: form,
      });
      const uploadJson = await uploadRes.json();
      if (!uploadRes.ok) {
        throw new Error(uploadJson?.error?.message || "Photo upload failed.");
      }
      const createdPhoto = uploadJson.photo as ClinicalPhoto;
      if (shareToPortal && createdPhoto?.id) {
        await fetch(`/api/skin-journey/photos/${createdPhoto.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "approve", approvalStatus: "approved" }),
        });
        await fetch(`/api/skin-journey/photos/${createdPhoto.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "share", sharedWithPatient: true }),
        });
      }
      setPhotoFile(null);
      setPhotoDescription("");
      setShowUpload(false);
      setNotice(
        shareToPortal
          ? "Photo uploaded and shared to the Patient Portal (/portal)."
          : "Photo uploaded privately to Skin Journey (Doctor Only)."
      );
      await loadJourneyForPatient(pid);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleTogglePortalShare = async (photo: ClinicalPhoto) => {
    const pid = data?.appointment?.patientId;
    if (!pid) return;
    setTogglingPhotoId(photo.id);
    setError(null);
    try {
      const nextShared = !photo.sharedWithPatient;
      if (nextShared && photo.approvalStatus !== "approved") {
        await fetch(`/api/skin-journey/photos/${photo.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "approve", approvalStatus: "approved" }),
        });
      }
      const res = await fetch(`/api/skin-journey/photos/${photo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "share", sharedWithPatient: nextShared }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to update sharing status.");
      }
      setNotice(
        nextShared
          ? "Photo is now visible on the Patient Portal (/portal)."
          : "Photo hidden from the Patient Portal (Doctor Only)."
      );
      await loadJourneyForPatient(pid);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update sharing.");
    } finally {
      setTogglingPhotoId(null);
    }
  };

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
            <button
              type="button"
              onClick={() => setShowUpload((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-[9px] bg-[#1F4D3A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E]"
            >
              <Upload className="h-3.5 w-3.5" />
              {showUpload ? "Close Photo Upload" : "Upload Photo"}
            </button>
            <Link
              href="/clinic/prescriptions"
              className="rounded-[9px] border border-[#E6E2D9] px-3 py-1.5 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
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

          {showUpload && (
            <form
              onSubmit={handleUploadPhoto}
              className="space-y-3 rounded-[12px] border border-[#A9C3B0] bg-[#FAF8F4] p-4"
            >
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1F2421]">
                  <Camera className="h-3.5 w-3.5 text-[#1F4D3A]" />
                  Upload Clinical Photo for {patient?.fullName ?? appt?.patientName}
                </p>
                {hasPhotoConsent ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E3EEE8] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F4D3A]">
                    <ShieldCheck className="h-3 w-3" />
                    Consent Active
                  </span>
                ) : null}
              </div>

              {!hasPhotoConsent ? (
                <div className="space-y-2 rounded-[10px] border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <p className="font-medium">
                    Clinical photography consent is required before uploading.
                  </p>
                  <button
                    type="button"
                    disabled={consenting}
                    onClick={() => void handleRecordPhotoConsent()}
                    className="rounded-[8px] bg-[#1F4D3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-50"
                  >
                    {consenting
                      ? "Recording Consent..."
                      : "Record In-Clinic Photography Consent"}
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="font-medium text-[#5E6661]">Body Area</span>
                      <select
                        value={bodyArea}
                        onChange={(e) => {
                          const area = e.target.value as BodyAreaCategory;
                          setBodyArea(area);
                          setAnatomicalView(AREA_VIEWS[area][0] ?? "Front");
                        }}
                        className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="face">Face</option>
                        <option value="body">Body</option>
                        <option value="hair">Hair</option>
                      </select>
                    </label>

                    <label className="block text-xs">
                      <span className="font-medium text-[#5E6661]">Anatomical View</span>
                      <select
                        value={anatomicalView}
                        onChange={(e) => setAnatomicalView(e.target.value)}
                        className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] bg-white px-2.5 py-1.5 text-xs"
                      >
                        {AREA_VIEWS[bodyArea].map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block text-xs">
                    <span className="font-medium text-[#5E6661]">
                      Image File (JPG / PNG / WebP)
                    </span>
                    <input
                      type="file"
                      required
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                      className="mt-1 block w-full text-xs text-[#5E6661] file:mr-3 file:rounded-[8px] file:border-0 file:bg-[#E3EEE8] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#1F4D3A]"
                    />
                  </label>

                  <label className="block text-xs">
                    <span className="font-medium text-[#5E6661]">
                      Clinical Caption / Notes
                    </span>
                    <input
                      type="text"
                      value={photoDescription}
                      onChange={(e) => setPhotoDescription(e.target.value)}
                      placeholder="e.g. Back acne follow-up progress"
                      className="mt-1 w-full rounded-[8px] border border-[#E6E2D9] bg-white px-3 py-1.5 text-xs"
                    />
                  </label>

                  <label className="flex items-center gap-2 text-xs font-medium text-[#1F2421]">
                    <input
                      type="checkbox"
                      checked={shareToPortal}
                      onChange={(e) => setShareToPortal(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-[#E6E2D9] text-[#1F4D3A]"
                    />
                    Approve &amp; show immediately on Patient Portal (/portal)
                  </label>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={uploadingPhoto || !photoFile}
                      className="inline-flex items-center gap-1.5 rounded-[9px] bg-[#1F4D3A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingPhoto ? "Uploading..." : "Save & Upload Photo"}
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {photos.length > 0 && (
            <div className="space-y-2 border-t border-[#F3F1EC] pt-3">
              <p className="text-xs font-semibold text-[#1F2421]">
                Patient Clinical Photos ({photos.length})
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {photos.slice(0, 4).map((photo) => (
                  <div
                    key={photo.id}
                    className="overflow-hidden rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4]"
                  >
                    {photo.signedUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={photo.signedUrl}
                        alt={photo.anatomicalView}
                        className="h-28 w-full object-cover"
                      />
                    )}
                    <div className="space-y-1.5 p-2.5 text-[11px]">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold capitalize text-[#1F2421]">
                          {photo.bodyArea} · {photo.anatomicalView}
                        </span>
                        <span
                          className={
                            photo.sharedWithPatient
                              ? "rounded-full bg-[#E3EEE8] px-2 py-0.5 font-semibold text-[#1F4D3A]"
                              : "rounded-full bg-white px-2 py-0.5 text-[#5E6661]"
                          }
                        >
                          {photo.sharedWithPatient ? "On /portal" : "Doctor Only"}
                        </span>
                      </div>
                      {photo.description && (
                        <p className="truncate text-[#5E6661]">{photo.description}</p>
                      )}
                      <button
                        type="button"
                        disabled={togglingPhotoId === photo.id}
                        onClick={() => void handleTogglePortalShare(photo)}
                        className="inline-flex w-full items-center justify-center gap-1 rounded-[7px] border border-[#E6E2D9] bg-white px-2 py-1 font-semibold text-[#1F2421] hover:bg-[#E3EEE8]/60 disabled:opacity-50"
                      >
                        {photo.sharedWithPatient ? (
                          <>
                            <EyeOff className="h-3 w-3" />
                            Hide from Portal
                          </>
                        ) : (
                          <>
                            <Eye className="h-3 w-3 text-[#1F4D3A]" />
                            Share to Patient Portal
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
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
