"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import {
  CalendarCheck2,
  CalendarPlus,
  LogOut,
  Sparkles,
  UserCircle2,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getClientAuth, isClientFirebaseReady } from "@/lib/firebase/client";
import { cn } from "@/utils/cn";

export function PortalNavbar({
  patientName,
}: {
  patientName?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      if (isClientFirebaseReady()) {
        await signOut(getClientAuth());
      }
    } catch {
      // Proceed to clear server cookie
    }
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6E2D9] bg-[#FAF8F4]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand */}
        <Link
          href="/portal"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#1F4D3A] text-white shadow-card">
            <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <span className="block text-[16px] font-semibold tracking-tight text-[#1F2421]">
              Dermacare
            </span>
            <span className="block text-[10.5px] font-medium uppercase tracking-wider text-[#5E6661]">
              Skin Passport
            </span>
          </div>
        </Link>

        {/* Dedicated Portal Controls: Theme Toggle, My Appointments, Book Appointment, Profile Icon */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <ThemeToggle />
          <Link
            href="/portal/appointments"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-[10px] border px-3 py-2 text-[12.5px] font-semibold transition-colors whitespace-nowrap",
              pathname.startsWith("/portal/appointments")
                ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                : "border-[#E6E2D9] bg-white text-[#1F2421] hover:border-[#A9C3B0] hover:bg-[#F3F1EC]"
            )}
          >
            <CalendarCheck2 className="h-4 w-4 text-[#1F4D3A]" aria-hidden="true" />
            <span className="hidden sm:inline">My Appointments</span>
            <span className="sm:hidden">Visits</span>
          </Link>

          <Link
            href="/book"
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#1F4D3A] px-3.5 py-2 text-[12.5px] font-semibold text-white shadow-card transition-colors hover:bg-[#183D2E] whitespace-nowrap"
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            <span>Book Appointment</span>
          </Link>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label="Open patient profile menu"
              className={cn(
                "inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors",
                pathname === "/portal"
                  ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                  : "border-[#E6E2D9] bg-white text-[#1F2421] hover:border-[#A9C3B0]"
              )}
            >
              <UserCircle2 className="h-5 w-5" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-[14px] border border-[#E6E2D9] bg-white p-1.5 shadow-elevated">
                {patientName && (
                  <div className="border-b border-[#F3F1EC] px-3 py-2">
                    <p className="text-xs font-semibold text-[#1F2421] truncate">
                      {patientName}
                    </p>
                    <p className="text-[11px] text-[#5E6661]">Patient Account</p>
                  </div>
                )}
                <Link
                  href="/portal"
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-xs font-medium text-[#1F2421] hover:bg-[#F3F1EC]"
                >
                  <UserCircle2 className="h-4 w-4 text-[#1F4D3A]" />
                  Skin Passport Overview
                </Link>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                  className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-left text-xs font-medium text-[#8F3737] hover:bg-[#F8EAEA] disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" />
                  {signingOut ? "Signing out..." : "Sign Out"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
