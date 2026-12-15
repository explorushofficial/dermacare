import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, handleApiError } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireSessionActor } from "@/lib/firebase/auth";
import { COLLECTIONS, getClinicDocument, nowIso } from "@/lib/firebase/firestore";
import { requirePermission } from "@/lib/rbac";
import type { Prescription } from "@/types/domain";

const PatchPrescriptionSchema = z.object({
  status: z.enum(["draft", "issued", "revoked"]).optional(),
  sharedWithPatient: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ prescriptionId: string }> }
) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "prescription:write");

    const { prescriptionId } = await context.params;
    const existing = await getClinicDocument<Prescription>(
      COLLECTIONS.prescriptions,
      actor.clinicId,
      prescriptionId
    );
    if (!existing) {
      throw new DomainError("NOT_FOUND", "Prescription not found", 404);
    }

    const input = PatchPrescriptionSchema.parse(await req.json());
    const nextStatus = input.status ?? existing.status;
    const nextShared =
      nextStatus === "issued"
        ? (input.sharedWithPatient ?? existing.sharedWithPatient)
        : false;
    const now = nowIso();

    await getAdminDb()
      .collection(COLLECTIONS.prescriptions)
      .doc(prescriptionId)
      .update({
        status: nextStatus,
        sharedWithPatient: nextShared,
        sharedAt: nextShared ? existing.sharedAt ?? now : null,
        updatedAt: now,
      });

    await writeAuditLog({
      clinicId: actor.clinicId,
      actorId: actor.userId,
      actorName: actor.displayName,
      role: actor.role,
      action: "prescription.updated",
      entityType: "Prescription",
      entityId: prescriptionId,
      patientId: existing.patientId,
      summary: `Updated prescription ${prescriptionId} (status=${nextStatus}, shared=${nextShared})`,
    });

    return NextResponse.json({
      prescription: {
        ...existing,
        status: nextStatus,
        sharedWithPatient: nextShared,
        updatedAt: now,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
