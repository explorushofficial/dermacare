import { Timestamp, type DocumentData } from "firebase-admin/firestore";

export const COLLECTIONS = {
  users: "users",
  clinics: "clinics",
  patients: "patients",
  appointments: "appointments",
  clinicalPhotos: "clinicalPhotos",
  observations: "observations",
  routines: "routines",
  followUps: "followUps",
  auditLogs: "auditLogs",
  healthCheck: "_health",
} as const;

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
