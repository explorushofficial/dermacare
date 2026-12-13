"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ShieldCheck, Sparkles } from "lucide-react";
import { z } from "zod";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";

const LoginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export default function PatientLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("kavya.nair@example.in");
  const [password, setPassword] = useState("demo-patient-123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = LoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid login details");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "patient", email }),
      });
      if (!res.ok) {
        setError("Unable to sign in.");
        return;
      }
      router.push("/portal");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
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
                  Patient Portal Login
                </h1>
                <p className="text-xs text-[#5E6661]">
                  View doctor-approved Skin Journey photos &amp; AM/PM routines
                </p>
              </div>
            </div>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              {error && (
                <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-3 py-2 text-xs text-[#8F3737]">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#1F2421]">
                  Patient Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F2421]">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#1F4D3A] py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
              >
                <Lock className="h-4 w-4" />
                {loading ? "Signing in..." : "Sign In to Patient Portal"}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-[#5E6661]">
              Demo patient pre-filled (Kavya Nair) until Firebase Auth is connected.{" "}
              <Link href="/register" className="font-semibold text-[#1F4D3A] hover:underline">
                Register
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
