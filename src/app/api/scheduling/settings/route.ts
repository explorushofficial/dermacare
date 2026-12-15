import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { nowIso, serializeDoc } from "@/lib/firebase/firestore";
import { handleSchedulingError } from "@/lib/scheduling/api-response";
import {
  getOptionalSchedulingActor,
  mapAuthRoleToUserRole,
  requireSchedulingActor,
  requireSchedulingPermission,
} from "@/lib/scheduling/auth";
import {
  clinicSubcollection,
  computeSchedulingAnalytics,
  ensureClinicSchedulingSeeded,
  getSchedulingCatalog,
} from "@/lib/repositories/scheduling";
import { SINGLE_CLINIC_ID } from "@/data/public-site";
import type { ReminderJob, WaitlistEntry } from "@/types/scheduling";

const UpdateAdminSchedulingSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_settings"),
    payload: z.object({
      cancellationWindowHours: z.number().int().min(0).max(72),
      rescheduleWindowHours: z.number().int().min(0).max(72),
      advanceBookingDays: z.number().int().min(1).max(180),
      minBookingNoticeMin: z.number().int().min(0).max(1440),
      allowWalkInOverride: z.boolean(),
      queueTokenPrefix: z.string().min(1).max(6),
      reminderIntervals: z.array(z.enum(["24h_before", "2h_before"])),
    }),
  }),
  z.object({
    action: z.literal("upsert_appointment_type"),
    payload: z.object({
      id: z.string().min(1),
      name: z.string().min(2).max(100),
      description: z.string().max(400),
      durationMin: z.number().int().min(5).max(180),
      bufferAfterMin: z.number().int().min(0).max(60),
      pricePaise: z.number().int().min(0).optional(),
      requiresRoom: z.boolean().default(false),
      active: z.boolean().default(true),
      branchIds: z.array(z.string()).min(1),
      eligibleDoctorIds: z.array(z.string()).min(1),
      consultationModes: z.array(z.enum(["In-clinic", "Online"])).min(1),
    }),
  }),
  z.object({
    action: z.literal("upsert_branch"),
    payload: z.object({
      id: z.string().min(1),
      name: z.string().min(2).max(120),
      address: z.string().min(5).max(300),
      city: z.string().min(2).max(80),
      phone: z.string().min(6).max(30),
      timezone: z.string().min(3).max(60).default("Asia/Kolkata"),
      operatingStart: z.string().regex(/^\d{2}:\d{2}$/),
      operatingEnd: z.string().regex(/^\d{2}:\d{2}$/),
      rooms: z.array(z.string()).default(["Consult Room 1"]),
      active: z.boolean().default(true),
    }),
  }),
]);

const JoinWaitlistSchema = z.object({
  clinicId: z.string().default(SINGLE_CLINIC_ID),
  branchId: z.string().min(1),
  doctorId: z.string().min(1),
  appointmentTypeId: z.string().min(1),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  patientName: z.string().min(2).max(120),
  patientMobile: z.string().min(8).max(20),
});

export async function GET(req: NextRequest) {
  await connection();
  try {
    const actor = await requireSchedulingActor(req);
    requireSchedulingPermission(actor, "scheduling:settings_view");

    const sp = req.nextUrl.searchParams;
    const [catalog, analytics, waitlistSnap, remSnap] = await Promise.all([
      getSchedulingCatalog(actor.clinicId),
      computeSchedulingAnalytics(actor, {
        branchId: sp.get("branchId") || undefined,
        doctorId: sp.get("doctorId") || undefined,
        dateFrom: sp.get("dateFrom") || undefined,
        dateTo: sp.get("dateTo") || undefined,
      }),
      clinicSubcollection(actor.clinicId, "waitlist").get(),
      clinicSubcollection(actor.clinicId, "reminderJobs").limit(50).get(),
    ]);

    return NextResponse.json({
      data: {
        ...catalog,
        analytics,
        waitlist: waitlistSnap.docs.map((d) =>
          serializeDoc<WaitlistEntry>(d.id, d.data())
        ),
        reminders: remSnap.docs.map((d) =>
          serializeDoc<ReminderJob>(d.id, d.data())
        ),
      },
    });
  } catch (err) {
    return handleSchedulingError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const actor = await requireSchedulingActor(req);
    requireSchedulingPermission(actor, "scheduling:settings_manage");
    await ensureClinicSchedulingSeeded(actor.clinicId);
    const body = UpdateAdminSchedulingSchema.parse(await req.json());
    const now = nowIso();
    const role = mapAuthRoleToUserRole(actor.role);

    if (body.action === "update_settings") {
      await clinicSubcollection(actor.clinicId, "schedulingSettings")
        .doc("config")
        .set(
          {
            ...body.payload,
            updatedAt: now,
            updatedById: actor.uid,
          },
          { merge: true }
        );
      await writeAuditLog({
        clinicId: actor.clinicId,
        actorId: actor.uid,
        actorName: actor.displayName,
        role,
        action: "scheduling_settings.updated",
        entityType: "SchedulingSettings",
        entityId: "config",
        summary: `Updated clinic scheduling policy settings`,
      });
    } else if (body.action === "upsert_appointment_type") {
      await clinicSubcollection(actor.clinicId, "appointmentTypes")
        .doc(body.payload.id)
        .set(
          {
            ...body.payload,
            clinicId: actor.clinicId,
            updatedAt: now,
          },
          { merge: true }
        );
      await writeAuditLog({
        clinicId: actor.clinicId,
        actorId: actor.uid,
        actorName: actor.displayName,
        role,
        action: "appointment_type.updated",
        entityType: "AppointmentType",
        entityId: body.payload.id,
        summary: `Configured appointment type '${body.payload.name}' (${body.payload.durationMin} min)`,
      });
    } else if (body.action === "upsert_branch") {
      await clinicSubcollection(actor.clinicId, "branches")
        .doc(body.payload.id)
        .set(
          {
            id: body.payload.id,
            clinicId: actor.clinicId,
            name: body.payload.name,
            address: body.payload.address,
            city: body.payload.city,
            phone: body.payload.phone,
            timezone: body.payload.timezone,
            operatingHours: {
              start: body.payload.operatingStart,
              end: body.payload.operatingEnd,
              openDays: [1, 2, 3, 4, 5, 6],
            },
            rooms: body.payload.rooms,
            active: body.payload.active,
          },
          { merge: true }
        );
      await writeAuditLog({
        clinicId: actor.clinicId,
        actorId: actor.uid,
        actorName: actor.displayName,
        role,
        action: "clinic_branch.updated",
        entityType: "ClinicBranch",
        entityId: body.payload.id,
        summary: `Updated branch '${body.payload.name}' operating hours`,
      });
    }

    const catalog = await getSchedulingCatalog(actor.clinicId);
    return NextResponse.json({ data: catalog });
  } catch (err) {
    return handleSchedulingError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await getOptionalSchedulingActor(req);
    const body = JoinWaitlistSchema.parse(await req.json());
    const clinicId = actor?.clinicId || body.clinicId || SINGLE_CLINIC_ID;
    await ensureClinicSchedulingSeeded(clinicId);
    const now = nowIso();
    const ref = clinicSubcollection(clinicId, "waitlist").doc();
    const entry: WaitlistEntry = {
      id: ref.id,
      clinicId,
      branchId: body.branchId,
      doctorId: body.doctorId,
      appointmentTypeId: body.appointmentTypeId,
      preferredDate: body.preferredDate,
      patientId: actor?.patientId || actor?.uid || ref.id,
      patientName: body.patientName.trim(),
      patientMobile: body.patientMobile.trim(),
      status: "waiting",
      createdAt: now,
      updatedAt: now,
    };
    await ref.set(entry);
    return NextResponse.json({ data: { waitlistEntry: entry } }, { status: 201 });
  } catch (err) {
    return handleSchedulingError(err);
  }
}
