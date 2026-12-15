import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  SendCommunicationSchema,
  sendFollowUpCommunication,
} from "@/lib/repositories/drop-off-radar";
import { requirePermission } from "@/lib/rbac";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "followup:contact");
    const body = SendCommunicationSchema.parse(await req.json());
    const result = await sendFollowUpCommunication(actor, body);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
