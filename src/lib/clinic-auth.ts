import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getSessionActor } from "@/lib/firebase/auth";
import {
  SESSION_COOKIE_NAME,
  SINGLE_CLINIC_ID,
  type AuthenticatedUser,
  type AuthRole,
} from "./clinic-roles";

export * from "./clinic-roles";

function getSigningSecret(): string {
  const configured =
    process.env.AUTH_SECRET || process.env.FIREBASE_PRIVATE_KEY;
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be set in production");
  }
  return "dermacare-local-dev-session-secret-not-for-prod";
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionToken(
  user: Omit<AuthenticatedUser, "exp" | "clinicId">,
  ttlSeconds = 60 * 60 * 8
): string {
  const payload: AuthenticatedUser = {
    ...user,
    clinicId: SINGLE_CLINIC_ID,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined
): AuthenticatedUser | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expected = signPayload(encoded);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as AuthenticatedUser;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (parsed.clinicId !== SINGLE_CLINIC_ID) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function mapDomainRoleToClinicRole(role: string): AuthRole {
  switch (role) {
    case "dermatologist":
    case "assistant_doctor":
      return "doctor";
    case "clinic_admin":
    case "super_admin":
      return "clinicAdmin";
    case "receptionist":
      return "receptionist";
    default:
      return "patient";
  }
}

export async function getServerSession(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const localUser = verifySessionToken(raw);
  if (localUser) return localUser;

  const firebaseActor = await getSessionActor();
  if (!firebaseActor) return null;

  return {
    uid: firebaseActor.userId,
    clinicId: firebaseActor.clinicId,
    role: mapDomainRoleToClinicRole(firebaseActor.role),
    displayName: firebaseActor.displayName,
    email: firebaseActor.email,
    patientId: firebaseActor.patientId,
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
}
