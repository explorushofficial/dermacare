import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";

export default function NotFoundPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-md rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-center shadow-card">
        <p className="font-mono text-xs font-semibold text-[#1F4D3A]">404</p>
        <h1 className="mt-2 text-lg font-semibold text-[#1F2421]">
          Page not found
        </h1>
        <p className="mt-1 text-sm text-[#5E6661]">
          The requested clinic route does not exist in this workspace.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
        >
          Return to Overview
        </Link>
      </div>
    </AppShell>
  );
}
