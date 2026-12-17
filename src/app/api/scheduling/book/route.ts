import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/clinic-auth";
import { handleSchedulingError } from "@/lib/scheduling/api-response";
import {
  getOptionalSchedulingActor,
  mapAuthRoleToUserRole,
  requireSchedulingPermission,
} from "@/lib/scheduling/auth";
import {
  createAtomicBooking,
  PublicOrPatientBookSchema,
} from "@/lib/repositories/scheduling";

export async function POST(req: NextRequest) {
  try {
    const actor = await getOptionalSchedulingActor(req);
    const raw = (await req.json()) as Record<string, unknown>;
    const parsed = PublicOrPatientBookSchema.parse(raw);

    if (actor) {
      const role = mapAuthRoleToUserRole(actor.role);
      if (role === "patient") {
        requireSchedulingPermission(actor, "appointment:book");
      } else {
        requireSchedulingPermission(actor, "appointment:create");
      }
    }

    const patientIdHint =
      typeof raw.patientId === "string" ? raw.patientId : undefined;

    const result = await createAtomicBooking(parsed, actor, patientIdHint);
    const res = NextResponse.json({ data: result }, { status: 201 });

    // For brand-new unauthenticated patient registrations on /book, attach a
    // patient-scoped session cookie so "Manage in Patient Portal" displays
    // their newly created booking immediately without granting access to any
    // pre-existing account.
    if (!actor && result.isNewPatient && !result.deduplicated) {
      const token = createSessionToken({
        uid: result.patient.id,
        role: "patient",
        displayName: result.patient.fullName,
        email: result.patient.email ?? "",
        patientId: result.patient.id,
      });
      const isHttps =
        req.nextUrl.protocol === "https:" ||
        req.headers.get("x-forwarded-proto") === "https";
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        maxAge: 60 * 60 * 8,
      });
    }

    return res;
  } catch (err) {
    return handleSchedulingError(err);
  }
}
