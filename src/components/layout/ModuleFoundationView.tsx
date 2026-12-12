"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Lock, ShieldAlert } from "lucide-react";
import type { Permission } from "@/config/permissions";
import { ROLE_LABELS } from "@/config/permissions";
import { hasPermission } from "@/lib/rbac";
import { useWorkspace } from "./WorkspaceProvider";

interface ModuleFoundationViewProps {
  title: string;
  stageLabel: string;
  description: string;
  requiredPermission?: Permission;
  plannedCapabilities: string[];
  children?: React.ReactNode;
}

export function ModuleFoundationView({
  title,
  stageLabel,
  description,
  requiredPermission,
  plannedCapabilities,
  children,
}: ModuleFoundationViewProps) {
  const { activeRole, activeClinic } = useWorkspace();
  const allowed =
    !requiredPermission ||
    hasPermission({ role: activeRole }, requiredPermission);

  if (!allowed) {
    return (
      <div className="mx-auto max-w-lg rounded-[14px] border border-[#E4BFBF] bg-white p-8 text-center shadow-card">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F8EAEA] text-[#B04A4A]">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-[#1F2421]">
          403 — Access Restricted
        </h1>
        <p className="mt-1.5 text-sm text-[#5E6661]">
          The active role{" "}
          <strong className="text-[#1F2421]">{ROLE_LABELS[activeRole]}</strong>{" "}
          does not hold permission{" "}
          <code className="rounded bg-[#F3F1EC] px-1.5 py-0.5 font-mono text-xs">
            {requiredPermission}
          </code>{" "}
          required for {title}.
        </p>
        <Link
          href="/overview"
          className="mt-5 inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Overview
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-[22px] font-semibold tracking-tight text-[#1F2421]">
              {title}
            </h1>
            <span className="rounded-full border border-[#E6E2D9] bg-[#E3EEE8] px-2.5 py-0.5 text-xs font-medium text-[#1F4D3A]">
              {stageLabel}
            </span>
          </div>
          <p className="mt-1 text-[13.5px] text-[#5E6661]">
            {description} · Scoped to{" "}
            <span className="font-medium text-[#1F2421]">
              {activeClinic.name}
            </span>
          </p>
        </div>

        <Link
          href="/overview"
          className="inline-flex items-center gap-1.5 self-start rounded-[10px] border border-[#E6E2D9] bg-white px-3.5 py-2 text-xs font-medium text-[#1F2421] hover:bg-[#F3F1EC]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Overview
        </Link>
      </div>

      {children ?? (
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-6 shadow-card">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1F2421]">
            <Lock className="h-4 w-4 text-[#1F4D3A]" />
            Foundation Route Ready · Scheduled in {stageLabel}
          </div>
          <p className="mt-1 text-[13px] text-[#5E6661]">
            Navigation, RBAC permission guard, and tenant scope are wired. Full
            module workflows will be implemented in {stageLabel}:
          </p>
          <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {plannedCapabilities.map((cap) => (
              <li
                key={cap}
                className="flex items-center gap-2 rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] px-3 py-2 text-[13px] text-[#1F2421]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#1F4D3A]" />
                {cap}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
