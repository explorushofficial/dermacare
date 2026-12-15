import { connection, NextRequest, NextResponse } from "next/server";
import { CLINIC_DOCTOR } from "@/data/public-site";
import { handleSchedulingError } from "@/lib/scheduling/api-response";
import {
  requireSchedulingActor,
  requireSchedulingPermission,
} from "@/lib/scheduling/auth";
import { SchedulingStateError } from "@/lib/scheduling/state-machine";
import {
  addDoctorLeaveWithConflictCheck,
  CreateLeaveSchema,
  getDoctorAvailabilityAndLeaves,
  removeDoctorLeave,
  saveDoctorAvailability,
  UpsertAvailabilitySchema,
} from "@/lib/repositories/scheduling";

export async function GET(req: NextRequest) {
  await connection();
  try {
    const actor = await requireSchedulingActor(req);
    requireSchedulingPermission(actor, "availability:view");

    const sp = req.nextUrl.searchParams;
    const doctorId = sp.get("doctorId") || actor.doctorId || CLINIC_DOCTOR.id;
    const branchId = sp.get("branchId") || "branch_indiranagar";

    const result = await getDoctorAvailabilityAndLeaves(
      actor.clinicId,
      doctorId,
      branchId
    );
    return NextResponse.json({ data: result });
  } catch (err) {
    return handleSchedulingError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const actor = await requireSchedulingActor(req);
    requireSchedulingPermission(actor, "availability:manage");
    const body = UpsertAvailabilitySchema.parse(await req.json());
    const result = await saveDoctorAvailability(actor, body);
    return NextResponse.json({ data: result });
  } catch (err) {
    return handleSchedulingError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSchedulingActor(req);
    requireSchedulingPermission(actor, "availability:leave_manage");
    const body = CreateLeaveSchema.parse(await req.json());
    const result = await addDoctorLeaveWithConflictCheck(actor, body);
    return NextResponse.json({ data: result }, { status: result.saved ? 201 : 200 });
  } catch (err) {
    return handleSchedulingError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const actor = await requireSchedulingActor(req);
    requireSchedulingPermission(actor, "availability:leave_manage");
    const sp = req.nextUrl.searchParams;
    const doctorId = sp.get("doctorId") || actor.doctorId || CLINIC_DOCTOR.id;
    const leaveId = sp.get("leaveId");
    if (!leaveId) {
      throw new SchedulingStateError("MISSING_LEAVE_ID", "leaveId is required", 400);
    }
    await removeDoctorLeave(actor, doctorId, leaveId);
    return NextResponse.json({ data: { removed: true } });
  } catch (err) {
    return handleSchedulingError(err);
  }
}
