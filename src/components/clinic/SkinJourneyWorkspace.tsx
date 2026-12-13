"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { ClinicalPhotoPlaceholder } from "./ClinicalPhotoPlaceholder";
import { useClinicState } from "./ClinicStateProvider";

type JourneyTab = "timeline" | "photos" | "compare" | "facemap";

const FACE_REGIONS: { key: string; label: string; x: number; y: number }[] = [
  { key: "forehead", label: "Forehead", x: 120, y: 52 },
  { key: "cheek-left", label: "Left Cheek", x: 88, y: 95 },
  { key: "nose", label: "Nose", x: 120, y: 92 },
  { key: "cheek-right", label: "Right Cheek", x: 152, y: 95 },
  { key: "chin", label: "Chin", x: 120, y: 128 },
  { key: "jawline", label: "Jawline", x: 96, y: 120 },
  { key: "scalp-crown", label: "Scalp Crown", x: 120, y: 26 },
];

const BODY_REGIONS: { key: string; label: string; x: number; y: number }[] = [
  { key: "upper-chest", label: "Upper Chest", x: 120, y: 56 },
  { key: "abdomen", label: "Abdomen", x: 120, y: 88 },
  { key: "arm-left", label: "Left Arm", x: 76, y: 76 },
  { key: "arm-right", label: "Right Arm", x: 164, y: 76 },
  { key: "leg-left", label: "Left Leg", x: 103, y: 132 },
  { key: "leg-right", label: "Right Leg", x: 137, y: 132 },
];

export function SkinJourneyWorkspace() {
  const {
    patients,
    selectedPatientId,
    setSelectedPatientId,
    photos,
    observations,
    routines,
    recordConsent,
    addClinicalPhoto,
    togglePhotoShared,
    addObservation,
  } = useClinicState();

  const [patientSearch, setPatientSearch] = useState("");
  const [activeTab, setActiveTab] = useState<JourneyTab>("photos");
  const [viewFilter, setViewFilter] = useState<string>("all");

  // Upload state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadView, setUploadView] = useState<"front" | "left" | "right" | "closeup">("front");
  const [uploadStage, setUploadStage] = useState("Week 10 Review");
  const [uploadDate, setUploadDate] = useState("2026-12-13");
  const [uploadNote, setUploadNote] = useState("");
  const [uploadFileName, setUploadFileName] = useState<string | null>(null);

  // Compare state
  const [compareLeftId, setCompareLeftId] = useState<string>("");
  const [compareRightId, setCompareRightId] = useState<string>("");
  const [sliderPct, setSliderPct] = useState<number>(52);
  const [compareMode, setCompareMode] = useState<"slider" | "side-by-side">("slider");

  // FaceMap / BodyMap state
  const [mapType, setMapType] = useState<"face" | "body">("face");
  const [selectedRegion, setSelectedRegion] = useState(FACE_REGIONS[1]);
  const [obsCondition, setObsCondition] = useState("Inflammatory Acne");
  const [obsSeverity, setObsSeverity] = useState<"mild" | "moderate" | "severe">("mild");
  const [obsClinicalNote, setObsClinicalNote] = useState("");
  const [obsPatientNote, setObsPatientNote] = useState("");
  const [obsShared, setObsShared] = useState(false);

  const [shareConfirmPhotoId, setShareConfirmPhotoId] = useState<string | null>(null);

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
    patients.find((p) => p.id === selectedPatientId) ?? patients[0];

  const patientPhotos = useMemo(
    () => photos.filter((ph) => ph.patientId === patient.id),
    [patient.id, photos]
  );

  const filteredPhotos = useMemo(() => {
    if (viewFilter === "all") return patientPhotos;
    if (viewFilter === "shared") return patientPhotos.filter((p) => p.sharedWithPatient);
    return patientPhotos.filter((p) => p.viewType === viewFilter);
  }, [patientPhotos, viewFilter]);

  const patientObservations = useMemo(
    () => observations.filter((o) => o.patientId === patient.id),
    [observations, patient.id]
  );

  const leftPhoto =
    patientPhotos.find((p) => p.id === compareLeftId) ?? patientPhotos[0];
  const rightPhoto =
    patientPhotos.find((p) => p.id === compareRightId) ??
    patientPhotos[patientPhotos.length - 1] ??
    patientPhotos[0];

  const handleSaveUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient.consents.clinicalPhotography) return;
    addClinicalPhoto({
      patientId: patient.id,
      viewType: uploadView,
      stageLabel: uploadStage,
      capturedAt: uploadDate,
      daysSinceBaseline: 60,
      regionKey: uploadView === "front" ? "face-full" : `cheek-${uploadView}`,
      consentId: "con_recorded",
      progressNote: uploadNote || "Uploaded clinical view (demo).",
      visualTone: "improved",
      lesionIntensity: "mild",
    });
    setUploadNote("");
    setUploadFileName(null);
    setUploadOpen(false);
  };

  const handleSaveObservation = (e: React.FormEvent) => {
    e.preventDefault();
    addObservation({
      patientId: patient.id,
      mapType,
      regionKey: selectedRegion.key,
      regionLabel: selectedRegion.label,
      condition: obsCondition,
      severity: obsSeverity,
      clinicalNote: obsClinicalNote || "Logged during clinical map evaluation.",
      patientNote: obsPatientNote,
      sharedWithPatient: obsShared,
      status: "final",
    });
    setObsClinicalNote("");
    setObsPatientNote("");
  };

  const regions = mapType === "face" ? FACE_REGIONS : BODY_REGIONS;

  const timelineEvents = useMemo(() => {
    const ev: { id: string; date: string; title: string; detail: string }[] = [
      {
        id: "tl_reg",
        date: patient.registeredAt,
        title: "Patient Registered",
        detail: `${patient.patientCode} · Assigned to Dr. Meera Patil`,
      },
    ];
    if (patient.activePlan) {
      ev.push({
        id: "tl_plan",
        date: patient.activePlan.lastCompletedLabel,
        title: `Active Treatment Plan: ${patient.activePlan.name}`,
        detail: `${patient.activePlan.usedSessions} of ${patient.activePlan.totalSessions} sessions completed`,
      });
    }
    for (const ph of patientPhotos) {
      ev.push({
        id: `tl_${ph.id}`,
        date: ph.capturedAt,
        title: `Photo (${ph.viewType}) · ${ph.stageLabel}`,
        detail: ph.sharedWithPatient
          ? "Approved & visible in Patient Portal"
          : "Clinic-only (not shared)",
      });
    }
    for (const obs of patientObservations) {
      ev.push({
        id: `tl_${obs.id}`,
        date: obs.recordedAt,
        title: `Map Observation: ${obs.regionLabel} — ${obs.condition}`,
        detail: `Severity: ${obs.severity} · ${obs.clinicalNote}`,
      });
    }
    const publishedCount = routines.filter(
      (r) => r.patientId === patient.id && r.status === "published"
    ).length;
    if (publishedCount > 0) {
      ev.push({
        id: "tl_routine",
        date: "Active",
        title: "AM/PM Skincare Routine Published",
        detail: `${publishedCount} active period regimens linked to central record`,
      });
    }
    return ev;
  }, [patient, patientObservations, patientPhotos, routines]);

  return (
    <div className="space-y-6">
      {/* Header + Patient selector */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#1F2421]">
            Visual Skin Journey &amp; Proof Engine
          </h1>
          <p className="text-xs text-[#5E6661]">
            Document clinical photography, map observations, compare progress, and approve patient-visible photos
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5E6661]" />
            <input
              type="search"
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              placeholder="Search patient..."
              className="h-9 w-48 rounded-[10px] border border-[#E6E2D9] bg-white pl-9 pr-3 text-xs focus:border-[#1F4D3A] focus:outline-none"
            />
          </div>

          <select
            value={patient.id}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            aria-label="Select patient for Skin Journey"
            className="h-9 rounded-[10px] border border-[#E6E2D9] bg-white px-3 text-xs font-semibold text-[#1F2421] focus:border-[#1F4D3A] focus:outline-none"
          >
            {filteredPatients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} ({p.patientCode})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Patient clinical header strip */}
      <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-[#1F2421]">
              {patient.fullName}
            </h2>
            <span className="font-mono text-xs text-[#5E6661]">
              {patient.patientCode} · {patient.age}y · {patient.gender}
            </span>
            {patient.allergies.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#E4BFBF] bg-[#F8EAEA] px-2.5 py-0.5 text-[11px] font-semibold text-[#8F3737]">
                <AlertTriangle className="h-3 w-3" />
                Allergy: {patient.allergies.join(", ")}
              </span>
            )}
          </div>
          {patient.activePlan && (
            <p className="text-xs text-[#5E6661]">
              Active Plan:{" "}
              <strong className="text-[#1F2421]">{patient.activePlan.name}</strong>{" "}
              ({patient.activePlan.usedSessions}/{patient.activePlan.totalSessions} sessions)
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => recordConsent(patient.id, "clinicalPhotography")}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium ${
              patient.consents.clinicalPhotography
                ? "border-[#BBE0CD] bg-[#E5F3EC] text-[#236247]"
                : "border-[#EED6A1] bg-[#FBF3E2] text-[#9A670E]"
            }`}
          >
            {patient.consents.clinicalPhotography ? (
              <ShieldCheck className="h-3.5 w-3.5" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5" />
            )}
            Photography Consent: {patient.consents.clinicalPhotography ? "✔" : "Record"}
          </button>

          <button
            type="button"
            onClick={() => recordConsent(patient.id, "shareWithPatientPortal")}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium ${
              patient.consents.shareWithPatientPortal
                ? "border-[#BBE0CD] bg-[#E5F3EC] text-[#236247]"
                : "border-[#E6E2D9] bg-[#F3F1EC] text-[#5E6661]"
            }`}
          >
            Portal Sharing Consent:{" "}
            {patient.consents.shareWithPatientPortal ? "✔" : "Enable"}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E2D9] pb-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "photos", label: `Photos (${patientPhotos.length})` },
              { key: "compare", label: "Before & After Compare" },
              { key: "facemap", label: `FaceMap / BodyMap (${patientObservations.length})` },
              { key: "timeline", label: "Progress Timeline" },
            ] as { key: JourneyTab; label: string }[]
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={cn(
                "rounded-[10px] px-4 py-2 text-xs font-semibold transition-colors",
                activeTab === t.key
                  ? "bg-[#1F4D3A] text-white"
                  : "bg-white text-[#5E6661] border border-[#E6E2D9] hover:text-[#1F2421]"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
        >
          <Upload className="h-3.5 w-3.5" />
          Upload Clinical Photo
        </button>
      </div>

      {/* Upload Photo Drawer/Panel with ConsentGate */}
      <AnimatePresence>
        {uploadOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="rounded-[14px] border border-[#A9C3B0] bg-white p-5 shadow-elevated"
          >
            {!patient.consents.clinicalPhotography ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#C98A1B]" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#1F2421]">
                      ConsentGate: Clinical Photography Consent Required
                    </h3>
                    <p className="mt-0.5 text-xs text-[#5E6661]">
                      Photo uploads are blocked until valid{" "}
                      <code className="font-mono">clinicalPhotography</code>{" "}
                      consent is recorded on {patient.fullName}&apos;s central profile.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => recordConsent(patient.id, "clinicalPhotography")}
                  className="shrink-0 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
                >
                  Record Photography Consent (v2.1-DPDP)
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveUpload} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#1F2421]">
                    Upload Guided Dermatology View (Private Clinic Storage)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setUploadOpen(false)}
                    className="text-xs text-[#5E6661] hover:text-[#1F2421]"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                  <div>
                    <label className="block text-xs font-medium text-[#1F2421]">
                      Guided View
                    </label>
                    <select
                      value={uploadView}
                      onChange={(e) =>
                        setUploadView(
                          e.target.value as "front" | "left" | "right" | "closeup"
                        )
                      }
                      className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-xs"
                    >
                      <option value="front">Front (Full Face)</option>
                      <option value="left">Left Profile (45°)</option>
                      <option value="right">Right Profile (45°)</option>
                      <option value="closeup">Close-up Lesion / Scalp</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1F2421]">
                      Treatment Stage Label
                    </label>
                    <input
                      type="text"
                      value={uploadStage}
                      onChange={(e) => setUploadStage(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1F2421]">
                      Capture Date
                    </label>
                    <input
                      type="date"
                      value={uploadDate}
                      onChange={(e) => setUploadDate(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1F2421]">
                      Select Image (EXIF stripped)
                    </label>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        setUploadFileName(e.target.files?.[0]?.name ?? null)
                      }
                      className="mt-1 block w-full text-xs text-[#5E6661] file:mr-2 file:rounded-[8px] file:border file:border-[#E6E2D9] file:bg-[#FAF8F4] file:px-2.5 file:py-1 file:text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <input
                    type="text"
                    value={uploadNote}
                    onChange={(e) => setUploadNote(e.target.value)}
                    placeholder="Doctor progress note (only shown to patient if explicitly approved)..."
                    className="h-9 flex-1 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
                  >
                    Save Private Photo {uploadFileName ? `(${uploadFileName})` : ""}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {activeTab === "photos" && (
          <motion.div
            key="tab-photos"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              {["all", "front", "left", "right", "closeup", "shared"].map((vf) => (
                <button
                  key={vf}
                  type="button"
                  onClick={() => setViewFilter(vf)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium capitalize",
                    viewFilter === vf
                      ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                      : "border-[#E6E2D9] bg-white text-[#5E6661]"
                  )}
                >
                  {vf === "shared" ? "Patient-Approved" : vf}
                </button>
              ))}
            </div>

            {filteredPhotos.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[#E6E2D9] bg-white p-10 text-center text-sm text-[#5E6661]">
                No photos match this filter for {patient.fullName}.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredPhotos.map((ph) => (
                  <div
                    key={ph.id}
                    className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card space-y-3"
                  >
                    <ClinicalPhotoPlaceholder
                      viewType={ph.viewType}
                      visualTone={ph.visualTone}
                      lesionIntensity={ph.lesionIntensity}
                      stageLabel={ph.stageLabel}
                    />

                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#1F2421]">
                          {ph.stageLabel}
                        </p>
                        <p className="text-xs text-[#5E6661]">
                          {ph.capturedAt} · Day {ph.daysSinceBaseline} · {ph.viewType} view
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          ph.sharedWithPatient
                            ? "bg-[#E5F3EC] text-[#236247]"
                            : "bg-[#F3F1EC] text-[#5E6661]"
                        }`}
                      >
                        {ph.sharedWithPatient ? (
                          <>
                            <Eye className="h-3 w-3" />
                            Patient Approved
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3" />
                            Clinic Only
                          </>
                        )}
                      </span>
                    </div>

                    <p className="text-xs text-[#5E6661]">{ph.progressNote}</p>

                    <div className="flex items-center justify-between border-t border-[#F3F1EC] pt-2.5">
                      <span className="text-[11px] text-[#5E6661]">
                        {ph.sharedWithPatient
                          ? `Approved by ${ph.sharedBy ?? "Dr. Meera Patil"}`
                          : "Hidden from Patient Portal"}
                      </span>

                      {shareConfirmPhotoId === ph.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              togglePhotoShared(ph.id, !ph.sharedWithPatient);
                              setShareConfirmPhotoId(null);
                            }}
                            className="rounded bg-[#1F4D3A] px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setShareConfirmPhotoId(null)}
                            className="rounded border border-[#E6E2D9] px-2 py-1 text-[11px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              !ph.sharedWithPatient &&
                              !patient.consents.shareWithPatientPortal
                            ) {
                              recordConsent(patient.id, "shareWithPatientPortal");
                            }
                            setShareConfirmPhotoId(ph.id);
                          }}
                          className="rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 py-1 text-xs font-semibold text-[#1F4D3A] hover:bg-[#E3EEE8]"
                        >
                          {ph.sharedWithPatient
                            ? "Revoke Patient Access"
                            : "Approve for Patient"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {activeTab === "compare" && (
          <motion.div
            key="tab-compare"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#1F2421]">
                  Before &amp; After Progress Comparison
                </h3>
                <p className="text-xs text-[#5E6661]">
                  Drag slider or use arrow keys to inspect skin progress across visits
                </p>
              </div>

              <div className="inline-flex rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-0.5">
                <button
                  type="button"
                  onClick={() => setCompareMode("slider")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[8px] px-3 py-1.5 text-xs font-semibold",
                    compareMode === "slider"
                      ? "bg-white text-[#1F4D3A] shadow-sm"
                      : "text-[#5E6661]"
                  )}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Slider
                </button>
                <button
                  type="button"
                  onClick={() => setCompareMode("side-by-side")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[8px] px-3 py-1.5 text-xs font-semibold",
                    compareMode === "side-by-side"
                      ? "bg-white text-[#1F4D3A] shadow-sm"
                      : "text-[#5E6661]"
                  )}
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Side-by-Side
                </button>
              </div>
            </div>

            {patientPhotos.length < 2 ? (
              <p className="text-sm text-[#5E6661]">
                Upload at least two clinical photographs for {patient.fullName} to compare visits.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#5E6661]">
                      Before (Baseline)
                    </label>
                    <select
                      value={leftPhoto?.id ?? ""}
                      onChange={(e) => setCompareLeftId(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs font-medium"
                    >
                      {patientPhotos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.stageLabel} ({p.capturedAt} · {p.viewType})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5E6661]">
                      After (Follow-up)
                    </label>
                    <select
                      value={rightPhoto?.id ?? ""}
                      onChange={(e) => setCompareRightId(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs font-medium"
                    >
                      {patientPhotos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.stageLabel} ({p.capturedAt} · {p.viewType})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {leftPhoto && rightPhoto && leftPhoto.viewType !== rightPhoto.viewType && (
                  <div className="rounded-[10px] border border-[#EED6A1] bg-[#FBF3E2] px-3 py-2 text-xs text-[#9A670E]">
                    View-type notice: comparing a {leftPhoto.viewType} photo with a{" "}
                    {rightPhoto.viewType} photo. Matching angles recommended.
                  </div>
                )}

                {compareMode === "slider" && leftPhoto && rightPhoto ? (
                  <div className="space-y-3">
                    <div className="relative h-72 sm:h-80 w-full overflow-hidden rounded-[14px] border border-[#E6E2D9]">
                      <div className="absolute inset-0">
                        <ClinicalPhotoPlaceholder
                          viewType={rightPhoto.viewType}
                          visualTone={rightPhoto.visualTone}
                          lesionIntensity={rightPhoto.lesionIntensity}
                          stageLabel={`After · ${rightPhoto.stageLabel}`}
                          className="h-full w-full"
                        />
                      </div>
                      <div
                        className="absolute inset-y-0 left-0 overflow-hidden"
                        style={{ width: `${sliderPct}%` }}
                      >
                        <div className="h-full w-full min-w-[600px]">
                          <ClinicalPhotoPlaceholder
                            viewType={leftPhoto.viewType}
                            visualTone={leftPhoto.visualTone}
                            lesionIntensity={leftPhoto.lesionIntensity}
                            stageLabel={`Before · ${leftPhoto.stageLabel}`}
                            className="h-full w-full"
                          />
                        </div>
                      </div>
                      <div
                        className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#1F4D3A] shadow"
                        style={{ left: `${sliderPct}%` }}
                      >
                        <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#1F4D3A] text-white shadow">
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs font-medium text-[#5E6661]">
                        Before ({leftPhoto.capturedAt})
                      </span>
                      <input
                        type="range"
                        min={5}
                        max={95}
                        value={sliderPct}
                        aria-label="Before and after comparison slider"
                        onChange={(e) => setSliderPct(Number(e.target.value))}
                        className="flex-1 accent-[#1F4D3A]"
                      />
                      <span className="text-xs font-medium text-[#5E6661]">
                        After ({rightPhoto.capturedAt})
                      </span>
                    </div>
                  </div>
                ) : (
                  leftPhoto &&
                  rightPhoto && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <ClinicalPhotoPlaceholder
                          viewType={leftPhoto.viewType}
                          visualTone={leftPhoto.visualTone}
                          lesionIntensity={leftPhoto.lesionIntensity}
                          stageLabel={leftPhoto.stageLabel}
                          className="h-60 w-full"
                        />
                        <p className="text-xs font-semibold">
                          Before: {leftPhoto.stageLabel} ({leftPhoto.capturedAt})
                        </p>
                      </div>
                      <div className="space-y-2">
                        <ClinicalPhotoPlaceholder
                          viewType={rightPhoto.viewType}
                          visualTone={rightPhoto.visualTone}
                          lesionIntensity={rightPhoto.lesionIntensity}
                          stageLabel={rightPhoto.stageLabel}
                          className="h-60 w-full"
                        />
                        <p className="text-xs font-semibold">
                          After: {rightPhoto.stageLabel} ({rightPhoto.capturedAt})
                        </p>
                      </div>
                    </div>
                  )
                )}

                {leftPhoto && rightPhoto && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3F1EC] pt-4">
                    <p className="text-xs text-[#5E6661]">
                      Portal approval marks both selected photos visible to{" "}
                      <strong>{patient.fullName}</strong>.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (!patient.consents.shareWithPatientPortal) {
                          recordConsent(patient.id, "shareWithPatientPortal");
                        }
                        togglePhotoShared(leftPhoto.id, true);
                        togglePhotoShared(rightPhoto.id, true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve Comparison Pair for Patient
                    </button>
                  </div>
                )}
              </>
            )}
          </motion.div>
        )}

        {activeTab === "facemap" && (
          <motion.div
            key="tab-facemap"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="grid grid-cols-1 gap-6 lg:grid-cols-12"
          >
            {/* Interactive SVG Map */}
            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#1F2421]">
                  Anatomical Mapping
                </h3>
                <div className="inline-flex rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setMapType("face");
                      setSelectedRegion(FACE_REGIONS[1]);
                    }}
                    className={cn(
                      "rounded-[6px] px-2.5 py-1 font-medium",
                      mapType === "face"
                        ? "bg-white text-[#1F4D3A] shadow-sm"
                        : "text-[#5E6661]"
                    )}
                  >
                    FaceMap
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMapType("body");
                      setSelectedRegion(BODY_REGIONS[0]);
                    }}
                    className={cn(
                      "rounded-[6px] px-2.5 py-1 font-medium",
                      mapType === "body"
                        ? "bg-white text-[#1F4D3A] shadow-sm"
                        : "text-[#5E6661]"
                    )}
                  >
                    BodyMap
                  </button>
                </div>
              </div>

              <div className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-4">
                <svg
                  viewBox="0 0 240 165"
                  className="mx-auto h-64 w-full"
                  role="img"
                  aria-label={`${mapType} anatomical lesion map`}
                >
                  {mapType === "face" ? (
                    <path
                      d="M120 20 C88 20 70 46 70 84 C70 120 92 146 120 146 C148 146 170 120 170 84 C170 46 152 20 120 20 Z"
                      fill="#FFFFFF"
                      stroke="#1F4D3A"
                      strokeWidth="1.5"
                    />
                  ) : (
                    <path
                      d="M95 25 L145 25 L172 60 L165 110 L148 110 L144 152 L124 152 L120 112 L116 152 L96 152 L92 110 L75 110 L68 60 Z"
                      fill="#FFFFFF"
                      stroke="#1F4D3A"
                      strokeWidth="1.5"
                    />
                  )}

                  {regions.map((reg) => {
                    const existing = patientObservations.find(
                      (o) => o.regionKey === reg.key
                    );
                    const isSelected = selectedRegion.key === reg.key;
                    const fill =
                      existing?.severity === "severe"
                        ? "#B04A4A"
                        : existing?.severity === "moderate"
                        ? "#C98A1B"
                        : existing?.severity === "mild"
                        ? "#2F7D5B"
                        : "#1F4D3A";
                    return (
                      <g
                        key={reg.key}
                        role="button"
                        tabIndex={0}
                        aria-label={`Select region ${reg.label}`}
                        onClick={() => setSelectedRegion(reg)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedRegion(reg);
                          }
                        }}
                        className="cursor-pointer focus:outline-none"
                      >
                        <circle
                          cx={reg.x}
                          cy={reg.y}
                          r={isSelected ? 10 : 7}
                          fill={fill}
                          fillOpacity={isSelected ? 0.95 : 0.65}
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />
                        <text
                          x={reg.x}
                          y={reg.y + 18}
                          textAnchor="middle"
                          fontSize="8"
                          fill="#1F2421"
                          fontWeight={isSelected ? "700" : "500"}
                        >
                          {reg.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="flex flex-wrap gap-3 text-[11px] text-[#5E6661]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#2F7D5B]" /> Mild
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#C98A1B]" /> Moderate
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#B04A4A]" /> Severe
                </span>
              </div>
            </div>

            {/* Observation editor + history */}
            <div className="space-y-5 lg:col-span-7">
              <form
                onSubmit={handleSaveObservation}
                className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-[#1F2421]">
                    Region: {selectedRegion.label}
                  </h3>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F4D3A]">
                    <MapPin className="h-3.5 w-3.5" />
                    {mapType === "face" ? "FaceMap" : "BodyMap"}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#1F2421]">
                      Condition / Lesion Type
                    </label>
                    <select
                      value={obsCondition}
                      onChange={(e) => setObsCondition(e.target.value)}
                      className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-xs"
                    >
                      <option>Inflammatory Acne</option>
                      <option>Comedonal Congestion</option>
                      <option>Melasma / Hyperpigmentation</option>
                      <option>Eczema / Erythema</option>
                      <option>Plaque Psoriasis</option>
                      <option>Miniaturization / Hair Loss</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#1F2421]">
                      Severity
                    </label>
                    <select
                      value={obsSeverity}
                      onChange={(e) =>
                        setObsSeverity(
                          e.target.value as "mild" | "moderate" | "severe"
                        )
                      }
                      className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-xs"
                    >
                      <option value="mild">Mild</option>
                      <option value="moderate">Moderate</option>
                      <option value="severe">Severe</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1F2421]">
                    Internal Clinical Observation (Doctor only)
                  </label>
                  <input
                    type="text"
                    value={obsClinicalNote}
                    onChange={(e) => setObsClinicalNote(e.target.value)}
                    placeholder="Lesion count, erythema, dermoscopy findings..."
                    className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1F2421]">
                    Patient-Facing Note (optional, shown only if shared)
                  </label>
                  <input
                    type="text"
                    value={obsPatientNote}
                    onChange={(e) => setObsPatientNote(e.target.value)}
                    placeholder="Clear wording for patient portal..."
                    className="mt-1 h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs text-[#1F2421]">
                    <input
                      type="checkbox"
                      checked={obsShared}
                      onChange={(e) => setObsShared(e.target.checked)}
                      className="accent-[#1F4D3A]"
                    />
                    Share observation note with patient portal
                  </label>

                  <button
                    type="submit"
                    className="rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
                  >
                    Save Observation
                  </button>
                </div>
              </form>

              <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
                <h4 className="text-sm font-semibold text-[#1F2421]">
                  Recorded Observations ({patientObservations.length})
                </h4>
                <div className="space-y-2.5">
                  {patientObservations.map((obs) => (
                    <div
                      key={obs.id}
                      className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#1F2421]">
                          {obs.regionLabel} · {obs.condition} ({obs.severity})
                        </span>
                        <span className="text-[11px] text-[#5E6661]">
                          {obs.recordedAt} · {obs.sharedWithPatient ? "Shared" : "Doctor-only"}
                        </span>
                      </div>
                      <p className="mt-1 text-[#5E6661]">{obs.clinicalNote}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === "timeline" && (
          <motion.div
            key="tab-timeline"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card"
          >
            <h3 className="text-base font-semibold text-[#1F2421]">
              Chronological Skin Journey Timeline
            </h3>
            <ol className="mt-5 space-y-4">
              {timelineEvents.map((ev, idx) => (
                <li key={ev.id} className="relative flex gap-3.5">
                  {idx < timelineEvents.length - 1 && (
                    <span className="absolute left-3.5 top-8 -bottom-4 w-px bg-[#E6E2D9]" />
                  )}
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E3EEE8] text-[#1F4D3A]">
                    {ev.title.includes("Photo") ? (
                      <Camera className="h-3.5 w-3.5" />
                    ) : (
                      <Calendar className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#1F2421]">
                      {ev.title}
                    </p>
                    <p className="text-xs text-[#5E6661]">{ev.detail}</p>
                    <p className="mt-0.5 text-[11px] text-[#5E6661]">{ev.date}</p>
                  </div>
                </li>
              ))}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
