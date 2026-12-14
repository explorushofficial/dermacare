import fs from "node:fs";
import path from "node:path";
import { getIntegrationStatuses } from "../src/lib/env";

const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envPath);
}

const statuses = getIntegrationStatuses();
for (const item of statuses) {
  console.log(
    `[${item.connected ? "OK" : "--"}] ${item.name}: ${item.mode} — ${item.detail}`
  );
}
