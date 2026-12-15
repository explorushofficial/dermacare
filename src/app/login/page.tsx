"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { AlertCircle, CheckCircle2, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { z } from "zod";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import {
  getClientAuth,
  getMissingClientFirebaseVars,
  isClientFirebaseReady,
} from "@/lib/firebase/client";

const LoginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

function formatFirebaseAuthError(err: unknown, fallback: string): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password. Please check your credentials or reset your password.";
    case "auth/too-many-requests":
      return "Too many login attempts. Please wait a few minutes and try again.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not enabled in Firebase Authentication Console.";
    case "auth/network-request-failed":
      return "Network error while contacting Firebase Authentication.";
    default:
      return err instanceof Error ? err.message : fallback;
  }
}

function PatientLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next") || "";
  const safeNextPath = nextParam.startsWith("/portal") ? nextParam : "/portal";

  const firebaseReady = isClientFirebaseReady();
  const missingVars = getMissingClientFirebaseVars();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    if (!firebaseReady) {
      setError(
        `Firebase client configuration is missing in .env.local (${missingVars.join(", ")}).`
      );
      return;
    }

    const parsed = LoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid login details");
      return;
    }

    if (!isClientFirebaseReady()) {
      setError(
        "Firebase Web SDK environment variables are not configured. Use Demo Patient Preview below."
      );
      return;
    }

    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const cred = await signInWithEmailAndPassword(
        getClientAuth(),
        parsed.data.email,
        parsed.data.password
      );
      const idToken = await cred.user.getIdToken();
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const json = (await res.json()) as {
        data?: { role?: string };
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json.error?.message ?? "Unable to establish session.");
        return;
      }
      router.push(
        json.data?.role && json.data.role !== "patient"
          ? "/clinic/dashboard"
          : "/portal"
      );
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(
        msg.includes("auth/invalid-credential")
          ? "Invalid email or password. Register a new Patient Account or use Demo Preview below."
          : msg || "Firebase authentication failed."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDemoPatient = async () => {
    setLoading(true);
    try {
      const auth = getClientAuth();
      const cred = await signInWithEmailAndPassword(
        auth,
        parsed.data.email.trim(),
        parsed.data.password
      );
      const idToken = await cred.user.getIdToken(true);

      const sessionRes = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const json = (await sessionRes.json()) as {
        authenticated?: boolean;
        actor?: { role?: string };
        error?: { message?: string };
      };
      if (!sessionRes.ok || !json.authenticated) {
        await signOut(auth).catch(() => undefined);
        throw new Error(
          json.error?.message ?? "Could not verify clinic membership."
        );
      }

      if (json.actor?.role !== "patient") {
        await signOut(auth).catch(() => undefined);
        await fetch("/api/auth/logout", { method: "POST" }).catch(
          () => undefined
        );
        setError(
          "This account belongs to clinic staff. Please sign in separately through Clinic Staff Login (/clinic/login)."
        );
        return;
      }

      router.push(safeNextPath);
      router.refresh();
    } catch (err) {
      setError(formatFirebaseAuthError(err, "Unable to sign in with Firebase."));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setInfoMsg(null);
    if (!firebaseReady) {
      setError(
        `Firebase client configuration is missing in .env.local (${missingVars.join(", ")}).`
      );
      return;
    }
    if (!email.trim()) {
      setError("Enter your email address first to receive a password reset link.");
      return;
    }
    setResetLoading(true);
    try {
      const auth = getClientAuth();
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg("Password reset email sent. Check your inbox.");
    } catch (err) {
      setError(formatFirebaseAuthError(err, "Could not send reset email."));
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1 flex items-center justify-center px-4 py-14">
        <div className="w-full max-w-md space-y-5">
          <div className="rounded-[18px] border border-[#E6E2D9] bg-white p-8 shadow-card">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#1F4D3A] text-white">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-[#1F2421]">
                  Patient Skin Passport Login
                </h1>
                <p className="text-xs text-[#5E6661]">
                  Sign in with your Dermacare email and password
                </p>
              </div>
            </div>

            {!firebaseReady && (
              <div className="mt-4 flex items-start gap-2 rounded-[10px] border border-[#EED6A1] bg-[#FBF3E2] px-3 py-2.5 text-xs text-[#9A670E]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  <p>
                    Firebase client keys are not configured in{" "}
                    <code className="font-mono">.env.local</code> yet.
                  </p>
                  <p className="font-mono text-[11px] leading-relaxed">
                    Missing: {missingVars.join(", ")}
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              {error && (
                <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-3 py-2 text-xs text-[#8F3737]">
                  {error}
                </div>
              )}
              {infoMsg && (
                <div className="flex items-center gap-2 rounded-[10px] border border-[#BBE0CD] bg-[#E5F3EC] px-3 py-2 text-xs text-[#236247]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{infoMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#1F2421]">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  placeholder="you@example.in"
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="patient@example.in"
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#1F2421]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={resetLoading}
                    className="text-xs font-medium text-[#1F4D3A] hover:underline disabled:opacity-60"
                  >
                    {resetLoading ? "Sending..." : "Forgot password?"}
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  placeholder="••••••••"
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
                <Lock className="h-4 w-4" />
                {loading ? "Verifying session..." : "Sign In to Skin Passport"}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-[#5E6661]">
              New patient at Dr. Meera Patil&apos;s clinic?{" "}
              <Link
                href="/register"
                className="font-semibold text-[#1F4D3A] hover:underline"
              >
                Create Patient Account
              </Link>
            </p>
          </div>

          <div className="rounded-[14px] border border-[#A9C3B0] bg-[#E3EEE8]/60 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#1F4D3A]" />
              <span className="font-medium text-[#1F2421]">
                Are you Dr. Meera Patil or clinic staff?
              </span>
            </div>
            <Link
              href="/clinic/login"
              className="shrink-0 rounded-[8px] bg-[#1F4D3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#183D2E]"
            >
              Clinic Staff Login →
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

export default function PatientLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8F4] text-sm text-[#5E6661]">
          Loading Patient Login...
        </div>
      }
    >
      <PatientLoginInner />
    </Suspense>
  );
}
