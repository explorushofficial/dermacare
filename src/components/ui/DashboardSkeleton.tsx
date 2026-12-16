import React from "react";

export function DashboardSkeleton() {
  return (
    <div
      className="min-h-screen bg-[#FAF8F4] text-[#1F2421] flex"
      role="status"
      aria-label="Loading workspace"
    >
      {/* Sidebar skeleton (desktop) */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[#E6E2D9] bg-white p-4 space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-[10px] bg-[#E3EEE8] animate-pulse" />
          <div className="space-y-1.5 flex-1">
            <div className="h-3.5 w-24 rounded bg-[#E6E2D9] animate-pulse" />
            <div className="h-2.5 w-32 rounded bg-[#F3F1EC] animate-pulse" />
          </div>
        </div>
        <div className="space-y-2.5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-9 w-full rounded-[10px] bg-[#F3F1EC] animate-pulse"
            />
          ))}
        </div>
      </aside>

      {/* Main content skeleton */}
      <div className="flex-1 p-5 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-6 w-52 rounded bg-[#E6E2D9] animate-pulse" />
            <div className="h-3.5 w-72 rounded bg-[#F3F1EC] animate-pulse" />
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-28 rounded-[10px] bg-[#E3EEE8] animate-pulse" />
            <div className="h-9 w-28 rounded-[10px] bg-[#E6E2D9] animate-pulse" />
          </div>
        </div>

        {/* KPI cards skeleton */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-[14px] border border-[#E6E2D9] bg-white p-4 space-y-3"
            >
              <div className="h-3 w-24 rounded bg-[#F3F1EC] animate-pulse" />
              <div className="h-7 w-14 rounded bg-[#E6E2D9] animate-pulse" />
              <div className="h-2.5 w-32 rounded bg-[#F3F1EC] animate-pulse" />
            </div>
          ))}
        </div>

        {/* Two-column panel skeleton */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-7 h-72 rounded-[14px] border border-[#E6E2D9] bg-white p-5 space-y-4">
            <div className="h-4 w-44 rounded bg-[#E6E2D9] animate-pulse" />
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 w-full rounded-[10px] bg-[#FAF8F4] animate-pulse"
              />
            ))}
          </div>
          <div className="xl:col-span-5 h-72 rounded-[14px] border border-[#E6E2D9] bg-white p-5 space-y-4">
            <div className="h-4 w-36 rounded bg-[#E6E2D9] animate-pulse" />
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 w-full rounded-[10px] bg-[#FAF8F4] animate-pulse"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
