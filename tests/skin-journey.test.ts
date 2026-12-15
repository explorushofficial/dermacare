import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  canActorViewPhoto,
  computeSkinJourneyMetrics,
  validateCompatibleComparisonPhotos,
} from "../src/lib/repositories/skin-journey";
import {
  BODY_REGIONS,
  CONSENT_TEMPLATES,
  DEFAULT_PHOTO_VIEWS,
  FACE_REGIONS,
} from "../src/config/skin-journey";
import type { AuthenticatedActor } from "../src/lib/firebase/auth";
import type { ClinicalPhoto, ClinicalObservation } from "../src/types/domain";

function makePhoto(overrides: Partial<ClinicalPhoto> = {}): ClinicalPhoto {
  return {
    id: "ph_1",
    clinicId: "clinic_1",
    patientId: "pat_1",
    bodyArea: "face",
    anatomicalView: "front",
    captureDate: "2026-12-01T10:00:00.000Z",
    uploaderId: "u_doc",
    uploaderName: "Dr. Meera",
    photographerId: "u_doc",
    photographerName: "Dr. Meera",
    consentRecordId: "con_1",
    storageKey: "clinics/clinic_1/patients/pat_1/photos/ph_1.jpg",
    mimeType: "image/jpeg",
    sizeBytes: 12000,
    approvalStatus: "pending_approval",
    sharedWithPatient: false,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

describe("Feature 01 — Visual Skin Journey & Proof Engine", () => {
  it("enforces strict patient visibility: only approved & shared photos for the owning patient", () => {
    const patientActor: AuthenticatedActor = {
      userId: "u_pat_1",
      clinicId: "clinic_1",
      role: "patient",
      displayName: "Kavya",
      email: "kavya@example.in",
      patientId: "pat_1",
      branchIds: ["b1"],
      membershipId: "m1",
    };

    const unapproved = makePhoto({
      approvalStatus: "pending_approval",
      sharedWithPatient: true,
    });
    const approvedNotShared = makePhoto({
      approvalStatus: "approved",
      sharedWithPatient: false,
    });
    const approvedAndShared = makePhoto({
      approvalStatus: "approved",
      sharedWithPatient: true,
    });
    const otherPatientPhoto = makePhoto({
      patientId: "pat_2",
      approvalStatus: "approved",
      sharedWithPatient: true,
    });

    assert.equal(canActorViewPhoto(patientActor, unapproved), false);
    assert.equal(canActorViewPhoto(patientActor, approvedNotShared), false);
    assert.equal(canActorViewPhoto(patientActor, approvedAndShared), true);
    assert.equal(canActorViewPhoto(patientActor, otherPatientPhoto), false);
  });

  it("blocks comparisons between incompatible anatomical views or different patients", () => {
    const p1 = makePhoto({ id: "ph_1", bodyArea: "face", anatomicalView: "front" });
    const p2 = makePhoto({ id: "ph_2", bodyArea: "face", anatomicalView: "front" });
    const p3DiffView = makePhoto({
      id: "ph_3",
      bodyArea: "face",
      anatomicalView: "left_profile",
    });
    const p4DiffPatient = makePhoto({
      id: "ph_4",
      patientId: "pat_2",
      bodyArea: "face",
      anatomicalView: "front",
    });

    const ok = validateCompatibleComparisonPhotos([p1, p2], "pat_1");
    assert.equal(ok.bodyArea, "face");
    assert.equal(ok.anatomicalView, "front");

    assert.throws(
      () => validateCompatibleComparisonPhotos([p1, p3DiffView], "pat_1"),
      /incompatible views/i
    );
    assert.throws(
      () => validateCompatibleComparisonPhotos([p1, p4DiffPatient], "pat_1"),
      /same patient/i
    );
  });

  it("computes Skin Journey metrics strictly from actual persisted records", () => {
    const photos: ClinicalPhoto[] = [
      makePhoto({ id: "ph_1", captureDate: "2026-11-01T10:00:00.000Z" }),
      makePhoto({ id: "ph_2", captureDate: "2026-11-01T10:05:00.000Z", approvalStatus: "approved" }),
      makePhoto({ id: "ph_3", captureDate: "2026-12-01T10:00:00.000Z" }),
    ];
    const observations: ClinicalObservation[] = [
      {
        id: "obs_1",
        clinicId: "clinic_1",
        patientId: "pat_1",
        mapType: "face",
        mapView: "front",
        regionKey: "left_cheek",
        regionLabel: "Left cheek",
        pinX: 67,
        pinY: 54,
        condition: "Acne",
        severity: "Moderate",
        description: "Inflammatory papules",
        observedAt: "2026-11-01T10:00:00.000Z",
        doctorId: "doc_1",
        doctorName: "Dr. Meera",
        version: 1,
        status: "active",
        createdAt: "2026-11-01T10:00:00.000Z",
        updatedAt: "2026-11-01T10:00:00.000Z",
        deletedAt: null,
      },
    ];

    const metrics = computeSkinJourneyMetrics({
      photos,
      observations,
      comparisons: [],
      consultations: [],
    });

    assert.equal(metrics.totalPhotographicSessions, 2);
    assert.equal(metrics.totalClinicalPhotos, 3);
    assert.equal(metrics.pendingPhotoApprovals, 2);
    assert.deepEqual(metrics.activeConditions, ["Acne"]);
    assert.equal(metrics.latestPhotographicRecord, "2026-12-01T10:00:00.000Z");
  });

  it("separates clinical photography consent from marketing consent and provides configurable views & maps", () => {
    assert.notEqual(
      CONSENT_TEMPLATES.clinical_photography.wording,
      CONSENT_TEMPLATES.marketing_publication.wording
    );
    assert.match(
      CONSENT_TEMPLATES.clinical_photography.wording,
      /NOT be published or used for marketing/i
    );
    assert.ok(DEFAULT_PHOTO_VIEWS.some((v) => v.area === "face" && v.key === "left_45"));
    assert.ok(DEFAULT_PHOTO_VIEWS.some((v) => v.area === "body" && v.key === "body_back"));
    assert.ok(DEFAULT_PHOTO_VIEWS.some((v) => v.area === "hair" && v.key === "crown"));
    assert.ok(FACE_REGIONS.length >= 11);
    assert.ok(BODY_REGIONS.length >= 11);
  });
});
