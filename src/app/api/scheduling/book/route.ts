import { NextRequest, NextResponse } from "next/server";
import { handleSchedulingError } from "@/lib/scheduling/api-response";
import {
  mapAuthRoleToUserRole,
  requireSchedulingActor,
  requireSchedulingPermission,
} from "@/lib/scheduling/auth";
import {
  createAtomicBooking,
  PublicOrPatientBookSchema,
} from "@/lib/repositories/scheduling";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSchedulingActor(req);
    const raw = (await req.json()) as Record<string, unknown>;
    const parsed = PublicOrPatientBookSchema.parse(raw);

    const role = mapAuthRoleToUserRole(actor.role);
    if (role === "patient") {
      requireSchedulingPermission(actor, "appointment:book");
    } else {
      requireSchedulingPermission(actor, "appointment:create");
    }

    const patientIdHint =
      typeof raw.patientId === "string" ? raw.patientId : undefined;

    const result = await createAtomicBooking(parsed, actor, patientIdHint);
    return NextResponse.json({ data: result }, { status: 201 });
  } catch (err) {
    return handleSchedulingError(err);
  }
}
