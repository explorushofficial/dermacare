import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, handleApiError } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { SINGLE_CLINIC_ID, SINGLE_CLINIC_NAME } from "@/lib/clinic-roles";
import { CLINIC_DOCTOR, SINGLE_CLINIC_INFO } from "@/data/public-site";
import { getEnv, isFirebaseAdminConfigured } from "@/lib/env";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import {
  ACTIVE_CLINIC_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createSessionCookieFromIdToken,
  getSessionCookieOptions,
  isRequestHttps,
  resolveActorForUser,
} from "@/lib/firebase/auth";
import { COLLECTIONS, nowIso, serializeDoc } from "@/lib/firebase/firestore";
import type { ClinicMembership } from "@/types/domain";
import type { StaffInviteRecord } from "@/app/api/clinic/staff-invites/route";

const StaffRegisterSchema = z.object({
  idToken: z.string().min(20, "Firebase ID token is required"),
  displayName: z.string().min(2, "Full name is required").max(120),
  inviteCode: z.string().min(3, "Staff invite code is required").max(64),
  requestedRole: z
    .enum(["receptionist", "therapist", "clinic_admin", "dermatologist"])
    .default("receptionist"),
});

export async function POST(req: NextRequest) {
  try {
    if (!isFirebaseAdminConfigured()) {
      throw new DomainError(
        "FIREBASE_NOT_CONFIGURED",
        "Firebase Admin credentials are not configured on this server.",
        503
      );
    }

    const body = StaffRegisterSchema.parse(await req.json());
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(body.idToken, true);
    const uid = decoded.uid;
    const email = (decoded.email ?? "").trim().toLowerCase();
    if (!email) {
      throw new DomainError(
        "EMAIL_REQUIRED",
        "Verified email is required for staff registration.",
        400
      );
    }

    const clinicId = process.env.CLINIC_ID || SINGLE_CLINIC_ID;
    const db = getAdminDb();
    const now = nowIso();
    const normalizedCode = body.inviteCode.trim().toUpperCase();

    // Check existing membership first
    const membershipId = `${uid}__${clinicId}`;
    const membershipRef = db
      .collection(COLLECTIONS.clinicMemberships)
      .doc(membershipId);
    const existingMembership = await membershipRef.get();
    if (existingMembership.exists) {
      const data = existingMembership.data();
      if (data?.role === "patient") {
        throw new DomainError(
          "ACCOUNT_ROLE_CONFLICT",
          "This email is already registered as a Patient account. Use a separate email for clinic staff.",
          409
        );
      }
    }

    // Validate invite code against Firestore staffInvites OR env CLINIC_STAFF_INVITE_CODE
    const envInviteCode = getEnv().CLINIC_STAFF_INVITE_CODE?.trim().toUpperCase();
    let assignedRole = body.requestedRole;
    let matchedInviteId: string | null = null;

    const inviteSnap = await db
      .collection(COLLECTIONS.staffInvites)
      .where("code", "==", normalizedCode)
      .get();

    const matchedDoc = inviteSnap.docs.find((d) => {
      const inv = d.data();
      return (
        inv.clinicId === clinicId &&
        inv.status === "active" &&
        inv.deletedAt == null
      );
    });

    if (matchedDoc) {
      const invite = serializeDoc<StaffInviteRecord>(
        matchedDoc.id,
        matchedDoc.data()
      );
      if (invite.email && invite.email.toLowerCase() !== email) {
        throw new DomainError(
          "INVITE_EMAIL_MISMATCH",
          `This invite code is restricted to ${invite.email}.`,
          403
        );
      }
      assignedRole = invite.role;
      matchedInviteId = invite.id;
    } else if (!envInviteCode || normalizedCode !== envInviteCode) {
      throw new DomainError(
        "INVALID_INVITE_CODE",
        "Invalid or expired clinic staff invite code. Ask the clinic doctor/admin to generate a code in Clinic Settings.",
        403
      );
    }

    // Ensure clinic & branch exist
    await db
      .collection(COLLECTIONS.clinics)
      .doc(clinicId)
      .set(
        {
          name: SINGLE_CLINIC_NAME,
          slug: clinicId,
          phone: SINGLE_CLINIC_INFO.phone,
          email: SINGLE_CLINIC_INFO.email,
          timezone: "Asia/Kolkata",
          status: "active",
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
        { merge: true }
      );

    const branchId = "indiranagar-main";
    const doctorId =
      assignedRole === "dermatologist" ? CLINIC_DOCTOR.id : undefined;

    const userRoleLabel =
      assignedRole === "dermatologist" ? "doctor" : assignedRole;

    await db
      .collection(COLLECTIONS.users)
      .doc(uid)
      .set(
        {
          email,
          displayName: body.displayName.trim(),
          role: userRoleLabel,
          staffRole: assignedRole,
          defaultClinicId: clinicId,
          status: "active",
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
        { merge: true }
      );

    const membership: Omit<ClinicMembership, "id"> = {
      userId: uid,
      clinicId,
      branchIds: [branchId],
      role: assignedRole,
      displayName: body.displayName.trim(),
      email,
      ...(doctorId ? { doctorId } : {}),
      status: "active",
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await membershipRef.set(membership);

    if (matchedInviteId) {
      await db
        .collection(COLLECTIONS.staffInvites)
        .doc(matchedInviteId)
        .update({
          status: "used",
          usedByUid: uid,
          usedAt: now,
          updatedAt: now,
        });
    }

    await adminAuth.setCustomUserClaims(uid, {
      clinicId,
      role: assignedRole,
      ...(doctorId ? { doctorId } : {}),
    });

    await writeAuditLog({
      clinicId,
      actorId: uid,
      actorName: body.displayName.trim(),
      role: assignedRole,
      action: "clinic.staff_registered",
      entityType: "ClinicMembership",
      entityId: membershipId,
      summary: `${body.displayName.trim()} signed up as ${assignedRole}`,
    });

    const { cookieValue, maxAge } = await createSessionCookieFromIdToken(
      body.idToken
    );
    const actor = await resolveActorForUser(uid, clinicId);

    const res = NextResponse.json(
      { authenticated: true, actor },
      { status: 201 }
    );
    const isHttps = isRequestHttps(req);
    res.cookies.set(
      SESSION_COOKIE_NAME,
      cookieValue,
      getSessionCookieOptions(maxAge, isHttps)
    );
    res.cookies.set(
      ACTIVE_CLINIC_COOKIE_NAME,
      clinicId,
      getSessionCookieOptions(maxAge, isHttps)
    );
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
