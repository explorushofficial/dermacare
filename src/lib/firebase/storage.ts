import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getEnv, isFirebaseStorageConfigured } from "@/lib/env";
import { getAdminStorage } from "@/lib/firebase/admin";

export type SupportedPhotoMime = "image/jpeg" | "image/png" | "image/webp";

export interface StoredObjectMeta {
  storageKey: string;
  mimeType: SupportedPhotoMime;
  sizeBytes: number;
  provider: "firebase_storage" | "local_private_dev";
}

export interface StorageProvider {
  readonly mode: "firebase_storage" | "local_private_dev";
  putPrivateObject(params: {
    storageKey: string;
    bytes: Buffer;
    mimeType: SupportedPhotoMime;
    metadata?: Record<string, string>;
  }): Promise<StoredObjectMeta>;
  getPrivateObject(storageKey: string): Promise<{ bytes: Buffer; mimeType: string }>;
  createSignedReadUrl(
    storageKey: string,
    expiresInSeconds?: number
  ): Promise<{ url: string; expiresAt: string }>;
  deletePrivateObject(storageKey: string): Promise<void>;
}

/**
 * Validates actual file magic bytes (never trusts file extensions or client MIME).
 */
export function detectImageMimeFromMagicBytes(
  bytes: Buffer
): SupportedPhotoMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

/**
 * Strips EXIF/XMP/comment metadata segments from JPEG & non-essential text/eXIf
 * chunks from PNG before persistence to protect patient device & GPS privacy.
 */
export function stripImageMetadata(
  bytes: Buffer,
  mimeType: SupportedPhotoMime
): Buffer {
  if (mimeType === "image/jpeg") {
    if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
      return bytes;
    }
    const chunks: Buffer[] = [bytes.subarray(0, 2)];
    let offset = 2;
    while (offset + 4 <= bytes.length) {
      if (bytes[offset] !== 0xff) {
        chunks.push(bytes.subarray(offset));
        break;
      }
      const marker = bytes[offset + 1];
      // Start of Scan (0xDA) or EOI (0xD9): copy remainder verbatim
      if (marker === 0xda || marker === 0xd9) {
        chunks.push(bytes.subarray(offset));
        break;
      }
      // Standalone markers without length
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
        chunks.push(bytes.subarray(offset, offset + 2));
        offset += 2;
        continue;
      }
      const segLength = bytes.readUInt16BE(offset + 2);
      const nextOffset = offset + 2 + segLength;
      if (nextOffset > bytes.length) {
        chunks.push(bytes.subarray(offset));
        break;
      }
      // Strip APP1 (EXIF/XMP), APP2 (ICC/MPF), APP13 (IPTC), COM (0xFE)
      const isStrippableMeta =
        marker === 0xe1 || marker === 0xe2 || marker === 0xed || marker === 0xfe;
      if (!isStrippableMeta) {
        chunks.push(bytes.subarray(offset, nextOffset));
      }
      offset = nextOffset;
    }
    return Buffer.concat(chunks);
  }

  if (mimeType === "image/png") {
    const signature = bytes.subarray(0, 8);
    const out: Buffer[] = [signature];
    let offset = 8;
    const stripChunks = new Set(["eXIf", "tEXt", "zTXt", "iTXt"]);
    while (offset + 12 <= bytes.length) {
      const length = bytes.readUInt32BE(offset);
      const type = bytes.subarray(offset + 4, offset + 8).toString("ascii");
      const totalChunkLen = 12 + length;
      if (offset + totalChunkLen > bytes.length) {
        out.push(bytes.subarray(offset));
        break;
      }
      if (!stripChunks.has(type)) {
        out.push(bytes.subarray(offset, offset + totalChunkLen));
      }
      offset += totalChunkLen;
      if (type === "IEND") break;
    }
    return Buffer.concat(out);
  }

  return bytes;
}

function sanitizeStorageKey(storageKey: string): string {
  const normalized = storageKey.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..")) {
    throw new Error("Invalid storageKey");
  }
  return normalized;
}

function getSigningSecret(): string {
  const env = getEnv();
  if (env.AUTH_SECRET && env.AUTH_SECRET.length >= 16) {
    return env.AUTH_SECRET;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET is required in production");
  }
  return "dermacare-local-dev-signing-secret";
}

export function signLocalAccessToken(
  storageKey: string,
  expiresAtMs: number
): string {
  const payload = `${storageKey}:${expiresAtMs}`;
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("hex");
  return `${expiresAtMs}.${sig}`;
}

export function verifyLocalAccessToken(
  storageKey: string,
  token: string
): boolean {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const expiresAtMs = Number(parts[0]);
  if (!Number.isFinite(expiresAtMs) || Date.now() > expiresAtMs) return false;
  const expected = signLocalAccessToken(storageKey, expiresAtMs);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function isBucketNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: number | string; message?: string };
  if (e.code === 404 || e.code === "404") return true;
  const msg = (e.message ?? "").toLowerCase();
  return (
    msg.includes("bucket does not exist") ||
    msg.includes("specified bucket does not exist")
  );
}

class FirebasePrivateStorageAdapter implements StorageProvider {
  readonly mode = "firebase_storage" as const;
  private readonly localFallback = new LocalPrivateStorageAdapter();

  private getBucketName(): string {
    const env = getEnv();
    const bucket =
      env.FIREBASE_STORAGE_BUCKET || env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
    if (!bucket) {
      throw new Error("FIREBASE_STORAGE_BUCKET is not configured");
    }
    return bucket;
  }

  async putPrivateObject(params: {
    storageKey: string;
    bytes: Buffer;
    mimeType: SupportedPhotoMime;
    metadata?: Record<string, string>;
  }): Promise<StoredObjectMeta> {
    const key = sanitizeStorageKey(params.storageKey);
    try {
      const bucket = getAdminStorage().bucket(this.getBucketName());
      const file = bucket.file(key);
      await file.save(params.bytes, {
        resumable: false,
        contentType: params.mimeType,
        metadata: {
          cacheControl: "private, no-store, max-age=0",
          metadata: params.metadata ?? {},
        },
      });
      return {
        storageKey: key,
        mimeType: params.mimeType,
        sizeBytes: params.bytes.length,
        provider: this.mode,
      };
    } catch (err) {
      if (isBucketNotFoundError(err)) {
        return this.localFallback.putPrivateObject(params);
      }
      throw err;
    }
  }

  async getPrivateObject(
    storageKey: string
  ): Promise<{ bytes: Buffer; mimeType: string }> {
    const key = sanitizeStorageKey(storageKey);
    try {
      const bucket = getAdminStorage().bucket(this.getBucketName());
      const file = bucket.file(key);
      const [exists] = await file.exists();
      if (exists) {
        const [bytes] = await file.download();
        const [meta] = await file.getMetadata();
        return {
          bytes,
          mimeType: meta.contentType || "application/octet-stream",
        };
      }
    } catch (err) {
      if (!isBucketNotFoundError(err)) {
        throw err;
      }
    }
    return this.localFallback.getPrivateObject(key);
  }

  async createSignedReadUrl(
    storageKey: string,
    expiresInSeconds = 300
  ): Promise<{ url: string; expiresAt: string }> {
    const key = sanitizeStorageKey(storageKey);
    if (await this.localFallback.hasPrivateObject(key)) {
      return this.localFallback.createSignedReadUrl(key, expiresInSeconds);
    }

    const expiresAtMs = Date.now() + expiresInSeconds * 1000;
    const env = getEnv();
    if (env.FIREBASE_STORAGE_EMULATOR_HOST) {
      const token = signLocalAccessToken(key, expiresAtMs);
      return {
        url: `/api/skin-journey/photos/file?key=${encodeURIComponent(key)}&token=${encodeURIComponent(token)}`,
        expiresAt: new Date(expiresAtMs).toISOString(),
      };
    }

    try {
      const bucket = getAdminStorage().bucket(this.getBucketName());
      const [url] = await bucket.file(key).getSignedUrl({
        version: "v4",
        action: "read",
        expires: expiresAtMs,
      });
      return { url, expiresAt: new Date(expiresAtMs).toISOString() };
    } catch {
      const token = signLocalAccessToken(key, expiresAtMs);
      return {
        url: `/api/skin-journey/photos/file?key=${encodeURIComponent(key)}&token=${encodeURIComponent(token)}`,
        expiresAt: new Date(expiresAtMs).toISOString(),
      };
    }
  }

  async deletePrivateObject(storageKey: string): Promise<void> {
    const key = sanitizeStorageKey(storageKey);
    try {
      const bucket = getAdminStorage().bucket(this.getBucketName());
      await bucket.file(key).delete({ ignoreNotFound: true });
    } catch (err) {
      if (!isBucketNotFoundError(err)) {
        throw err;
      }
    }
    await this.localFallback.deletePrivateObject(key);
  }
}

class LocalPrivateStorageAdapter implements StorageProvider {
  readonly mode = "local_private_dev" as const;

  private getRootDir(): string {
    return path.join(process.cwd(), ".private-storage");
  }

  private resolveSafePath(storageKey: string): string {
    const clean = sanitizeStorageKey(storageKey);
    const root = path.resolve(this.getRootDir());
    const full = path.resolve(root, clean);
    if (!full.startsWith(root + path.sep)) {
      throw new Error("Path traversal blocked");
    }
    return full;
  }

  async hasPrivateObject(storageKey: string): Promise<boolean> {
    try {
      await fs.access(this.resolveSafePath(storageKey));
      return true;
    } catch {
      return false;
    }
  }

  async putPrivateObject(params: {
    storageKey: string;
    bytes: Buffer;
    mimeType: SupportedPhotoMime;
    metadata?: Record<string, string>;
  }): Promise<StoredObjectMeta> {
    const key = sanitizeStorageKey(params.storageKey);
    const filePath = this.resolveSafePath(key);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, params.bytes);
    await fs.writeFile(
      `${filePath}.meta.json`,
      JSON.stringify({
        mimeType: params.mimeType,
        sizeBytes: params.bytes.length,
        metadata: params.metadata ?? {},
      })
    );
    return {
      storageKey: key,
      mimeType: params.mimeType,
      sizeBytes: params.bytes.length,
      provider: this.mode,
    };
  }

  async getPrivateObject(
    storageKey: string
  ): Promise<{ bytes: Buffer; mimeType: string }> {
    const filePath = this.resolveSafePath(storageKey);
    const bytes = await fs.readFile(filePath);
    let mimeType = detectImageMimeFromMagicBytes(bytes) ?? "application/octet-stream";
    try {
      const metaRaw = await fs.readFile(`${filePath}.meta.json`, "utf8");
      const parsed = JSON.parse(metaRaw) as { mimeType?: string };
      if (parsed.mimeType) mimeType = parsed.mimeType;
    } catch {
      // Fallback to magic-byte MIME
    }
    return { bytes, mimeType };
  }

  async createSignedReadUrl(
    storageKey: string,
    expiresInSeconds = 300
  ): Promise<{ url: string; expiresAt: string }> {
    const key = sanitizeStorageKey(storageKey);
    const expiresAtMs = Date.now() + expiresInSeconds * 1000;
    const token = signLocalAccessToken(key, expiresAtMs);
    return {
      url: `/api/skin-journey/photos/file?key=${encodeURIComponent(key)}&token=${encodeURIComponent(token)}`,
      expiresAt: new Date(expiresAtMs).toISOString(),
    };
  }

  async deletePrivateObject(storageKey: string): Promise<void> {
    const filePath = this.resolveSafePath(storageKey);
    await fs.rm(filePath, { force: true });
    await fs.rm(`${filePath}.meta.json`, { force: true });
  }
}

export function getPrivateStorageProvider(): StorageProvider {
  if (isFirebaseStorageConfigured()) {
    return new FirebasePrivateStorageAdapter();
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Private Firebase Storage is required in production (FIREBASE_STORAGE_BUCKET missing)"
    );
  }
  return new LocalPrivateStorageAdapter();
}
