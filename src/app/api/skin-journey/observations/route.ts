import { connection, NextRequest, NextResponse } from "next/server";
import { DomainError, handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  ObservationInputSchema,
  createClinicalObservation,
  listPatientObservations,
} from "@/lib/repositories/skin-journey";
import { requirePermission } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    requirePermission(actor, "clinical:read");

    const patientId = req.nextUrl.searchParams.get("patientId");
    if (!patientId) {
      throw new DomainError("PATIENT_ID_REQUIRED", "patientId is required", 400);
    }

    const observations = await listPatientObservations(actor.clinicId, patientId);
    return NextResponse.json({ observations });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "photo:annotate");
    requirePermission(actor, "clinical:read");

    const body = ObservationInputSchema.parse(await req.json());
    const observation = await createClinicalObservation(actor, body);
    return NextResponse.json({ observation }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
