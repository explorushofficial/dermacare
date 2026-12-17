"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, KeyRound, Plus, Trash2, Users } from "lucide-react";
import type { ClinicMembership } from "@/types/domain";
import type { StaffInviteRecord } from "@/app/api/clinic/staff-invites/route";

export function StaffInvitesPanel() {
  const [invites, setInvites] = useState<StaffInviteRecord[]>([]);
  const [staff, setStaff] = useState<ClinicMembership[]>([]);
  const [role, setRole] = useState<
    "receptionist" | "therapist" | "clinic_admin" | "dermatologist"
  >("receptionist");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/clinic/staff-invites", {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        invites?: StaffInviteRecord[];
        staff?: ClinicMembership[];
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not load staff invites.");
      }
      setInvites(json.invites ?? []);
      setStaff(json.staff ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load invites.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/clinic/staff-invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          email: email.trim() || undefined,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message ?? "Could not generate invite.");
      }
      setEmail("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invite creation failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (id: string) => {
    setBusy(true);
    try {
      await fetch(`/api/clinic/staff-invites?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const copySignupLink = async (invite: StaffInviteRecord) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/clinic/login?mode=signup&invite=${encodeURIComponent(invite.code)}`;
    await navigator.clipboard.writeText(url).catch(() => undefined);
    setCopiedId(invite.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <section className="rounded-[14px] border border-[#E6E2D9] bg-white p-5 shadow-card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#1F4D3A]" />
          <div>
            <h2 className="text-base font-semibold text-[#1F2421]">
              Staff Accounts &amp; Sign-Up Invites
            </h2>
            <p className="text-xs text-[#5E6661]">
              Generate an invite code so receptionists, therapists, or doctors can sign up at /clinic/login
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-[10px] border border-[#E4BFBF] bg-[#F8EAEA] px-3 py-2 text-xs text-[#8F3737]">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreateInvite}
        className="grid grid-cols-1 gap-3 rounded-[12px] border border-[#F3F1EC] bg-[#FAF8F4] p-4 sm:grid-cols-4 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-[#1F2421]">
            Role
          </label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as typeof role)}
            className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-white px-2.5 text-xs"
          >
            <option value="receptionist">Receptionist</option>
            <option value="therapist">Nurse / Therapist</option>
            <option value="clinic_admin">Clinic Admin</option>
            <option value="dermatologist">Dermatologist</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-[#1F2421]">
            Restrict to Email (optional)
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="staff@yourclinic.in (leave blank for any email)"
            className="mt-1 h-9 w-full rounded-[9px] border border-[#E6E2D9] bg-white px-3 text-xs"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[9px] bg-[#1F4D3A] px-4 text-xs font-semibold text-white hover:bg-[#183D2E] disabled:opacity-60"
        >
          <Plus className="h-3.5 w-3.5" />
          Generate Invite Code
        </button>
      </form>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Invites list */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5E6661]">
            Generated Invite Codes ({invites.length})
          </h3>
          {loading ? (
            <p className="text-xs text-[#5E6661]">Loading invites...</p>
          ) : invites.length === 0 ? (
            <p className="text-xs text-[#5E6661]">
              No invite codes created yet. Generate one above to invite a staff member.
            </p>
          ) : (
            invites.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#1F4D3A]">
                      {inv.code}
                    </span>
                    <span className="rounded-full bg-white border border-[#E6E2D9] px-2 py-0.5 text-[11px] capitalize">
                      {inv.role.replace("_", " ")}
                    </span>
                    <span className="text-[11px] text-[#5E6661] capitalize">
                      ({inv.status})
                    </span>
                  </div>
                  {inv.email && (
                    <p className="mt-0.5 text-[11px] text-[#5E6661]">
                      For: {inv.email}
                    </p>
                  )}
                </div>

                {inv.status === "active" && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copySignupLink(inv)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E6E2D9] bg-white px-2.5 py-1 text-[11px] font-medium hover:bg-[#E3EEE8]"
                    >
                      {copiedId === inv.id ? (
                        <>
                          <Check className="h-3 w-3 text-[#236247]" />
                          Copied Link
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy Sign-Up Link
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRevoke(inv.id)}
                      className="rounded-lg p-1 text-[#8F3737] hover:bg-[#F8EAEA]"
                      title="Revoke invite"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Active staff */}
        <div className="space-y-2.5">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#5E6661]">
            <Users className="h-3.5 w-3.5" />
            Active Clinic Staff ({staff.length})
          </h3>
          {staff.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2.5 text-xs"
            >
              <div>
                <p className="font-semibold text-[#1F2421]">{m.displayName}</p>
                <p className="text-[11px] text-[#5E6661]">{m.email}</p>
              </div>
              <span className="rounded-full bg-[#E3EEE8] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F4D3A] capitalize">
                {m.role.replace("_", " ")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
