"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type UserCredential,
} from "firebase/auth";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
  Stethoscope,
  UserPlus,
} from "lucide-react";
import {
  getClientAuth,
  getMissingClientFirebaseVars,
  isClientFirebaseReady,
} from "@/lib/firebase/client";
import { readApiJson } from "@/lib/http";

type StaffSignupRole =
  | "receptionist"
  | "therapist"
  | "clinic_admin"
  | "dermatologist";

export interface StaffAuthScreenProps {
  portalMode?: "clinic" | "doctor";
}

function formatAuthError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password. Please verify your Firebase account credentials.";
    case "auth/email-already-in-use":
      return "An account with this email already exists in Firebase Authentication.";
    case "auth/weak-password":
      return "Password must be at least 6 characters.";
    case "auth/operation-not-allowed":
      return "Enable Email/Password sign-in in Firebase Console -> Authentication -> Sign-in method.";
    case "auth/too-many-requests":
      return "Too many login attempts. Please wait a few minutes and try again.";
    default:
      return err instanceof Error ? err.message : "Firebase authentication failed.";
  }
}

function StaffAuthInner({ portalMode = "clinic" }: StaffAuthScreenProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isDoctorPortal = portalMode === "doctor";
  const defaultDestination = isDoctorPortal
    ? "/doctor/appointments"
    : "/clinic/dashboard";
  const nextPath = searchParams.get("next") || defaultDestination;
  const initialModeParam = searchParams.get("mode");
  const inviteParam = searchParams.get("invite") || "";

  const firebaseReady = isClientFirebaseReady();
  const missingVars = getMissingClientFirebaseVars();

  const [checkingBootstrap, setCheckingBootstrap] = useState(true);
  const [hasStaff, setHasStaff] = useState(true);
  const [mode, setMode] = useState<"login" | "signup">(
    initialModeParam === "signup" || Boolean(inviteParam) ? "signup" : "login"
  );

  const [displayName, setDisplayName] = useState("");
  const [registrationNo, setRegistrationNo] = useState("KMC-64821");
  const [inviteCode, setInviteCode] = useState(inviteParam);
  const [requestedRole, setRequestedRole] = useState<StaffSignupRole>(
    isDoctorPortal ? "dermatologist" : "receptionist"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/bootstrap", { cache: "no-store" })
      .then((r) => readApiJson<{ hasStaff?: boolean }>(r))
      .then((json) => {
        const exists = Boolean(json.hasStaff);
        setHasStaff(exists);
        if (!exists) {
          setMode("signup");
          setDisplayName((prev) => prev || "Dr. Meera Patil");
        }
      })
      .catch(() => undefined)
      .finally(() => setCheckingBootstrap(false));
  }, []);

  const redirectStaff = () => {
    const allowedTarget =
      nextPath.startsWith("/clinic") ||
      nextPath.startsWith("/doctor") ||
      nextPath.startsWith("/consultations") ||
      nextPath.startsWith("/appointments") ||
      nextPath.startsWith("/patients") ||
      nextPath.startsWith("/settings");
    router.push(allowedTarget ? nextPath : defaultDestination);
    router.refresh();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (!firebaseReady) {
      setError(`Firebase Web SDK env vars missing (${missingVars.join(", ")}).`);
      return;
    }

    setLoading(true);
    try {
      const auth = getClientAuth();
      const cred = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      const idToken = await cred.user.getIdToken(true);

      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const json = await readApiJson<{
        authenticated?: boolean;
        actor?: { role?: string };
        error?: { message?: string };
      }>(res);

      if (!res.ok || !json.authenticated) {
        await signOut(auth).catch(() => undefined);
        throw new Error(
          json.error?.message ??
            "No active clinic staff membership found for this account."
        );
      }

      if (json.actor?.role === "patient") {
        await signOut(auth).catch(() => undefined);
        await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
        setError(
          "This is a patient account. Please sign in through Patient Login (/login)."
        );
        return;
      }

      redirectStaff();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleStaffSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (!firebaseReady) {
      setError(`Firebase Web SDK env vars missing (${missingVars.join(", ")}).`);
      return;
    }

    if (hasStaff && !inviteCode.trim()) {
      setError(
        "Enter your clinic staff invite code (generated by the doctor/admin in Clinic Settings -> Staff Invites)."
      );
      return;
    }

    setLoading(true);
    try {
      const auth = getClientAuth();
      let cred: UserCredential;
      let createdFresh = false;
      try {
        cred = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        createdFresh = true;
      } catch (createErr) {
        const errCode =
          typeof createErr === "object" &&
          createErr !== null &&
          "code" in createErr
            ? String((createErr as { code?: unknown }).code)
            : "";
        if (errCode !== "auth/email-already-in-use") {
          throw createErr;
        }
        try {
          cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        } catch {
          throw createErr;
        }
      }

      try {
        if (createdFresh) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        const idToken = await cred.user.getIdToken(true);

        const endpoint = hasStaff
          ? "/api/auth/staff-register"
          : "/api/auth/bootstrap";
        const payload = hasStaff
          ? {
              idToken,
              displayName: displayName.trim(),
              inviteCode: inviteCode.trim(),
              requestedRole,
            }
          : {
              idToken,
              displayName: displayName.trim(),
              registrationNo: registrationNo.trim() || undefined,
            };

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await readApiJson<{
          authenticated?: boolean;
          actor?: { role?: string };
          error?: { message?: string };
        }>(res);
        if (!res.ok || !json.authenticated) {
          throw new Error(
            json.error?.message ?? "Could not complete staff sign up."
          );
        }
      } catch (serverErr) {
        if (createdFresh) {
          await cred.user
            .delete()
            .catch(() => signOut(auth).catch(() => undefined));
        } else {
          await signOut(auth).catch(() => undefined);
        }
        throw serverErr;
      }

      redirectStaff();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setError("Enter your email address first.");
      return;
    }
    setResetLoading(true);
    try {
      await sendPasswordResetEmail(getClientAuth(), email.trim());
      setInfoMsg("Password reset email sent. Check your inbox.");
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setResetLoading(false);
    }
  };

  const isBootstrapSignup = mode === "signup" && !checkingBootstrap && !hasStaff;

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1F2421] flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-lg space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4D3A] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Public Website
          </Link>
          <span className="rounded-full border border-[#A9C3B0] bg-[#E3EEE8] px-3 py-1 text-[11px] font-semibold text-[#1F4D3A]">
            {isDoctorPortal ? "Doctor Firebase Auth" : "Firebase Staff Auth"}
          </span>
        </div>

        <div className="rounded-[18px] border border-[#E6E2D9] bg-white p-6 sm:p-8 shadow-elevated space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#1F4D3A] text-white">
              {mode === "signup" || isDoctorPortal ? (
                <Stethoscope className="h-5 w-5" />
              ) : (
                <ShieldCheck className="h-5 w-5" />
              )}
            </div>
            <div>
              <h1 className="text-xl font-semibold text-[#1F2421]">
                {isBootstrapSignup
                  ? "First-Time Doctor Account Setup"
                  : mode === "signup"
                  ? isDoctorPortal
                    ? "Doctor Sign Up"
                    : "Clinic Staff Sign Up"
                  : isDoctorPortal
                  ? "Doctor Sign In"
                  : "Clinic Staff Sign In"}
              </h1>
              <p className="mt-0.5 text-[13px] text-[#5E6661]">
                {isBootstrapSignup
                  ? "Create the lead dermatologist Firebase account for Dr. Meera Patil's clinic."
                  : mode === "signup"
                  ? isDoctorPortal
                    ? "Register a dermatologist account using an invite code from Clinic Settings."
                    : "Register a new clinic staff account using an invite code from Clinic Settings."
                  : isDoctorPortal
                  ? "Sign in with your doctor email and password to access consultations, schedule, and skin records."
                  : "Sign in with your clinic Firebase Authentication email and password."}
              </p>
            </div>
          </div>

          {!firebaseReady && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[#EED6A1] bg-[#FBF3E2] px-3 py-2.5 text-xs text-[#9A670E]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Missing Firebase client config: {missingVars.join(", ")}</span>
            </div>
          )}

          {/* Always-visible Sign In / Sign Up toggle */}
          <div className="grid grid-cols-2 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
                setInfoMsg(null);
              }}
              className={`rounded-[8px] px-3 py-2 font-semibold transition-colors ${
                mode === "login"
                  ? "bg-[#1F4D3A] text-white"
                  : "text-[#5E6661] hover:text-[#1F2421]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
                setInfoMsg(null);
              }}
              className={`rounded-[8px] px-3 py-2 font-semibold transition-colors ${
                mode === "signup"
                  ? "bg-[#1F4D3A] text-white"
                  : "text-[#5E6661] hover:text-[#1F2421]"
              }`}
            >
              {isBootstrapSignup
                ? "Create Doctor Account"
                : isDoctorPortal
                ? "Doctor Sign Up"
                : "Staff Sign Up"}
            </button>
          </div>

          {error && (
            <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-4 py-2.5 text-xs text-[#8F3737]">
              {error}
            </div>
          )}

          {infoMsg && (
            <div className="flex items-center gap-2 rounded-[10px] border border-[#BBE0CD] bg-[#E5F3EC] px-4 py-2.5 text-xs text-[#236247]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form
            onSubmit={mode === "signup" ? handleStaffSignUp : handleLogin}
            className="space-y-4"
          >
            {mode === "signup" && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#1F2421]">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={
                        isBootstrapSignup || isDoctorPortal
                          ? "Dr. Meera Patil"
                          : "Anjali Rao"
                      }
                      className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {isBootstrapSignup ? (
                    <div>
                      <label className="block text-xs font-medium text-[#1F2421]">
                        Medical Reg. No.
                      </label>
                      <input
                        type="text"
                        value={registrationNo}
                        onChange={(e) => setRegistrationNo(e.target.value)}
                        className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-medium text-[#1F2421]">
                        Role
                      </label>
                      <select
                        value={requestedRole}
                        onChange={(e) =>
                          setRequestedRole(e.target.value as StaffSignupRole)
                        }
                        className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
                      >
                        <option value="dermatologist">Doctor (Dermatologist)</option>
                        <option value="receptionist">Receptionist</option>
                        <option value="therapist">Nurse / Therapist</option>
                        <option value="clinic_admin">Clinic Admin</option>
                      </select>
                    </div>
                  )}
                </div>

                {!isBootstrapSignup && hasStaff && (
                  <div>
                    <label className="block text-xs font-medium text-[#1F2421]">
                      Staff Invite Code
                    </label>
                    <div className="relative mt-1">
                      <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5E6661]" />
                      <input
                        type="text"
                        required
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value)}
                        placeholder="DC-XXXXXX"
                        className="h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] pl-9 pr-3 font-mono text-sm uppercase focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-[#5E6661]">
                      Generate an invite code in{" "}
                      <span className="font-medium text-[#1F2421]">
                        Clinic Settings &rarr; Staff Invites
                      </span>{" "}
                      while signed in as the doctor/admin.
                    </p>
                  </div>
                )}
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                {isDoctorPortal ? "Doctor Email" : "Staff Email"}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dr.meera@yourclinic.in"
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-[#1F2421]">
                  Password
                </label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={resetLoading}
                    className="text-xs font-medium text-[#1F4D3A] hover:underline disabled:opacity-60"
                  >
                    {resetLoading ? "Sending..." : "Forgot password?"}
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !firebaseReady}
              className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#1F4D3A] py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
            >
              {mode === "signup" ? (
                <>
                  <UserPlus className="h-4 w-4" />
                  {loading
                    ? "Creating Account..."
                    : isBootstrapSignup
                    ? "Create Lead Dermatologist Account"
                    : requestedRole === "dermatologist"
                    ? "Sign Up as Doctor"
                    : "Sign Up as Clinic Staff"}
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  {loading
                    ? "Verifying Firebase Session..."
                    : isDoctorPortal
                    ? "Sign In to Doctor Portal"
                    : "Sign In to Clinic Workspace"}
                </>
              )}
            </button>
          </form>

          <div className="border-t border-[#F3F1EC] pt-4 text-center text-xs text-[#5E6661]">
            {mode === "login" ? (
              <>
                New clinic team member?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError(null);
                  }}
                  className="font-semibold text-[#1F4D3A] hover:underline"
                >
                  Sign Up with Invite Code
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className="font-semibold text-[#1F4D3A] hover:underline"
                >
                  Sign In
                </button>
              </>
            )}
          </div>
        </div>

        <div className="rounded-[14px] border border-[#E6E2D9] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#5E6661]">
            {isDoctorPortal ? "Other portals:" : "Looking for Doctor or Patient Login?"}
          </span>
          <div className="flex items-center gap-3">
            {isDoctorPortal ? (
              <Link href="/clinic/login" className="font-semibold text-[#1F4D3A] hover:underline">
                Staff Login
              </Link>
            ) : (
              <Link href="/doctor/login" className="font-semibold text-[#1F4D3A] hover:underline">
                Doctor Login
              </Link>
            )}
            <Link href="/register" className="font-semibold text-[#1F4D3A] hover:underline">
              Patient Sign Up
            </Link>
            <Link href="/login" className="font-semibold text-[#1F4D3A] hover:underline">
              Patient Login &rarr;
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StaffAuthScreen({ portalMode = "clinic" }: StaffAuthScreenProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center text-sm text-[#5E6661]">
          Loading {portalMode === "doctor" ? "Doctor" : "Clinic Staff"} Login...
        </div>
      }
    >
      <StaffAuthInner portalMode={portalMode} />
    </Suspense>
  );
}
