"use client";

import React from "react";
import Link from "next/link";
import { Building2, ShieldCheck, Sparkles } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { AdminSchedulingPanel } from "@/components/scheduling/AdminSchedulingPanel";
import { useWorkspace } from "@/components/layout/WorkspaceProvider";
import {
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  ROLES,
} from "@/config/permissions";
import type { IntegrationStatusItem } from "@/lib/env";

export function SettingsClientPanel({
  integrations,
}: {
  integrations: IntegrationStatusItem[];
}) {
  const { activeClinic, doctors } = useWorkspace();

  return (
    <div className="space-y-6">
      {/* Integrations status */}
      <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E2D9] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#1F2421]">
              Integrations Status
            </h2>
            <p className="text-xs text-[#5E6661]">
              Evaluated directly from server environment variables — unconfigured providers never simulate live delivery
            </p>
          </div>
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Launch Clinic Onboarding
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {integrations.map((item) => (
            <div
              key={item.key}
              className="flex flex-col justify-between rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-[13.5px] font-semibold text-[#1F2421]">
                  {item.name}
                </p>
                <StatusBadge
                  status={item.connected ? "Connected" : "Not connected"}
                />
              </div>
              <p className="mt-2 text-xs text-[#5E6661]">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Clinic profile & Doctors verification status */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card">
          <div className="flex items-center gap-2 border-b border-[#E6E2D9] pb-3">
            <Building2 className="h-4.5 w-4.5 text-[#1F4D3A]" />
            <h2 className="text-base font-semibold text-[#1F2421]">
              Active Clinic Profile (Demo)
            </h2>
          </div>
          <dl className="mt-4 grid grid-cols-1 gap-3 text-[13px] sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[#5E6661]">Clinic Name</dt>
              <dd className="font-medium text-[#1F2421]">{activeClinic.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#5E6661]">Branch</dt>
              <dd className="font-medium text-[#1F2421]">
                {activeClinic.branchName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#5E6661]">Phone</dt>
              <dd className="font-medium text-[#1F2421]">{activeClinic.phone}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#5E6661]">GSTIN</dt>
              <dd className="font-mono text-xs font-medium text-[#1F2421]">
                {activeClinic.gstin}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card">
          <div className="flex items-center gap-2 border-b border-[#E6E2D9] pb-3">
            <ShieldCheck className="h-4.5 w-4.5 text-[#1F4D3A]" />
            <h2 className="text-base font-semibold text-[#1F2421]">
              Doctor Credential Verification
            </h2>
          </div>
          <div className="mt-4 space-y-3">
            {doctors.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-3 rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] px-3.5 py-2.5"
              >
                <div>
                  <p className="text-[13.5px] font-semibold text-[#1F2421]">
                    {doc.displayName}
                  </p>
                  <p className="text-xs text-[#5E6661]">
                    {doc.qualifications.join(", ")}
                    {doc.registrationNo ? ` · Reg: ${doc.registrationNo}` : " · No registration no. on record"}
                  </p>
                </div>
                {doc.verificationStatus === "verified" && doc.registrationNo ? (
                  <StatusBadge status="verified" />
                ) : (
                  <StatusBadge status="Pending" />
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* RBAC Matrix */}
      <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card">
        <h2 className="text-base font-semibold text-[#1F2421]">
          Role &amp; Permission Matrix (`config/permissions.ts`)
        </h2>
        <p className="mt-0.5 text-xs text-[#5E6661]">
          Enforced server-side via <code className="font-mono">requirePermission()</code>; clinical data is stripped from receptionist views.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {ROLES.map((role) => (
            <div
              key={role}
              className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3.5"
            >
              <p className="text-[13px] font-semibold text-[#1F2421]">
                {ROLE_LABELS[role]}
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {ROLE_PERMISSIONS[role].map((perm) => (
                  <span
                    key={perm}
                    className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#5E6661] border border-[#E6E2D9]"
                  >
                    {perm}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <AdminSchedulingPanel />
    </div>
  );
}
