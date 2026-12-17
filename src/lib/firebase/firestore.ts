import {
  Timestamp,
  type CollectionReference,
  type DocumentData,
  type Firestore,
  type Query,
} from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { assertSameTenant, withTenant } from "@/lib/tenant";

export const COLLECTIONS = {
  clinics: "clinics",
  branches: "branches",
  users: "users",
  clinicMemberships: "clinicMemberships",
  staffInvites: "staffInvites",
  doctors: "doctors",
  patients: "patients",
  medicalHistories: "medicalHistories",
  appointments: "appointments",
  consultations: "consultations",
  auditLogs: "auditLogs",
  sequences: "sequences",
  // Feature 01 — Visual Skin Journey
  consentRecords: "consentRecords",
  photoViewConfigs: "photoViewConfigs",
  clinicalPhotos: "clinicalPhotos",
  clinicalObservations: "clinicalObservations",
  anatomicalMapRecords: "anatomicalMapRecords",
  photoComparisons: "photoComparisons",
  // Feature 02 — Routine CRM
  skincareProducts: "skincareProducts",
  skincareRoutines: "skincareRoutines",
  routineVersions: "routineVersions",
  routineSteps: "routineSteps",
  routineCompletions: "routineCompletions",
  productUsages: "productUsages",
  refillRequests: "refillRequests",
  // Feature 03 — Drop-Off Radar
  treatmentPlans: "treatmentPlans",
  treatmentPackages: "treatmentPackages",
  treatmentSessions: "treatmentSessions",
  followUpTasks: "followUpTasks",
  followUpRules: "followUpRules",
  contactHistories: "contactHistories",
  notifications: "notifications",
  // Feature 06 — Skin Passport
  prescriptions: "prescriptions",
  clinicMessages: "clinicMessages",
  // Operational health check
  healthCheck: "healthCheck",
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

export function nowIso(): string {
  return new Date().toISOString();
}

export function serializeValue(value: unknown): unknown {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(serializeValue);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = serializeValue(v);
    }
    return out;
  }
  return value;
}

export function serializeDoc<T extends { id: string }>(
  id: string,
  data: DocumentData
): T {
  return {
    ...(serializeValue(data) as Record<string, unknown>),
    id,
  } as T;
}

export function getCollection(
  name: CollectionName,
  db: Firestore = getAdminDb()
): CollectionReference<DocumentData> {
  return db.collection(name);
}

/**
 * Queries clinic-owned records using Firestore's automatic single-field
 * `clinicId` index (no composite index dependency), then enforces soft-delete
 * filtering on the server.
 */
export async function listClinicDocs<
  T extends { id: string; clinicId: string; deletedAt?: string | null },
>(
  name: CollectionName,
  clinicId: string,
  options: { includeDeleted?: boolean; db?: Firestore } = {}
): Promise<T[]> {
  const scoped = withTenant(clinicId, {}, { includeDeleted: options.includeDeleted });
  const db = options.db ?? getAdminDb();
  const snap = await db
    .collection(name)
    .where("clinicId", "==", scoped.clinicId)
    .get();

  return snap.docs
    .map((d) => serializeDoc<T>(d.id, d.data()))
    .filter((doc) => {
      if (doc.clinicId !== scoped.clinicId) return false;
      if (!options.includeDeleted && doc.deletedAt != null) return false;
      return true;
    });
}

/**
 * Returns a Firestore Query strictly scoped to clinicId and non-deleted rows.
 */
export function clinicQuery(
  name: CollectionName,
  clinicId: string,
  options: { includeDeleted?: boolean; db?: Firestore } = {}
): Query<DocumentData> {
  const scoped = withTenant(clinicId, {}, { includeDeleted: options.includeDeleted });
  const db = options.db ?? getAdminDb();
  let query: Query<DocumentData> = db
    .collection(name)
    .where("clinicId", "==", scoped.clinicId);
  if (!options.includeDeleted) {
    query = query.where("deletedAt", "==", null);
  }
  return query;
}

/**
 * Queries records for a single patient using Firestore's automatic single-field
 * `patientId` index (no composite index dependency), then enforces tenant
 * isolation (`clinicId` via `withTenant`) and soft-delete filtering on the server.
 */
export async function listClinicDocsForPatient<
  T extends { id: string; clinicId: string; deletedAt?: string | null },
>(
  name: CollectionName,
  clinicId: string,
  patientId: string,
  options: { includeDeleted?: boolean; db?: Firestore } = {}
): Promise<T[]> {
  const scoped = withTenant(
    clinicId,
    { patientId },
    { includeDeleted: options.includeDeleted }
  );
  const db = options.db ?? getAdminDb();
  const snap = await db
    .collection(name)
    .where("patientId", "==", scoped.patientId)
    .get();

  return snap.docs
    .map((d) => serializeDoc<T>(d.id, d.data()))
    .filter((doc) => {
      if (doc.clinicId !== scoped.clinicId) return false;
      if (!options.includeDeleted && doc.deletedAt != null) return false;
      return true;
    });
}

/**
 * Loads a clinic-owned document and verifies tenant ownership + soft-delete status.
 */
export async function getClinicDocument<
  T extends { id: string; clinicId: string; deletedAt?: string | null },
>(
  name: CollectionName,
  clinicId: string,
  docId: string,
  options: { includeDeleted?: boolean; db?: Firestore } = {}
): Promise<T | null> {
  const db = options.db ?? getAdminDb();
  const snap = await db.collection(name).doc(docId).get();
  if (!snap.exists) return null;
  const doc = serializeDoc<T>(snap.id, snap.data() ?? {});
  assertSameTenant(clinicId, doc.clinicId);
  if (!options.includeDeleted && doc.deletedAt !== null && doc.deletedAt !== undefined) {
    return null;
  }
  return doc;
}

/**
 * Atomically increments a clinic-scoped sequence counter using a Firestore transaction.
 */
export async function allocateSequence(
  clinicId: string,
  sequenceKey: string,
  db: Firestore = getAdminDb()
): Promise<number> {
  if (!clinicId || !sequenceKey) {
    throw new Error("clinicId and sequenceKey are required");
  }
  const docRef = db
    .collection(COLLECTIONS.sequences)
    .doc(`${clinicId}__${sequenceKey}`);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    const current = snap.exists ? Number(snap.data()?.value ?? 0) : 0;
    const next = current + 1;
    tx.set(
      docRef,
      {
        clinicId,
        sequenceKey,
        value: next,
        updatedAt: nowIso(),
      },
      { merge: true }
    );
    return next;
  });
}

export async function generatePatientCode(
  clinicId: string,
  db: Firestore = getAdminDb()
): Promise<string> {
  const year = new Date().getUTCFullYear();
  const seq = await allocateSequence(clinicId, `patient_${year}`, db);
  return `PT-${year}-${String(seq).padStart(6, "0")}`;
}
