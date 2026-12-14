import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { nowIso } from "@/lib/firebase/firestore";
import { handleSchedulingError } from "@/lib/scheduling/api-response";
import {
  mapAuthRoleToUserRole,
  requireSchedulingActor,
  requireSchedulingPermission,
} from "@/lib/scheduling/auth";
import {
  clinicSubcollection,
  getLiveQueueBoard,
  transitionAppointmentStatus,
} from "@/lib/repositories/scheduling";

const QueueActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("call_next"),
    appointmentId: z.string().min(1),
    roomId: z.string().optional(),
  }),
  z.object({
    action: z.literal("complete"),
    appointmentId: z.string().min(1),
  }),
  z.object({
    action: z.literal("remove"),
    appointmentId: z.string().min(1),
    reason: z.string().min(3).max(300),
  }),
]);

export async function GET(req: NextRequest) {
  await connection();
  try {
    const actor = await requireSchedulingActor(req);
    requireSchedulingPermission(actor, "queue:view");

    const sp = req.nextUrl.searchParams;
    const board = await getLiveQueueBoard(
      actor,
      sp.get("date") || undefined,
      sp.get("branchId") || undefined
    );
    return NextResponse.json({ data: board });
  } catch (err) {
    return handleSchedulingError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireSchedulingActor(req);
    requireSchedulingPermission(actor, "queue:manage");
    const body = QueueActionSchema.parse(await req.json());

    if (body.action === "call_next") {
      const updated = await transitionAppointmentStatus(actor, {
        appointmentId: body.appointmentId,
        nextStatus: "In Consultation",
        roomId: body.roomId,
      });
      return NextResponse.json({ data: { appointment: updated } });
    }

    if (body.action === "complete") {
      const updated = await transitionAppointmentStatus(actor, {
        appointmentId: body.appointmentId,
        nextStatus: "Completed",
      });
      return NextResponse.json({ data: { appointment: updated } });
    }

    await clinicSubcollection(actor.clinicId, "queueEntries")
      .doc(body.appointmentId)
      .set(
        {
          status: "Removed",
          removeReason: body.reason,
          updatedAt: nowIso(),
        },
        { merge: true }
      );

    await writeAuditLog({
      clinicId: actor.clinicId,
      actorId: actor.uid,
      actorName: actor.displayName,
      role: mapAuthRoleToUserRole(actor.role),
      action: "queue.entry_removed",
      entityType: "QueueEntry",
      entityId: body.appointmentId,
      reason: body.reason,
      summary: `Removed queue entry for ${body.appointmentId}: ${body.reason}`,
    });

    return NextResponse.json({ data: { removed: true } });
  } catch (err) {
    return handleSchedulingError(err);
  }
}
