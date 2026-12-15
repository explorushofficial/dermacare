import { connection, NextRequest, NextResponse } from "next/server";
import { DomainError, handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  COLLECTIONS,
  listClinicDocsForPatient,
} from "@/lib/firebase/firestore";
import {
  CreatePackageSchema,
  createTreatmentPackageWithSessions,
} from "@/lib/repositories/drop-off-radar";
import { requirePermission } from "@/lib/rbac";
import type { TreatmentPackage, TreatmentSession } from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    requirePermission(actor, "treatment:read");
    const patientId = req.nextUrl.searchParams.get("patientId");
    if (!patientId) {
      throw new DomainError("PATIENT_ID_REQUIRED", "patientId is required", 400);
    }

    const [packages, rawSessions] = await Promise.all([
      listClinicDocsForPatient<TreatmentPackage>(
        COLLECTIONS.treatmentPackages,
        actor.clinicId,
        patientId
      ),
      listClinicDocsForPatient<TreatmentSession>(
        COLLECTIONS.treatmentSessions,
        actor.clinicId,
        patientId
      ),
    ]);

    let sessions = rawSessions;

    // Therapist access scoped to assigned sessions only
    if (actor.role === "therapist") {
      sessions = sessions.filter(
        (s) =>
          !s.assignedTherapistId || s.assignedTherapistId === actor.userId
      );
    }

    sessions.sort((a, b) => a.sessionNumber - b.sessionNumber);
    return NextResponse.json({ packages, sessions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "treatment:write");
    const input = CreatePackageSchema.parse(await req.json());
    const created = await createTreatmentPackageWithSessions(actor, input);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
