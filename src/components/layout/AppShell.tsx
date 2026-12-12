"use client";

import React from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import { cn } from "@/utils/cn";
import { CommandPalette } from "./CommandPalette";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { useWorkspace, WorkspaceProvider } from "./WorkspaceProvider";

function ShellFrame({ children }: { children: React.ReactNode }) {
  const { sidebarCollapsed } = useWorkspace();

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1F2421]">
      <Sidebar />
      <div
        className={cn(
          "flex min-h-screen flex-col transition-all duration-150",
          sidebarCollapsed ? "lg:pl-[72px]" : "lg:pl-[264px]"
        )}
      >
        <TopBar />
        <div className="border-b border-[#E6E2D9] bg-[#F3F1EC]/70 px-4 py-1.5 sm:px-6">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-xs text-[#5E6661]">
            <span className="inline-flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-[#1F4D3A]" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-[#1F2421]">
                  Stage 1 Foundation · Demo Workspace:
                </strong>{" "}
                Records displayed below use clearly marked demo data (
                <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px]">
                  isDemo: true
                </code>
                ). Database & messaging integrations show live status in{" "}
                <Link
                  href="/settings"
                  className="font-medium text-[#1F4D3A] underline underline-offset-2"
                >
                  Settings
                </Link>
                .
              </span>
            </span>
          </div>
        </div>

        <main className="flex-1 px-4 py-6 sm:px-6">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
      </div>
      <CommandPalette />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceProvider>
      <ShellFrame>{children}</ShellFrame>
    </WorkspaceProvider>
  );
}
