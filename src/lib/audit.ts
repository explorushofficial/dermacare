import crypto from "node:crypto";
import type { UserRole } from "@/config/permissions";
import { isFirebaseAdminConfigured } from "@/lib/env";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS, nowIso } from "@/lib/firebase/firestore";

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

export async function writeAuditLog(
  input: Omit<AuditEntry, "id" | "at">
): Promise<AuditEntry> {
  const entry: AuditEntry = {
    ...input,
    id: `aud_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    at: nowIso(),
  };

  if (!isFirebaseAdminConfigured()) {
    return entry;
  }

  try {
    const db = getAdminDb();
    const ref = db.collection(COLLECTIONS.auditLogs).doc();
    const persisted = { ...entry, id: ref.id };
    await ref.set(persisted);
    return persisted;
  } catch (err) {
    console.error("[Dermacare audit] Failed to persist audit log:", err);
    return entry;
  }
}
