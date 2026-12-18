import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, handleApiError } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { SINGLE_CLINIC_ID, SINGLE_CLINIC_NAME } from "@/lib/clinic-roles";
import { CLINIC_DOCTOR, SINGLE_CLINIC_INFO } from "@/data/public-site";
import { isFirebaseAdminConfigured } from "@/lib/env";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import {
  ACTIVE_CLINIC_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createSessionCookieFromIdToken,
  getSessionCookieOptions,
  isRequestHttps,
  resolveActorForUser,
} from "@/lib/firebase/auth";
import { COLLECTIONS, nowIso } from "@/lib/firebase/firestore";
import type { ClinicMembership } from "@/types/domain";

const BootstrapSchema = z.object({
  idToken: z.string().min(20),
  displayName: z.string().min(2).max(120),
  registrationNo: z.string().min(2).max(60).optional(),
});

async function hasExistingStaff(): Promise<boolean> {
  if (!isFirebaseAdminConfigured()) return false;
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.clinicMemberships)
    .where("status", "==", "active")
    .get();
  return snap.docs.some((d) => {
    const data = d.data();
    return (
      data.deletedAt == null &&
      data.role !== "patient"
    );
  });
}

export async function GET() {
  try {
    await connection();
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({
        firebaseReady: false,
        hasStaff: false,
      });
    }
    const exists = await hasExistingStaff();
    return NextResponse.json({
      firebaseReady: true,
      hasStaff: exists,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!isFirebaseAdminConfigured()) {
      throw new DomainError(
        "FIREBASE_NOT_CONFIGURED",
        "Firebase Admin credentials are not configured on this server.",
        503
      );
    }

    if (await hasExistingStaff()) {
      throw new DomainError(
        "ALREADY_INITIALIZED",
        "Clinic staff already initialized. Sign in with your existing Firebase account.",
        409
      );
    }

    const body = BootstrapSchema.parse(await req.json());
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(body.idToken, true);
    const uid = decoded.uid;
    const email = (decoded.email ?? "").trim().toLowerCase();
    if (!email) {
      throw new DomainError("EMAIL_REQUIRED", "Email is required.", 400);
    }

    const clinicId = process.env.CLINIC_ID || SINGLE_CLINIC_ID;
    const db = getAdminDb();
    const now = nowIso();
    const doctorId = CLINIC_DOCTOR.id;
    const branchId = "indiranagar-main";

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

    await db
      .collection(COLLECTIONS.branches)
      .doc(branchId)
      .set(
        {
          clinicId,
          name: SINGLE_CLINIC_INFO.branchName,
          city: "Bengaluru",
          address: SINGLE_CLINIC_INFO.address,
          phone: SINGLE_CLINIC_INFO.phone,
          workingHours: SINGLE_CLINIC_INFO.workingHours,
          isPrimary: true,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
        { merge: true }
      );

    await db
      .collection(COLLECTIONS.doctors)
      .doc(doctorId)
      .set(
        {
          clinicId,
          userId: uid,
          slug: CLINIC_DOCTOR.slug,
          displayName: body.displayName.trim(),
          qualifications: CLINIC_DOCTOR.qualifications,
          specializations: CLINIC_DOCTOR.specializations,
          registrationNo:
            body.registrationNo?.trim() || CLINIC_DOCTOR.registrationNo,
          verificationStatus: "verified",
          feePaise: CLINIC_DOCTOR.feePaise,
          branchIds: [branchId],
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
        { merge: true }
      );

    await db
      .collection(COLLECTIONS.users)
      .doc(uid)
      .set(
        {
          email,
          displayName: body.displayName.trim(),
          role: "doctor",
          staffRole: "dermatologist",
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
      role: "dermatologist",
      displayName: body.displayName.trim(),
      email,
      doctorId,
      status: "active",
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await db
      .collection(COLLECTIONS.clinicMemberships)
      .doc(`${uid}__${clinicId}`)
      .set(membership);

    await adminAuth.setCustomUserClaims(uid, {
      clinicId,
      role: "dermatologist",
      doctorId,
    });

    await writeAuditLog({
      clinicId,
      actorId: uid,
      actorName: body.displayName.trim(),
      role: "dermatologist",
      action: "clinic.doctor_bootstrapped",
      entityType: "Doctor",
      entityId: doctorId,
      summary: `Initialized lead dermatologist account for ${body.displayName.trim()}`,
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
