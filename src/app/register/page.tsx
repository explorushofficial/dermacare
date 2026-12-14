"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
} from "firebase/auth";
import { UserPlus } from "lucide-react";
import { z } from "zod";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import {
  getClientAuth,
  isClientFirebaseReady,
} from "@/lib/firebase/client";

const RegisterSchema = z.object({
  fullName: z.string().min(2, "Enter your full name"),
  mobile: z.string().min(10, "Enter a valid 10-digit mobile number"),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Use at least 8 characters"),
});

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: "",
    mobile: "+91 ",
    email: "",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = RegisterSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check registration fields");
      setMessage(null);
      return;
    }
    if (!isClientFirebaseReady()) {
      setError("Firebase Web SDK is not configured in environment.");
      return;
    }

    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(
        getClientAuth(),
        parsed.data.email,
        parsed.data.password
      );
      void sendEmailVerification(cred.user).catch(() => undefined);
      const idToken = await cred.user.getIdToken();

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken,
          fullName: parsed.data.fullName,
          mobile: parsed.data.mobile,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not save profile.");
      }
      setMessage("Firebase account created! Opening Patient Portal...");
      router.push("/portal");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Firebase registration failed."
      );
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
            Manage appointments, shared prescriptions, and treatment follow-ups
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-3 py-2 text-xs text-[#8F3737]">
                {error}
              </div>
            )}
            {message && (
              <div className="rounded-[10px] border border-[#BBE0CD] bg-[#E5F3EC] px-3 py-2 text-xs text-[#236247]">
                {message}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Full Name
              </label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Mobile Number
              </label>
              <input
                type="tel"
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Email Address
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Password
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#1F4D3A] py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              {loading ? "Creating Account..." : "Create Firebase Account"}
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
