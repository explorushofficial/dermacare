import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hasPermission, requirePermission } from "../src/lib/rbac";
import {
  detectImageMimeFromMagicBytes,
  signLocalAccessToken,
  stripImageMetadata,
  verifyLocalAccessToken,
} from "../src/lib/firebase/storage";
import { serializeValue } from "../src/lib/firebase/firestore";
import { getIntegrationStatuses } from "../src/lib/env";

describe("Firebase Backend Foundation — Security, Storage & RBAC", () => {
  it("validates image types strictly via magic bytes, not file extensions", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    const webp = Buffer.from("RIFF1234WEBP", "ascii");
    const fakePdf = Buffer.from("%PDF-1.4 malicious payload", "ascii");

    assert.equal(detectImageMimeFromMagicBytes(jpeg), "image/jpeg");
    assert.equal(detectImageMimeFromMagicBytes(png), "image/png");
    assert.equal(detectImageMimeFromMagicBytes(webp), "image/webp");
    assert.equal(detectImageMimeFromMagicBytes(fakePdf), null);
  });

  it("strips EXIF/APP1 metadata segments from JPEG images", () => {
    // SOI + APP1 (length 8 including 2-byte length) + SOS + payload + EOI
    const withExif = Buffer.from([
      0xff, 0xd8, // SOI
      0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // APP1 Exif
      0xff, 0xda, 0x00, 0x04, 0x11, 0x22, // SOS + data
      0xff, 0xd9, // EOI
    ]);
    const stripped = stripImageMetadata(withExif, "image/jpeg");
    assert.equal(stripped.includes(Buffer.from("Exif")), false);
    assert.equal(stripped[0], 0xff);
    assert.equal(stripped[1], 0xd8);
    assert.equal(stripped[2], 0xff);
    assert.equal(stripped[3], 0xda);
  });

  it("issues and verifies short-lived HMAC tokens for private photo access", () => {
    const key = "clinics/c1/patients/p1/photo_1.jpg";
    const validToken = signLocalAccessToken(key, Date.now() + 60_000);
    const expiredToken = signLocalAccessToken(key, Date.now() - 10_000);

    assert.equal(verifyLocalAccessToken(key, validToken), true);
    assert.equal(
      verifyLocalAccessToken("clinics/c1/patients/p2/other.jpg", validToken),
      false
    );
    assert.equal(verifyLocalAccessToken(key, expiredToken), false);
    assert.equal(verifyLocalAccessToken(key, "tampered.token"), false);
  });

  it("enforces granular permissions for Skin Journey, Routine CRM, and Drop-Off Radar", () => {
    assert.equal(hasPermission({ role: "dermatologist" }, "photo:approve"), true);
    assert.equal(hasPermission({ role: "dermatologist" }, "photo:share"), true);
    assert.equal(
      hasPermission({ role: "assistant_doctor" }, "photo:share"),
      false
    );
    assert.equal(hasPermission({ role: "receptionist" }, "photo:read"), false);
    assert.equal(
      hasPermission({ role: "receptionist" }, "followup:contact"),
      true
    );
    assert.equal(
      hasPermission({ role: "patient" }, "routine:complete"),
      true
    );
    assert.equal(hasPermission({ role: "patient" }, "routine:publish"), false);
    assert.throws(() =>
      requirePermission({ role: "patient" }, "followup:rules")
    );
  });

  it("serializes Dates and reports Firebase integration status accurately", () => {
    const out = serializeValue({
      at: new Date("2026-12-13T00:00:00.000Z"),
      nested: [{ d: new Date("2026-12-14T00:00:00.000Z") }],
    }) as { at: string; nested: Array<{ d: string }> };

    assert.equal(out.at, "2026-12-13T00:00:00.000Z");
    assert.equal(out.nested[0]?.d, "2026-12-14T00:00:00.000Z");

    const statuses = getIntegrationStatuses();
    assert.ok(statuses.some((s) => s.key === "database"));
    assert.ok(statuses.some((s) => s.key === "firebase_auth"));
    assert.ok(statuses.some((s) => s.key === "storage"));
  });
});
