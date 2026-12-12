"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Building2, Lock, Sparkles } from "lucide-react";
import { z } from "zod";
import { PublicFooter } from "@/components/public/PublicFooter";
import { PublicNavbar } from "@/components/public/PublicNavbar";

const LoginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = LoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid login details");
      setMessage(null);
      return;
    }
    setError(null);
    setMessage(
      "Credentials validated. Full database authentication & session cookies are scheduled for Phase 4 once MongoDB is connected."
    );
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
                  Sign in to Dermacare
                </h1>
                <p className="text-xs text-[#5E6661]">
                  Patient portal &amp; clinic workspace access
                </p>
              </div>
            </div>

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
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="patient@example.in"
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
                  placeholder="••••••••"
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#1F4D3A] py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E]"
              >
                <Lock className="h-4 w-4" />
                Sign In
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-[#5E6661]">
              New to Dermacare?{" "}
              <Link
                href="/register"
                className="font-semibold text-[#1F4D3A] hover:underline"
              >
                Create a patient account
              </Link>
            </p>
          </div>

          <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Building2 className="h-4 w-4 text-[#1F4D3A]" />
              <span className="text-[#5E6661]">
                Clinic staff / Dermatologist demo workspace:
              </span>
            </div>
            <Link
              href="/overview"
              className="shrink-0 text-xs font-semibold text-[#1F4D3A] hover:underline"
            >
              Open Dashboard →
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
