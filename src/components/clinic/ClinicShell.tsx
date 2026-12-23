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
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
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
import { ThemeToggle } from "@/components/ui/theme-toggle";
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
  group: "menu" | "clinical";
}

const CLINIC_SIDEBAR_ITEMS: ClinicNavItem[] = [
  {
    key: "dashboard",
    label: "Overview",
    href: "/clinic/dashboard",
    icon: LayoutDashboard,
    group: "menu",
  },
  {
    key: "patients",
    label: "Patients",
    href: "/clinic/patients",
    icon: Users,
    group: "menu",
  },
  {
    key: "appointments",
    label: "Queue & Desk",
    href: "/clinic/appointments",
    icon: Calendar,
    group: "menu",
  },
  {
    key: "doctor-calendar",
    label: "Doctor Calendar",
    href: "/doctor/appointments",
    icon: CalendarDays,
    group: "menu",
  },
  {
    key: "consultations",
    label: "Consultations",
    href: "/consultations",
    icon: Stethoscope,
    group: "menu",
  },
  {
    key: "prescriptions",
    label: "Rx & Treatments",
    href: "/clinic/prescriptions",
    icon: FileText,
    group: "menu",
  },
  {
    key: "availability",
    label: "Availability",
    href: "/doctor/availability",
    icon: CalendarClock,
    group: "menu",
  },
  {
    key: "skin-journey",
    label: "Skin Journey",
    href: "/clinic/skin-journey",
    icon: Camera,
    group: "clinical",
  },
  {
    key: "routine-crm",
    label: "Routine CRM",
    href: "/clinic/routine-crm",
    icon: SunMoon,
    group: "clinical",
  },
  {
    key: "drop-off-radar",
    label: "Drop-Off Radar",
    href: "/clinic/drop-off-radar",
    icon: Radar,
    group: "clinical",
  },
  {
    key: "messages",
    label: "Patient Messages",
    href: "/clinic/messages",
    icon: MessageSquare,
    group: "clinical",
  },
  {
    key: "settings",
    label: "Settings",
    href: "/clinic/settings",
    icon: Settings,
    group: "clinical",
  },
];

const ROLE_DISPLAY: Record<string, string> = {
  doctor: "Doctor",
  receptionist: "Receptionist",
  clinicAdmin: "Clinic Admin",
};

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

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
  const menuItems = visibleItems.filter((i) => i.group === "menu");
  const clinicalItems = visibleItems.filter((i) => i.group === "clinical");

  const allowed = canAccessClinicFeature(session.role, featureKey);

  const handleLogout = async () => {
    setSigningOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/clinic/login");
    router.refresh();
  };

  const renderNavList = (items: ClinicNavItem[], isMobile: boolean) => (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.key}>
            <Link
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={cn(
                "relative flex items-center gap-3 px-5 py-2.5 text-[14px] transition-colors duration-200",
                collapsed && !isMobile ? "justify-center px-2" : "",
                active
                  ? "font-semibold text-[#131A15]"
                  : "font-medium text-[#646D67] hover:text-[#131A15]"
              )}
            >
              {active && (
                <motion.span
                  layoutId="clinic-sidebar-indicator"
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute left-0 top-1.5 bottom-1.5 w-[5px] rounded-r-md bg-[#1F4D3A]"
                />
              )}
              <Icon
                className={cn(
                  "h-[19px] w-[19px] shrink-0 transition-colors",
                  active ? "text-[#1F4D3A]" : ""
                )}
                strokeWidth={1.8}
              />
              {(!collapsed || isMobile) && (
                <span className="truncate">{item.label}</span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  const renderSidebarBody = (isMobile: boolean) => (
    <div className="flex h-full flex-col rounded-[26px] bg-[#F5F6F5] pb-4 pt-5 shadow-[0_1px_2px_rgb(19_26_21/.04),0_8px_24px_-12px_rgb(19_26_21/.08)]">
      {/* Header */}
      <div
        className={cn(
          "flex items-center px-5 pb-5",
          collapsed && !isMobile ? "justify-center px-2" : "justify-between"
        )}
      >
        <Link
          href="/clinic/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 rounded-lg"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#1F4D3A] to-[#0E281D] text-white shadow-sm">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="leading-tight">
              <span className="block text-[18px] font-semibold tracking-[-0.03em] text-[#131A15]">
                Dermacare
              </span>
              <span className="block text-[11px] font-medium text-[#646D67]">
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
            className="rounded-full p-1.5 text-[#646D67] hover:bg-white hover:text-[#131A15]"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="rounded-full p-1.5 text-[#646D67] hover:bg-white hover:text-[#131A15]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Nav links */}
      <nav
        aria-label="Clinic sidebar navigation"
        className="flex-1 space-y-5 overflow-y-auto overscroll-contain pb-3"
      >
        <div>
          {(!collapsed || isMobile) && (
            <p className="px-5 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6C756F]">
              Menu
            </p>
          )}
          {renderNavList(menuItems, isMobile)}
        </div>

        {clinicalItems.length > 0 && (
          <div>
            {(!collapsed || isMobile) && (
              <p className="px-5 pb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6C756F]">
                Clinical &amp; CRM
              </p>
            )}
            {renderNavList(clinicalItems, isMobile)}
          </div>
        )}
      </nav>

      {/* Bottom Fernly Swirl Card */}
      <div className="px-3.5 pt-2">
        {collapsed && !isMobile ? (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="flex w-full items-center justify-center rounded-2xl bg-white p-2.5 text-[#646D67] shadow-sm hover:bg-[#E3EEE8] hover:text-[#1F4D3A]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <div
            className="relative overflow-hidden rounded-[20px] p-4 text-[#EEF6F1]"
            style={{
              background:
                "radial-gradient(circle at 82% 78%, rgba(77,138,112,0.38), transparent 60%), radial-gradient(circle at 12% 0%, #0E281D, transparent 70%), #0B2016",
            }}
          >
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#EEF6F1] text-xs font-bold text-[#0E281D]">
                {getInitials(session.displayName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold leading-tight text-white">
                  {session.displayName}
                </p>
                <p className="text-[11px] text-[#B9D4C3]">
                  {ROLE_DISPLAY[session.role] ?? session.role}
                </p>
              </div>
            </div>
            <Link
              href={
                canAccessClinicFeature(session.role, "doctor-calendar")
                  ? "/doctor/appointments"
                  : "/clinic/appointments"
              }
              onClick={() => setMobileOpen(false)}
              className="mt-3.5 block w-full rounded-full bg-[#1F4D3A] py-2 text-center text-xs font-semibold text-white transition-colors hover:bg-[#2B6B51]"
            >
              Open Schedule
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#E9EBE9] text-[#131A15]">
        <div className="mx-auto flex min-h-screen w-full max-w-[1680px] gap-3.5 p-2.5 sm:p-3.5 lg:h-[100dvh] lg:min-h-0 lg:overflow-hidden">
          {/* Desktop Floating Rounded Sidebar */}
          <motion.aside
            initial={false}
            animate={{ width: collapsed ? 76 : 254 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="hidden h-full shrink-0 lg:block"
          >
            {renderSidebarBody(false)}
          </motion.aside>

          {/* Mobile Drawer */}
          <AnimatePresence>
            {mobileOpen && (
              <div className="fixed inset-0 z-50 lg:hidden">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 bg-[#131A15]/40 backdrop-blur-[2px]"
                  onClick={() => setMobileOpen(false)}
                />
                <motion.aside
                  initial={{ x: -272 }}
                  animate={{ x: 0 }}
                  exit={{ x: -272 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 h-full w-[264px] p-2.5"
                >
                  {renderSidebarBody(true)}
                </motion.aside>
              </div>
            )}
          </AnimatePresence>

          {/* Main Column */}
          <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-3.5 lg:min-h-0">
            {/* Floating Pill Topbar */}
            <header className="flex shrink-0 items-center justify-between gap-3 rounded-[22px] bg-[#F5F6F5] px-3.5 py-2.5 shadow-[0_1px_2px_rgb(19_26_21/.04),0_8px_24px_-12px_rgb(19_26_21/.08)] sm:rounded-[26px] sm:px-5 sm:py-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open menu"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#131A15] shadow-sm lg:hidden"
                >
                  <Menu className="h-4.5 w-4.5" />
                </button>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#131A15]">
                    Dermacare Skin &amp; Hair Clinic
                  </p>
                  <p className="truncate text-[11.5px] text-[#646D67]">
                    Indiranagar, Bengaluru · Dr. Meera Patil
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <ThemeToggle variant="pill" />
                <span className="hidden md:inline-flex items-center rounded-full bg-[#E3EEE8] px-3 py-1 text-xs font-semibold text-[#1F4D3A]">
                  {ROLE_DISPLAY[session.role] ?? session.role}
                </span>

                <Link
                  href="/clinic/appointments"
                  className={cn(
                    "hidden sm:inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors",
                    pathname.startsWith("/clinic/appointments")
                      ? "bg-[#1F4D3A] text-white"
                      : "bg-white text-[#131A15] hover:bg-[#E3EEE8]/70"
                  )}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  Queue
                </Link>

                {canAccessClinicFeature(session.role, "doctor-calendar") && (
                  <Link
                    href="/doctor/appointments"
                    className={cn(
                      "hidden lg:inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors",
                      pathname.startsWith("/doctor/appointments")
                        ? "bg-[#1F4D3A] text-white"
                        : "bg-white text-[#131A15] hover:bg-[#E3EEE8]/70"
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
                      "hidden xl:inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors",
                      pathname.startsWith("/consultations")
                        ? "bg-[#1F4D3A] text-white"
                        : "bg-white text-[#131A15] hover:bg-[#E3EEE8]/70"
                    )}
                  >
                    <Stethoscope className="h-3.5 w-3.5" />
                    Consultations
                  </Link>
                )}

                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-[#131A15] transition-colors hover:bg-[#E3EEE8]/70"
                >
                  Public Site
                  <ExternalLink className="h-3 w-3" />
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={signingOut}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-xs font-semibold text-[#646D67] transition-colors hover:bg-[#FDECEB] hover:text-[#C23B3B]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </header>

            {/* Rounded Board Canvas */}
            <main className="min-w-0 flex-1 rounded-[22px] bg-[#F5F6F5] p-3.5 shadow-[0_1px_2px_rgb(19_26_21/.04),0_8px_24px_-12px_rgb(19_26_21/.08)] sm:rounded-[26px] sm:p-6 lg:min-h-0 lg:overflow-y-auto">
              <div className="mx-auto max-w-[1440px]">
                {!allowed ? (
                  <div className="mx-auto max-w-lg rounded-[20px] bg-white p-8 text-center shadow-[0_1px_2px_rgb(19_26_21/.04),0_8px_24px_-12px_rgb(19_26_21/.10)]">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FDECEB] text-[#C23B3B]">
                      <ShieldAlert className="h-6 w-6" />
                    </div>
                    <h1 className="mt-4 text-lg font-semibold text-[#131A15]">
                      403 — Role Access Restricted
                    </h1>
                    <p className="mt-1.5 text-sm text-[#646D67]">
                      Signed in as{" "}
                      <strong>{ROLE_DISPLAY[session.role] ?? session.role}</strong>.
                      This clinical section is restricted to authorized roles.
                    </p>
                    <Link
                      href="/clinic/dashboard"
                      className="mt-5 inline-flex items-center rounded-full bg-gradient-to-b from-[#1F4D3A] to-[#0E281D] px-5 py-2.5 text-xs font-semibold text-white"
                    >
                      Return to Overview
                    </Link>
                  </div>
                ) : (
                  <motion.div
                    key={pathname}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {children}
                  </motion.div>
                )}
              </div>
            </main>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
