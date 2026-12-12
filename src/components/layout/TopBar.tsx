"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  UserCircle2,
} from "lucide-react";
import { ROLE_LABELS, type UserRole } from "@/config/permissions";
import { cn } from "@/utils/cn";
import { useWorkspace } from "./WorkspaceProvider";

const PREVIEW_ROLES: UserRole[] = [
  "dermatologist",
  "receptionist",
  "clinic_admin",
  "therapist",
];

export function TopBar() {
  const {
    clinics,
    activeClinic,
    setActiveClinicId,
    activeRole,
    setActiveRole,
    activeUserLabel,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    setMobileMenuOpen,
    setCommandOpen,
    globalSearchQuery,
    setGlobalSearchQuery,
  } = useWorkspace();

  const [clinicMenuOpen, setClinicMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setClinicMenuOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <header
      ref={containerRef}
      className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#E6E2D9] bg-white/95 px-4 backdrop-blur-sm sm:px-6"
    >
      {/* Left: Mobile menu + Global search */}
      <div className="flex flex-1 items-center gap-3">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E2D9] text-[#1F2421] hover:bg-[#F3F1EC] lg:hidden"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>

        <div className="relative flex w-full max-w-md items-center">
          <Search
            className="pointer-events-none absolute left-3 h-4 w-4 text-[#5E6661]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={globalSearchQuery}
            onChange={(e) => setGlobalSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setCommandOpen(true);
              }
            }}
            placeholder="Search patients, ID, appointments..."
            aria-label="Global search"
            className="h-9 w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] pl-9 pr-16 text-[13.5px] text-[#1F2421] placeholder:text-[#5E6661] focus:border-[#1F4D3A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/15"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            title="Open quick command palette"
            className="absolute right-2 hidden items-center rounded border border-[#E6E2D9] bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#5E6661] hover:text-[#1F2421] sm:inline-flex"
          >
            Ctrl K
          </button>
        </div>
      </div>

      {/* Right: Clinic selector, Notifications, Profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Clinic selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setClinicMenuOpen((v) => !v);
              setNotifOpen(false);
              setProfileOpen(false);
            }}
            aria-expanded={clinicMenuOpen}
            aria-label="Select clinic"
            className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-2.5 text-[13px] font-medium text-[#1F2421] transition-colors hover:border-[#A9C3B0] hover:bg-white sm:px-3"
          >
            <Building2 className="h-4 w-4 text-[#1F4D3A]" aria-hidden="true" />
            <span className="hidden max-w-[170px] truncate md:inline">
              {activeClinic.name}
            </span>
            <span className="hidden text-xs text-[#5E6661] xl:inline">
              · {activeClinic.city}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#5E6661]" />
          </button>

          {clinicMenuOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-[14px] border border-[#E6E2D9] bg-white p-1.5 shadow-elevated">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5E6661]">
                Switch Clinic (Demo Tenants)
              </div>
              {clinics.map((clinic) => {
                const selected = clinic.id === activeClinic.id;
                return (
                  <button
                    key={clinic.id}
                    type="button"
                    onClick={() => {
                      setActiveClinicId(clinic.id);
                      setClinicMenuOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-start justify-between gap-2 rounded-[10px] px-2.5 py-2 text-left transition-colors",
                      selected
                        ? "bg-[#E3EEE8] text-[#1F4D3A]"
                        : "hover:bg-[#F3F1EC] text-[#1F2421]"
                    )}
                  >
                    <div>
                      <p className="text-[13px] font-semibold">{clinic.name}</p>
                      <p className="text-xs text-[#5E6661]">
                        {clinic.branchName}
                      </p>
                    </div>
                    {selected && (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#1F4D3A]" />
                    )}
                  </button>
                );
              })}
              <div className="mt-1 border-t border-[#F3F1EC] pt-1">
                <Link
                  href="/onboarding"
                  onClick={() => setClinicMenuOpen(false)}
                  className="flex items-center gap-2 rounded-[10px] px-2.5 py-2 text-xs font-medium text-[#1F4D3A] hover:bg-[#E3EEE8]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Clinic Onboarding Wizard
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setClinicMenuOpen(false);
              setProfileOpen(false);
            }}
            aria-expanded={notifOpen}
            aria-label={`Notifications (${unreadCount} unread)`}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E2D9] bg-white text-[#1F2421] transition-colors hover:bg-[#F3F1EC]"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#B04A4A] px-1 text-[10px] font-semibold text-white tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-[14px] border border-[#E6E2D9] bg-white shadow-elevated">
              <div className="flex items-center justify-between border-b border-[#E6E2D9] px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-[#1F2421]">
                    Notifications
                  </p>
                  <p className="text-[11px] text-[#5E6661]">
                    {unreadCount} unread · Demo alerts
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-xs font-medium text-[#1F4D3A] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 divide-y divide-[#F3F1EC] overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="p-4 text-center text-xs text-[#5E6661]">
                    No notifications for this clinic.
                  </p>
                ) : (
                  notifications.map((item) => (
                    <div
                      key={item.id}
                      className={cn(
                        "flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[#FAF8F4]",
                        !item.read && "bg-[#E3EEE8]/35"
                      )}
                    >
                      <span
                        className={cn(
                          "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                          item.read ? "bg-[#E6E2D9]" : "bg-[#1F4D3A]"
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            href={item.href}
                            onClick={() => {
                              markNotificationRead(item.id);
                              setNotifOpen(false);
                            }}
                            className="truncate text-[13px] font-semibold text-[#1F2421] hover:text-[#1F4D3A]"
                          >
                            {item.title}
                          </Link>
                          <span className="shrink-0 text-[11px] text-[#5E6661]">
                            {item.timeAgo}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#5E6661]">
                          {item.body}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile + RBAC Role Preview */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setClinicMenuOpen(false);
              setNotifOpen(false);
            }}
            aria-expanded={profileOpen}
            aria-label="User profile and role menu"
            className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-[#E6E2D9] bg-white px-2.5 text-left transition-colors hover:bg-[#F3F1EC]"
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1F4D3A] text-white">
              <UserCircle2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="hidden text-left sm:block">
              <p className="max-w-[140px] truncate text-xs font-semibold leading-tight text-[#1F2421]">
                {activeUserLabel.split(" · ")[0]}
              </p>
              <p className="text-[11px] leading-tight text-[#5E6661]">
                {ROLE_LABELS[activeRole]}
              </p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-[#5E6661]" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-[14px] border border-[#E6E2D9] bg-white p-2 shadow-elevated">
              <div className="rounded-[10px] bg-[#FAF8F4] px-3 py-2">
                <p className="text-xs font-semibold text-[#1F2421]">
                  {activeUserLabel.split(" · ")[0]}
                </p>
                <p className="text-[11px] text-[#5E6661]">
                  Active role: {ROLE_LABELS[activeRole]}
                </p>
              </div>

              <div className="mt-2 px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#5E6661]">
                Preview Role Permissions (RBAC)
              </div>
              <div className="space-y-0.5">
                {PREVIEW_ROLES.map((role) => {
                  const active = role === activeRole;
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => {
                        setActiveRole(role);
                        setProfileOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between rounded-[8px] px-2.5 py-1.5 text-xs font-medium transition-colors",
                        active
                          ? "bg-[#E3EEE8] text-[#1F4D3A]"
                          : "text-[#1F2421] hover:bg-[#F3F1EC]"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {ROLE_LABELS[role]}
                      </span>
                      {active && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 border-t border-[#F3F1EC] pt-1.5 space-y-0.5">
                <Link
                  href="/settings"
                  onClick={() => setProfileOpen(false)}
                  className="block rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-[#1F2421] hover:bg-[#F3F1EC]"
                >
                  Clinic Settings & Integrations
                </Link>
                <Link
                  href="/onboarding"
                  onClick={() => setProfileOpen(false)}
                  className="block rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-[#1F2421] hover:bg-[#F3F1EC]"
                >
                  Clinic Onboarding Wizard
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
