import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/clinic-auth";

export async function GET() {
  const session = await getServerSession();
  return NextResponse.json({ data: session });
}
