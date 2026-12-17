import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleSchedulingError } from "@/lib/scheduling/api-response";
import { requireSchedulingActor } from "@/lib/scheduling/auth";
import {
  listNotificationsForActor,
  markNotificationReadForActor,
} from "@/lib/repositories/scheduling";

const MarkReadSchema = z.object({
  notificationId: z.string().optional(),
});

export async function GET(req: NextRequest) {
  await connection();
  try {
    const actor = await requireSchedulingActor(req);
    const notifications = await listNotificationsForActor(actor);
    return NextResponse.json({ data: { notifications } });
  } catch (err) {
    return handleSchedulingError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireSchedulingActor(req);
    const body = MarkReadSchema.parse(await req.json().catch(() => ({})));
    await markNotificationReadForActor(actor, body.notificationId);
    const notifications = await listNotificationsForActor(actor);
    return NextResponse.json({ data: { notifications } });
  } catch (err) {
    return handleSchedulingError(err);
  }
}
