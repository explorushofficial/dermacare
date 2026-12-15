"use client";

import React, { useState } from "react";
import { CalendarPlus, CheckCircle2, MessageSquare, Send } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { SkinPassportPayload } from "@/lib/repositories/passport";

export function PassportAppointmentsMessagesTab({
  appointments,
  messages,
  onRefresh,
}: {
  appointments: SkinPassportPayload["appointments"];
  messages: SkinPassportPayload["messages"];
  onRefresh: () => Promise<void>;
}) {
  const [aptDate, setAptDate] = useState("2026-12-20");
  const [aptTime, setAptTime] = useState("10:30");
  const [aptService, setAptService] = useState("Dermatology Follow-up");
  const [aptNote, setAptNote] = useState("");
  const [aptLoading, setAptLoading] = useState(false);

  const [msgSubject, setMsgSubject] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [msgLoading, setMsgLoading] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const nowIso = new Date().toISOString();
  const upcoming = appointments.filter(
    (a) =>
      a.startAt >= nowIso &&
      a.status !== "Completed" &&
      a.status !== "Cancelled"
  );
  const previous = appointments.filter((a) => !upcoming.includes(a));

  const handleBookFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAptLoading(true);
    setError(null);
    setFeedback(null);
    try {
      const startAt = `${aptDate}T${aptTime}:00.000Z`;
      const res = await fetch("/api/portal/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startAt,
          serviceName: aptService,
          visitType: "Follow-up",
          note: aptNote || undefined,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not book follow-up");
      }
      setFeedback("Follow-up appointment requested with Dr. Meera Patil's clinic.");
      setAptNote("");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setAptLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgBody.trim()) return;
    setMsgLoading(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/portal/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: msgSubject || "Question for Dermacare Clinic",
          body: msgBody,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not send message");
      }
      setFeedback("Message sent to Dermacare Clinic.");
      setMsgSubject("");
      setMsgBody("");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Message failed");
    } finally {
      setMsgLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-4 py-2.5 text-xs text-[#8F3737]">
          {error}
        </div>
      )}
      {feedback && (
        <div className="flex items-center gap-2 rounded-[10px] border border-[#BBE0CD] bg-[#E5F3EC] px-4 py-2.5 text-xs font-medium text-[#236247]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Appointments + Request Follow-up */}
        <div className="space-y-5 lg:col-span-7">
          <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
            <h2 className="text-base font-semibold text-[#1F2421]">
              Upcoming Appointments ({upcoming.length})
            </h2>
            {upcoming.length === 0 ? (
              <p className="text-xs text-[#5E6661]">
                No upcoming appointments scheduled. Use the form below to book a
                follow-up.
              </p>
            ) : (
              <div className="space-y-2.5">
                {upcoming.map((apt) => (
                  <div
                    key={apt.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#1F2421]">
                        {apt.serviceName}
                      </p>
                      <p className="text-[#5E6661]">
                        {apt.startAt.slice(0, 16).replace("T", " ")} ·{" "}
                        {apt.doctorName}
                      </p>
                    </div>
                    <StatusBadge status={apt.status} />
                  </div>
                ))}
              </div>
            )}

            {previous.length > 0 && (
              <div className="border-t border-[#F3F1EC] pt-3 space-y-2">
                <h3 className="text-xs font-semibold text-[#5E6661]">
                  Previous Appointments
                </h3>
                {previous.slice(0, 5).map((apt) => (
                  <div
                    key={apt.id}
                    className="flex items-center justify-between rounded-[8px] border border-[#F3F1EC] px-3 py-2 text-xs"
                  >
                    <span>
                      {apt.startAt.slice(0, 10)} · {apt.serviceName}
                    </span>
                    <StatusBadge status={apt.status} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <form
            onSubmit={handleBookFollowUp}
            className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-3"
          >
            <div className="flex items-center gap-2">
              <CalendarPlus className="h-4 w-4 text-[#1F4D3A]" />
              <h3 className="text-base font-semibold text-[#1F2421]">
                Book a Follow-up with Dr. Meera Patil
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <input
                type="date"
                required
                value={aptDate}
                onChange={(e) => setAptDate(e.target.value)}
                className="h-9 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3"
              />
              <select
                value={aptTime}
                onChange={(e) => setAptTime(e.target.value)}
                className="h-9 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5"
              >
                <option value="10:00">10:00 AM</option>
                <option value="10:30">10:30 AM</option>
                <option value="11:30">11:30 AM</option>
                <option value="16:00">04:00 PM</option>
                <option value="17:00">05:00 PM</option>
              </select>
              <input
                type="text"
                value={aptService}
                onChange={(e) => setAptService(e.target.value)}
                placeholder="Visit reason"
                className="h-9 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3"
              />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={aptNote}
                onChange={(e) => setAptNote(e.target.value)}
                placeholder="Optional note for clinic desk..."
                className="h-9 flex-1 rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
              />
              <button
                type="submit"
                disabled={aptLoading}
                className="rounded-[8px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
              >
                {aptLoading ? "Requesting..." : "Request Follow-up"}
              </button>
            </div>
          </form>
        </div>

        {/* Clinic Messages */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#1F4D3A]" />
              <h2 className="text-base font-semibold text-[#1F2421]">
                Clinic Messages ({messages.length})
              </h2>
            </div>

            {messages.length === 0 ? (
              <p className="text-xs text-[#5E6661]">
                No clinic messages yet. Send a question below to Dr. Meera
                Patil&apos;s care desk.
              </p>
            ) : (
              <div className="max-h-72 space-y-2.5 overflow-y-auto">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-[10px] border border-[#F3F1EC] bg-[#FAF8F4] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold text-[#1F2421]">
                      <span>{m.senderName}</span>
                      <span className="font-normal text-[11px] text-[#5E6661]">
                        {m.createdAt.slice(0, 10)}
                      </span>
                    </div>
                    {m.subject && (
                      <p className="mt-0.5 font-medium text-[#1F4D3A]">
                        {m.subject}
                      </p>
                    )}
                    <p className="mt-1 text-[#5E6661]">{m.body}</p>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={handleSendMessage}
              className="space-y-2.5 border-t border-[#F3F1EC] pt-3"
            >
              <input
                type="text"
                value={msgSubject}
                onChange={(e) => setMsgSubject(e.target.value)}
                placeholder="Subject (e.g., Sunscreen query)"
                className="h-9 w-full rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-xs"
              />
              <textarea
                rows={3}
                required
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                placeholder="Write a message to Dermacare Clinic..."
                className="w-full rounded-[8px] border border-[#E6E2D9] bg-[#FAF8F4] p-2.5 text-xs"
              />
              <button
                type="submit"
                disabled={msgLoading}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-[8px] bg-[#1F4D3A] py-2 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {msgLoading ? "Sending..." : "Send Message"}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
