"use client";

import React, { useMemo, useState } from "react";
import { BarChart3, Table2 } from "lucide-react";
import { useWorkspace } from "@/components/layout/WorkspaceProvider";
import { cn } from "@/utils/cn";

type RangeKey = "7d" | "14d" | "30d";

export function AppointmentAnalyticsCard() {
  const { analytics } = useWorkspace();
  const [range, setRange] = useState<RangeKey>("7d");
  const [tableView, setTableView] = useState(false);

  const series = analytics[range];

  const totals = useMemo(() => {
    const scheduled = series.reduce((sum, b) => sum + b.scheduled, 0);
    const completed = series.reduce((sum, b) => sum + b.completed, 0);
    const cancelled = series.reduce((sum, b) => sum + b.cancelled, 0);
    const completionPct =
      scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0;
    const maxVal = Math.max(
      1,
      ...series.map((b) => Math.max(b.scheduled, b.completed))
    );
    return { scheduled, completed, cancelled, completionPct, maxVal };
  }, [series]);

  return (
    <section
      aria-labelledby="appointment-analytics-heading"
      className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2
              id="appointment-analytics-heading"
              className="text-base font-semibold text-[#1F2421]"
            >
              Appointment Analytics
            </h2>
            <span className="rounded-full bg-[#F3F1EC] px-2 py-0.5 text-[11px] font-medium text-[#5E6661]">
              Demo Series
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#5E6661]">
            Scheduled vs. completed consultations ({totals.completionPct}% completion rate)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-0.5">
            {(["7d", "14d", "30d"] as RangeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={cn(
                  "rounded-[8px] px-2.5 py-1 text-xs font-medium transition-colors",
                  range === key
                    ? "bg-white text-[#1F4D3A] shadow-sm"
                    : "text-[#5E6661] hover:text-[#1F2421]"
                )}
              >
                {key.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setTableView((v) => !v)}
            aria-label={tableView ? "Show chart view" : "Show table view"}
            title={tableView ? "Show chart view" : "Show accessible data table"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E6E2D9] bg-white text-[#5E6661] hover:bg-[#F3F1EC] hover:text-[#1F2421]"
          >
            {tableView ? (
              <BarChart3 className="h-4 w-4" />
            ) : (
              <Table2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="mt-4 grid grid-cols-3 gap-3 rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3">
        <div>
          <p className="text-[11px] font-medium text-[#5E6661]">Scheduled</p>
          <p className="tabular-nums text-lg font-semibold text-[#1F2421]">
            {totals.scheduled}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-[#5E6661]">Completed</p>
          <p className="tabular-nums text-lg font-semibold text-[#1F4D3A]">
            {totals.completed}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-[#5E6661]">Cancelled</p>
          <p className="tabular-nums text-lg font-semibold text-[#B04A4A]">
            {totals.cancelled}
          </p>
        </div>
      </div>

      {tableView ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E6E2D9] text-xs text-[#5E6661]">
                <th className="py-2 font-medium">Period</th>
                <th className="py-2 font-medium text-right">Scheduled</th>
                <th className="py-2 font-medium text-right">Completed</th>
                <th className="py-2 font-medium text-right">Cancelled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F1EC] tabular-nums">
              {series.map((row) => (
                <tr key={row.label}>
                  <td className="py-2 font-medium text-[#1F2421]">{row.label}</td>
                  <td className="py-2 text-right text-[#5E6661]">{row.scheduled}</td>
                  <td className="py-2 text-right font-semibold text-[#1F4D3A]">
                    {row.completed}
                  </td>
                  <td className="py-2 text-right text-[#B04A4A]">{row.cancelled}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-5">
          <div
            className="flex h-44 items-end gap-2 sm:gap-4 border-b border-[#E6E2D9] pb-2"
            role="img"
            aria-label={`Appointment trend chart for ${range}`}
          >
            {series.map((bucket) => {
              const schedHeight = Math.max(
                8,
                Math.round((bucket.scheduled / totals.maxVal) * 140)
              );
              const compHeight = Math.max(
                4,
                Math.round((bucket.completed / totals.maxVal) * 140)
              );
              return (
                <div
                  key={bucket.label}
                  className="flex flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <div className="flex items-end gap-1">
                    <div
                      style={{ height: `${schedHeight}px` }}
                      title={`${bucket.label}: ${bucket.scheduled} scheduled`}
                      className="w-3 sm:w-4 rounded-t-[5px] bg-[#A9C3B0]/70 transition-all"
                    />
                    <div
                      style={{ height: `${compHeight}px` }}
                      title={`${bucket.label}: ${bucket.completed} completed`}
                      className="w-3 sm:w-4 rounded-t-[5px] bg-[#1F4D3A] transition-all"
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex items-center gap-2 sm:gap-4">
            {series.map((bucket) => (
              <span
                key={bucket.label}
                className="flex-1 truncate text-center text-[11px] font-medium text-[#5E6661]"
              >
                {bucket.label}
              </span>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[#5E6661]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#A9C3B0]/80" />
              Scheduled
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#1F4D3A]" />
              Completed
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
