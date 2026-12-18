import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, handleApiError } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { SINGLE_CLINIC_ID } from "@/lib/clinic-roles";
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
import {
  COLLECTIONS,
  generatePatientCode,
  nowIso,
  serializeDoc,
} from "@/lib/firebase/firestore";
import type { ClinicMembership, Patient } from "@/types/domain";

const RegisterPatientSchema = z.object({
  idToken: z.string().min(20, "Firebase ID token is required"),
  fullName: z.string().min(2).max(120),
  mobile: z.string().min(10).max(20),
  dob: z.string().optional(),
  gender: z.enum(["Female", "Male", "Other"]).default("Female"),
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

    const body = RegisterPatientSchema.parse(await req.json());
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(body.idToken, true);
    const uid = decoded.uid;
    const email = (decoded.email ?? "").trim().toLowerCase();
    if (!email) {
      throw new DomainError(
        "EMAIL_REQUIRED",
        "Verified email is required for patient registration.",
        400
      );
    }

    const clinicId = process.env.CLINIC_ID || SINGLE_CLINIC_ID;
    const db = getAdminDb();
    const now = nowIso();

    // Ensure single clinic record exists
    const clinicRef = db.collection(COLLECTIONS.clinics).doc(clinicId);
    const clinicSnap = await clinicRef.get();
    if (!clinicSnap.exists) {
      await clinicRef.set({
        name: "Dermacare Skin & Hair Clinic",
        slug: clinicId,
        phone: "+91 80 4123 8890",
        email: "care@dermacare.example.in",
        timezone: "Asia/Kolkata",
        status: "active",
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }

    const membershipId = `${uid}__${clinicId}`;
    const membershipRef = db
      .collection(COLLECTIONS.clinicMemberships)
      .doc(membershipId);
    const membershipSnap = await membershipRef.get();

    let patientId: string;

    if (membershipSnap.exists) {
      const existing = serializeDoc<ClinicMembership>(
        membershipSnap.id,
        membershipSnap.data() ?? {}
      );
      if (!existing.patientId) {
        throw new DomainError(
          "ACCOUNT_ROLE_CONFLICT",
          "This account is already registered as clinic staff.",
          409
        );
      }
      patientId = existing.patientId;
      await db.collection(COLLECTIONS.users).doc(uid).set(
        {
          role: "patient",
          updatedAt: now,
        },
        { merge: true }
      );
    } else {
      // Link to existing clinic patient record by email if present, else create one
      const existingPatientSnap = await db
        .collection(COLLECTIONS.patients)
        .where("email", "==", email)
        .get();
      const matchingPatientDoc = existingPatientSnap.docs.find((d) => {
        const data = d.data();
        return data.clinicId === clinicId && data.deletedAt == null;
      });

      if (matchingPatientDoc) {
        patientId = matchingPatientDoc.id;
        await matchingPatientDoc.ref.update({
          userId: uid,
          updatedAt: now,
        });
      } else {
        const patientCode = await generatePatientCode(clinicId, db);
        const patientRef = db.collection(COLLECTIONS.patients).doc();
        patientId = patientRef.id;

        const newPatient: Omit<Patient, "id"> = {
          clinicId,
          branchId: "indiranagar-main",
          patientCode,
          fullName: body.fullName.trim(),
          dob: body.dob || undefined,
          gender: body.gender,
          mobile: body.mobile.trim(),
          email,
          assignedDoctorId: "doc_meera",
          assignedDoctorName: "Dr. Meera Patil",
          allergies: [],
          triggers: [],
          communicationConsent: true,
          marketingConsent: false,
          userId: uid,
          status: "Active",
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        await patientRef.set(newPatient);
      }

      await db.collection(COLLECTIONS.users).doc(uid).set(
        {
          email,
          displayName: body.fullName.trim(),
          role: "patient",
          defaultClinicId: clinicId,
          phone: body.mobile.trim(),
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
        branchIds: ["indiranagar-main"],
        role: "patient",
        displayName: body.fullName.trim(),
        email,
        patientId,
        status: "active",
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await membershipRef.set(membership);

      await adminAuth.setCustomUserClaims(uid, {
        clinicId,
        role: "patient",
        patientId,
      });

      await writeAuditLog({
        clinicId,
        actorId: uid,
        actorName: body.fullName.trim(),
        role: "patient",
        action: "patient.self_registered",
        entityType: "Patient",
        entityId: patientId,
        patientId,
        summary: `Patient ${body.fullName.trim()} registered via Firebase Auth`,
      });
    }

    const { cookieValue, maxAge } = await createSessionCookieFromIdToken(
      body.idToken
    );
    const actor = await resolveActorForUser(uid, clinicId);

    const res = NextResponse.json(
      {
        authenticated: true,
        actor,
      },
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
