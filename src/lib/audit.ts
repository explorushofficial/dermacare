import type { UserRole } from "@/config/permissions";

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
  at: string;
  isDemo?: boolean;
}

export function createAuditEntry(
  input: Omit<AuditEntry, "id" | "at">
): AuditEntry {
  return {
    ...input,
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
  };
}
