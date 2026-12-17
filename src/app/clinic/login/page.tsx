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
} from "firebase/auth";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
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

function ClinicLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/clinic/dashboard";

  const firebaseReady = isClientFirebaseReady();
  const missingVars = getMissingClientFirebaseVars();

  const [checkingBootstrap, setCheckingBootstrap] = useState(true);
  const [hasStaff, setHasStaff] = useState(true);
  const [mode, setMode] = useState<"login" | "setup">("login");

  const [displayName, setDisplayName] = useState("Dr. Meera Patil");
  const [registrationNo, setRegistrationNo] = useState("KMC-64821");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/bootstrap", { cache: "no-store" })
      .then((r) => r.json())
      .then((json: { hasStaff?: boolean }) => {
        const exists = Boolean(json.hasStaff);
        setHasStaff(exists);
        if (!exists) setMode("setup");
      })
      .catch(() => undefined)
      .finally(() => setCheckingBootstrap(false));
  }, []);

  const redirectStaff = (role?: string) => {
    const allowedTarget =
      nextPath.startsWith("/clinic") ||
      nextPath.startsWith("/doctor") ||
      nextPath.startsWith("/consultations") ||
      nextPath.startsWith("/appointments") ||
      nextPath.startsWith("/patients") ||
      nextPath.startsWith("/settings");
    if (allowedTarget) {
      router.push(nextPath);
    } else if (role === "dermatologist") {
      router.push("/clinic/dashboard");
    } else {
      router.push("/clinic/dashboard");
    }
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
      const json = (await res.json()) as {
        authenticated?: boolean;
        actor?: { role?: string };
        error?: { message?: string };
      };

      if (!res.ok || !json.authenticated) {
        await signOut(auth).catch(() => undefined);
        throw new Error(
          json.error?.message ?? "No active clinic staff membership found for this account."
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

      redirectStaff(json.actor?.role);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleBootstrapDoctor = async (e: React.FormEvent) => {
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
      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      await updateProfile(cred.user, { displayName: displayName.trim() });
      const idToken = await cred.user.getIdToken(true);

      const res = await fetch("/api/auth/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken,
          displayName: displayName.trim(),
          registrationNo: registrationNo.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        authenticated?: boolean;
        actor?: { role?: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.authenticated) {
        await signOut(auth).catch(() => undefined);
        throw new Error(json.error?.message ?? "Could not initialize doctor account.");
      }

      redirectStaff(json.actor?.role);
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
      setError("Enter your staff email address first.");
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
            Firebase Staff Auth
          </span>
        </div>

        <div className="rounded-[18px] border border-[#E6E2D9] bg-white p-6 sm:p-8 shadow-elevated space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#1F4D3A] text-white">
              {mode === "setup" ? (
                <Stethoscope className="h-5 w-5" />
              ) : (
                <ShieldCheck className="h-5 w-5" />
              )}
            </div>
            <div>
              <h1 className="text-xl font-semibold text-[#1F2421]">
                {mode === "setup"
                  ? "First-Time Doctor Account Setup"
                  : "Clinic Staff Sign In"}
              </h1>
              <p className="mt-0.5 text-[13px] text-[#5E6661]">
                {mode === "setup"
                  ? "Create the lead dermatologist Firebase account for Dr. Meera Patil's clinic. Once created, setup locks automatically."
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

          {!checkingBootstrap && !hasStaff && (
            <div className="inline-flex rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("setup");
                  setError(null);
                }}
                className={`rounded-[8px] px-3 py-1.5 font-semibold ${
                  mode === "setup"
                    ? "bg-[#1F4D3A] text-white"
                    : "text-[#5E6661]"
                }`}
              >
                Create Doctor Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded-[8px] px-3 py-1.5 font-semibold ${
                  mode === "login"
                    ? "bg-[#1F4D3A] text-white"
                    : "text-[#5E6661]"
                }`}
              >
                Existing Staff Sign In
              </button>
            </div>
          )}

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
            onSubmit={mode === "setup" ? handleBootstrapDoctor : handleLogin}
            className="space-y-4"
          >
            {mode === "setup" && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#1F2421]">
                    Dermatologist Name
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
                  />
                </div>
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
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Staff Email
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
              {mode === "setup" ? (
                <>
                  <UserPlus className="h-4 w-4" />
                  {loading ? "Creating Doctor Account..." : "Create Lead Dermatologist Account"}
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  {loading ? "Verifying Firebase Session..." : "Sign In to Clinic Workspace"}
                </>
              )}
            </button>
          </form>
        </div>

        <div className="rounded-[14px] border border-[#E6E2D9] bg-white px-4 py-3 flex items-center justify-between text-xs">
          <span className="text-[#5E6661]">Looking for Patient Skin Passport?</span>
          <Link href="/login" className="font-semibold text-[#1F4D3A] hover:underline">
            Patient Login &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ClinicLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center text-sm text-[#5E6661]">
          Loading Clinic Staff Login...
        </div>
      }
    >
      <ClinicLoginInner />
    </Suspense>
  );
}
