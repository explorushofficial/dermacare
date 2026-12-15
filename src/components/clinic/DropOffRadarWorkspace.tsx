"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  PhoneCall,
  Radar,
  RefreshCw,
  Search,
  Sliders,
} from "lucide-react";
import type {
  FollowUpRule,
  FollowUpTask,
  TreatmentPackage,
} from "@/types/domain";
import { cn } from "@/utils/cn";

interface RadarBundle {
  rules: FollowUpRule;
  summaryMetrics: {
    totalPatientsRequiringAttention: number;
    highPriorityTasks: number;
    overdueTasks: number;
    missedAppointmentFollowUps: number;
    patientsWithoutNextAppointment: number;
    inactiveTreatmentPlans: number;
    followUpsCompletedThisMonth: number;
  };
  sections: {
    todaysFollowUps: FollowUpTask[];
    overdueTreatmentSessions: FollowUpTask[];
    missedAppointments: FollowUpTask[];
    noFollowUpBooked: FollowUpTask[];
    inactivePatients: FollowUpTask[];
    upcomingMaintenanceReviews: TreatmentPackage[];
    refillRelatedFollowUps: FollowUpTask[];
    completedFollowUps: FollowUpTask[];
  };
}

type SectionKey =
  | "all"
  | "todaysFollowUps"
  | "overdueTreatmentSessions"
  | "missedAppointments"
  | "noFollowUpBooked"
  | "inactivePatients"
  | "refillRelatedFollowUps"
  | "completedFollowUps";

export function DropOffRadarWorkspace() {
  const [bundle, setBundle] = useState<RadarBundle | null>(null);
  const [section, setSection] = useState<SectionKey>("all");
  const [search, setSearch] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Outreach state
  const [channel, setChannel] = useState<
    "Phone" | "WhatsApp" | "SMS" | "Email" | "In-Person"
  >("Phone");
  const [templateKey, setTemplateKey] = useState<
    "missed_appointment" | "treatment_review" | "refill_check"
  >("treatment_review");
  const [customMsg, setCustomMsg] = useState("");

  // Rule editor
  const [rulesOpen, setRulesOpen] = useState(false);
  const [graceDays, setGraceDays] = useState(2);
  const [inactivityDays, setInactivityDays] = useState(45);

  const loadRadar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/drop-off-radar", { cache: "no-store" });
      const json = (await res.json()) as RadarBundle & {
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Failed to load Drop-Off Radar.");
      }
      setBundle(json);
      setGraceDays(json.rules.overdueSessionGraceDays);
      setInactivityDays(json.rules.inactivityDays);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Drop-Off Radar.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadRadar();
    }, 0);
    return () => clearTimeout(t);
  }, [loadRadar]);

  const tasks = useMemo(() => {
    if (!bundle) return [];
    const list =
      section === "all"
        ? [
            ...bundle.sections.todaysFollowUps,
            ...bundle.sections.overdueTreatmentSessions,
            ...bundle.sections.missedAppointments,
            ...bundle.sections.noFollowUpBooked,
            ...bundle.sections.inactivePatients,
            ...bundle.sections.refillRelatedFollowUps,
          ]
        : bundle.sections[section];

    const deduped = Array.from(new Map(list.map((t) => [t.id, t])).values());
    const q = search.trim().toLowerCase();
    if (!q) return deduped;
    return deduped.filter(
      (t) =>
        t.patientName.toLowerCase().includes(q) ||
        t.patientCode.toLowerCase().includes(q) ||
        t.triggerReason.toLowerCase().includes(q) ||
        t.triggerRule.toLowerCase().includes(q)
    );
  }, [bundle, search, section]);

  const selectedTask =
    tasks.find((t) => t.id === selectedTaskId) ?? tasks[0] ?? null;

  const handleRunScan = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/drop-off-radar", { method: "POST" });
      const json = (await res.json()) as {
        createdTasksCount?: number;
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Radar scan failed.");
      }
      setNotice(
        `Firestore Drop-Off scan complete (${json.createdTasksCount ?? 0} new task(s) created).`
      );
      await loadRadar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSendOutreach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/drop-off-radar/communications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId: selectedTask.id,
          channel,
          templateKey: customMsg.trim() ? undefined : templateKey,
          customMessage: customMsg.trim() || undefined,
          staffApproved: true,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Communication blocked or failed.");
      }
      setCustomMsg("");
      setNotice(`Outreach logged via ${channel} for ${selectedTask.patientName}.`);
      await loadRadar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send outreach.");
    } finally {
      setBusy(false);
    }
  };

  const handleTaskAction = async (
    taskId: string,
    payload:
      | { action: "complete"; outcome: "rebooked"; resolutionNotes: string }
      | { action: "dismiss"; dismissalReason: string }
  ) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/drop-off-radar/tasks/${encodeURIComponent(taskId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not update task.");
      }
      setNotice("Task status updated in Firestore.");
      await loadRadar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Task update failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bundle) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/drop-off-radar/rules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          overdueSessionGraceDays: graceDays,
          noFollowUpBookingWindowDays: bundle.rules.noFollowUpBookingWindowDays,
          inactivityDays,
          maintenanceUpcomingWindowDays:
            bundle.rules.maintenanceUpcomingWindowDays,
          rulePriorities: bundle.rules.rulePriorities,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not update rules.");
      }
      setRulesOpen(false);
      setNotice("Drop-Off Radar rules updated in Firestore.");
      await loadRadar();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save rules.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1F2421]">
            Treatment Drop-Off &amp; Follow-Up Radar
          </h1>
          <p className="text-xs text-[#5E6661]">
            Detects overdue package sessions, missed visits &amp; refill requests directly from Firestore
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRulesOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3 py-2 text-xs font-semibold text-[#1F2421]"
          >
            <Sliders className="h-3.5 w-3.5" />
            Radar Rules
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRunScan()}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", (loading || busy) && "animate-spin")} />
            Run Live Radar Scan
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-[12px] border border-[#E4BFBF] bg-[#F8EAEA] px-4 py-3 text-xs text-[#8F3737]">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-[12px] border border-[#BBE0CD] bg-[#E5F3EC] px-4 py-3 text-xs text-[#236247]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {rulesOpen && (
        <form
          onSubmit={handleSaveRules}
          className="rounded-[14px] border border-[#A9C3B0] bg-white p-5 shadow-card grid grid-cols-1 gap-4 sm:grid-cols-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium">Overdue Session Grace (days)</label>
            <input
              type="number"
              min={0}
              max={30}
              value={graceDays}
              onChange={(e) => setGraceDays(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium">Inactivity Threshold (days)</label>
            <input
              type="number"
              min={7}
              max={365}
              value={inactivityDays}
              onChange={(e) => setInactivityDays(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="h-9 rounded-[9px] bg-[#1F4D3A] px-4 text-xs font-semibold text-white"
          >
            Save Rules
          </button>
        </form>
      )}

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card">
          <p className="text-xs text-[#5E6661]">Patients Needing Attention</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {bundle?.summaryMetrics.totalPatientsRequiringAttention ?? 0}
          </p>
        </div>
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card">
          <p className="text-xs text-[#5E6661]">High Priority</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#B04A4A]">
            {bundle?.summaryMetrics.highPriorityTasks ?? 0}
          </p>
        </div>
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card">
          <p className="text-xs text-[#5E6661]">Overdue Tasks</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {bundle?.summaryMetrics.overdueTasks ?? 0}
          </p>
        </div>
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-4 shadow-card">
          <p className="text-xs text-[#5E6661]">Completed This Month</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[#1F4D3A]">
            {bundle?.summaryMetrics.followUpsCompletedThisMonth ?? 0}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "all", label: "All Open" },
              { key: "todaysFollowUps", label: "Today" },
              { key: "overdueTreatmentSessions", label: "Overdue Sessions" },
              { key: "missedAppointments", label: "Missed Visits" },
              { key: "refillRelatedFollowUps", label: "Refills" },
              { key: "completedFollowUps", label: "Completed" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSection(tab.key)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium",
                section === tab.key
                  ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                  : "border-[#E6E2D9] bg-white text-[#5E6661]"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#5E6661]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient or task..."
            className="h-8 w-full rounded-[9px] border border-[#E6E2D9] bg-white pl-8 pr-3 text-xs"
          />
        </div>
      </div>

      {/* List + Action Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 space-y-2.5">
          {tasks.length === 0 ? (
            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-center text-xs text-[#5E6661]">
              <Radar className="mx-auto h-6 w-6 text-[#1F4D3A] mb-2" />
              No follow-up tasks in this queue. Click &ldquo;Run Live Radar Scan&rdquo; after creating patients, appointments, or treatment packages.
            </div>
          ) : (
            tasks.map((task) => {
              const active = selectedTask?.id === task.id;
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => setSelectedTaskId(task.id)}
                  className={cn(
                    "w-full text-left rounded-[14px] border bg-white p-4 shadow-card transition",
                    active
                      ? "border-[#1F4D3A] ring-1 ring-[#1F4D3A]"
                      : "border-[#E6E2D9] hover:border-[#A9C3B0]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#1F2421]">
                      {task.patientName} ({task.patientCode})
                    </span>
                    <span className="rounded-full bg-[#FAF8F4] border border-[#E6E2D9] px-2 py-0.5 text-[10.5px] font-semibold">
                      {task.priority} · {task.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#1F4D3A]">
                    {task.triggerRule.replaceAll("_", " ")}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#5E6661]">
                    Due {task.dueDate} · {task.triggerReason}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-6">
          {selectedTask ? (
            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#1F2421]">
                  {selectedTask.patientName} — {selectedTask.triggerRule.replaceAll("_", " ")}
                </h2>
                <p className="text-xs text-[#5E6661]">{selectedTask.triggerReason}</p>
              </div>

              <form onSubmit={handleSendOutreach} className="space-y-3 border-t border-[#F3F1EC] pt-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium">Channel</label>
                    <select
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as typeof channel)}
                      className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-xs"
                    >
                      <option>Phone</option>
                      <option>WhatsApp</option>
                      <option>SMS</option>
                      <option>Email</option>
                      <option>In-Person</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium">Template</label>
                    <select
                      value={templateKey}
                      onChange={(e) => setTemplateKey(e.target.value as typeof templateKey)}
                      className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-xs"
                    >
                      <option value="treatment_review">Treatment Review</option>
                      <option value="missed_appointment">Missed Appointment</option>
                      <option value="refill_check">Refill Check</option>
                    </select>
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={customMsg}
                  onChange={(e) => setCustomMsg(e.target.value)}
                  placeholder="Optional custom note/message..."
                  className="w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] p-2.5 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-[9px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Approve &amp; Log Outreach
                </button>
              </form>

              <div className="flex flex-wrap gap-2 border-t border-[#F3F1EC] pt-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void handleTaskAction(selectedTask.id, {
                      action: "complete",
                      outcome: "rebooked",
                      resolutionNotes: "Completed follow-up and rebooked patient.",
                    })
                  }
                  className="rounded-[9px] border border-[#BBE0CD] bg-[#E5F3EC] px-3 py-1.5 text-xs font-semibold text-[#236247]"
                >
                  Mark Completed
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void handleTaskAction(selectedTask.id, {
                      action: "dismiss",
                      dismissalReason: "Resolved outside radar queue",
                    })
                  }
                  className="rounded-[9px] border border-[#E6E2D9] px-3 py-1.5 text-xs font-medium text-[#5E6661]"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-center text-xs text-[#5E6661]">
              Select a task on the left to log outreach or mark it completed.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
