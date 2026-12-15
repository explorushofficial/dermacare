"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  CalendarCheck2,
  Menu,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { cn } from "@/utils/cn";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Skin Care", href: "/services?category=skin" },
  { label: "Hair Care", href: "/services?category=hair" },
  { label: "About Doctor", href: "/about" },
  { label: "Our Clinic", href: "/clinic-info" },
  { label: "Contact", href: "/contact" },
];

function isNavLinkActive(
  pathname: string,
  categoryParam: string | null,
  href: string
): boolean {
  const [baseHref, queryPart] = href.split("?");
  if (baseHref === "/") return pathname === "/";
  if (queryPart && baseHref === "/services") {
    const targetCategory = new URLSearchParams(queryPart).get("category");
    return pathname === "/services" && categoryParam === targetCategory;
  }
  return pathname === baseHref || pathname.startsWith(`${baseHref}/`);
}

function DesktopNavLinks({ pathname }: { pathname: string }) {
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get("category");

  return (
    <nav
      aria-label="Primary website navigation"
      className="hidden items-center gap-1 lg:flex"
    >
      {NAV_LINKS.map((link) => {
        const isActive = isNavLinkActive(pathname, categoryParam, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-[8px] px-2.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap",
              isActive
                ? "bg-[#E3EEE8] text-[#1F4D3A]"
                : "text-[#5E6661] hover:bg-[#F3F1EC] hover:text-[#1F2421]"
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function PublicNavbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const inPortal = pathname.startsWith("/portal");

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6E2D9] bg-[#FAF8F4]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand */}
        <Link
          href="/"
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
              Dr. Meera Patil
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <Suspense
          fallback={
            <nav className="hidden items-center gap-1 lg:flex">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-[8px] px-2.5 py-1.5 text-[13px] font-medium text-[#5E6661] whitespace-nowrap"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          }
        >
          <DesktopNavLinks pathname={pathname} />
        </Suspense>

        {/* Actions */}
        <div className="hidden items-center gap-2 lg:flex">
          {inPortal ? (
            <>
              <Link
                href="/portal"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[10px] border px-3 py-2 text-[12.5px] font-semibold transition-colors whitespace-nowrap",
                  pathname === "/portal"
                    ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                    : "border-[#E6E2D9] bg-white text-[#1F2421] hover:bg-[#F3F1EC]"
                )}
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Skin Passport
              </Link>
              <Link
                href="/portal/appointments"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[10px] border px-3 py-2 text-[12.5px] font-semibold transition-colors whitespace-nowrap",
                  pathname.startsWith("/portal/appointments")
                    ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                    : "border-[#E6E2D9] bg-white text-[#1F2421] hover:bg-[#F3F1EC]"
                )}
              >
                <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                My Appointments
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/clinic/login"
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-[#F3F1EC] px-3 py-2 text-[12.5px] font-semibold text-[#1F4D3A] transition-colors hover:border-[#A9C3B0] hover:bg-[#E3EEE8] whitespace-nowrap"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Clinic Staff
              </Link>
              <Link
                href="/portal"
                className={cn(
                  "rounded-[10px] border px-3 py-2 text-[12.5px] font-medium transition-colors whitespace-nowrap",
                  pathname === "/login" || pathname === "/register"
                    ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                    : "border-[#E6E2D9] bg-white text-[#1F2421] hover:border-[#A9C3B0] hover:bg-[#F3F1EC]"
                )}
              >
                Patient Portal
              </Link>
            </>
          )}
          <Link
            href="/book"
            className="rounded-[10px] bg-[#1F4D3A] px-3.5 py-2 text-[12.5px] font-semibold text-white shadow-card transition-colors hover:bg-[#183D2E] whitespace-nowrap"
          >
            Book Consultation
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E2D9] bg-white text-[#1F2421] lg:hidden"
        >
          {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-[#E6E2D9] bg-white px-4 py-4 lg:hidden">
          <nav className="flex flex-col space-y-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-[10px] px-3 py-2 text-sm font-medium text-[#1F2421] hover:bg-[#F3F1EC]"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-[#F3F1EC] pt-4">
            {inPortal ? (
              <>
                <Link
                  href="/portal"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-[10px] border border-[#A9C3B0] bg-[#E3EEE8] px-4 py-2.5 text-center text-sm font-semibold text-[#1F4D3A]"
                >
                  Skin Passport
                </Link>
                <Link
                  href="/portal/appointments"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-4 py-2.5 text-center text-sm font-medium text-[#1F2421]"
                >
                  My Appointments
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/clinic/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-[10px] border border-[#A9C3B0] bg-[#E3EEE8] px-4 py-2.5 text-center text-sm font-semibold text-[#1F4D3A]"
                >
                  Clinic Staff Login
                </Link>
                <Link
                  href="/portal"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-4 py-2.5 text-center text-sm font-medium text-[#1F2421]"
                >
                  Patient Portal
                </Link>
              </>
            )}
            <Link
              href="/book"
              onClick={() => setMobileOpen(false)}
              className="rounded-[10px] bg-[#1F4D3A] px-4 py-2.5 text-center text-sm font-semibold text-white"
            >
              Book Consultation
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
