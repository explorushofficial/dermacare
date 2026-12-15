import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { assertPatientScope } from "../src/lib/api-response";
import type { AuthenticatedActor } from "../src/lib/firebase/auth";
import {
  buildPatientSkinPassport,
  createPatientPortalMessage,
  getAuthorizedPatientPrescription,
} from "../src/lib/repositories/passport";
import { canActorViewPhoto } from "../src/lib/repositories/skin-journey";
import { POST as clinicStaffLoginPost } from "../src/app/api/auth/login/route";
import {
  getMissingClientFirebaseVars,
  isClientFirebaseReady,
} from "../src/lib/firebase/client";
import { RbacError, hasPermission } from "../src/lib/rbac";
import type { ClinicalPhoto } from "../src/types/domain";

function makePatientActor(patientId: string): AuthenticatedActor {
  return {
    userId: `uid_${patientId}`,
    clinicId: "dr-meera-patil-clinic",
    role: "patient",
    displayName: "Demo Patient",
    email: "patient@example.in",
    patientId,
    branchIds: ["indiranagar-main"],
    membershipId: `uid_${patientId}__dr-meera-patil-clinic`,
  };
}

function makePhoto(overrides: Partial<ClinicalPhoto> = {}): ClinicalPhoto {
  return {
    id: "ph_1",
    clinicId: "dr-meera-patil-clinic",
    patientId: "pat_1",
    bodyArea: "face",
    anatomicalView: "front",
    captureDate: "2026-12-10T10:00:00.000Z",
    uploaderId: "doc_1",
    uploaderName: "Dr. Meera Patil",
    photographerId: "doc_1",
    photographerName: "Dr. Meera Patil",
    consentRecordId: "con_1",
    storageKey: "clinics/dr-meera-patil-clinic/patients/pat_1/photos/ph_1.jpg",
    mimeType: "image/jpeg",
    sizeBytes: 1024,
    approvalStatus: "approved",
    sharedWithPatient: true,
    createdAt: "2026-12-10T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

describe("Feature 6 — Patient Skin Passport Authorization & Isolation", () => {
  it("blocks patient from accessing another patient's record scope", () => {
    const pat1 = makePatientActor("pat_1");
    assert.doesNotThrow(() => assertPatientScope(pat1, "pat_1"));
    assert.throws(
      () => assertPatientScope(pat1, "pat_2"),
      (err: unknown) => err instanceof RbacError && err.statusCode === 403
    );
  });

  it("allows patient photo access ONLY when approved, sharedWithPatient=true, same clinic & own patientId", () => {
    const pat1 = makePatientActor("pat_1");
    assert.equal(canActorViewPhoto(pat1, makePhoto()), true);
    assert.equal(
      canActorViewPhoto(pat1, makePhoto({ sharedWithPatient: false })),
      false
    );
    assert.equal(
      canActorViewPhoto(pat1, makePhoto({ approvalStatus: "pending_approval" })),
      false
    );
    assert.equal(
      canActorViewPhoto(pat1, makePhoto({ patientId: "pat_2" })),
      false
    );
    assert.equal(
      canActorViewPhoto(pat1, makePhoto({ clinicId: "other-clinic" })),
      false
    );
  });

  it("rejects non-patient actors from calling Skin Passport patient endpoints", async () => {
    const staffActor: AuthenticatedActor = {
      userId: "staff_1",
      clinicId: "dr-meera-patil-clinic",
      role: "receptionist",
      displayName: "Anjali Rao",
      email: "reception@dermacare.in",
      branchIds: ["indiranagar-main"],
      membershipId: "staff_1__dr-meera-patil-clinic",
    };

    await assert.rejects(
      () => buildPatientSkinPassport(staffActor),
      (err: unknown) =>
        err instanceof Error && err.message.includes("active patient membership")
    );
    await assert.rejects(
      () => getAuthorizedPatientPrescription(staffActor, "rx_1"),
      (err: unknown) =>
        err instanceof Error && err.message.includes("Patient session required")
    );
    await assert.rejects(
      () => createPatientPortalMessage(staffActor, { body: "Test" }),
      (err: unknown) =>
        err instanceof Error && err.message.includes("Patient session required")
    );
  });

  it("prevents receptionist from accessing doctor prescriptions and enforces rules files", () => {
    assert.equal(hasPermission({ role: "receptionist" }, "prescription:write"), false);
    assert.equal(hasPermission({ role: "dermatologist" }, "prescription:write"), true);

    const firestoreRules = fs.readFileSync(
      path.join(process.cwd(), "firestore.rules"),
      "utf8"
    );
    const storageRules = fs.readFileSync(
      path.join(process.cwd(), "storage.rules"),
      "utf8"
    );
    assert.ok(firestoreRules.includes("match /prescriptions/{rxId}"));
    assert.ok(firestoreRules.includes("match /clinicMessages/{msgId}"));
    assert.ok(firestoreRules.includes("resource.data.sharedWithPatient == true"));
    assert.ok(storageRules.includes("allow read, write: if false;"));
  });

  it("keeps staff login separate and blocks demo patient login on /api/auth/login", async () => {
    const req = new Request("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "patient", email: "patient@example.in" }),
    });
    const res = await clinicStaffLoginPost(req);
    assert.equal(res.status, 403);
    const json = (await res.json()) as { error?: { code?: string } };
    assert.equal(json.error?.code, "PATIENT_FIREBASE_REQUIRED");

    // In unconfigured local test environment, client config reports missing NEXT_PUBLIC_FIREBASE_* vars honestly
    if (!process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
      assert.equal(isClientFirebaseReady(), false);
      assert.ok(getMissingClientFirebaseVars().includes("NEXT_PUBLIC_FIREBASE_API_KEY"));
    }
  });
});
