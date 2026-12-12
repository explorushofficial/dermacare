export interface TenantScopedFilter {
  clinicId: string;
  deletedAt?: null | { $eq: null };
  [key: string]: unknown;
}

/**
 * Injects clinicId from the authenticated session into every tenant-owned query.
 * Raw queries without clinicId are disallowed per Section 3 architecture rules.
 */
export function withTenant<T extends Record<string, unknown>>(
  clinicId: string,
  filter: T = {} as T,
  options: { includeDeleted?: boolean } = {}
): T & { clinicId: string; deletedAt?: null } {
  if (!clinicId || typeof clinicId !== "string" || clinicId.trim() === "") {
    throw new Error("Tenant isolation violation: clinicId is required");
  }

  const scoped: T & { clinicId: string; deletedAt?: null } = {
    ...filter,
    clinicId,
  };

  if (!options.includeDeleted && !("deletedAt" in filter)) {
    scoped.deletedAt = null;
  }

  return scoped;
}

export function assertSameTenant(
  actorClinicId: string,
  resourceClinicId: string
): void {
  if (!actorClinicId || actorClinicId !== resourceClinicId) {
    throw new Error("Cross-tenant access denied");
  }
}
