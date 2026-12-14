import { connection, NextRequest, NextResponse } from "next/server";
import { SINGLE_CLINIC_ID } from "@/data/public-site";
import { handleSchedulingError } from "@/lib/scheduling/api-response";
import { SchedulingStateError } from "@/lib/scheduling/state-machine";
import {
  DEFAULT_CLINIC_TIMEZONE,
  formatDateInTz,
} from "@/lib/scheduling/timezone";
import { computeLiveAvailability } from "@/lib/repositories/scheduling";

export async function GET(req: NextRequest) {
  await connection();
  try {
    const sp = req.nextUrl.searchParams;
    const clinicId = sp.get("clinicId") || SINGLE_CLINIC_ID;
    const branchId = sp.get("branchId") || "branch_indiranagar";
    const doctorId = sp.get("doctorId");
    const appointmentTypeId = sp.get("appointmentTypeId") || "type_first_consult";
    const dateYmd =
      sp.get("date") || formatDateInTz(new Date(), DEFAULT_CLINIC_TIMEZONE);
    const days = Number(sp.get("days") || "1");
    const roomId = sp.get("roomId") || undefined;

    if (!doctorId) {
      throw new SchedulingStateError(
        "MISSING_DOCTOR",
        "doctorId query parameter is required",
        400
      );
    }

    const result = await computeLiveAvailability({
      clinicId,
      branchId,
      doctorId,
      appointmentTypeId,
      dateYmd,
      days,
      roomId,
    });
    return NextResponse.json({ data: result });
  } catch (err) {
    return handleSchedulingError(err);
  }
}
