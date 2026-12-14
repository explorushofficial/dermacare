import { z } from "zod";
import { DomainError, assertPatientScope } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { getAdminDb } from "@/lib/firebase/admin";
import type { AuthenticatedActor } from "@/lib/firebase/auth";
import {
  COLLECTIONS,
  clinicQuery,
  getClinicDocument,
  nowIso,
  serializeDoc,
} from "@/lib/firebase/firestore";
import {
  detectImageMimeFromMagicBytes,
  getPrivateStorageProvider,
  stripImageMetadata,
  type SupportedPhotoMime,
} from "@/lib/firebase/storage";
import {
  BODY_REGIONS,
  CONSENT_TEMPLATES,
  DEFAULT_PHOTO_VIEWS,
  FACE_REGIONS,
  OBSERVATION_CONDITIONS,
  OBSERVATION_SEVERITIES,
} from "@/config/skin-journey";
import {
  getPatientInClinic,
  listConsultationsForPatient,
} from "@/lib/repositories/core";
import type {
  AnatomicalMapRecord,
  BodyAreaCategory,
  ClinicPhotoViewConfig,
  ClinicalObservation,
  ClinicalPhoto,
  ConsentPurpose,
  ConsentRecord,
  Consultation,
  Patient,
  PhotoComparison,
  PhotoViewOption,
} from "@/types/domain";

// ==========================================
// Schemas
// ==========================================

export const CreateConsentSchema = z.object({
  patientId: z.string().min(1),
  purpose: z.enum([
    "clinical_photography",
    "marketing_publication",
    "patient_communication",
  ]),
  signerName: z.string().min(2).max(120),
  signerRelation: z.enum(["self", "guardian"]).default("self"),
  evidenceType: z.enum([
    "digital_signature",
    "signed_form_upload",
    "in_clinic_witness",
  ]),
  evidenceData: z.string().min(2).max(20000).optional(),
  wordingOverride: z.string().min(20).max(4000).optional(),
  versionOverride: z.string().min(2).max(40).optional(),
});

export const RevokeConsentSchema = z.object({
  consentId: z.string().min(1),
  reason: z.string().min(3).max(500),
});

export const UpdatePhotoViewsSchema = z.object({
  views: z
    .array(
      z.object({
        id: z.string().min(1),
        area: z.enum(["face", "body", "hair"]),
        key: z.string().min(1).max(60),
        label: z.string().min(1).max(100),
        active: z.boolean(),
      })
    )
    .min(1),
});

export const ObservationInputSchema = z.object({
  patientId: z.string().min(1),
  consultationId: z.string().optional(),
  treatmentPlanId: z.string().optional(),
  linkedPhotoId: z.string().optional(),
  mapType: z.enum(["face", "body"]),
  mapView: z.enum(["front", "left_profile", "right_profile", "back"]),
  regionKey: z.string().min(1),
  regionLabel: z.string().min(1),
  pinX: z.number().min(0).max(100),
  pinY: z.number().min(0).max(100),
  condition: z.enum(OBSERVATION_CONDITIONS),
  severity: z.enum(OBSERVATION_SEVERITIES),
  description: z.string().min(2).max(2000),
  observedAt: z.string().optional(),
});

export const UpdateObservationSchema = z.object({
  condition: z.enum(OBSERVATION_CONDITIONS).optional(),
  severity: z.enum(OBSERVATION_SEVERITIES).optional(),
  description: z.string().min(2).max(2000).optional(),
  pinX: z.number().min(0).max(100).optional(),
  pinY: z.number().min(0).max(100).optional(),
  linkedPhotoId: z.string().optional(),
  changeReason: z.string().min(2).max(500),
});

export const CreateComparisonSchema = z.object({
  patientId: z.string().min(1),
  title: z.string().min(2).max(160),
  mode: z.enum(["side_by_side", "slider", "two_up", "four_up"]),
  photoIds: z.array(z.string().min(1)).min(2).max(4),
  doctorNotes: z.string().max(2000).optional(),
});

// ==========================================
// Consent Workflow
// ==========================================

export async function listPatientConsents(
  clinicId: string,
  patientId: string
): Promise<ConsentRecord[]> {
  const snap = await clinicQuery(COLLECTIONS.consentRecords, clinicId)
    .where("patientId", "==", patientId)
    .orderBy("grantedAt", "desc")
    .get();
  return snap.docs.map((d) => serializeDoc<ConsentRecord>(d.id, d.data()));
}

export async function getActiveConsentForPurpose(
  clinicId: string,
  patientId: string,
  purpose: ConsentPurpose
): Promise<ConsentRecord | null> {
  const snap = await clinicQuery(COLLECTIONS.consentRecords, clinicId)
    .where("patientId", "==", patientId)
    .where("purpose", "==", purpose)
    .where("status", "==", "active")
    .orderBy("grantedAt", "desc")
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0]!;
  return serializeDoc<ConsentRecord>(doc.id, doc.data());
}

export async function requireActiveClinicalPhotoConsent(
  clinicId: string,
  patientId: string
): Promise<ConsentRecord> {
  const active = await getActiveConsentForPurpose(
    clinicId,
    patientId,
    "clinical_photography"
  );
  if (!active) {
    throw new DomainError(
      "PHOTO_CONSENT_REQUIRED",
      "Active clinical photography consent is required before uploading clinical photographs.",
      403
    );
  }
  return active;
}

export async function recordPatientConsent(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof CreateConsentSchema>
): Promise<ConsentRecord> {
  const input = CreateConsentSchema.parse(rawInput);
  assertPatientScope(actor, input.patientId);

  const patient = await getPatientInClinic(actor.clinicId, input.patientId);
  if (!patient) {
    throw new DomainError("NOT_FOUND", "Patient not found in clinic", 404);
  }

  const template = CONSENT_TEMPLATES[input.purpose];
  const now = nowIso();
  const db = getAdminDb();
  const docRef = db.collection(COLLECTIONS.consentRecords).doc();

  const record: Omit<ConsentRecord, "id"> = {
    clinicId: actor.clinicId,
    patientId: input.patientId,
    purpose: input.purpose,
    version: input.versionOverride ?? template.version,
    wording: input.wordingOverride ?? template.wording,
    signerName: input.signerName.trim(),
    signerRelation: input.signerRelation,
    evidenceType: input.evidenceType,
    evidenceData: input.evidenceData,
    grantedAt: now,
    recordedById: actor.userId,
    recordedByName: actor.displayName,
    status: "active",
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await docRef.set(record);

  if (input.purpose === "marketing_publication") {
    await db
      .collection(COLLECTIONS.patients)
      .doc(input.patientId)
      .update({ marketingConsent: true, updatedAt: now });
  } else if (input.purpose === "patient_communication") {
    await db
      .collection(COLLECTIONS.patients)
      .doc(input.patientId)
      .update({ communicationConsent: true, updatedAt: now });
  }

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "consent.granted",
    entityType: "ConsentRecord",
    entityId: docRef.id,
    patientId: input.patientId,
    summary: `Recorded ${input.purpose} consent (${record.version}) signed by ${record.signerName}`,
  });

  return { id: docRef.id, ...record };
}

export async function revokePatientConsent(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof RevokeConsentSchema>
): Promise<ConsentRecord> {
  const input = RevokeConsentSchema.parse(rawInput);
  const existing = await getClinicDocument<ConsentRecord>(
    COLLECTIONS.consentRecords,
    actor.clinicId,
    input.consentId
  );
  if (!existing) {
    throw new DomainError("NOT_FOUND", "Consent record not found", 404);
  }
  assertPatientScope(actor, existing.patientId);

  if (existing.status === "revoked") {
    return existing;
  }

  const now = nowIso();
  const db = getAdminDb();
  await db.collection(COLLECTIONS.consentRecords).doc(existing.id).update({
    status: "revoked",
    revokedAt: now,
    revokedById: actor.userId,
    revocationReason: input.reason.trim(),
    updatedAt: now,
  });

  if (existing.purpose === "marketing_publication") {
    await db
      .collection(COLLECTIONS.patients)
      .doc(existing.patientId)
      .update({ marketingConsent: false, updatedAt: now });
  } else if (existing.purpose === "patient_communication") {
    await db
      .collection(COLLECTIONS.patients)
      .doc(existing.patientId)
      .update({ communicationConsent: false, updatedAt: now });
  }

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "consent.revoked",
    entityType: "ConsentRecord",
    entityId: existing.id,
    patientId: existing.patientId,
    reason: input.reason.trim(),
    summary: `Revoked ${existing.purpose} consent (${existing.version})`,
  });

  return {
    ...existing,
    status: "revoked",
    revokedAt: now,
    revokedById: actor.userId,
    revocationReason: input.reason.trim(),
    updatedAt: now,
  };
}

// ==========================================
// Configurable Photographic Views
// ==========================================

export async function getClinicPhotoViews(
  clinicId: string
): Promise<PhotoViewOption[]> {
  const snap = await getAdminDb()
    .collection(COLLECTIONS.photoViewConfigs)
    .doc(clinicId)
    .get();
  if (!snap.exists) {
    return DEFAULT_PHOTO_VIEWS;
  }
  const data = serializeDoc<ClinicPhotoViewConfig>(snap.id, snap.data() ?? {});
  return data.views?.length ? data.views : DEFAULT_PHOTO_VIEWS;
}

export async function updateClinicPhotoViews(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof UpdatePhotoViewsSchema>
): Promise<PhotoViewOption[]> {
  const input = UpdatePhotoViewsSchema.parse(rawInput);
  const now = nowIso();
  await getAdminDb()
    .collection(COLLECTIONS.photoViewConfigs)
    .doc(actor.clinicId)
    .set({
      clinicId: actor.clinicId,
      views: input.views,
      updatedAt: now,
      updatedById: actor.userId,
    });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "skin_journey.views_updated",
    entityType: "ClinicPhotoViewConfig",
    entityId: actor.clinicId,
    summary: `Updated configurable photo view catalog (${input.views.length} views)`,
  });

  return input.views;
}

// ==========================================
// Clinical Photo Capture & Private Storage
// ==========================================

export async function uploadClinicalPhoto(
  actor: AuthenticatedActor,
  params: {
    patientId: string;
    consultationId?: string;
    treatmentPlanId?: string;
    bodyArea: BodyAreaCategory;
    anatomicalView: string;
    captureDate?: string;
    photographerId?: string;
    photographerName?: string;
    description?: string;
    width?: number;
    height?: number;
    fileBytes: Buffer;
  }
): Promise<ClinicalPhoto> {
  const patient = await getPatientInClinic(actor.clinicId, params.patientId);
  if (!patient) {
    throw new DomainError("NOT_FOUND", "Patient not found in clinic", 404);
  }

  // Server-enforced consent gate
  const consent = await requireActiveClinicalPhotoConsent(
    actor.clinicId,
    params.patientId
  );

  // Validate configured anatomical view exists for clinic
  const views = await getClinicPhotoViews(actor.clinicId);
  const viewDef = views.find(
    (v) =>
      v.active &&
      v.area === params.bodyArea &&
      (v.key === params.anatomicalView || v.label === params.anatomicalView)
  );
  if (!viewDef) {
    throw new DomainError(
      "INVALID_PHOTO_VIEW",
      `Unsupported anatomical view '${params.anatomicalView}' for ${params.bodyArea}`,
      400
    );
  }

  if (params.fileBytes.length === 0) {
    throw new DomainError("EMPTY_FILE", "Uploaded photo file is empty", 400);
  }
  if (params.fileBytes.length > 15 * 1024 * 1024) {
    throw new DomainError(
      "FILE_TOO_LARGE",
      "Clinical photo exceeds 15 MB maximum upload limit",
      400
    );
  }

  const detectedMime: SupportedPhotoMime | null = detectImageMimeFromMagicBytes(
    params.fileBytes
  );
  if (!detectedMime) {
    throw new DomainError(
      "INVALID_FILE_SIGNATURE",
      "Invalid image file signature. Only JPEG, PNG, and WebP images are permitted.",
      400
    );
  }

  const sanitizedBytes = stripImageMetadata(params.fileBytes, detectedMime);
  const db = getAdminDb();
  const photoRef = db.collection(COLLECTIONS.clinicalPhotos).doc();
  const ext =
    detectedMime === "image/png"
      ? "png"
      : detectedMime === "image/webp"
        ? "webp"
        : "jpg";
  const storageKey = `clinics/${actor.clinicId}/patients/${params.patientId}/photos/${photoRef.id}.${ext}`;

  const storage = getPrivateStorageProvider();
  const stored = await storage.putPrivateObject({
    storageKey,
    bytes: sanitizedBytes,
    mimeType: detectedMime,
    metadata: {
      clinicId: actor.clinicId,
      patientId: params.patientId,
      consentRecordId: consent.id,
      bodyArea: params.bodyArea,
      anatomicalView: viewDef.key,
    },
  });

  const now = nowIso();
  const photo: Omit<ClinicalPhoto, "id"> = {
    clinicId: actor.clinicId,
    patientId: params.patientId,
    consultationId: params.consultationId || undefined,
    treatmentPlanId: params.treatmentPlanId || undefined,
    bodyArea: params.bodyArea,
    anatomicalView: viewDef.key,
    captureDate: params.captureDate ?? now,
    uploaderId: actor.userId,
    uploaderName: actor.displayName,
    photographerId: params.photographerId ?? actor.userId,
    photographerName: params.photographerName ?? actor.displayName,
    consentRecordId: consent.id,
    storageKey: stored.storageKey,
    mimeType: stored.mimeType,
    sizeBytes: stored.sizeBytes,
    width: params.width,
    height: params.height,
    approvalStatus: "pending_approval",
    sharedWithPatient: false,
    description: params.description?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await photoRef.set(photo);

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "photo.uploaded",
    entityType: "ClinicalPhoto",
    entityId: photoRef.id,
    patientId: params.patientId,
    summary: `Uploaded ${params.bodyArea} (${viewDef.label}) clinical photo under consent ${consent.id}`,
  });

  return { id: photoRef.id, ...photo };
}

export function canActorViewPhoto(
  actor: AuthenticatedActor,
  photo: ClinicalPhoto
): boolean {
  if (actor.clinicId !== photo.clinicId || photo.deletedAt !== null) {
    return false;
  }
  if (actor.role === "patient") {
    return (
      actor.patientId === photo.patientId &&
      photo.approvalStatus === "approved" &&
      photo.sharedWithPatient === true
    );
  }
  return true;
}

export async function listPatientPhotos(
  actor: AuthenticatedActor,
  patientId: string
): Promise<ClinicalPhoto[]> {
  assertPatientScope(actor, patientId);
  const snap = await clinicQuery(COLLECTIONS.clinicalPhotos, actor.clinicId)
    .where("patientId", "==", patientId)
    .orderBy("captureDate", "desc")
    .get();
  const photos = snap.docs.map((d) =>
    serializeDoc<ClinicalPhoto>(d.id, d.data())
  );
  return photos.filter((p) => canActorViewPhoto(actor, p));
}

export async function approveOrRejectPhoto(
  actor: AuthenticatedActor,
  photoId: string,
  approvalStatus: "approved" | "rejected"
): Promise<ClinicalPhoto> {
  const existing = await getClinicDocument<ClinicalPhoto>(
    COLLECTIONS.clinicalPhotos,
    actor.clinicId,
    photoId
  );
  if (!existing) {
    throw new DomainError("NOT_FOUND", "Clinical photo not found", 404);
  }
  const now = nowIso();
  const updates: Partial<ClinicalPhoto> = {
    approvalStatus,
    approvedById: actor.userId,
    approvedAt: now,
    updatedAt: now,
  };
  if (approvalStatus === "rejected") {
    updates.sharedWithPatient = false;
  }

  await getAdminDb()
    .collection(COLLECTIONS.clinicalPhotos)
    .doc(photoId)
    .update(updates);

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: `photo.${approvalStatus}`,
    entityType: "ClinicalPhoto",
    entityId: photoId,
    patientId: existing.patientId,
    summary: `Clinical photo ${photoId} marked ${approvalStatus}`,
  });

  return { ...existing, ...updates };
}

export async function setPhotoSharedWithPatient(
  actor: AuthenticatedActor,
  photoId: string,
  sharedWithPatient: boolean
): Promise<ClinicalPhoto> {
  const existing = await getClinicDocument<ClinicalPhoto>(
    COLLECTIONS.clinicalPhotos,
    actor.clinicId,
    photoId
  );
  if (!existing) {
    throw new DomainError("NOT_FOUND", "Clinical photo not found", 404);
  }
  if (sharedWithPatient && existing.approvalStatus !== "approved") {
    throw new DomainError(
      "PHOTO_APPROVAL_REQUIRED",
      "Doctor approval is mandatory before sharing clinical photographs with patients.",
      400
    );
  }

  const now = nowIso();
  const updates: Partial<ClinicalPhoto> = {
    sharedWithPatient,
    sharedAt: sharedWithPatient ? now : undefined,
    updatedAt: now,
  };
  await getAdminDb()
    .collection(COLLECTIONS.clinicalPhotos)
    .doc(photoId)
    .update({
      sharedWithPatient,
      sharedAt: sharedWithPatient ? now : null,
      updatedAt: now,
    });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: sharedWithPatient ? "photo.shared_with_patient" : "photo.unshared",
    entityType: "ClinicalPhoto",
    entityId: photoId,
    patientId: existing.patientId,
    summary: sharedWithPatient
      ? `Shared approved clinical photo ${photoId} to Patient Portal`
      : `Revoked patient portal visibility for photo ${photoId}`,
  });

  return { ...existing, ...updates };
}

export async function archiveClinicalPhoto(
  actor: AuthenticatedActor,
  photoId: string,
  reason: string
): Promise<ClinicalPhoto> {
  const existing = await getClinicDocument<ClinicalPhoto>(
    COLLECTIONS.clinicalPhotos,
    actor.clinicId,
    photoId
  );
  if (!existing) {
    throw new DomainError("NOT_FOUND", "Clinical photo not found", 404);
  }
  if (!reason || reason.trim().length < 3) {
    throw new DomainError(
      "ARCHIVE_REASON_REQUIRED",
      "A clinical or retention reason is required to archive a photograph.",
      400
    );
  }

  const now = nowIso();
  await getAdminDb()
    .collection(COLLECTIONS.clinicalPhotos)
    .doc(photoId)
    .update({
      archivedAt: now,
      archivedById: actor.userId,
      archiveReason: reason.trim(),
      sharedWithPatient: false,
      deletedAt: now,
      updatedAt: now,
    });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "photo.archived",
    entityType: "ClinicalPhoto",
    entityId: photoId,
    patientId: existing.patientId,
    reason: reason.trim(),
    summary: `Archived clinical photo ${photoId}`,
  });

  return {
    ...existing,
    archivedAt: now,
    archivedById: actor.userId,
    archiveReason: reason.trim(),
    sharedWithPatient: false,
    deletedAt: now,
    updatedAt: now,
  };
}

// ==========================================
// FaceMap & BodyMap Observations + History
// ==========================================

function validateAnatomicalRegion(
  mapType: "face" | "body",
  mapView: "front" | "left_profile" | "right_profile" | "back",
  regionKey: string
): void {
  const catalog = mapType === "face" ? FACE_REGIONS : BODY_REGIONS;
  const match = catalog.find((r) => r.key === regionKey);
  if (!match) {
    throw new DomainError(
      "INVALID_REGION",
      `Unknown ${mapType} region '${regionKey}'`,
      400
    );
  }
  if (!match.views.includes(mapView)) {
    throw new DomainError(
      "INVALID_MAP_VIEW",
      `Region '${match.label}' is not available on ${mapType} ${mapView} view`,
      400
    );
  }
}

export async function listPatientObservations(
  clinicId: string,
  patientId: string
): Promise<ClinicalObservation[]> {
  const snap = await clinicQuery(COLLECTIONS.clinicalObservations, clinicId)
    .where("patientId", "==", patientId)
    .orderBy("observedAt", "desc")
    .get();
  return snap.docs
    .map((d) => serializeDoc<ClinicalObservation>(d.id, d.data()))
    .filter((o) => o.status === "active");
}

export async function listObservationHistory(
  clinicId: string,
  observationId: string
): Promise<AnatomicalMapRecord[]> {
  const snap = await getAdminDb()
    .collection(COLLECTIONS.anatomicalMapRecords)
    .where("clinicId", "==", clinicId)
    .where("observationId", "==", observationId)
    .orderBy("version", "desc")
    .get();
  return snap.docs.map((d) =>
    serializeDoc<AnatomicalMapRecord>(d.id, d.data())
  );
}

export async function createClinicalObservation(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof ObservationInputSchema>
): Promise<ClinicalObservation> {
  const input = ObservationInputSchema.parse(rawInput);
  const patient = await getPatientInClinic(actor.clinicId, input.patientId);
  if (!patient) {
    throw new DomainError("NOT_FOUND", "Patient not found in clinic", 404);
  }
  validateAnatomicalRegion(input.mapType, input.mapView, input.regionKey);

  if (input.linkedPhotoId) {
    const linked = await getClinicDocument<ClinicalPhoto>(
      COLLECTIONS.clinicalPhotos,
      actor.clinicId,
      input.linkedPhotoId
    );
    if (!linked || linked.patientId !== input.patientId) {
      throw new DomainError(
        "INVALID_LINKED_PHOTO",
        "Linked clinical photo does not belong to this patient",
        400
      );
    }
  }

  const db = getAdminDb();
  const now = nowIso();
  const obsRef = db.collection(COLLECTIONS.clinicalObservations).doc();
  const histRef = db.collection(COLLECTIONS.anatomicalMapRecords).doc();

  const obs: Omit<ClinicalObservation, "id"> = {
    clinicId: actor.clinicId,
    patientId: input.patientId,
    consultationId: input.consultationId,
    treatmentPlanId: input.treatmentPlanId,
    linkedPhotoId: input.linkedPhotoId,
    mapType: input.mapType,
    mapView: input.mapView,
    regionKey: input.regionKey,
    regionLabel: input.regionLabel,
    pinX: input.pinX,
    pinY: input.pinY,
    condition: input.condition,
    severity: input.severity,
    description: input.description.trim(),
    observedAt: input.observedAt ?? now,
    doctorId: actor.doctorId ?? actor.userId,
    doctorName: actor.displayName,
    version: 1,
    status: "active",
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  const historySnapshot: Omit<AnatomicalMapRecord, "id"> = {
    clinicId: actor.clinicId,
    patientId: input.patientId,
    observationId: obsRef.id,
    version: 1,
    mapType: obs.mapType,
    mapView: obs.mapView,
    regionKey: obs.regionKey,
    regionLabel: obs.regionLabel,
    pinX: obs.pinX,
    pinY: obs.pinY,
    condition: obs.condition,
    severity: obs.severity,
    description: obs.description,
    changeReason: "Initial observation documented",
    editedById: actor.userId,
    editedByName: actor.displayName,
    recordedAt: now,
  };

  await db.runTransaction(async (tx) => {
    tx.set(obsRef, obs);
    tx.set(histRef, historySnapshot);
  });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "observation.created",
    entityType: "ClinicalObservation",
    entityId: obsRef.id,
    patientId: input.patientId,
    summary: `Documented ${obs.severity} ${obs.condition} on ${obs.mapType} (${obs.regionLabel})`,
  });

  return { id: obsRef.id, ...obs };
}

export async function updateClinicalObservation(
  actor: AuthenticatedActor,
  observationId: string,
  rawPatch: z.input<typeof UpdateObservationSchema>
): Promise<ClinicalObservation> {
  const patch = UpdateObservationSchema.parse(rawPatch);
  const existing = await getClinicDocument<ClinicalObservation>(
    COLLECTIONS.clinicalObservations,
    actor.clinicId,
    observationId
  );
  if (!existing || existing.status !== "active") {
    throw new DomainError("NOT_FOUND", "Observation not found", 404);
  }

  const nextVersion = existing.version + 1;
  const now = nowIso();
  const updated: ClinicalObservation = {
    ...existing,
    condition: patch.condition ?? existing.condition,
    severity: patch.severity ?? existing.severity,
    description: patch.description?.trim() ?? existing.description,
    pinX: patch.pinX ?? existing.pinX,
    pinY: patch.pinY ?? existing.pinY,
    linkedPhotoId:
      patch.linkedPhotoId !== undefined
        ? patch.linkedPhotoId
        : existing.linkedPhotoId,
    version: nextVersion,
    updatedAt: now,
  };

  const db = getAdminDb();
  const obsRef = db.collection(COLLECTIONS.clinicalObservations).doc(observationId);
  const histRef = db.collection(COLLECTIONS.anatomicalMapRecords).doc();

  const historySnapshot: Omit<AnatomicalMapRecord, "id"> = {
    clinicId: actor.clinicId,
    patientId: existing.patientId,
    observationId,
    version: nextVersion,
    mapType: updated.mapType,
    mapView: updated.mapView,
    regionKey: updated.regionKey,
    regionLabel: updated.regionLabel,
    pinX: updated.pinX,
    pinY: updated.pinY,
    condition: updated.condition,
    severity: updated.severity,
    description: updated.description,
    changeReason: patch.changeReason.trim(),
    editedById: actor.userId,
    editedByName: actor.displayName,
    recordedAt: now,
  };

  await db.runTransaction(async (tx) => {
    tx.update(obsRef, {
      condition: updated.condition,
      severity: updated.severity,
      description: updated.description,
      pinX: updated.pinX,
      pinY: updated.pinY,
      linkedPhotoId: updated.linkedPhotoId ?? null,
      version: nextVersion,
      updatedAt: now,
    });
    tx.set(histRef, historySnapshot);
  });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "observation.updated",
    entityType: "ClinicalObservation",
    entityId: observationId,
    patientId: existing.patientId,
    reason: patch.changeReason.trim(),
    summary: `Updated ${updated.regionLabel} observation to v${nextVersion} (${updated.severity} ${updated.condition})`,
  });

  return updated;
}

export async function removeClinicalObservation(
  actor: AuthenticatedActor,
  observationId: string,
  reason: string
): Promise<void> {
  if (!reason || reason.trim().length < 3) {
    throw new DomainError(
      "REMOVE_REASON_REQUIRED",
      "A reason is required to remove an observation pin.",
      400
    );
  }
  const existing = await getClinicDocument<ClinicalObservation>(
    COLLECTIONS.clinicalObservations,
    actor.clinicId,
    observationId
  );
  if (!existing) {
    throw new DomainError("NOT_FOUND", "Observation not found", 404);
  }

  const now = nowIso();
  const nextVersion = existing.version + 1;
  const db = getAdminDb();
  const obsRef = db.collection(COLLECTIONS.clinicalObservations).doc(observationId);
  const histRef = db.collection(COLLECTIONS.anatomicalMapRecords).doc();

  await db.runTransaction(async (tx) => {
    tx.update(obsRef, {
      status: "removed",
      removedReason: reason.trim(),
      version: nextVersion,
      deletedAt: now,
      updatedAt: now,
    });
    tx.set(histRef, {
      clinicId: actor.clinicId,
      patientId: existing.patientId,
      observationId,
      version: nextVersion,
      mapType: existing.mapType,
      mapView: existing.mapView,
      regionKey: existing.regionKey,
      regionLabel: existing.regionLabel,
      pinX: existing.pinX,
      pinY: existing.pinY,
      condition: existing.condition,
      severity: existing.severity,
      description: `[REMOVED] ${existing.description}`,
      changeReason: reason.trim(),
      editedById: actor.userId,
      editedByName: actor.displayName,
      recordedAt: now,
    });
  });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "observation.removed",
    entityType: "ClinicalObservation",
    entityId: observationId,
    patientId: existing.patientId,
    reason: reason.trim(),
    summary: `Removed ${existing.regionLabel} observation pin`,
  });
}

// ==========================================
// Before & After Comparisons
// ==========================================

export function validateCompatibleComparisonPhotos(
  photos: ClinicalPhoto[],
  patientId: string
): { bodyArea: BodyAreaCategory; anatomicalView: string } {
  if (photos.length < 2 || photos.length > 4) {
    throw new DomainError(
      "INVALID_COMPARISON_COUNT",
      "Comparisons require between 2 and 4 clinical photographs.",
      400
    );
  }
  const first = photos[0]!;
  for (const photo of photos) {
    if (photo.patientId !== patientId) {
      throw new DomainError(
        "PATIENT_MISMATCH",
        "All comparison photographs must belong to the same patient.",
        400
      );
    }
    if (
      photo.bodyArea !== first.bodyArea ||
      photo.anatomicalView !== first.anatomicalView
    ) {
      throw new DomainError(
        "INCOMPATIBLE_PHOTO_VIEWS",
        `Cannot compare incompatible views (${first.bodyArea}/${first.anatomicalView} vs ${photo.bodyArea}/${photo.anatomicalView}). Select matching anatomical views.`,
        400
      );
    }
  }
  return {
    bodyArea: first.bodyArea,
    anatomicalView: first.anatomicalView,
  };
}

export async function createPhotoComparison(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof CreateComparisonSchema>
): Promise<PhotoComparison> {
  const input = CreateComparisonSchema.parse(rawInput);
  const uniqueIds = Array.from(new Set(input.photoIds));
  if (uniqueIds.length !== input.photoIds.length) {
    throw new DomainError(
      "DUPLICATE_PHOTOS",
      "Select distinct photographs for comparison.",
      400
    );
  }
  if (
    (input.mode === "slider" || input.mode === "two_up") &&
    uniqueIds.length !== 2
  ) {
    throw new DomainError(
      "INVALID_MODE_COUNT",
      `${input.mode} mode requires exactly 2 photographs.`,
      400
    );
  }

  const photos = await Promise.all(
    uniqueIds.map((id) =>
      getClinicDocument<ClinicalPhoto>(
        COLLECTIONS.clinicalPhotos,
        actor.clinicId,
        id
      )
    )
  );
  if (photos.some((p) => !p)) {
    throw new DomainError(
      "NOT_FOUND",
      "One or more selected clinical photographs were not found.",
      404
    );
  }

  const validPhotos = photos.filter((p): p is ClinicalPhoto => Boolean(p));
  const { bodyArea, anatomicalView } = validateCompatibleComparisonPhotos(
    validPhotos,
    input.patientId
  );

  const now = nowIso();
  const docRef = getAdminDb().collection(COLLECTIONS.photoComparisons).doc();
  const comparison: Omit<PhotoComparison, "id"> = {
    clinicId: actor.clinicId,
    patientId: input.patientId,
    title: input.title.trim(),
    mode: input.mode,
    bodyArea,
    anatomicalView,
    photoIds: uniqueIds,
    doctorNotes: input.doctorNotes?.trim() || undefined,
    createdById: actor.userId,
    createdByName: actor.displayName,
    approvedForPatient: false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await docRef.set(comparison);

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "comparison.created",
    entityType: "PhotoComparison",
    entityId: docRef.id,
    patientId: input.patientId,
    summary: `Created ${input.mode} comparison '${comparison.title}' (${bodyArea}/${anatomicalView})`,
  });

  return { id: docRef.id, ...comparison };
}

export async function approveComparisonForPatient(
  actor: AuthenticatedActor,
  comparisonId: string,
  approvedForPatient: boolean
): Promise<PhotoComparison> {
  const existing = await getClinicDocument<PhotoComparison>(
    COLLECTIONS.photoComparisons,
    actor.clinicId,
    comparisonId
  );
  if (!existing) {
    throw new DomainError("NOT_FOUND", "Comparison record not found", 404);
  }

  if (approvedForPatient) {
    const photos = await Promise.all(
      existing.photoIds.map((id) =>
        getClinicDocument<ClinicalPhoto>(
          COLLECTIONS.clinicalPhotos,
          actor.clinicId,
          id
        )
      )
    );
    if (
      photos.some(
        (p) => !p || p.approvalStatus !== "approved" || !p.sharedWithPatient
      )
    ) {
      throw new DomainError(
        "UNAPPROVED_PHOTOS_IN_COMPARISON",
        "All photographs in a comparison must be doctor-approved and marked sharedWithPatient before sharing the comparison.",
        400
      );
    }
  }

  const now = nowIso();
  await getAdminDb()
    .collection(COLLECTIONS.photoComparisons)
    .doc(comparisonId)
    .update({
      approvedForPatient,
      approvedById: approvedForPatient ? actor.userId : null,
      approvedByName: approvedForPatient ? actor.displayName : null,
      approvedAt: approvedForPatient ? now : null,
      updatedAt: now,
    });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: approvedForPatient
      ? "comparison.approved_for_patient"
      : "comparison.unshared",
    entityType: "PhotoComparison",
    entityId: comparisonId,
    patientId: existing.patientId,
    summary: approvedForPatient
      ? `Doctor approved comparison '${existing.title}' for patient portal sharing`
      : `Removed patient portal sharing from comparison '${existing.title}'`,
  });

  return {
    ...existing,
    approvedForPatient,
    approvedById: approvedForPatient ? actor.userId : undefined,
    approvedByName: approvedForPatient ? actor.displayName : undefined,
    approvedAt: approvedForPatient ? now : undefined,
    updatedAt: now,
  };
}

export async function listPatientComparisons(
  actor: AuthenticatedActor,
  patientId: string
): Promise<PhotoComparison[]> {
  assertPatientScope(actor, patientId);
  const snap = await clinicQuery(COLLECTIONS.photoComparisons, actor.clinicId)
    .where("patientId", "==", patientId)
    .orderBy("createdAt", "desc")
    .get();
  const rows = snap.docs.map((d) =>
    serializeDoc<PhotoComparison>(d.id, d.data())
  );
  if (actor.role === "patient") {
    return rows.filter((c) => c.approvedForPatient === true);
  }
  return rows;
}

// ==========================================
// Journey Summary & Timeline Aggregation
// ==========================================

export interface SkinJourneyTimelineItem {
  id: string;
  kind: "consultation" | "photo" | "observation" | "comparison";
  occurredAt: string;
  title: string;
  subtitle: string;
  bodyArea?: BodyAreaCategory;
  condition?: string;
  treatmentPlanId?: string;
  consultationId?: string;
  payload: unknown;
}

export interface SkinJourneySummaryMetrics {
  totalPhotographicSessions: number;
  totalClinicalPhotos: number;
  pendingPhotoApprovals: number;
  recordedVisitsCount: number;
  firstRecordedVisit: string | null;
  latestDocumentedVisit: string | null;
  latestPhotographicRecord: string | null;
  activeConditions: string[];
  latestApprovedComparison: PhotoComparison | null;
}

export interface SkinJourneyBundle {
  patient: Partial<Patient>;
  consents: ConsentRecord[];
  photoViews: PhotoViewOption[];
  photos: Array<ClinicalPhoto & { signedUrl?: string }>;
  observations: ClinicalObservation[];
  comparisons: PhotoComparison[];
  consultations: Consultation[];
  metrics: SkinJourneySummaryMetrics;
  timeline: SkinJourneyTimelineItem[];
}

export interface SkinJourneyFilters {
  from?: string;
  to?: string;
  bodyArea?: BodyAreaCategory;
  condition?: string;
  treatmentPlanId?: string;
  visitId?: string;
}

export function computeSkinJourneyMetrics(params: {
  photos: ClinicalPhoto[];
  observations: ClinicalObservation[];
  comparisons: PhotoComparison[];
  consultations: Consultation[];
}): SkinJourneySummaryMetrics {
  const { photos, observations, comparisons, consultations } = params;

  const sessionDates = new Set(
    photos.map((p) => p.captureDate.slice(0, 10))
  );
  const sortedPhotos = [...photos].sort((a, b) =>
    b.captureDate.localeCompare(a.captureDate)
  );
  const visitDates = [
    ...consultations.map((c) => c.visitDate),
    ...photos.map((p) => p.captureDate),
  ].sort((a, b) => a.localeCompare(b));

  const activeConditions = Array.from(
    new Set(observations.map((o) => o.condition))
  );
  const approvedComparisons = comparisons
    .filter((c) => c.approvedForPatient)
    .sort((a, b) => (b.approvedAt ?? b.createdAt).localeCompare(a.approvedAt ?? a.createdAt));

  return {
    totalPhotographicSessions: sessionDates.size,
    totalClinicalPhotos: photos.length,
    pendingPhotoApprovals: photos.filter(
      (p) => p.approvalStatus === "pending_approval"
    ).length,
    recordedVisitsCount: consultations.length,
    firstRecordedVisit: visitDates[0] ?? null,
    latestDocumentedVisit: visitDates[visitDates.length - 1] ?? null,
    latestPhotographicRecord: sortedPhotos[0]?.captureDate ?? null,
    activeConditions,
    latestApprovedComparison: approvedComparisons[0] ?? null,
  };
}

export async function buildSkinJourneyBundle(
  actor: AuthenticatedActor,
  patientId: string,
  filters: SkinJourneyFilters = {}
): Promise<SkinJourneyBundle> {
  assertPatientScope(actor, patientId);
  const patient = await getPatientInClinic(actor.clinicId, patientId);
  if (!patient) {
    throw new DomainError("NOT_FOUND", "Patient not found in clinic", 404);
  }

  const isPatient = actor.role === "patient";
  const [consents, photoViews, photos, observations, comparisons, consultations] =
    await Promise.all([
      listPatientConsents(actor.clinicId, patientId),
      getClinicPhotoViews(actor.clinicId),
      listPatientPhotos(actor, patientId),
      isPatient
        ? Promise.resolve([] as ClinicalObservation[])
        : listPatientObservations(actor.clinicId, patientId),
      listPatientComparisons(actor, patientId),
      isPatient
        ? Promise.resolve([] as Consultation[])
        : listConsultationsForPatient(actor.clinicId, patientId),
    ]);

  const storage = getPrivateStorageProvider();
  const photosWithUrls = await Promise.all(
    photos.map(async (photo) => {
      const signed = await storage.createSignedReadUrl(photo.storageKey, 300);
      return {
        ...photo,
        signedUrl: signed.url,
      };
    })
  );

  const metrics = computeSkinJourneyMetrics({
    photos,
    observations,
    comparisons,
    consultations,
  });

  const timelineItems: SkinJourneyTimelineItem[] = [];

  for (const c of consultations) {
    timelineItems.push({
      id: `tl_con_${c.id}`,
      kind: "consultation",
      occurredAt: c.visitDate,
      title: `Consultation · ${c.chiefComplaint}`,
      subtitle: `${c.doctorName} · ${c.status}`,
      consultationId: c.id,
      payload: c,
    });
  }

  for (const p of photosWithUrls) {
    timelineItems.push({
      id: `tl_pho_${p.id}`,
      kind: "photo",
      occurredAt: p.captureDate,
      title: `Clinical Photo · ${p.bodyArea} (${p.anatomicalView})`,
      subtitle: p.description || `Captured by ${p.photographerName}`,
      bodyArea: p.bodyArea,
      treatmentPlanId: p.treatmentPlanId,
      consultationId: p.consultationId,
      payload: p,
    });
  }

  for (const o of observations) {
    timelineItems.push({
      id: `tl_obs_${o.id}`,
      kind: "observation",
      occurredAt: o.observedAt,
      title: `${o.severity} ${o.condition} · ${o.regionLabel}`,
      subtitle: `${o.mapType.toUpperCase()} (${o.mapView}) · ${o.doctorName}`,
      bodyArea: o.mapType,
      condition: o.condition,
      treatmentPlanId: o.treatmentPlanId,
      consultationId: o.consultationId,
      payload: o,
    });
  }

  for (const cmp of comparisons) {
    timelineItems.push({
      id: `tl_cmp_${cmp.id}`,
      kind: "comparison",
      occurredAt: cmp.approvedAt ?? cmp.createdAt,
      title: `Progress Comparison · ${cmp.title}`,
      subtitle: cmp.approvedForPatient
        ? "Doctor-approved for patient sharing"
        : "Internal clinical comparison",
      bodyArea: cmp.bodyArea,
      payload: cmp,
    });
  }

  const filteredTimeline = timelineItems
    .filter((item) => {
      if (filters.from && item.occurredAt < filters.from) return false;
      if (filters.to && item.occurredAt > filters.to) return false;
      if (filters.bodyArea && item.bodyArea !== filters.bodyArea) return false;
      if (filters.condition && item.condition !== filters.condition) return false;
      if (
        filters.treatmentPlanId &&
        item.treatmentPlanId !== filters.treatmentPlanId
      ) {
        return false;
      }
      if (filters.visitId && item.consultationId !== filters.visitId) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  return {
    patient,
    consents,
    photoViews,
    photos: photosWithUrls,
    observations,
    comparisons,
    consultations,
    metrics,
    timeline: filteredTimeline,
  };
}
