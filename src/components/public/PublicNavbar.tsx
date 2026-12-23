"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  LogIn,
  Menu,
  Sparkles,
  Stethoscope,
  User,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/utils/cn";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Treatments", href: "/services" },
  { label: "About", href: "/about" },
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
              "rounded-[8px] px-3 py-1.5 text-[14.5px] font-medium transition-colors whitespace-nowrap",
              isActive
                ? "bg-[#DCEAE2] text-[#194E3D]"
                : "text-[#727A73] hover:bg-[#F1EFE8] hover:text-[#202520]"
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
  const [signInOpen, setSignInOpen] = useState(false);
  const [mobileSignInOpen, setMobileSignInOpen] = useState(false);
  const signInRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        signInRef.current &&
        !signInRef.current.contains(event.target as Node)
      ) {
        setSignInOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSignInOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const isAuthRoute =
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/clinic/login" ||
    pathname === "/doctor/login";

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
            <span className="font-heading block text-[17px] font-semibold tracking-[-0.02em] text-[#202520]">
              Dermacare
            </span>
            <span className="block text-[11.5px] font-medium text-[#727A73]">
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

        {/* Public Actions */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <ThemeToggle />
          <div className="relative" ref={signInRef}>
            <button
              type="button"
              onClick={() => setSignInOpen((v) => !v)}
              aria-expanded={signInOpen}
              aria-haspopup="menu"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-[10px] border px-3.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap",
                isAuthRoute || signInOpen
                  ? "border-[#1F4D3A] bg-[#E3EEE8] text-[#1F4D3A]"
                  : "border-[#E6E2D9] bg-white text-[#1F2421] hover:border-[#A9C3B0] hover:bg-[#F3F1EC]"
              )}
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign In</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  signInOpen && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {signInOpen && (
              <div
                role="menu"
                aria-label="Sign in options"
                className="absolute right-0 top-full mt-2 w-60 rounded-[12px] border border-[#E6E2D9] bg-white p-1.5 shadow-elevated z-50"
              >
                <Link
                  href="/login"
                  role="menuitem"
                  onClick={() => setSignInOpen(false)}
                  className="flex items-start gap-2.5 rounded-[9px] px-3 py-2.5 transition-colors hover:bg-[#FAF8F4]"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E3EEE8] text-[#1F4D3A]">
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold text-[#1F2421]">
                      Patient Login
                    </p>
                    <p className="text-[11px] text-[#5E6661]">
                      Appointments, routines &amp; skin progress
                    </p>
                  </div>
                </Link>

                <Link
                  href="/doctor/login"
                  role="menuitem"
                  onClick={() => setSignInOpen(false)}
                  className="mt-0.5 flex items-start gap-2.5 rounded-[9px] px-3 py-2.5 transition-colors hover:bg-[#FAF8F4]"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#E3EEE8] text-[#1F4D3A]">
                    <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold text-[#1F2421]">
                      Doctor Login
                    </p>
                    <p className="text-[11px] text-[#5E6661]">
                      Doctor schedule &amp; clinic staff portal
                    </p>
                  </div>
                </Link>

                <div className="my-1 border-t border-[#F3F1EC]" />
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11.5px]">
                  <Link
                    href="/register"
                    onClick={() => setSignInOpen(false)}
                    className="font-semibold text-[#1F4D3A] hover:underline"
                  >
                    Patient Sign Up
                  </Link>
                  <Link
                    href="/clinic/login?mode=signup"
                    onClick={() => setSignInOpen(false)}
                    className="font-semibold text-[#1F4D3A] hover:underline"
                  >
                    Staff Sign Up
                  </Link>
                </div>
              </div>
            )}
          </div>

          <Link
            href="/book"
            className="rounded-[10px] bg-[#194E3D] px-4 py-2 text-[14px] font-semibold text-white shadow-card transition-colors hover:bg-[#143F31] whitespace-nowrap"
          >
            Book Consultation
          </Link>
        </div>

        {/* Mobile controls */}
        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E6E2D9] bg-white text-[#1F2421]"
          >
            {mobileOpen ? (
              <X className="h-4.5 w-4.5" />
            ) : (
              <Menu className="h-4.5 w-4.5" />
            )}
          </button>
        </div>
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
            <button
              type="button"
              onClick={() => setMobileSignInOpen((v) => !v)}
              aria-expanded={mobileSignInOpen}
              className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-4 py-2.5 text-sm font-medium text-[#1F2421]"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Sign In</span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform",
                  mobileSignInOpen && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>

            {mobileSignInOpen && (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => {
                    setMobileSignInOpen(false);
                    setMobileOpen(false);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[#E6E2D9] bg-white px-3 py-2 text-xs font-semibold text-[#1F2421]"
                >
                  <User className="h-3.5 w-3.5 text-[#1F4D3A]" />
                  Patient Login
                </Link>
                <Link
                  href="/doctor/login"
                  onClick={() => {
                    setMobileSignInOpen(false);
                    setMobileOpen(false);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[#A9C3B0] bg-[#E3EEE8] px-3 py-2 text-xs font-semibold text-[#1F4D3A]"
                >
                  <Stethoscope className="h-3.5 w-3.5 text-[#1F4D3A]" />
                  Doctor Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => {
                    setMobileSignInOpen(false);
                    setMobileOpen(false);
                  }}
                  className="inline-flex items-center justify-center rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#1F4D3A]"
                >
                  Patient Sign Up
                </Link>
                <Link
                  href="/clinic/login?mode=signup"
                  onClick={() => {
                    setMobileSignInOpen(false);
                    setMobileOpen(false);
                  }}
                  className="inline-flex items-center justify-center rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#1F4D3A]"
                >
                  Staff Sign Up
                </Link>
              </div>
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
