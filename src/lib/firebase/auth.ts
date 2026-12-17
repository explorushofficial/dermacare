import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getEnv, isFirebaseAdminConfigured } from "@/lib/env";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS, serializeDoc } from "@/lib/firebase/firestore";
import { RbacError, type SessionActor } from "@/lib/rbac";
import type { ClinicMembership } from "@/types/domain";

export const SESSION_COOKIE_NAME = "dermacare_session";
export const ACTIVE_CLINIC_COOKIE_NAME = "dermacare_clinic";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5; // 5 days

export interface AuthenticatedActor extends SessionActor {
  patientId?: string;
  doctorId?: string;
  branchIds: string[];
  membershipId: string;
}

function getFallbackSigningSecret(): string {
  const env = getEnv();
  if (env.AUTH_SECRET && env.AUTH_SECRET.length >= 16) {
    return env.AUTH_SECRET;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET (min 16 chars) is required in production");
  }
  return "dermacare-local-emulator-session-secret";
}

function signEmulatorToken(uid: string, expMs: number): string {
  const payload = Buffer.from(JSON.stringify({ uid, expMs })).toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getFallbackSigningSecret())
    .update(payload)
    .digest("base64url");
  return `emu.${payload}.${sig}`;
}

function verifyEmulatorToken(token: string): { uid: string } | null {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "emu") return null;
  const [, payload, sig] = parts;
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getFallbackSigningSecret())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { uid?: string; expMs?: number };
    if (!parsed.uid || !parsed.expMs || Date.now() > parsed.expMs) {
      return null;
    }
    return { uid: parsed.uid };
  } catch {
    return null;
  }
}

export async function createSessionCookieFromIdToken(
  idToken: string
): Promise<{ cookieValue: string; uid: string; maxAge: number }> {
  const adminAuth = getAdminAuth();
  const decoded = await adminAuth.verifyIdToken(idToken, true);
  const expiresInMs = SESSION_MAX_AGE_SECONDS * 1000;

  try {
    const sessionCookie = await adminAuth.createSessionCookie(idToken, {
      expiresIn: expiresInMs,
    });
    return {
      cookieValue: sessionCookie,
      uid: decoded.uid,
      maxAge: SESSION_MAX_AGE_SECONDS,
    };
  } catch (err) {
    // Firebase Auth Emulator sometimes lacks signing keys for createSessionCookie
    if (getEnv().FIREBASE_AUTH_EMULATOR_HOST) {
      return {
        cookieValue: signEmulatorToken(decoded.uid, Date.now() + expiresInMs),
        uid: decoded.uid,
        maxAge: SESSION_MAX_AGE_SECONDS,
      };
    }
    throw err;
  }
}

export async function verifySessionCookieValue(
  cookieValue: string
): Promise<{ uid: string } | null> {
  if (!cookieValue) return null;

  if (cookieValue.startsWith("emu.") && getEnv().FIREBASE_AUTH_EMULATOR_HOST) {
    return verifyEmulatorToken(cookieValue);
  }

  try {
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifySessionCookie(cookieValue, true);
    return { uid: decoded.uid };
  } catch {
    return null;
  }
}

export async function listUserMemberships(
  uid: string
): Promise<ClinicMembership[]> {
  if (!isFirebaseAdminConfigured()) return [];
  const db = getAdminDb();
  const snap = await db
    .collection(COLLECTIONS.clinicMemberships)
    .where("userId", "==", uid)
    .get();

  return snap.docs
    .map((d) => serializeDoc<ClinicMembership>(d.id, d.data()))
    .filter((m) => m.status === "active" && m.deletedAt == null);
}

export async function resolveActorForUser(
  uid: string,
  preferredClinicId?: string
): Promise<AuthenticatedActor | null> {
  const memberships = await listUserMemberships(uid);
  if (memberships.length === 0) return null;

  const active =
    (preferredClinicId
      ? memberships.find((m) => m.clinicId === preferredClinicId)
      : undefined) ?? memberships[0]!;

  return {
    userId: active.userId,
    clinicId: active.clinicId,
    role: active.role,
    displayName: active.displayName,
    email: active.email,
    permissionsOverride: active.permissionsOverride,
    patientId: active.patientId,
    doctorId: active.doctorId,
    branchIds: active.branchIds ?? [],
    membershipId: active.id,
  };
}

export async function getSessionActor(
  req?: NextRequest
): Promise<AuthenticatedActor | null> {
  if (!isFirebaseAdminConfigured()) return null;

  let sessionCookie: string | undefined;
  let clinicCookie: string | undefined;

  if (req) {
    sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    clinicCookie = req.cookies.get(ACTIVE_CLINIC_COOKIE_NAME)?.value;
  } else {
    const jar = await cookies();
    sessionCookie = jar.get(SESSION_COOKIE_NAME)?.value;
    clinicCookie = jar.get(ACTIVE_CLINIC_COOKIE_NAME)?.value;
  }

  if (!sessionCookie) return null;
  const verified = await verifySessionCookieValue(sessionCookie);
  if (verified) {
    return resolveActorForUser(verified.uid, clinicCookie);
  }

  // Fallback to signed HMAC session token (e.g. demo preview or newly booked /book patient)
  try {
    const { verifySessionToken } = await import("@/lib/clinic-auth");
    const hmacUser = verifySessionToken(sessionCookie);
    if (!hmacUser) return null;
    const mappedRole =
      hmacUser.role === "doctor"
        ? "dermatologist"
        : hmacUser.role === "clinicAdmin"
        ? "clinic_admin"
        : hmacUser.role === "receptionist"
        ? "receptionist"
        : "patient";
    return {
      userId: hmacUser.uid,
      clinicId: hmacUser.clinicId,
      role: mappedRole,
      displayName: hmacUser.displayName,
      email: hmacUser.email,
      patientId: hmacUser.patientId,
      branchIds: [],
      membershipId: `hmac_${hmacUser.uid}`,
    };
  } catch {
    return null;
  }
}

export async function requireSessionActor(
  req?: NextRequest
): Promise<AuthenticatedActor> {
  const actor = await getSessionActor(req);
  if (!actor) {
    throw new RbacError("UNAUTHENTICATED", "Authentication required", 401);
  }
  return actor;
}

export function isRequestHttps(req?: NextRequest): boolean {
  if (!req) return false;
  const forwardedProto = req.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  return req.nextUrl.protocol === "https:" || forwardedProto === "https";
}

export function getSessionCookieOptions(
  maxAge = SESSION_MAX_AGE_SECONDS,
  isHttps = false
) {
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
