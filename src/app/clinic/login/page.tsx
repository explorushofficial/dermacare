"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Lock, ShieldCheck, Stethoscope, UserCog, Users } from "lucide-react";
import type { ClinicStaffRole } from "@/lib/clinic-roles";

const STAFF_ROLES: {
  role: ClinicStaffRole;
  title: string;
  person: string;
  email: string;
  accessSummary: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    role: "doctor",
    title: "Doctor (Dermatologist)",
    person: "Dr. Meera Patil",
    email: "dr.meera@dermacare.in",
    accessSummary:
      "Full access: Overview, Patients, Appointments, Skin Journey, Routine CRM, Drop-Off Radar & Settings",
    icon: Stethoscope,
  },
  {
    role: "receptionist",
    title: "Receptionist (Front Desk)",
    person: "Anjali Rao",
    email: "reception@dermacare.in",
    accessSummary:
      "Operational access: Overview, Patients, Appointments & Drop-Off Radar (no clinical photos or routines)",
    icon: Users,
  },
  {
    role: "clinicAdmin",
    title: "Clinic Admin",
    person: "Raghavendra Iyer",
    email: "admin@dermacare.in",
    accessSummary:
      "Admin access: Overview, Patients, Appointments, Drop-Off Radar rules & Clinic Settings",
    icon: UserCog,
  },
];

function ClinicLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/clinic/dashboard";

  const [selectedRole, setSelectedRole] = useState<ClinicStaffRole>("doctor");
  const [email, setEmail] = useState("dr.meera@dermacare.in");
  const [password, setPassword] = useState("clinic-demo-pass");
  const [loadingRole, setLoadingRole] = useState<ClinicStaffRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  const signInAs = async (role: ClinicStaffRole, overrideEmail?: string) => {
    setLoadingRole(role);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          email: overrideEmail ?? email,
        }),
      });
      if (!res.ok) {
        setError("Authentication failed. Please retry.");
        return;
      }
      const allowedTarget =
        nextPath.startsWith("/clinic") ||
        nextPath.startsWith("/doctor") ||
        nextPath.startsWith("/consultations") ||
        nextPath.startsWith("/appointments");
      router.push(allowedTarget ? nextPath : "/clinic/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoadingRole(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1F2421] flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4D3A] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Public Website
          </Link>
          <span className="rounded-full border border-[#E6E2D9] bg-white px-3 py-1 text-[11px] font-medium text-[#5E6661]">
            Protected Clinic Workspace
          </span>
        </div>

        <div className="rounded-[18px] border border-[#E6E2D9] bg-white p-6 sm:p-8 shadow-elevated space-y-6">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#1F4D3A] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-[#1F2421]">
                Clinic Staff Login — Dr. Meera Patil&apos;s Clinic
              </h1>
              <p className="mt-0.5 text-[13px] text-[#5E6661]">
                Role-based access control enforced via signed httpOnly session
                cookie. Public visitors cannot open clinic routes without signing
                in.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-4 py-2.5 text-xs text-[#8F3737]">
              {error}
            </div>
          )}

          {/* Role selection cards */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5E6661]">
              Select Staff Role (Demo Session Preview)
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {STAFF_ROLES.map((item) => {
                const Icon = item.icon;
                const active = selectedRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => {
                      setSelectedRole(item.role);
                      setEmail(item.email);
                    }}
                    className={`flex flex-col justify-between rounded-[12px] border p-4 text-left transition-all ${
                      active
                        ? "border-[#1F4D3A] bg-[#E3EEE8]/65 ring-1 ring-[#1F4D3A]"
                        : "border-[#E6E2D9] bg-[#FAF8F4] hover:border-[#A9C3B0]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Icon className="h-4.5 w-4.5 text-[#1F4D3A]" />
                        {active && (
                          <span className="rounded-full bg-[#1F4D3A] px-2 py-0.5 text-[10px] font-semibold text-white">
                            Selected
                          </span>
                        )}
                      </div>
                      <p className="mt-2.5 text-sm font-semibold text-[#1F2421]">
                        {item.title}
                      </p>
                      <p className="text-xs font-medium text-[#1F4D3A]">
                        {item.person}
                      </p>
                      <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#5E6661]">
                        {item.accessSummary}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Credentials form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void signInAs(selectedRole);
            }}
            className="grid grid-cols-1 gap-4 border-t border-[#F3F1EC] pt-5 sm:grid-cols-2"
          >
            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Staff Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F2421]">
                Passcode
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 h-10 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm focus:border-[#1F4D3A] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11.5px] text-[#5E6661]">
                Demo staff access active until Firebase Auth custom claims are
                configured.
              </p>
              <button
                type="submit"
                disabled={loadingRole !== null}
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
              >
                <Lock className="h-4 w-4" />
                {loadingRole
                  ? "Signing in..."
                  : `Sign In as ${
                      STAFF_ROLES.find((r) => r.role === selectedRole)?.person
                    }`}
              </button>
            </div>
          </form>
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
