import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getIntegrationStatuses } from "../src/lib/env";
import { serializeValue } from "../src/lib/firebase/firestore";

describe("Firebase Connection Configuration", () => {
  it("exposes Firestore, Firebase Auth, and Firebase Storage integration statuses", () => {
    const statuses = getIntegrationStatuses();
    assert.ok(statuses.some((s) => s.key === "database"));
    assert.ok(statuses.some((s) => s.key === "firebase_auth"));
    assert.ok(statuses.some((s) => s.key === "storage"));
  });

  it("serializes nested Dates cleanly for Firestore responses", () => {
    const out = serializeValue({
      at: new Date("2026-12-14T00:00:00.000Z"),
      list: [{ when: new Date("2026-12-14T01:00:00.000Z") }],
    }) as { at: string; list: Array<{ when: string }> };

    assert.equal(out.at, "2026-12-14T00:00:00.000Z");
    assert.equal(out.list[0]?.when, "2026-12-14T01:00:00.000Z");
  });
});
