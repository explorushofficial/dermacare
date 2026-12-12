import {
  ROLE_PERMISSIONS,
  type Permission,
  type UserRole,
} from "@/config/permissions";

export interface SessionActor {
  userId: string;
  clinicId: string;
  role: UserRole;
  displayName: string;
  email: string;
  permissionsOverride?: readonly Permission[];
}

export function getEffectivePermissions(
  role: UserRole,
  overrides: readonly Permission[] = []
): Set<Permission> {
  const base = ROLE_PERMISSIONS[role] ?? [];
  return new Set<Permission>([...base, ...overrides]);
}

export function hasPermission(
  actor: Pick<SessionActor, "role" | "permissionsOverride">,
  permission: Permission
): boolean {
  const perms = getEffectivePermissions(actor.role, actor.permissionsOverride);
  if (perms.has("platform:manage") && permission === "audit:read") {
    return true;
  }
  return perms.has(permission);
}

export function requirePermission(
  actor: Pick<SessionActor, "role" | "permissionsOverride"> | null,
  permission: Permission
): void {
  if (!actor) {
    throw new RbacError("UNAUTHENTICATED", "Authentication required", 401);
  }
  if (!hasPermission(actor, permission)) {
    throw new RbacError(
      "FORBIDDEN",
      `Role '${actor.role}' lacks permission '${permission}'`,
      403
    );
  }
}

export function canViewClinicalData(
  actor: Pick<SessionActor, "role" | "permissionsOverride">
): boolean {
  return hasPermission(actor, "clinical:read");
}

export class RbacError extends Error {
  constructor(
    public readonly code: "UNAUTHENTICATED" | "FORBIDDEN",
    message: string,
    public readonly statusCode: 401 | 403
  ) {
    super(message);
    this.name = "RbacError";
  }
}
