import { connection, NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getSessionActor, listUserMemberships } from "@/lib/firebase/auth";

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await getSessionActor(req);
    if (!actor) {
      return NextResponse.json({ authenticated: false, actor: null });
    }
    const memberships = await listUserMemberships(actor.userId);
    return NextResponse.json({
      authenticated: true,
      actor,
      memberships: memberships.map((m) => ({
        clinicId: m.clinicId,
        role: m.role,
        branchIds: m.branchIds,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
