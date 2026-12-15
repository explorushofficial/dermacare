import { connection, NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import { buildPatientSkinPassport } from "@/lib/repositories/passport";

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    const passport = await buildPatientSkinPassport(actor);
    return NextResponse.json(passport);
  } catch (err) {
    return handleApiError(err);
  }
}
