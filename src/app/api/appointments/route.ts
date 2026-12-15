import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { assertPatientScope, handleApiError } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  COLLECTIONS,
  listClinicDocs,
  listClinicDocsForPatient,
  nowIso,
} from "@/lib/firebase/firestore";
import {
  getPatientInClinic,
  updateAppointmentStatusInClinic,
} from "@/lib/repositories/core";
import {
  createIdempotentFollowUpTask,
  getClinicFollowUpRule,
} from "@/lib/repositories/drop-off-radar";
import { requirePermission } from "@/lib/rbac";
import type { Appointment } from "@/types/domain";

const CreateAppointmentSchema = z.object({
  branchId: z.string().min(1),
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  patientCode: z.string().min(1),
  doctorId: z.string().min(1),
  doctorName: z.string().min(1),
  startAt: z.string().min(1),
  durationMin: z.number().int().min(5).max(240).default(20),
  serviceName: z.string().min(1),
  visitType: z.enum(["In-Clinic", "Walk-In", "Follow-up"]).default("In-Clinic"),
  operationalNote: z.string().max(500).optional(),
});

const UpdateAppointmentStatusSchema = z.object({
  appointmentId: z.string().min(1),
  status: z.enum([
    "Pending",
    "Confirmed",
    "Checked In",
    "In Consultation",
    "Completed",
    "Cancelled",
    "No Show",
  ]),
});

export async function GET(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "appointment:read");

    const patientIdParam = req.nextUrl.searchParams.get("patientId");
    if (actor.role === "patient") {
      if (!actor.patientId) {
        return NextResponse.json({ appointments: [] });
      }
      if (patientIdParam) {
        assertPatientScope(actor, patientIdParam);
      }
    }

    const effectivePatientId =
      actor.role === "patient" ? actor.patientId : patientIdParam;
    const rows = effectivePatientId
      ? await listClinicDocsForPatient<Appointment>(
          COLLECTIONS.appointments,
          actor.clinicId,
          effectivePatientId
        )
      : await listClinicDocs<Appointment>(COLLECTIONS.appointments, actor.clinicId);
    const appointments = rows
      .sort((a, b) => b.startAt.localeCompare(a.startAt))
      .slice(0, 100);
    return NextResponse.json({ appointments });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "appointment:write");

    const input = CreateAppointmentSchema.parse(await req.json());
    const db = getAdminDb();
    const now = nowIso();
    const docRef = db.collection(COLLECTIONS.appointments).doc();

    const appointment: Omit<Appointment, "id"> = {
      clinicId: actor.clinicId,
      branchId: input.branchId,
      patientId: input.patientId,
      patientName: input.patientName,
      patientCode: input.patientCode,
      doctorId: input.doctorId,
      doctorName: input.doctorName,
      startAt: input.startAt,
      durationMin: input.durationMin,
      serviceName: input.serviceName,
      visitType: input.visitType,
      status: "Confirmed",
      operationalNote: input.operationalNote,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await docRef.set(appointment);
    await writeAuditLog({
      clinicId: actor.clinicId,
      actorId: actor.userId,
      actorName: actor.displayName,
      role: actor.role,
      action: "appointment.created",
      entityType: "Appointment",
      entityId: docRef.id,
      patientId: input.patientId,
      summary: `Booked ${input.serviceName} for ${input.patientName} with ${input.doctorName}`,
    });

    return NextResponse.json(
      { appointment: { id: docRef.id, ...appointment } },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "appointment:write");

    const { appointmentId, status } = UpdateAppointmentStatusSchema.parse(
      await req.json()
    );
    const appointment = await updateAppointmentStatusInClinic(
      actor,
      appointmentId,
      status
    );

    if (status === "No Show") {
      const [patient, rules] = await Promise.all([
        getPatientInClinic(actor.clinicId, appointment.patientId),
        getClinicFollowUpRule(actor.clinicId),
      ]);
      await createIdempotentFollowUpTask(actor, {
        patientId: appointment.patientId,
        patientName: appointment.patientName,
        patientCode: patient?.patientCode ?? appointment.patientCode,
        branchId: appointment.branchId,
        triggerRule: "C_missed_appointment",
        idempotencyKey: `apt_noshow:${appointment.id}`,
        triggerReason: `Appointment '${appointment.serviceName}' on ${appointment.startAt.slice(0, 10)} marked No Show.`,
        priority: rules.rulePriorities.C_missed_appointment,
        priorityReason: "Missed appointment requires rebooking outreach.",
        dueDate: new Date().toISOString().slice(0, 10),
        relatedAppointmentId: appointment.id,
      });
    }

    return NextResponse.json({ appointment });
  } catch (err) {
    return handleApiError(err);
  }
}
