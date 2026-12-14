import { NextResponse } from "next/server";
import { z } from "zod";
import { createSessionToken } from "@/lib/clinic-auth";
import {
  SESSION_COOKIE_NAME,
  SINGLE_CLINIC_ID,
} from "@/lib/clinic-roles";
import { isFirebaseAdminConfigured } from "@/lib/env";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS, nowIso } from "@/lib/firebase/firestore";

const RegisterBodySchema = z.object({
  idToken: z.string().min(20),
  fullName: z.string().min(2).max(120),
  mobile: z.string().min(8).max(20),
});

export async function POST(request: Request) {
  try {
    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json(
        {
          error: {
            code: "FIREBASE_NOT_CONFIGURED",
            message: "Firebase Admin credentials are not configured.",
          },
        },
        { status: 503 }
      );
    }

    const body = RegisterBodySchema.parse(await request.json());
    const decoded = await getAdminAuth().verifyIdToken(body.idToken);
    const uid = decoded.uid;
    const email = decoded.email ?? "";
    const now = nowIso();
    const db = getAdminDb();

    await db.collection(COLLECTIONS.users).doc(uid).set(
      {
        uid,
        clinicId: SINGLE_CLINIC_ID,
        role: "patient", // Always server-enforced for self-registration
        displayName: body.fullName.trim(),
        email,
        mobile: body.mobile.trim(),
        patientId: uid,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );

    await db.collection(COLLECTIONS.patients).doc(uid).set(
      {
        id: uid,
        clinicId: SINGLE_CLINIC_ID,
        fullName: body.fullName.trim(),
        email,
        mobile: body.mobile.trim(),
        userId: uid,
        assignedDoctor: "Dr. Meera Patil",
        status: "Active",
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );

    const token = createSessionToken({
      uid,
      role: "patient",
      displayName: body.fullName.trim(),
      email,
      patientId: uid,
    });

    const res = NextResponse.json(
      {
        data: {
          uid,
          clinicId: SINGLE_CLINIC_ID,
          role: "patient",
          displayName: body.fullName.trim(),
          email,
          patientId: uid,
        },
      },
      { status: 201 }
    );

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 8,
    });

    return res;
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: "REGISTER_ERROR",
          message:
            err instanceof Error
              ? err.message
              : "Failed to register Firebase patient account",
        },
      },
      { status: 400 }
    );
  }
}
