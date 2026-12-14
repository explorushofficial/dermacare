import { connection, NextRequest, NextResponse } from "next/server";
import { SINGLE_CLINIC_ID } from "@/data/public-site";
import { handleSchedulingError } from "@/lib/scheduling/api-response";
import { getSchedulingCatalog } from "@/lib/repositories/scheduling";

export async function GET(req: NextRequest) {
  await connection();
  try {
    const clinicId =
      req.nextUrl.searchParams.get("clinicId") || SINGLE_CLINIC_ID;
    const catalog = await getSchedulingCatalog(clinicId);
    return NextResponse.json({ data: catalog });
  } catch (err) {
    return handleSchedulingError(err);
  }
}
