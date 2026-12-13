import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  canAccessClinicFeature,
  createSessionToken,
  isClinicStaffRole,
  verifySessionToken,
} from "../src/lib/clinic-auth";
import { calculateProductRefill } from "../src/lib/refill";
import { DEFAULT_RADAR_RULES, runRadarDetection } from "../src/lib/radar";

describe("Clinic Auth & Role Access", () => {
  it("creates and verifies HMAC-signed session tokens", () => {
    const token = createSessionToken({
      uid: "u_doc",
      role: "doctor",
      displayName: "Dr. Meera Patil",
      email: "dr.meera@dermacare.in",
    });
    const decoded = verifySessionToken(token);
    assert.ok(decoded);
    assert.equal(decoded.role, "doctor");
    assert.equal(decoded.clinicId, "dr-meera-patil-clinic");
    assert.equal(verifySessionToken(`${token}tampered`), null);
  });

  it("enforces role permissions across Skin Journey, Routine CRM, and Drop-Off Radar", () => {
    assert.equal(isClinicStaffRole("patient"), false);
    assert.equal(canAccessClinicFeature("patient", "dashboard"), false);
    assert.equal(canAccessClinicFeature("receptionist", "skin-journey"), false);
    assert.equal(canAccessClinicFeature("receptionist", "routine-crm"), false);
    assert.equal(canAccessClinicFeature("receptionist", "drop-off-radar"), true);
    assert.equal(canAccessClinicFeature("doctor", "skin-journey"), true);
    assert.equal(canAccessClinicFeature("doctor", "routine-crm"), true);
    assert.equal(canAccessClinicFeature("clinicAdmin", "settings"), true);
  });
});

describe("Feature 2 — Smart Refill Calculation", () => {
  it("calculates 30 days supply and Day 25 reminder for 30 mL at 1 mL/day", () => {
    const res = calculateProductRefill({
      productName: "Barrier Serum",
      quantityPerUse: 1,
      quantityUnit: "mL",
      frequency: { kind: "daily" },
      periodsPerDay: 1,
      productSizeAmount: 30,
      productSizeUnit: "mL",
      startDateIso: "2026-12-01",
      leadDays: 5,
    });
    assert.equal(res.status, "calculated");
    if (res.status === "calculated") {
      assert.equal(res.supplyDays, 30);
      assert.equal(res.estimatedDepletionIso, "2026-12-31");
      assert.equal(res.reminderDateIso, "2026-12-26");
    }
  });

  it("halves daily usage for every-other-day frequency", () => {
    const res = calculateProductRefill({
      productName: "Adapalene Gel",
      quantityPerUse: 1,
      quantityUnit: "g",
      frequency: { kind: "everyNDays", n: 2 },
      periodsPerDay: 1,
      productSizeAmount: 15,
      productSizeUnit: "g",
      startDateIso: "2026-12-01",
      leadDays: 5,
    });
    assert.equal(res.status, "calculated");
    if (res.status === "calculated") {
      assert.equal(res.unitsPerDay, 0.5);
      assert.equal(res.supplyDays, 30);
    }
  });

  it("returns Not calculated when product size is missing", () => {
    const res = calculateProductRefill({
      productName: "Custom Cream",
      quantityPerUse: 1,
      quantityUnit: "g",
      frequency: { kind: "daily" },
      periodsPerDay: 1,
      startDateIso: "2026-12-01",
      leadDays: 5,
    });
    assert.equal(res.status, "not_calculated");
  });
});

describe("Feature 3 — Drop-Off Radar Detection", () => {
  it("flags overdue package session with exact daysOverdue and suppresses when future appointment exists", () => {
    const baseCandidate = {
      patientId: "p_1",
      patientName: "Demo Patient",
      patientCode: "PT-001",
      hasFutureAppointment: false,
      activePackage: {
        id: "pkg_1",
        name: "Peel Package",
        totalSessions: 6,
        usedSessions: 3,
        intervalDays: 14,
        daysSinceLastSession: 30,
      },
    };
    const tasks = runRadarDetection([baseCandidate], DEFAULT_RADAR_RULES);
    assert.equal(tasks.length, 1);
    assert.equal(tasks[0].daysOverdue, 30 - 14 - DEFAULT_RADAR_RULES.overdueGraceDays);
    assert.equal(tasks[0].dedupeKey, "p_1:overdueSession:pkg_1");

    const resolved = runRadarDetection(
      [{ ...baseCandidate, hasFutureAppointment: true }],
      DEFAULT_RADAR_RULES
    );
    assert.equal(resolved.length, 0);
  });
});
