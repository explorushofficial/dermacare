import { NextResponse } from "next/server";
import { z } from "zod";
import { createSessionToken, getServerSession } from "@/lib/clinic-auth";
import {
  SESSION_COOKIE_NAME,
  SINGLE_CLINIC_ID,
  type AuthRole,
} from "@/lib/clinic-roles";
import { isFirebaseAdminConfigured } from "@/lib/env";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/firestore";

const SessionExchangeSchema = z.object({
  idToken: z.string().min(20, "Valid Firebase ID token is required"),
});

export async function GET() {
  const session = await getServerSession();
  return NextResponse.json({ data: session });
}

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

    const body = SessionExchangeSchema.parse(await request.json());
    const decoded = await getAdminAuth().verifyIdToken(body.idToken);
    const uid = decoded.uid;
    const email = decoded.email ?? "";

    const db = getAdminDb();
    const userDoc = await db.collection(COLLECTIONS.users).doc(uid).get();
    const userData = userDoc.exists ? userDoc.data() : undefined;

    const rawRole = userData?.role;
    const role: AuthRole =
      rawRole === "doctor" ||
      rawRole === "receptionist" ||
      rawRole === "clinicAdmin" ||
      rawRole === "patient"
        ? rawRole
        : "patient";

    const displayName =
      (typeof userData?.displayName === "string" && userData.displayName) ||
      decoded.name ||
      email.split("@")[0] ||
      "Dermacare User";

    const patientId =
      typeof userData?.patientId === "string"
        ? userData.patientId
        : role === "patient"
        ? uid
        : undefined;

    const token = createSessionToken({
      uid,
      role,
      displayName,
      email,
      patientId,
    });

    const res = NextResponse.json({
      data: {
        uid,
        clinicId: SINGLE_CLINIC_ID,
        role,
        displayName,
        email,
        patientId,
        provider: "firebase",
      },
    });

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
          code: "AUTH_ERROR",
          message:
            err instanceof Error
              ? err.message
              : "Failed to verify Firebase session",
        },
      },
      { status: 401 }
    );
  }
}
