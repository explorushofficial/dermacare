import crypto from "node:crypto";
import type { UserRole } from "@/config/permissions";
import { isFirebaseAdminConfigured } from "@/lib/env";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/firestore";

export interface AuditEntry {
  id: string;
  clinicId: string;
  actorId: string;
  actorName: string;
  role: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  patientId?: string;
  reason?: string;
  metadata?: Record<string, unknown>;
  at: string;
  isDemo?: boolean;
}

export function createAuditEntry(
  input: Omit<AuditEntry, "id" | "at">
): AuditEntry {
  return {
    ...input,
    id: `aud_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    at: new Date().toISOString(),
  };
}

/**
 * Persists an append-only audit log record to Cloud Firestore `auditLogs`.
 * Falls back to returning the structured AuditEntry only when Firestore is not configured in dev.
 */
export async function writeAuditLog(
  input: Omit<AuditEntry, "id" | "at">
): Promise<AuditEntry> {
  const entry = createAuditEntry(input);
  if (!isFirebaseAdminConfigured()) {
    return entry;
  }

  const db = getAdminDb();
  const docRef = db.collection(COLLECTIONS.auditLogs).doc(entry.id);
  await docRef.set({
    ...entry,
    immutable: true,
  });
  return entry;
}
