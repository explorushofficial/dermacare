"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Lock, MessageSquare, Send } from "lucide-react";
import type { ClinicMessage } from "@/types/domain";
import { cn } from "@/utils/cn";
import { useClinicState } from "./ClinicStateProvider";

export function ClinicMessagesWorkspace() {
  const { patients, selectedPatientId, setSelectedPatientId } = useClinicState();
  const patient =
    patients.find((p) => p.id === selectedPatientId) ?? patients[0] ?? null;

  const [messages, setMessages] = useState<ClinicMessage[]>([]);
  const [subject, setSubject] = useState("Clinic Care Update");
  const [body, setBody] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadMessages = useCallback(async (pid: string) => {
    if (!pid) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/clinic/messages?patientId=${encodeURIComponent(pid)}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as {
        messages?: ClinicMessage[];
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Failed to load messages.");
      }
      setMessages(json.messages ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load messages.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!patient?.id) return;
    const pid = patient.id;
    const t = setTimeout(() => {
      void loadMessages(pid);
    }, 0);
    return () => clearTimeout(t);
  }, [loadMessages, patient?.id]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient || !body.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/clinic/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patient.id,
          subject: subject.trim() || "Clinic Update",
          body: body.trim(),
          visibleToPatient: !isInternalNote,
          isInternalNote,
          channel: "portal",
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not send message.");
      }
      setBody("");
      setNotice(
        isInternalNote
          ? "Saved internal staff-only note (hidden from /portal)."
          : "Message sent to Patient Skin Passport (/portal)."
      );
      await loadMessages(patient.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setBusy(false);
    }
  };

  if (!patient) {
    return (
      <div className="rounded-[14px] border border-[#E6E2D9] bg-white p-8 text-center text-xs text-[#5E6661]">
        Register a patient in the Patients module first to send portal messages.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1F2421]">
            Patient Portal Messages &amp; Staff Notes
          </h1>
          <p className="text-xs text-[#5E6661]">
            Portal messages appear live in /portal; internal staff notes stay strictly inside the clinic workspace
          </p>
        </div>

        <select
          value={patient.id}
          onChange={(e) => setSelectedPatientId(e.target.value)}
          className="h-9 rounded-[9px] border border-[#E6E2D9] bg-white px-3 text-sm font-medium"
        >
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.fullName} ({p.patientCode})
            </option>
          ))}
        </select>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSend}
          className="lg:col-span-5 rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4 self-start"
        >
          <div className="flex items-center gap-2 border-b border-[#F3F1EC] pb-3">
            <MessageSquare className="h-4 w-4 text-[#1F4D3A]" />
            <h2 className="text-sm font-semibold">Compose for {patient.fullName}</h2>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setIsInternalNote(false)}
              className={cn(
                "flex-1 rounded-[9px] border px-3 py-2 text-xs font-semibold",
                !isInternalNote
                  ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                  : "border-[#E6E2D9] text-[#5E6661]"
              )}
            >
              Portal Message (Patient Visible)
            </button>
            <button
              type="button"
              onClick={() => setIsInternalNote(true)}
              className={cn(
                "flex-1 inline-flex items-center justify-center gap-1 rounded-[9px] border px-3 py-2 text-xs font-semibold",
                isInternalNote
                  ? "border-[#9A670E] bg-[#FBF3E2] text-[#9A670E]"
                  : "border-[#E6E2D9] text-[#5E6661]"
              )}
            >
              <Lock className="h-3 w-3" />
              Internal Staff Note
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium">Message</label>
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={
                isInternalNote
                  ? "Internal clinic note (never visible in Patient Portal)..."
                  : "Care instructions or follow-up message visible in Patient Skin Passport..."
              }
              className="mt-1 w-full rounded-[9px] border border-[#E6E2D9] bg-[#FAF8F4] p-2.5 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-[9px] bg-[#1F4D3A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {busy ? "Sending..." : isInternalNote ? "Save Internal Note" : "Send to Patient Portal"}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3">
          <h2 className="text-sm font-semibold">Message History ({messages.length})</h2>
          {loading ? (
            <p className="text-xs text-[#5E6661]">Loading messages...</p>
          ) : messages.length === 0 ? (
            <p className="text-xs text-[#5E6661]">No messages logged for {patient.fullName} yet.</p>
          ) : (
            <div className="space-y-2.5">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    "rounded-[10px] border p-3 text-xs space-y-1",
                    m.isInternalNote
                      ? "border-[#EED6A1] bg-[#FBF3E2]"
                      : "border-[#F3F1EC] bg-[#FAF8F4]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1F2421]">{m.subject}</span>
                    <span className="text-[11px] font-medium text-[#5E6661]">
                      {m.isInternalNote ? "Internal Only" : "Visible in /portal"} ·{" "}
                      {m.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <p className="text-[#1F2421]">{m.body}</p>
                  <p className="text-[11px] text-[#5E6661]">By {m.senderName}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
