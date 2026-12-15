"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Calendar,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  BODY_REGIONS,
  DEFAULT_PHOTO_VIEWS,
  FACE_REGIONS,
  OBSERVATION_CONDITIONS,
  OBSERVATION_SEVERITIES,
} from "@/config/skin-journey";
import type {
  BodyAreaCategory,
  ClinicalObservation,
  ClinicalPhoto,
  ConsentRecord,
  ObservationCondition,
  ObservationSeverity,
  PhotoComparison,
} from "@/types/domain";
import { cn } from "@/utils/cn";
import { useClinicState } from "./ClinicStateProvider";

type JourneyTab = "photos" | "compare" | "facemap" | "timeline";
type PhotoWithUrl = ClinicalPhoto & { signedUrl: string };

interface SkinJourneyApiBundle {
  consents: ConsentRecord[];
  photos: PhotoWithUrl[];
  observations: ClinicalObservation[];
  comparisons: PhotoComparison[];
  timeline: Array<{
    id: string;
    kind: "consultation" | "photo" | "observation" | "comparison";
    occurredAt: string;
    title: string;
    subtitle: string;
  }>;
}

export function SkinJourneyWorkspace() {
  const { patients, selectedPatientId, setSelectedPatientId } = useClinicState();

  const [patientSearch, setPatientSearch] = useState("");
  const [activeTab, setActiveTab] = useState<JourneyTab>("photos");
  const [areaFilter, setAreaFilter] = useState<string>("all");

  const [bundle, setBundle] = useState<SkinJourneyApiBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Upload photo state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadBodyArea, setUploadBodyArea] = useState<BodyAreaCategory>("face");
  const [uploadView, setUploadView] = useState("front");
  const [uploadDate, setUploadDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [uploadDescription, setUploadDescription] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // Compare state
  const [compareLeftId, setCompareLeftId] = useState("");
  const [compareRightId, setCompareRightId] = useState("");
  const [sliderPct, setSliderPct] = useState(50);
  const [compareMode, setCompareMode] = useState<"slider" | "side-by-side">("slider");
  const [compareTitle, setCompareTitle] = useState("Treatment Progress Comparison");

  // FaceMap / BodyMap state
  const [mapType, setMapType] = useState<"face" | "body">("face");
  const [selectedRegionKey, setSelectedRegionKey] = useState<string>(FACE_REGIONS[0].key);
  const [obsCondition, setObsCondition] = useState<ObservationCondition>("Acne");
  const [obsSeverity, setObsSeverity] = useState<ObservationSeverity>("Mild");
  const [obsDescription, setObsDescription] = useState("");

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.patientCode.toLowerCase().includes(q) ||
        p.mobile.toLowerCase().includes(q)
    );
  }, [patientSearch, patients]);

  const patient =
    patients.find((p) => p.id === selectedPatientId) ?? patients[0] ?? null;

  const loadBundle = useCallback(async (pid: string) => {
    if (!pid) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/skin-journey/patients/${encodeURIComponent(pid)}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as SkinJourneyApiBundle & {
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Failed to load Skin Journey.");
      }
      setBundle(json);
      if (json.photos.length >= 2) {
        setCompareLeftId(json.photos[json.photos.length - 1].id);
        setCompareRightId(json.photos[0].id);
      } else {
        setCompareLeftId(json.photos[0]?.id ?? "");
        setCompareRightId(json.photos[0]?.id ?? "");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Skin Journey.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!patient?.id) return;
    const pid = patient.id;
    const t = setTimeout(() => {
      void loadBundle(pid);
    }, 0);
    return () => clearTimeout(t);
  }, [loadBundle, patient?.id]);

  const photos = useMemo(() => bundle?.photos ?? [], [bundle?.photos]);
  const observations = useMemo(
    () => bundle?.observations ?? [],
    [bundle?.observations]
  );
  const consents = useMemo(() => bundle?.consents ?? [], [bundle?.consents]);
  const comparisons = useMemo(
    () => bundle?.comparisons ?? [],
    [bundle?.comparisons]
  );

  const hasPhotoConsent = consents.some(
    (c) => c.purpose === "clinical_photography" && c.status === "active"
  );

  const visiblePhotos = useMemo(() => {
    if (areaFilter === "all") return photos;
    return photos.filter((p) => p.bodyArea === areaFilter);
  }, [areaFilter, photos]);

  const viewOptionsForArea = useMemo(
    () => DEFAULT_PHOTO_VIEWS.filter((v) => v.area === uploadBodyArea && v.active),
    [uploadBodyArea]
  );

  const regionDefs = mapType === "face" ? FACE_REGIONS : BODY_REGIONS;
  const activeRegion =
    regionDefs.find((r) => r.key === selectedRegionKey) ?? regionDefs[0];

  const handleRecordConsent = async (
    purpose: "clinical_photography" | "patient_communication" | "marketing_publication"
  ) => {
    if (!patient) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/skin-journey/consents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          purpose,
          signerName: patient.fullName,
          signerRelation: "self",
          evidenceType: "in_clinic_witness",
          evidenceData: `Verified in-clinic by staff for ${patient.fullName}`,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not record consent.");
      }
      setNotice(`Recorded ${purpose.replaceAll("_", " ")} consent in Firestore.`);
      await loadBundle(patient.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record consent.");
    } finally {
      setBusy(false);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient || !uploadFile) {
      setError("Select an image file (JPEG, PNG, or WebP) to upload.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", uploadFile);
      fd.append("patientId", patient.id);
      fd.append("bodyArea", uploadBodyArea);
      fd.append("anatomicalView", uploadView);
      fd.append("captureDate", uploadDate);
      if (uploadDescription.trim()) {
        fd.append("description", uploadDescription.trim());
      }

      const res = await fetch("/api/skin-journey/photos", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Photo upload failed.");
      }

      setUploadFile(null);
      setUploadDescription("");
      setUploadOpen(false);
      setNotice("Clinical photo uploaded to Firebase Storage.");
      await loadBundle(patient.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleApproveAndShare = async (
    photo: PhotoWithUrl,
    shareNext: boolean
  ) => {
    if (!patient) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (photo.approvalStatus !== "approved" && shareNext) {
        const approveRes = await fetch(
          `/api/skin-journey/photos/${encodeURIComponent(photo.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "approve",
              approvalStatus: "approved",
            }),
          }
        );
        if (!approveRes.ok) {
          const j = (await approveRes.json()) as { error?: { message?: string } };
          throw new Error(j.error?.message ?? "Could not approve photo.");
        }
      }

      const shareRes = await fetch(
        `/api/skin-journey/photos/${encodeURIComponent(photo.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "share",
            sharedWithPatient: shareNext,
          }),
        }
      );
      const json = (await shareRes.json()) as { error?: { message?: string } };
      if (!shareRes.ok) {
        throw new Error(json.error?.message ?? "Could not update sharing status.");
      }
      setNotice(
        shareNext
          ? "Photo approved and shared to Patient Skin Passport (/portal)."
          : "Photo removed from Patient Skin Passport."
      );
      await loadBundle(patient.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveComparison = async (shareWithPatient: boolean) => {
    if (!patient || !compareLeftId || !compareRightId || compareLeftId === compareRightId) {
      setError("Select two different photos to save a comparison.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const createRes = await fetch("/api/skin-journey/comparisons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          title: compareTitle.trim() || "Skin Progress Comparison",
          mode: compareMode === "slider" ? "slider" : "side_by_side",
          photoIds: [compareLeftId, compareRightId],
        }),
      });
      const createdJson = (await createRes.json()) as {
        comparison?: { id: string };
        error?: { message?: string };
      };
      if (!createRes.ok || !createdJson.comparison) {
        throw new Error(createdJson.error?.message ?? "Could not save comparison.");
      }

      if (shareWithPatient) {
        const shareRes = await fetch(
          `/api/skin-journey/comparisons/${encodeURIComponent(createdJson.comparison.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ approvedForPatient: true }),
          }
        );
        if (!shareRes.ok) {
          const j = (await shareRes.json()) as { error?: { message?: string } };
          throw new Error(j.error?.message ?? "Saved comparison, but sharing failed.");
        }
      }

      setNotice(
        shareWithPatient
          ? "Comparison saved & shared to Patient Skin Passport (/portal)."
          : "Comparison saved internally."
      );
      await loadBundle(patient.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save comparison.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient || !obsDescription.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/skin-journey/observations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          mapType,
          mapView: "front",
          regionKey: activeRegion.key,
          regionLabel: activeRegion.label,
          pinX: activeRegion.defaultX,
          pinY: activeRegion.defaultY,
          condition: obsCondition,
          severity: obsSeverity,
          description: obsDescription.trim(),
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not save observation.");
      }
      setObsDescription("");
      setNotice(`Saved observation for ${activeRegion.label}.`);
      await loadBundle(patient.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save observation.");
    } finally {
      setBusy(false);
    }
  };

  const leftPhoto = photos.find((p) => p.id === compareLeftId) ?? photos[photos.length - 1];
  const rightPhoto = photos.find((p) => p.id === compareRightId) ?? photos[0];

  if (!patient) {
    return (
      <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-center space-y-2">
        <p className="text-sm font-semibold text-[#1F2421]">No patients in Firestore yet</p>
        <p className="text-xs text-[#5E6661]">
          Register a patient in the Patients module first to record photography consents and upload photos.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1F2421]">
            Visual Skin Journey &amp; Proof Engine
          </h1>
          <p className="text-xs text-[#5E6661]">
            Private Firebase Storage photos, consent gates, face/body annotations &amp; portal-shared comparisons
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadBundle(patient.id)}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3 py-2 text-xs font-semibold text-[#1F2421]"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            Sync
          </button>
          <button
            type="button"
            onClick={() => {
              if (!hasPhotoConsent) {
                setError("Record active clinical photography consent before uploading photos.");
                return;
              }
              setUploadOpen((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Clinical Photo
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

      {/* Patient Selector & Consent Gate */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#5E6661]" />
            <input
              type="search"
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              placeholder="Filter patients..."
              className="h-8 w-full rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] pl-8 pr-2.5 text-xs focus:border-[#1F4D3A] focus:outline-none"
            />
          </div>
          <select
            aria-label="Select patient"
            value={patient.id}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-white px-2.5 text-sm font-medium text-[#1F2421]"
          >
            {filteredPatients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} ({p.patientCode})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-7 rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {hasPhotoConsent ? (
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#2E7D5B]" />
            ) : (
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B04A4A]" />
            )}
            <div>
              <p className="text-sm font-semibold text-[#1F2421]">
                {hasPhotoConsent
                  ? "Clinical Photography Consent Active"
                  : "Consent Gate Locked — Photography Consent Missing"}
              </p>
              <p className="text-xs text-[#5E6661]">
                Signed photos are stored privately in Firebase Storage. Only photos you explicitly mark Shared appear in /portal.
              </p>
            </div>
          </div>

          {!hasPhotoConsent && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRecordConsent("clinical_photography")}
              className="rounded-[9px] bg-[#1F4D3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
            >
              Record Photography Consent
            </button>
          )}
        </div>
      </div>

      {/* Upload Form */}
      {uploadOpen && (
        <form
          onSubmit={handleUploadSubmit}
          className="rounded-[14px] border border-[#A9C3B0] bg-white p-5 shadow-card space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              Upload Clinical Photo to Firebase Storage — {patient.fullName}
            </h2>
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="text-xs text-[#5E6661] hover:underline"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-medium">Body Area</label>
              <select
                value={uploadBodyArea}
                onChange={(e) => {
                  const area = e.target.value as BodyAreaCategory;
                  setUploadBodyArea(area);
                  const first = DEFAULT_PHOTO_VIEWS.find((v) => v.area === area);
                  if (first) setUploadView(first.key);
                }}
                className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-sm"
              >
                <option value="face">Face</option>
                <option value="body">Body</option>
                <option value="hair">Hair &amp; Scalp</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Anatomical View</label>
              <select
                value={uploadView}
                onChange={(e) => setUploadView(e.target.value)}
                className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-sm"
              >
                {viewOptionsForArea.map((v) => (
                  <option key={v.id} value={v.key}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Capture Date</label>
              <input
                type="date"
                value={uploadDate}
                onChange={(e) => setUploadDate(e.target.value)}
                className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Image File (JPG/PNG/WebP)</label>
              <input
                type="file"
                required
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full text-xs text-[#5E6661]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium">Clinical Caption / Notes</label>
            <input
              type="text"
              value={uploadDescription}
              onChange={(e) => setUploadDescription(e.target.value)}
              placeholder="e.g. Week 8 post-peel review under standardized lighting"
              className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="rounded-[9px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
            >
              {busy ? "Uploading..." : "Save to Private Firebase Storage"}
            </button>
          </div>
        </form>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E6E2D9] pb-2">
        {(
          [
            { key: "photos", label: `Photos (${photos.length})`, icon: Camera },
            { key: "compare", label: `Before / After (${comparisons.length})`, icon: ArrowLeftRight },
            { key: "facemap", label: `Face / Body Map (${observations.length})`, icon: MapPin },
            { key: "timeline", label: "Visit Timeline", icon: Calendar },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-xs font-semibold transition-colors",
                active
                  ? "bg-[#1F4D3A] text-white"
                  : "bg-white border border-[#E6E2D9] text-[#5E6661] hover:text-[#1F2421]"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PHOTOS */}
      {activeTab === "photos" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(["all", "face", "body", "hair"] as const).map((area) => (
              <button
                key={area}
                type="button"
                onClick={() => setAreaFilter(area)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium capitalize",
                  areaFilter === area
                    ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                    : "border-[#E6E2D9] bg-white text-[#5E6661]"
                )}
              >
                {area}
              </button>
            ))}
          </div>

          {visiblePhotos.length === 0 ? (
            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-center text-xs text-[#5E6661]">
              No clinical photos uploaded for this patient yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visiblePhotos.map((photo) => (
                <div
                  key={photo.id}
                  className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card space-y-3"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.signedUrl}
                      alt={`${photo.bodyArea} ${photo.anatomicalView}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#1F2421] capitalize">
                        {photo.bodyArea} · {photo.anatomicalView.replaceAll("_", " ")}
                      </p>
                      <p className="text-[11px] text-[#5E6661]">
                        {photo.captureDate.slice(0, 10)} · {photo.approvalStatus.replaceAll("_", " ")}
                      </p>
                      {photo.description && (
                        <p className="mt-1 text-xs text-[#5E6661]">{photo.description}</p>
                      )}
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                        photo.sharedWithPatient
                          ? "bg-[#E5F3EC] text-[#236247]"
                          : "bg-[#F3F1EC] text-[#5E6661]"
                      )}
                    >
                      {photo.sharedWithPatient ? "Shared to /portal" : "Doctor Only"}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void handleApproveAndShare(photo, !photo.sharedWithPatient)
                    }
                    className={cn(
                      "inline-flex w-full items-center justify-center gap-1.5 rounded-[9px] border px-3 py-1.5 text-xs font-semibold transition-colors",
                      photo.sharedWithPatient
                        ? "border-[#E4BFBF] bg-[#F8EAEA] text-[#8F3737]"
                        : "border-[#A9C3B0] bg-[#E3EEE8] text-[#1F4D3A]"
                    )}
                  >
                    {photo.sharedWithPatient ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Unshare from Portal
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Approve &amp; Share to Patient Portal
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BEFORE / AFTER COMPARE */}
      {activeTab === "compare" && (
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-5">
          {photos.length < 2 ? (
            <p className="text-xs text-[#5E6661]">
              Upload at least 2 clinical photos for this patient to build a before/after comparison.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 flex-1">
                  <div>
                    <label className="block text-xs font-medium text-[#5E6661]">
                      Comparison Title
                    </label>
                    <input
                      type="text"
                      value={compareTitle}
                      onChange={(e) => setCompareTitle(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5E6661]">
                      Before Photo
                    </label>
                    <select
                      value={leftPhoto?.id ?? ""}
                      onChange={(e) => setCompareLeftId(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-xs"
                    >
                      {photos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.captureDate.slice(0, 10)} · {p.bodyArea} ({p.anatomicalView})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5E6661]">
                      After Photo
                    </label>
                    <select
                      value={rightPhoto?.id ?? ""}
                      onChange={(e) => setCompareRightId(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-xs"
                    >
                      {photos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.captureDate.slice(0, 10)} · {p.bodyArea} ({p.anatomicalView})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCompareMode("slider")}
                    className={cn(
                      "rounded-[8px] border px-3 py-1.5 text-xs font-semibold",
                      compareMode === "slider"
                        ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                        : "border-[#E6E2D9]"
                    )}
                  >
                    Slider
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareMode("side-by-side")}
                    className={cn(
                      "rounded-[8px] border px-3 py-1.5 text-xs font-semibold",
                      compareMode === "side-by-side"
                        ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                        : "border-[#E6E2D9]"
                    )}
                  >
                    Side-by-Side
                  </button>
                </div>
              </div>

              {leftPhoto && rightPhoto && (
                compareMode === "slider" ? (
                  <div className="space-y-3">
                    <div className="relative mx-auto aspect-[4/3] max-w-2xl overflow-hidden rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={rightPhoto.signedUrl}
                        alt="After"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                      <div
                        className="absolute inset-y-0 left-0 overflow-hidden"
                        style={{ width: `${sliderPct}%` }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={leftPhoto.signedUrl}
                          alt="Before"
                          className="h-full w-full max-w-none object-cover"
                        />
                      </div>
                      <div
                        className="absolute inset-y-0 w-0.5 bg-white shadow"
                        style={{ left: `${sliderPct}%` }}
                      />
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={90}
                      value={sliderPct}
                      onChange={(e) => setSliderPct(Number(e.target.value))}
                      className="mx-auto block w-full max-w-2xl accent-[#1F4D3A]"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold">Before ({leftPhoto.captureDate.slice(0, 10)})</p>
                      <div className="aspect-[4/3] overflow-hidden rounded-[10px] border border-[#E6E2D9]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={leftPhoto.signedUrl} alt="Before" className="h-full w-full object-cover" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold">After ({rightPhoto.captureDate.slice(0, 10)})</p>
                      <div className="aspect-[4/3] overflow-hidden rounded-[10px] border border-[#E6E2D9]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={rightPhoto.signedUrl} alt="After" className="h-full w-full object-cover" />
                      </div>
                    </div>
                  </div>
                )
              )}

              <div className="flex flex-wrap justify-end gap-2 border-t border-[#F3F1EC] pt-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveComparison(false)}
                  className="rounded-[9px] border border-[#E6E2D9] px-4 py-2 text-xs font-semibold text-[#1F2421]"
                >
                  Save Internal Comparison
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveComparison(true)}
                  className="rounded-[9px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
                >
                  Save &amp; Share to Patient Portal
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: FACE / BODY MAP */}
      {activeTab === "facemap" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Interactive Region Pinning</h2>
              <div className="flex gap-1.5">
                {(["face", "body"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setMapType(t);
                      setSelectedRegionKey((t === "face" ? FACE_REGIONS : BODY_REGIONS)[0].key);
                    }}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-semibold capitalize",
                      mapType === t ? "bg-[#1F4D3A] text-white" : "bg-[#FAF8F4] text-[#5E6661]"
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <svg
              viewBox="0 0 100 100"
              className="mx-auto w-full max-w-[260px] rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4]"
            >
              {mapType === "face" ? (
                <ellipse cx="50" cy="50" rx="28" ry="38" fill="#FFFDF9" stroke="#C5B9A5" strokeWidth="1.5" />
              ) : (
                <path d="M35 18 L65 18 L72 45 L62 48 L60 88 L40 88 L38 48 L28 45 Z" fill="#FFFDF9" stroke="#C5B9A5" strokeWidth="1.5" />
              )}
              {regionDefs.map((r) => {
                const selected = r.key === activeRegion.key;
                const hasObs = observations.some((o) => o.regionKey === r.key);
                return (
                  <g
                    key={r.key}
                    onClick={() => setSelectedRegionKey(r.key)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={r.defaultX}
                      cy={r.defaultY}
                      r={selected ? 4 : 3}
                      fill={selected ? "#1F4D3A" : hasObs ? "#D97706" : "#A9C3B0"}
                      stroke="#FFFFFF"
                      strokeWidth="1"
                    />
                  </g>
                );
              })}
            </svg>
            <p className="text-center text-xs font-medium text-[#1F4D3A]">
              Selected Region: {activeRegion.label}
            </p>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <form
              onSubmit={handleAddObservation}
              className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3.5"
            >
              <h2 className="text-sm font-semibold">
                Add Clinical Observation ({activeRegion.label})
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium">Condition</label>
                  <select
                    value={obsCondition}
                    onChange={(e) => setObsCondition(e.target.value as ObservationCondition)}
                    className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-sm"
                  >
                    {OBSERVATION_CONDITIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium">Severity</label>
                  <select
                    value={obsSeverity}
                    onChange={(e) => setObsSeverity(e.target.value as ObservationSeverity)}
                    className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-sm"
                  >
                    {OBSERVATION_SEVERITIES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium">Clinical Observation Note</label>
                <textarea
                  rows={2}
                  required
                  value={obsDescription}
                  onChange={(e) => setObsDescription(e.target.value)}
                  placeholder="Describe lesion morphology, distribution, erythema..."
                  className="mt-1 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] p-2.5 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-[9px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
              >
                Save Observation to Firestore
              </button>
            </form>

            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-2.5">
              <h3 className="text-sm font-semibold">Saved Observations</h3>
              {observations.length === 0 ? (
                <p className="text-xs text-[#5E6661]">No observations recorded yet.</p>
              ) : (
                observations.map((o) => (
                  <div
                    key={o.id}
                    className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 text-xs"
                  >
                    <p className="font-semibold text-[#1F2421]">
                      {o.regionLabel} · {o.condition} ({o.severity})
                    </p>
                    <p className="mt-0.5 text-[#5E6661]">{o.description}</p>
                    <p className="mt-1 text-[11px] text-[#5E6661]">
                      {o.observedAt.slice(0, 10)} · {o.doctorName}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: TIMELINE */}
      {activeTab === "timeline" && (
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
          <h2 className="text-sm font-semibold">Unified Skin Journey Timeline</h2>
          {(bundle?.timeline ?? []).length === 0 ? (
            <p className="text-xs text-[#5E6661]">No timeline events recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {(bundle?.timeline ?? []).map((item) => (
                <div
                  key={item.id}
                  className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1F2421]">{item.title}</span>
                    <span className="font-mono text-[11px] text-[#5E6661]">
                      {item.occurredAt.slice(0, 10)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#5E6661]">{item.subtitle}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
