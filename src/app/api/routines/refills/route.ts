import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  RefillResponseSchema,
  adjustProductUsageQuantity,
  runRefillReminderEvaluation,
  submitPatientRefillResponse,
} from "@/lib/repositories/routines";
import { hasPermission, RbacError, requirePermission } from "@/lib/rbac";

const AdjustUsageSchema = z.object({
  action: z.literal("adjust_usage"),
  usageId: z.string().min(1),
  estimatedRemainingQuantity: z.number().min(0),
});

const EvaluateRemindersSchema = z.object({
  action: z.literal("evaluate_reminders"),
  referenceDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    const raw = (await req.json()) as Record<string, unknown>;

    if (raw.action === "adjust_usage") {
      if (
        !hasPermission(actor, "routine:complete") &&
        !hasPermission(actor, "routine:write")
      ) {
        throw new RbacError("FORBIDDEN", "Not authorized to adjust usage", 403);
      }
      const input = AdjustUsageSchema.parse(raw);
      const usage = await adjustProductUsageQuantity(
        actor,
        input.usageId,
        input.estimatedRemainingQuantity
      );
      return NextResponse.json({ usage });
    }

    if (raw.action === "evaluate_reminders") {
      requirePermission(actor, "routine:analytics");
      const input = EvaluateRemindersSchema.parse(raw);
      const result = await runRefillReminderEvaluation(
        actor,
        input.referenceDate
      );
      return NextResponse.json(result);
    }

    if (
      !hasPermission(actor, "routine:complete") &&
      !hasPermission(actor, "routine:write")
    ) {
      throw new RbacError(
        "FORBIDDEN",
        "Not authorized to submit refill responses",
        403
      );
    }
    const input = RefillResponseSchema.parse(raw);
    const refillRequest = await submitPatientRefillResponse(actor, input);
    return NextResponse.json({ refillRequest }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
