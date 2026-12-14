import { NextRequest, NextResponse } from "next/server";
import {
  DomainError,
  assertPatientScope,
  handleApiError,
} from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import { getPatientInClinic } from "@/lib/repositories/core";
import { canViewClinicalData, hasPermission, RbacError } from "@/lib/rbac";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ patientId: string }> }
) {
  try {
    const actor = await requireSessionActor(req);
    const { patientId } = await context.params;

    if (actor.role === "patient") {
      assertPatientScope(actor, patientId);
    } else if (!hasPermission(actor, "patient:read")) {
      throw new RbacError(
        "FORBIDDEN",
        `Role '${actor.role}' lacks permission 'patient:read'`,
        403
      );
    }

    const patient = await getPatientInClinic(actor.clinicId, patientId);
    if (!patient) {
      throw new DomainError("NOT_FOUND", "Patient not found", 404);
    }

    if (!canViewClinicalData(actor) && actor.role !== "patient") {
      const {
        allergies: _allergies,
        triggers: _triggers,
        medicalHistorySummary: _med,
        fitzpatrickType: _fitz,
        primaryConcern: _concern,
        ...demographics
      } = patient;
      void _allergies;
      void _triggers;
      void _med;
      void _fitz;
      void _concern;
      return NextResponse.json({ patient: demographics });
    }

    return NextResponse.json({ patient });
  } catch (err) {
    return handleApiError(err);
  }
}
