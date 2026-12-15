"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Calendar,
  CalendarClock,
  CalendarDays,
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  Radar,
  Settings,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  SunMoon,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  canAccessClinicFeature,
  type ClinicFeatureKey,
} from "@/lib/clinic-roles";
import { cn } from "@/utils/cn";
import { useClinicState } from "./ClinicStateProvider";

interface ClinicNavItem {
  key: ClinicFeatureKey;
  label: string;
  href: string;
  icon: LucideIcon;
}

const CLINIC_SIDEBAR_ITEMS: ClinicNavItem[] = [
  {
    key: "dashboard",
    label: "Overview",
    href: "/clinic/dashboard",
    icon: LayoutDashboard,
  },
  {
    key: "patients",
    label: "Patients",
    href: "/clinic/patients",
    icon: Users,
  },
  {
    key: "appointments",
    label: "Queue & Desk",
    href: "/clinic/appointments",
    icon: Calendar,
  },
  {
    key: "doctor-calendar",
    label: "Doctor Calendar",
    href: "/doctor/appointments",
    icon: CalendarDays,
  },
  {
    key: "consultations",
    label: "Consultations",
    href: "/consultations",
    icon: Stethoscope,
  },
  {
    key: "availability",
    label: "Availability",
    href: "/doctor/availability",
    icon: CalendarClock,
  },
  {
    key: "skin-journey",
    label: "Skin Journey",
    href: "/clinic/skin-journey",
    icon: Camera,
  },
  {
    key: "routine-crm",
    label: "Routine CRM",
    href: "/clinic/routine-crm",
    icon: SunMoon,
  },
  {
    key: "drop-off-radar",
    label: "Drop-Off Radar",
    href: "/clinic/drop-off-radar",
    icon: Radar,
  },
  {
    key: "settings",
    label: "Settings",
    href: "/clinic/settings",
    icon: Settings,
  },
];

const ROLE_DISPLAY: Record<string, string> = {
  doctor: "Doctor",
  receptionist: "Receptionist",
  clinicAdmin: "Clinic Admin",
};

export function ClinicShell({
  featureKey,
  children,
}: {
  featureKey: ClinicFeatureKey;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { session } = useClinicState();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const visibleItems = CLINIC_SIDEBAR_ITEMS.filter((item) =>
    canAccessClinicFeature(session.role, item.key)
  );

  const allowed = canAccessClinicFeature(session.role, featureKey);

  const handleLogout = async () => {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/clinic/login");
    router.refresh();
  };

  const renderSidebarBody = (isMobile: boolean) => (
    <div className="flex h-full flex-col border-r border-[#E6E2D9] bg-white">
      {/* Header */}
      <div
        className={cn(
          "flex h-16 items-center border-b border-[#E6E2D9] px-4",
          collapsed && !isMobile ? "justify-center" : "justify-between"
        )}
      >
        <Link
          href="/clinic/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 rounded-lg"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#1F4D3A] text-white shadow-card">
            <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="leading-tight">
              <span className="block text-[15px] font-semibold text-[#1F2421]">
                Dermacare
              </span>
              <span className="block text-[11px] font-medium text-[#5E6661]">
                Dr. Meera Patil Clinic
              </span>
            </div>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-[#5E6661] hover:bg-[#F3F1EC]"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-[#5E6661] hover:bg-[#F3F1EC]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Nav links */}
      <nav aria-label="Clinic sidebar navigation" className="flex-1 space-y-1 p-2.5">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={cn(
                "relative flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13.5px] font-medium transition-colors",
                collapsed && !isMobile ? "justify-center px-2" : "",
                active
                  ? "bg-[#E3EEE8] text-[#1F4D3A]"
                  : "text-[#5E6661] hover:bg-[#F3F1EC] hover:text-[#1F2421]"
              )}
            >
              {active && (
                <motion.span
                  layoutId="clinic-sidebar-indicator"
                  transition={{ duration: 0.18 }}
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#1F4D3A]"
                />
              )}
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {(!collapsed || isMobile) && (
                <span className="truncate">{item.label}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="border-t border-[#E6E2D9] p-3 space-y-2">
        {collapsed && !isMobile ? (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="flex w-full items-center justify-center rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-2 text-[#5E6661] hover:bg-[#E3EEE8] hover:text-[#1F4D3A]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <div className="rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2.5 text-xs">
            <p className="font-semibold text-[#1F2421] truncate">
              {session.displayName}
            </p>
            <p className="text-[11px] text-[#5E6661]">
              Role: {ROLE_DISPLAY[session.role] ?? session.role}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF8F4] text-[#1F2421]">
        {/* Animated fixed desktop sidebar */}
        <motion.aside
          initial={false}
          animate={{ width: collapsed ? 72 : 264 }}
          transition={{ duration: 0.2, ease: "easeInOut" }}
          className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block overflow-hidden"
        >
          {renderSidebarBody(false)}
        </motion.aside>

        {/* Mobile drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-[#1F2421]/40"
                onClick={() => setMobileOpen(false)}
              />
              <motion.aside
                initial={{ x: -264 }}
                animate={{ x: 0 }}
                exit={{ x: -264 }}
                transition={{ duration: 0.2 }}
                className="relative z-10 h-full w-[264px]"
              >
                {renderSidebarBody(true)}
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main area */}
        <div
          className={cn(
            "flex min-h-screen flex-col transition-all duration-200",
            collapsed ? "lg:pl-[72px]" : "lg:pl-[264px]"
          )}
        >
          {/* Top bar */}
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#E6E2D9] bg-white/95 px-4 backdrop-blur-sm sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E2D9] lg:hidden"
              >
                <Menu className="h-4.5 w-4.5" />
              </button>
              <div>
                <p className="text-sm font-semibold text-[#1F2421]">
                  Dermacare Skin &amp; Hair Clinic
                </p>
                <p className="text-[11px] text-[#5E6661]">
                  Indiranagar, Bengaluru · Dr. Meera Patil
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5">
              <span className="hidden md:inline-flex items-center rounded-full border border-[#A9C3B0] bg-[#E3EEE8] px-2.5 py-1 text-xs font-semibold text-[#1F4D3A]">
                {ROLE_DISPLAY[session.role] ?? session.role}
              </span>
              <Link
                href="/clinic/appointments"
                className={cn(
                  "hidden sm:inline-flex items-center gap-1 rounded-[10px] border px-3 py-1.5 text-xs font-medium transition-colors",
                  pathname.startsWith("/clinic/appointments")
                    ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                    : "border-[#E6E2D9] bg-[#FAF8F4] text-[#1F2421] hover:bg-[#F3F1EC]"
                )}
              >
                <Calendar className="h-3.5 w-3.5" />
                Queue
              </Link>
              {canAccessClinicFeature(session.role, "doctor-calendar") && (
                <Link
                  href="/doctor/appointments"
                  className={cn(
                    "hidden lg:inline-flex items-center gap-1 rounded-[10px] border px-3 py-1.5 text-xs font-medium transition-colors",
                    pathname.startsWith("/doctor/appointments")
                      ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                      : "border-[#E6E2D9] bg-[#FAF8F4] text-[#1F2421] hover:bg-[#F3F1EC]"
                  )}
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  Calendar
                </Link>
              )}
              {canAccessClinicFeature(session.role, "consultations") && (
                <Link
                  href="/consultations"
                  className={cn(
                    "hidden xl:inline-flex items-center gap-1 rounded-[10px] border px-3 py-1.5 text-xs font-medium transition-colors",
                    pathname.startsWith("/consultations")
                      ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                      : "border-[#E6E2D9] bg-[#FAF8F4] text-[#1F2421] hover:bg-[#F3F1EC]"
                  )}
                >
                  <Stethoscope className="h-3.5 w-3.5" />
                  Consultations
                </Link>
              )}
              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-1.5 text-xs font-medium text-[#1F2421] hover:bg-[#F3F1EC]"
              >
                Public Site
                <ExternalLink className="h-3 w-3" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3 py-1.5 text-xs font-medium text-[#5E6661] hover:border-[#E4BFBF] hover:bg-[#F8EAEA] hover:text-[#8F3737]"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </header>

          {/* Demo transparency banner */}
          <div className="border-b border-[#E6E2D9] bg-[#F3F1EC]/80 px-4 py-1.5 sm:px-6">
            <div className="mx-auto flex max-w-[1440px] items-center gap-2 text-xs text-[#5E6661]">
              <Info className="h-3.5 w-3.5 shrink-0 text-[#1F4D3A]" />
              <span>
                <strong className="text-[#1F2421]">Demo Data Preview:</strong>{" "}
                Firebase credentials are not configured yet; records shown are
                fictional demo fixtures (<code className="font-mono">isDemo: true</code>)
                scoped to <code className="font-mono">{session.clinicId}</code>.
              </span>
            </div>
          </div>

          <main className="flex-1 px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-[1440px]">
              {!allowed ? (
                <div className="mx-auto max-w-lg rounded-[14px] border border-[#E4BFBF] bg-white p-8 text-center shadow-card">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F8EAEA] text-[#B04A4A]">
                    <ShieldAlert className="h-6 w-6" />
                  </div>
                  <h1 className="mt-4 text-lg font-semibold text-[#1F2421]">
                    403 — Role Access Restricted
                  </h1>
                  <p className="mt-1.5 text-sm text-[#5E6661]">
                    Signed in as{" "}
                    <strong>{ROLE_DISPLAY[session.role] ?? session.role}</strong>.
                    This clinical section is restricted to authorized roles.
                  </p>
                  <Link
                    href="/clinic/dashboard"
                    className="mt-5 inline-flex items-center rounded-[10px] bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183D2E]"
                  >
                    Return to Overview
                  </Link>
                </div>
              ) : (
                <motion.div
                  key={pathname}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                >
                  {children}
                </motion.div>
              )}
            </div>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
