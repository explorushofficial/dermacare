"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  MessageSquareOff,
  PhoneCall,
  Radar,
  RefreshCw,
  Search,
  Sliders,
  X,
} from "lucide-react";
import { CLINIC_MESSAGE_TEMPLATES, type FollowUpTaskRecord } from "@/data/clinic-features-demo";
import type { RadarTaskType } from "@/lib/radar";
import { cn } from "@/utils/cn";
import { useClinicState } from "./ClinicStateProvider";

const CATEGORY_CARDS: { key: "all" | RadarTaskType; label: string }[] = [
  { key: "all", label: "Needs Attention" },
  { key: "overdueSession", label: "Overdue Sessions" },
  { key: "missedAppointment", label: "Missed Appointments" },
  { key: "noFollowUpBooked", label: "No Follow-up Booked" },
  { key: "inactive", label: "Inactive Patients" },
  { key: "pendingReview", label: "Pending Reviews" },
];

export function DropOffRadarWorkspace() {
  const {
    session,
    radarTasks,
    radarRules,
    updateRadarRules,
    runRadarScanNow,
    addRadarContactAttempt,
    updateRadarTaskStatus,
  } = useClinicState();

  const [categoryFilter, setCategoryFilter] = useState<"all" | RadarTaskType>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("open");
  const [search, setSearch] = useState("");
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(
    radarTasks[0]?.id ?? null
  );
  const [channel, setChannel] = useState<"call" | "whatsapp" | "sms" | "email" | "inPerson">("call");
  const [outcome, setOutcome] = useState<"reached" | "noAnswer" | "wrongNumber" | "callbackRequested">("reached");
  const [attemptNote, setAttemptNote] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    CLINIC_MESSAGE_TEMPLATES[0].id
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const open = radarTasks.filter(
      (t) => t.status === "pending" || t.status === "contacted"
    );
    return {
      all: open.length,
      overdueSession: open.filter((t) => t.type === "overdueSession").length,
      missedAppointment: open.filter((t) => t.type === "missedAppointment").length,
      noFollowUpBooked: open.filter((t) => t.type === "noFollowUpBooked").length,
      inactive: open.filter((t) => t.type === "inactive").length,
      pendingReview: open.filter((t) => t.type === "pendingReview").length,
    };
  }, [radarTasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return radarTasks.filter((t) => {
      if (categoryFilter !== "all" && t.type !== categoryFilter) return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (statusFilter === "open") {
        if (t.status === "completed" || t.status === "unableToReach") return false;
      } else if (statusFilter !== "all" && t.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.patientName.toLowerCase().includes(q) ||
        t.patientCode.toLowerCase().includes(q) ||
        t.treatmentOrPackage.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, priorityFilter, radarTasks, search, statusFilter]);

  const selectedTask: FollowUpTaskRecord | null =
    radarTasks.find((t) => t.id === selectedTaskId) ??
    filteredTasks[0] ??
    null;

  const activeTemplate =
    CLINIC_MESSAGE_TEMPLATES.find((tpl) => tpl.id === selectedTemplateId) ??
    CLINIC_MESSAGE_TEMPLATES[0];

  const renderedMessage = selectedTask
    ? activeTemplate.body.replace(
        "{{patientFirstName}}",
        selectedTask.patientName.split(" ")[0]
      )
    : "";

  const handleCopyMessage = async () => {
    if (!selectedTask) return;
    try {
      await navigator.clipboard.writeText(renderedMessage);
      setCopiedId(selectedTask.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard blocked in non-HTTPS test context
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#1F2421]">
            Treatment Package Drop-Off Radar
          </h1>
          <p className="text-xs text-[#5E6661]">
            Detect overdue treatment sessions, missed visits, and inactive patients with deduped follow-up tasks
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {session.role === "clinicAdmin" || session.role === "doctor" ? (
            <button
              type="button"
              onClick={() => setRulesOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
            >
              <Sliders className="h-3.5 w-3.5 text-[#1F4D3A]" />
              Radar Rules
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              const count = runRadarScanNow();
              setScanMsg(
                `Scan complete: ${count} rule matches evaluated with dedupeKey protection.`
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Run Scan Now
          </button>
        </div>
      </div>

      {scanMsg && (
        <div className="flex items-center justify-between rounded-[10px] border border-[#BBE0CD] bg-[#E5F3EC] px-4 py-2.5 text-xs font-medium text-[#236247]">
          <span>{scanMsg}</span>
          <button type="button" onClick={() => setScanMsg(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Configurable Rules Panel */}
      <AnimatePresence>
        {rulesOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="rounded-[14px] border border-[#A9C3B0] bg-white p-5 shadow-card space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1F2421]">
                Configurable Drop-Off Thresholds (`clinics/{"{clinicId}"}/settings/radar`)
              </h2>
              <button
                type="button"
                onClick={() => setRulesOpen(false)}
                className="text-xs text-[#5E6661]"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <label className="block">
                <span className="font-medium text-[#5E6661]">Overdue Grace (days)</span>
                <input
                  type="number"
                  value={radarRules.overdueGraceDays}
                  onChange={(e) =>
                    updateRadarRules({
                      ...radarRules,
                      overdueGraceDays: Number(e.target.value) || 0,
                    })
                  }
                  className="mt-1 h-9 w-full rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3"
                />
              </label>
              <label className="block">
                <span className="font-medium text-[#5E6661]">No Follow-up After (days)</span>
                <input
                  type="number"
                  value={radarRules.noFollowUpBookedAfterDays}
                  onChange={(e) =>
                    updateRadarRules({
                      ...radarRules,
                      noFollowUpBookedAfterDays: Number(e.target.value) || 1,
                    })
                  }
                  className="mt-1 h-9 w-full rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3"
                />
              </label>
              <label className="block">
                <span className="font-medium text-[#5E6661]">Inactive Patient After (days)</span>
                <input
                  type="number"
                  value={radarRules.inactiveAfterDays}
                  onChange={(e) =>
                    updateRadarRules({
                      ...radarRules,
                      inactiveAfterDays: Number(e.target.value) || 1,
                    })
                  }
                  className="mt-1 h-9 w-full rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3"
                />
              </label>
              <label className="block">
                <span className="font-medium text-[#5E6661]">High Priority Overdue (days)</span>
                <input
                  type="number"
                  value={radarRules.highPriorityOverdueDays}
                  onChange={(e) =>
                    updateRadarRules({
                      ...radarRules,
                      highPriorityOverdueDays: Number(e.target.value) || 1,
                    })
                  }
                  className="mt-1 h-9 w-full rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3"
                />
              </label>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 6 Category Overview Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {CATEGORY_CARDS.map((card) => {
          const val = counts[card.key as keyof typeof counts] ?? 0;
          const active = categoryFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setCategoryFilter(card.key)}
              className={cn(
                "rounded-[12px] border p-3.5 text-left transition-all",
                active
                  ? "border-[#1F4D3A] bg-[#E3EEE8]/70 shadow-card"
                  : "border-[#E6E2D9] bg-white hover:border-[#A9C3B0]"
              )}
            >
              <p className="text-[11px] font-medium text-[#5E6661] truncate">
                {card.label}
              </p>
              <p className="mt-1 tabular-nums text-2xl font-semibold text-[#1F2421]">
                {val}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5E6661]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient, ID, or package..."
            className="h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-white pl-9 pr-3 text-xs"
          />
        </div>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          aria-label="Filter by priority"
          className="h-9 rounded-[10px] border border-[#E6E2D9] bg-white px-3 text-xs"
        >
          <option value="all">All Priorities</option>
          <option value="high">High Priority</option>
          <option value="medium">Medium Priority</option>
          <option value="low">Low Priority</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by task status"
          className="h-9 rounded-[10px] border border-[#E6E2D9] bg-white px-3 text-xs"
        >
          <option value="open">Open (Pending + Contacted)</option>
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="contacted">Contacted</option>
          <option value="completed">Completed</option>
          <option value="unableToReach">Unable to Reach</option>
        </select>
      </div>

      {/* Main Split: Task List + Detail Drawer */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white shadow-card xl:col-span-7 overflow-hidden">
          {filteredTasks.length === 0 ? (
            <div className="p-10 text-center">
              <Radar className="mx-auto h-8 w-8 text-[#A9C3B0]" />
              <p className="mt-2 text-sm font-semibold text-[#1F2421]">
                All caught up
              </p>
              <p className="text-xs text-[#5E6661]">
                No follow-up tasks match the selected filters.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F3F1EC]">
              {filteredTasks.map((task) => {
                const selected = selectedTask?.id === task.id;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => setSelectedTaskId(task.id)}
                    className={cn(
                      "w-full px-5 py-4 text-left transition-colors hover:bg-[#FAF8F4]",
                      selected && "bg-[#E3EEE8]/45"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#1F2421]">
                          {task.patientName}
                        </span>
                        <span className="font-mono text-xs text-[#5E6661]">
                          {task.patientCode}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase",
                            task.priority === "high"
                              ? "bg-[#F8EAEA] text-[#8F3737]"
                              : task.priority === "medium"
                              ? "bg-[#FBF3E2] text-[#9A670E]"
                              : "bg-[#F3F1EC] text-[#5E6661]"
                          )}
                        >
                          <AlertCircle className="h-3 w-3" />
                          {task.priority}
                        </span>
                        <span className="rounded-full border border-[#E6E2D9] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#1F2421]">
                          {task.status}
                        </span>
                      </div>
                    </div>

                    <p className="mt-1 text-xs font-medium text-[#1F4D3A]">
                      {task.treatmentOrPackage} · {task.remainingSessionsLabel}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5E6661]">
                      Last visit: {task.lastAppointmentDate} · Overdue by{" "}
                      <strong className="text-[#1F2421]">
                        {task.daysOverdue} days
                      </strong>{" "}
                      · Assigned: {task.assignedTo}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Task Detail Drawer */}
        <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card xl:col-span-5 space-y-5">
          {!selectedTask ? (
            <p className="text-sm text-[#5E6661]">
              Select a follow-up task to inspect details and log outreach.
            </p>
          ) : (
            <>
              <div className="border-b border-[#F3F1EC] pb-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[#1F2421]">
                      {selectedTask.patientName}
                    </h2>
                    <p className="font-mono text-xs text-[#5E6661]">
                      {selectedTask.patientCode} · {selectedTask.mobile}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#E3EEE8] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F4D3A]">
                    {selectedTask.type}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#5E6661]">
                  {selectedTask.treatmentOrPackage} ({selectedTask.remainingSessionsLabel})
                </p>
                <p className="mt-1 text-xs text-[#5E6661]">
                  Expected next: {selectedTask.expectedNextSession}
                </p>
              </div>

              {/* Status actions */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#1F2421]">
                  Follow-up Status Management
                </p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { key: "contacted", label: "Mark Contacted" },
                      { key: "completed", label: "Mark Completed" },
                      { key: "unableToReach", label: "Unable to Reach" },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.key}
                      type="button"
                      onClick={() => updateRadarTaskStatus(selectedTask.id, btn.key)}
                      className={cn(
                        "rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition-colors",
                        selectedTask.status === btn.key
                          ? "border-[#1F4D3A] bg-[#1F4D3A] text-white"
                          : "border-[#E6E2D9] bg-[#FAF8F4] text-[#1F2421] hover:bg-[#E3EEE8]"
                      )}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message helper (no fake send) */}
              <div className="rounded-[12px] border border-[#E6E2D9] bg-[#FAF8F4] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F2421]">
                    <MessageSquareOff className="h-3.5 w-3.5 text-[#9A670E]" />
                    Messaging not connected (manual log)
                  </span>
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                    className="rounded border border-[#E6E2D9] bg-white px-2 py-1 text-[11px]"
                  >
                    {CLINIC_MESSAGE_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name}
                      </option>
                    ))}
                  </select>
                </div>

                <p className="rounded-[8px] border border-[#E6E2D9] bg-white p-2.5 text-xs leading-relaxed text-[#5E6661]">
                  {renderedMessage}
                </p>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="inline-flex items-center gap-1 rounded-[8px] border border-[#E6E2D9] bg-white px-3 py-1.5 text-xs font-semibold text-[#1F2421] hover:bg-[#F3F1EC]"
                  >
                    {copiedId === selectedTask.id ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#2F7D5B]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Message
                      </>
                    )}
                  </button>
                  <a
                    href={`https://wa.me/${selectedTask.mobile.replace(/\D/g, "")}?text=${encodeURIComponent(
                      renderedMessage
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[8px] border border-[#1F4D3A]/20 bg-[#E3EEE8] px-3 py-1.5 text-xs font-semibold text-[#1F4D3A]"
                  >
                    Open WhatsApp Link
                  </a>
                </div>
              </div>

              {/* Log contact attempt */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addRadarContactAttempt(selectedTask.id, {
                    channel,
                    outcome,
                    note: attemptNote.trim() || "Manual clinic outreach logged.",
                  });
                  setAttemptNote("");
                }}
                className="space-y-2.5 border-t border-[#F3F1EC] pt-4"
              >
                <p className="text-xs font-semibold text-[#1F2421]">
                  Log Contact Attempt
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={channel}
                    onChange={(e) =>
                      setChannel(
                        e.target.value as
                          | "call"
                          | "whatsapp"
                          | "sms"
                          | "email"
                          | "inPerson"
                      )
                    }
                    className="h-9 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2 text-xs"
                  >
                    <option value="call">Phone Call</option>
                    <option value="whatsapp">WhatsApp (Manual)</option>
                    <option value="sms">SMS (Manual)</option>
                    <option value="email">Email</option>
                    <option value="inPerson">In-Person</option>
                  </select>
                  <select
                    value={outcome}
                    onChange={(e) =>
                      setOutcome(
                        e.target.value as
                          | "reached"
                          | "noAnswer"
                          | "wrongNumber"
                          | "callbackRequested"
                      )
                    }
                    className="h-9 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2 text-xs"
                  >
                    <option value="reached">Reached</option>
                    <option value="noAnswer">No Answer</option>
                    <option value="callbackRequested">Callback Requested</option>
                    <option value="wrongNumber">Wrong Number</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={attemptNote}
                    onChange={(e) => setAttemptNote(e.target.value)}
                    placeholder="Attempt notes..."
                    className="h-9 flex-1 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-[8px] bg-[#1F4D3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    Log
                  </button>
                </div>
              </form>

              {/* Contact History */}
              <div className="border-t border-[#F3F1EC] pt-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#1F2421]">
                  Contact History ({selectedTask.attempts.length})
                </p>
                {selectedTask.attempts.length === 0 ? (
                  <p className="text-xs text-[#5E6661]">
                    No outreach logged yet for this task.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {selectedTask.attempts.map((att) => (
                      <li
                        key={att.id}
                        className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] px-3 py-2 text-xs"
                      >
                        <div className="flex justify-between font-semibold text-[#1F2421]">
                          <span className="capitalize">
                            {att.channel} · {att.outcome}
                          </span>
                          <span className="text-[11px] font-normal text-[#5E6661]">
                            {att.at}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[#5E6661]">{att.note}</p>
                        <p className="mt-0.5 text-[10.5px] text-[#5E6661]">
                          Logged by {att.loggedBy} · Manual log
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
