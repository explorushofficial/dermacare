import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleSchedulingError } from "@/lib/scheduling/api-response";
import {
  mapAuthRoleToUserRole,
  requireSchedulingActor,
  requireSchedulingPermission,
} from "@/lib/scheduling/auth";
import {
  getAppointmentDetailsForActor,
  listAppointmentsForActor,
  rescheduleAppointment,
  RescheduleAppointmentSchema,
  transitionAppointmentStatus,
  TransitionStatusSchema,
} from "@/lib/repositories/scheduling";
import type { AppointmentStatus } from "@/types/scheduling";

const PatchAppointmentSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("transition"),
    payload: TransitionStatusSchema,
  }),
  z.object({
    action: z.literal("reschedule"),
    payload: RescheduleAppointmentSchema,
  }),
]);

export async function GET(req: NextRequest) {
  await connection();
  try {
    const actor = await requireSchedulingActor(req);
    requireSchedulingPermission(actor, "appointment:view");

    const sp = req.nextUrl.searchParams;
    const appointmentId = sp.get("appointmentId");
    if (appointmentId) {
      const details = await getAppointmentDetailsForActor(actor, appointmentId);
      return NextResponse.json({ data: details });
    }

    const appointments = await listAppointmentsForActor(actor, {
      branchId: sp.get("branchId") || undefined,
      doctorId: sp.get("doctorId") || undefined,
      patientId: sp.get("patientId") || undefined,
      status: (sp.get("status") as AppointmentStatus) || undefined,
      dateFrom: sp.get("dateFrom") || undefined,
      dateTo: sp.get("dateTo") || undefined,
    });

    return NextResponse.json({ data: { appointments } });
  } catch (err) {
    return handleSchedulingError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireSchedulingActor(req);
    const body = PatchAppointmentSchema.parse(await req.json());
    const role = mapAuthRoleToUserRole(actor.role);

    if (body.action === "transition") {
      const next = body.payload.nextStatus;
      if (next === "Confirmed") requireSchedulingPermission(actor, "appointment:confirm");
      else if (next === "Checked In") requireSchedulingPermission(actor, "appointment:checkin");
      else if (next === "In Consultation" || next === "Completed") {
        requireSchedulingPermission(actor, "appointment:complete");
      } else if (next === "No Show") requireSchedulingPermission(actor, "appointment:no_show");
      else if (next === "Cancelled") requireSchedulingPermission(actor, "appointment:cancel");
      else if (role !== "patient") requireSchedulingPermission(actor, "appointment:write");

      const updated = await transitionAppointmentStatus(actor, body.payload);
      return NextResponse.json({ data: { appointment: updated } });
    }

    requireSchedulingPermission(actor, "appointment:reschedule");
    const rescheduled = await rescheduleAppointment(actor, body.payload);
    return NextResponse.json({ data: { appointment: rescheduled } });
  } catch (err) {
    return handleSchedulingError(err);
  }
}
