import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, handleApiError } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { isFirebaseAdminConfigured } from "@/lib/env";
import {
  ACTIVE_CLINIC_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createSessionCookieFromIdToken,
  getSessionActor,
  getSessionCookieOptions,
  listUserMemberships,
  requireSessionActor,
  resolveActorForUser,
} from "@/lib/firebase/auth";

const CreateSessionSchema = z.object({
  idToken: z.string().min(20, "Firebase ID token is required"),
  clinicId: z.string().optional(),
});

const SwitchClinicSchema = z.object({
  clinicId: z.string().min(1, "clinicId is required"),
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

    const body = CreateSessionSchema.parse(await req.json());
    const { cookieValue, uid, maxAge } = await createSessionCookieFromIdToken(
      body.idToken
    );

    const memberships = await listUserMemberships(uid);
    if (memberships.length === 0) {
      throw new DomainError(
        "NO_CLINIC_MEMBERSHIP",
        "Account has no active clinic membership.",
        403
      );
    }

    if (
      body.clinicId &&
      !memberships.some((m) => m.clinicId === body.clinicId)
    ) {
      throw new DomainError(
        "CLINIC_ACCESS_DENIED",
        "User is not an active member of the requested clinic.",
        403
      );
    }

    const actor = await resolveActorForUser(uid, body.clinicId);
    if (!actor) {
      throw new DomainError(
        "ACTOR_RESOLUTION_FAILED",
        "Unable to resolve active clinic membership.",
        403
      );
    }

    await writeAuditLog({
      clinicId: actor.clinicId,
      actorId: actor.userId,
      actorName: actor.displayName,
      role: actor.role,
      action: "auth.session_started",
      entityType: "User",
      entityId: actor.userId,
      summary: `${actor.displayName} signed in (${actor.role})`,
    });

    const res = NextResponse.json({
      authenticated: true,
      actor,
      memberships: memberships.map((m) => ({
        clinicId: m.clinicId,
        role: m.role,
        branchIds: m.branchIds,
      })),
    });
    res.cookies.set(
      SESSION_COOKIE_NAME,
      cookieValue,
      getSessionCookieOptions(maxAge)
    );
    res.cookies.set(
      ACTIVE_CLINIC_COOKIE_NAME,
      actor.clinicId,
      getSessionCookieOptions(maxAge)
    );
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    const { clinicId } = SwitchClinicSchema.parse(await req.json());

    const memberships = await listUserMemberships(actor.userId);
    const target = memberships.find((m) => m.clinicId === clinicId);
    if (!target) {
      throw new DomainError(
        "CLINIC_ACCESS_DENIED",
        "Cannot switch to a clinic without active membership.",
        403
      );
    }

    const updatedActor = await resolveActorForUser(actor.userId, clinicId);
    const res = NextResponse.json({
      authenticated: true,
      actor: updatedActor,
    });
    res.cookies.set(
      ACTIVE_CLINIC_COOKIE_NAME,
      clinicId,
      getSessionCookieOptions()
    );
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await getSessionActor(req);
    if (!actor) {
      return NextResponse.json({ authenticated: false, actor: null });
    }
    const memberships = await listUserMemberships(actor.userId);
    return NextResponse.json({
      authenticated: true,
      actor,
      memberships: memberships.map((m) => ({
        clinicId: m.clinicId,
        role: m.role,
        branchIds: m.branchIds,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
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
