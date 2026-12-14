import { connection, NextResponse } from "next/server";
import { getIntegrationStatuses } from "@/lib/env";

export async function GET() {
  await connection();
  const integrations = getIntegrationStatuses();
  const db = integrations.find((i) => i.key === "database");
  return NextResponse.json({
    ok: true,
    backend: "firebase",
    databaseConnected: Boolean(db?.connected),
    integrations,
  });
}
