import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  canViewClinicalData,
  hasPermission,
  RbacError,
  requirePermission,
  type SessionActor,
} from "../src/lib/rbac";
import { assertSameTenant, withTenant } from "../src/lib/tenant";
import { getIntegrationStatuses } from "../src/lib/env";
import {
  DEMO_APPOINTMENTS,
  DEMO_CLINICS,
  DEMO_DOCTORS,
  DEMO_PATIENTS,
} from "../src/data/demo-foundation";

describe("Stage 1 Foundation — RBAC & Tenant Isolation", () => {
  it("blocks patient and receptionist from clinical endpoints", () => {
    assert.equal(hasPermission({ role: "patient" }, "clinical:read"), false);
    assert.equal(hasPermission({ role: "receptionist" }, "clinical:read"), false);
    assert.equal(canViewClinicalData({ role: "receptionist" }), false);
    assert.equal(canViewClinicalData({ role: "dermatologist" }), true);

    const receptionistActor: SessionActor = {
      userId: "u1",
      clinicId: "c1",
      role: "receptionist",
      displayName: "Front Desk",
      email: "desk@clinic.in",
    };

    assert.throws(
      () => requirePermission(receptionistActor, "clinical:read"),
      (err: unknown) => err instanceof RbacError && err.statusCode === 403
    );
  });

  it("supports per-user permission overrides", () => {
    const adminWithClinical = {
      role: "clinic_admin" as const,
      permissionsOverride: ["clinical:read" as const],
    };
    assert.equal(hasPermission(adminWithClinical, "clinical:read"), true);
  });

  it("injects clinicId and active soft-delete guard in withTenant()", () => {
    const query = withTenant("clinic_a", { status: "Active" });
    assert.equal(query.clinicId, "clinic_a");
    assert.equal(query.deletedAt, null);
    assert.equal(query.status, "Active");

    assert.throws(() => withTenant(""), /clinicId is required/);
    assert.throws(
      () => assertSameTenant("clinic_a", "clinic_b"),
      /Cross-tenant access denied/
    );
  });

  it("reports integrations accurately as Not connected when env vars are missing", () => {
    const statuses = getIntegrationStatuses();
    const whatsapp = statuses.find((s) => s.key === "whatsapp");
    assert.ok(whatsapp);
    assert.equal(whatsapp.connected, false);
    assert.match(whatsapp.detail, /Not connected/);
  });

  it("flags all demo entities with isDemo: true and guards doctor verification", () => {
    assert.ok(DEMO_CLINICS.every((c) => c.isDemo === true));
    assert.ok(DEMO_PATIENTS.every((p) => p.isDemo === true));
    assert.ok(DEMO_APPOINTMENTS.every((a) => a.isDemo === true));

    for (const doc of DEMO_DOCTORS) {
      if (doc.verificationStatus === "verified") {
        assert.ok(doc.registrationNo && doc.registrationNo.length > 0);
      }
    }
  });
});
