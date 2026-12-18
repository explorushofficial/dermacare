"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type UserCredential,
} from "firebase/auth";
import { AlertCircle, UserPlus } from "lucide-react";
import { z } from "zod";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import {
  getClientAuth,
  getMissingClientFirebaseVars,
  isClientFirebaseReady,
} from "@/lib/firebase/client";
import { readApiJson } from "@/lib/http";

const RegisterSchema = z.object({
  fullName: z.string().min(2, "Enter your full name"),
  mobile: z.string().min(10, "Enter a valid 10-digit mobile number"),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Use at least 8 characters"),
  dob: z.string().optional(),
  gender: z.enum(["Female", "Male", "Other"]),
});

function formatRegisterError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  switch (code) {
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/weak-password":
      return "Password is too weak. Use at least 8 characters.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-up is not enabled in Firebase Authentication Console.";
    default:
      return err instanceof Error ? err.message : "Could not complete registration.";
  }
}

export default function RegisterPage() {
  const router = useRouter();
  const firebaseReady = isClientFirebaseReady();
  const missingVars = getMissingClientFirebaseVars();

  const [form, setForm] = useState({
    fullName: "",
    mobile: "+91 ",
    email: "",
    password: "",
    dob: "",
    gender: "Female" as "Female" | "Male" | "Other",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!firebaseReady) {
      setError(
        `Firebase client configuration is missing in .env.local (${missingVars.join(", ")}).`
      );
      return;
    }

    const parsed = RegisterSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check registration fields");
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
          parsed.data.email.trim(),
          parsed.data.password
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
        // Recover cleanly if a previous signup created the Firebase user before
        // clinic profile registration completed.
        try {
          cred = await signInWithEmailAndPassword(
            auth,
            parsed.data.email.trim(),
            parsed.data.password
          );
        } catch {
          throw createErr;
        }
      }

      if (createdFresh) {
        await updateProfile(cred.user, {
          displayName: parsed.data.fullName.trim(),
        });
        await sendEmailVerification(cred.user).catch(() => undefined);
      }

      const idToken = await cred.user.getIdToken(true);
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            idToken,
            fullName: parsed.data.fullName,
            mobile: parsed.data.mobile,
            dob: parsed.data.dob || undefined,
            gender: parsed.data.gender,
          }),
        });
        const json = await readApiJson<{
          authenticated?: boolean;
          error?: { message?: string };
        }>(res);
        if (!res.ok || !json.authenticated) {
          throw new Error(
            json.error?.message ?? "Failed to complete clinic patient registration."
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

      router.push("/portal");
      router.refresh();
    } catch (err) {
      setError(formatRegisterError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1F2421]">
      <PublicNavbar />
      <main className="flex-1 flex items-center justify-center px-4 py-14">
        <div className="w-full max-w-md rounded-[18px] border border-[#E6E2D9] bg-white p-8 shadow-card">
          <h1 className="text-lg font-semibold text-[#1F2421]">
            Create Patient Account
          </h1>
          <p className="mt-1 text-xs text-[#5E6661]">
            Access your Skin Passport, doctor-approved photos, AM/PM routines, and prescriptions
          </p>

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

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-3 py-2 text-xs text-[#8F3737]">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Full Name
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#1F2421]">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F2421]">
                  Gender
                </label>
                <select
                  value={form.gender}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      gender: e.target.value as "Female" | "Male" | "Other",
                    })
                  }
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-sm"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Date of Birth (optional)
              </label>
              <input
                type="date"
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Email Address
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !firebaseReady}
              className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#1F4D3A] py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              {loading ? "Creating Skin Passport..." : "Sign Up"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#5E6661]">
            Already registered?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#1F4D3A] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
