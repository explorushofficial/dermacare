import { type NextRequest } from "next/server";
import type { Permission, UserRole } from "@/config/permissions";
import { CLINIC_DOCTOR } from "@/data/public-site";
import { getServerSession } from "@/lib/clinic-auth";
import type { AuthRole, AuthenticatedUser } from "@/lib/clinic-roles";
import { hasPermission, RbacError } from "@/lib/rbac";
import type { SchedulingActor } from "@/types/scheduling";

export function mapAuthRoleToUserRole(role: AuthRole | UserRole): UserRole {
  switch (role) {
    case "doctor":
      return "dermatologist";
    case "clinicAdmin":
      return "clinic_admin";
    case "receptionist":
      return "receptionist";
    case "patient":
      return "patient";
    default:
      return role;
  }
}

export function sessionUserToActor(user: AuthenticatedUser): SchedulingActor {
  return {
    uid: user.uid,
    clinicId: user.clinicId,
    role: mapAuthRoleToUserRole(user.role),
    displayName: user.displayName,
    email: user.email,
    patientId: user.patientId,
    doctorId: user.role === "doctor" ? CLINIC_DOCTOR.id : undefined,
  };
}

export async function getOptionalSchedulingActor(
  req?: NextRequest
): Promise<SchedulingActor | null> {
  try {
    const { getSessionActor } = await import("@/lib/firebase/auth");
    const fbActor = await getSessionActor(req);
    if (fbActor) {
      return {
        uid: fbActor.userId,
        clinicId: fbActor.clinicId,
        role: fbActor.role,
        displayName: fbActor.displayName,
        email: fbActor.email,
        patientId: fbActor.patientId,
        doctorId:
          fbActor.doctorId ??
          (fbActor.role === "dermatologist" ? CLINIC_DOCTOR.id : undefined),
        branchIds: fbActor.branchIds,
      };
    }
  } catch {
    // Fallback to getServerSession below
  }

  const session = await getServerSession();
  if (!session) return null;
  return sessionUserToActor(session);
}

export async function requireSchedulingActor(
  req?: NextRequest
): Promise<SchedulingActor> {
  const actor = await getOptionalSchedulingActor(req);
  if (!actor) {
    throw new RbacError("UNAUTHENTICATED", "Sign in required", 401);
  }
  return actor;
}

export function requireSchedulingPermission(
  actor: SchedulingActor,
  permission: Permission
): void {
  const userRole = mapAuthRoleToUserRole(actor.role);
  if (!hasPermission({ role: userRole }, permission)) {
    throw new RbacError(
      "FORBIDDEN",
      `Role '${actor.role}' lacks permission '${permission}'`,
      403
    );
  }
}

export function assertCanAccessAppointment(
  actor: SchedulingActor,
  apt: { clinicId: string; patientId: string; doctorId: string },
  extraPatientIds: readonly string[] = []
): void {
  if (actor.clinicId !== apt.clinicId) {
    throw new RbacError("FORBIDDEN", "Cross-tenant access denied", 403);
  }
  const role = mapAuthRoleToUserRole(actor.role);
  if (role === "patient") {
    const allowedIds = new Set<string>(extraPatientIds);
    if (actor.patientId) allowedIds.add(actor.patientId);
    if (actor.uid) allowedIds.add(actor.uid);
    if (!allowedIds.has(apt.patientId)) {
      throw new RbacError(
        "FORBIDDEN",
        "Patients may only access their own appointments",
        403
      );
    }
    return;
  }
  if (role === "dermatologist" && actor.doctorId && actor.doctorId !== apt.doctorId) {
    throw new RbacError(
      "FORBIDDEN",
      "Doctors may only access appointments assigned to them",
      403
    );
  }
}
