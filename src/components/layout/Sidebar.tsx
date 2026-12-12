"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BellRing,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers,
  LayoutDashboard,
  MessageSquare,
  Package,
  Receipt,
  Settings,
  Sparkles,
  Stethoscope,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { SIDEBAR_NAV_ITEMS, type NavIconKey } from "@/config/navigation";
import { hasPermission } from "@/lib/rbac";
import { cn } from "@/utils/cn";
import { useWorkspace } from "./WorkspaceProvider";

const ICON_MAP: Record<NavIconKey, LucideIcon> = {
  LayoutDashboard,
  Users,
  Calendar,
  Stethoscope,
  FileText,
  Layers,
  Camera,
  BellRing,
  MessageSquare,
  Receipt,
  Package,
  BarChart3,
  Settings,
};

export function Sidebar() {
  const pathname = usePathname();
  const {
    activeRole,
    sidebarCollapsed,
    toggleSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    activeClinic,
  } = useWorkspace();

  const visibleItems = SIDEBAR_NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission({ role: activeRole }, item.permission)
  );

  const navContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white border-r border-[#E6E2D9]">
      {/* Brand header */}
      <div
        className={cn(
          "flex h-16 items-center border-b border-[#E6E2D9] px-4",
          sidebarCollapsed && !isMobile ? "justify-center" : "justify-between"
        )}
      >
        <Link
          href="/overview"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] rounded-lg"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#1F4D3A] text-white shadow-card">
            <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          {(!sidebarCollapsed || isMobile) && (
            <div className="leading-tight">
              <span className="block text-[15px] font-semibold tracking-tight text-[#1F2421]">
                Dermacare
              </span>
              <span className="block text-[11px] font-medium text-[#5E6661]">
                Clinic EMR & CRM
              </span>
            </div>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-[#5E6661] hover:bg-[#F3F1EC] hover:text-[#1F2421]"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="rounded-lg p-1.5 text-[#5E6661] transition-colors hover:bg-[#F3F1EC] hover:text-[#1F2421]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Navigation links */}
      <nav
        aria-label="Clinic primary navigation"
        className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5"
      >
        {visibleItems.map((item) => {
          const Icon = ICON_MAP[item.icon];
          const isActive =
            item.href === "/overview"
              ? pathname === "/overview"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.id}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              title={sidebarCollapsed && !isMobile ? item.label : undefined}
              className={cn(
                "group relative flex items-center gap-3 rounded-[10px] px-3 py-2 text-[13.5px] font-medium transition-colors",
                sidebarCollapsed && !isMobile ? "justify-center px-2" : "",
                isActive
                  ? "bg-[#E3EEE8] text-[#1F4D3A]"
                  : "text-[#5E6661] hover:bg-[#F3F1EC] hover:text-[#1F2421]"
              )}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#1F4D3A]"
                />
              )}
              <Icon
                className={cn(
                  "h-[18px] w-[18px] shrink-0",
                  isActive
                    ? "text-[#1F4D3A]"
                    : "text-[#5E6661] group-hover:text-[#1F2421]"
                )}
                aria-hidden="true"
              />
              {(!sidebarCollapsed || isMobile) && (
                <span className="truncate">{item.label}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer collapse / branch pill */}
      <div className="border-t border-[#E6E2D9] p-3">
        {sidebarCollapsed && !isMobile ? (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="flex w-full items-center justify-center rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] p-2 text-[#5E6661] hover:bg-[#E3EEE8] hover:text-[#1F4D3A]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <div className="rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2.5">
            <p className="truncate text-xs font-semibold text-[#1F2421]">
              {activeClinic.name}
            </p>
            <p className="truncate text-[11px] text-[#5E6661]">
              {activeClinic.branchName} · Demo
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Fixed desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block transition-all duration-150",
          sidebarCollapsed ? "lg:w-[72px]" : "lg:w-[264px]"
        )}
      >
        {navContent(false)}
      </aside>

      {/* Mobile drawer backdrop */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-[#1F2421]/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[85vw] shadow-elevated">
            {navContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
