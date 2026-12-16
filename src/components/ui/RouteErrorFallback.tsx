"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";

export function RouteErrorFallback({
  error,
  reset,
  homeHref = "/",
  homeLabel = "Back to Home",
  title = "Something went wrong loading this page",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  homeHref?: string;
  homeLabel?: string;
  title?: string;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-[#FAF8F4] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-[#E6E2D9] bg-white p-6 text-center shadow-card space-y-4">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-700">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-[#1F2421]">{title}</h2>
          <p className="mt-1.5 text-xs text-[#5E6661]">
            {error?.message || "An unexpected error occurred while communicating with the server."}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try Again
          </button>
          <Link
            href={homeHref}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-4 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#FAF8F4]"
          >
            <Home className="h-3.5 w-3.5" />
            {homeLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
