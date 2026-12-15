import { connection, NextRequest, NextResponse } from "next/server";
import { DomainError, assertPatientScope, handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  CreateConsentSchema,
  RevokeConsentSchema,
  listPatientConsents,
  recordPatientConsent,
  revokePatientConsent,
} from "@/lib/repositories/skin-journey";
import { hasPermission, RbacError } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    const patientId = req.nextUrl.searchParams.get("patientId");
    if (!patientId) {
      throw new DomainError("PATIENT_ID_REQUIRED", "patientId is required", 400);
    }
    assertPatientScope(actor, patientId);
    if (
      actor.role !== "patient" &&
      !hasPermission(actor, "photo:read") &&
      !hasPermission(actor, "patient:read")
    ) {
      throw new RbacError("FORBIDDEN", "Access to consent records denied", 403);
    }

    const consents = await listPatientConsents(actor.clinicId, patientId);
    return NextResponse.json({ consents });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    if (
      actor.role !== "patient" &&
      !hasPermission(actor, "photo:write") &&
      !hasPermission(actor, "patient:write")
    ) {
      throw new RbacError("FORBIDDEN", "Not authorized to record consent", 403);
    }
    const body = CreateConsentSchema.parse(await req.json());
    const consent = await recordPatientConsent(actor, body);
    return NextResponse.json({ consent }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    if (
      actor.role !== "patient" &&
      !hasPermission(actor, "photo:write") &&
      !hasPermission(actor, "patient:write")
    ) {
      throw new RbacError("FORBIDDEN", "Not authorized to revoke consent", 403);
    }
    const body = RevokeConsentSchema.parse(await req.json());
    const consent = await revokePatientConsent(actor, body);
    return NextResponse.json({ consent });
  } catch (err) {
    return handleApiError(err);
  }
}
