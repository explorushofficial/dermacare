import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  buildDropOffRadarDashboard,
  runDropOffRuleScanForClinic,
} from "@/lib/repositories/drop-off-radar";
import { requirePermission } from "@/lib/rbac";

const ScanSchema = z.object({
  referenceDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    requirePermission(actor, "followup:read");
    const patientId = req.nextUrl.searchParams.get("patientId") || undefined;
    const bundle = await buildDropOffRadarDashboard(actor, patientId);
    return NextResponse.json(bundle);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "followup:write");
    let referenceDate: string | undefined;
    try {
      const body = ScanSchema.parse(await req.json());
      referenceDate = body.referenceDate;
    } catch {
      // Allow empty POST body for default today scan
    }
    const result = await runDropOffRuleScanForClinic(actor, referenceDate);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
