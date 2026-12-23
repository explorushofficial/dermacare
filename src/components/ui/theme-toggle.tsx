"use client";

import React, { useEffect } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/utils/cn";

const STORAGE_KEY = "color-scheme";

function getSystemScheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getEffectiveScheme(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]'
  );
  if (meta?.content === "dark") return "dark";
  if (meta?.content === "light") return "light";
  return getSystemScheme();
}

function applyScheme(content: "light dark" | "light" | "dark") {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]'
  );
  if (meta) {
    meta.content = content;
  }
}

export function ThemeToggle({
  variant = "icon",
  className,
}: {
  variant?: "icon" | "pill";
  className?: string;
}) {
  useEffect(() => {
    const syncFromStorage = () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored === "light" || stored === "dark") {
          applyScheme(stored);
        } else {
          applyScheme("light dark");
        }
      } catch {
        // Ignore restricted storage environments
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        syncFromStorage();
      }
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const handleToggle = () => {
    const current = getEffectiveScheme();
    const target: "light" | "dark" = current === "dark" ? "light" : "dark";
    const system = getSystemScheme();

    if (target === system) {
      // Returning to system preference: remove explicit override
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Still apply to page even if persistence is blocked
      }
      applyScheme("light dark");
    } else {
      try {
        localStorage.setItem(STORAGE_KEY, target);
      } catch {
        // Still apply to page even if persistence is blocked
      }
      applyScheme(target);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label="Toggle color theme"
      title="Toggle dark / light mode"
      className={cn(
        "dc-theme-toggle inline-flex items-center justify-center border border-[#E6E2D9] bg-white text-[#1F2421] transition-colors hover:border-[#A9C3B0] hover:bg-[#F3F1EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A]",
        variant === "pill"
          ? "h-9 gap-1.5 rounded-full px-3 text-xs font-semibold"
          : "h-9 w-9 rounded-[10px]",
        className
      )}
    >
      {/* Rendered in light mode -> click switches to dark */}
      <span className="dc-show-when-light inline-flex items-center gap-1.5">
        <Moon className="h-4 w-4" aria-hidden="true" />
        {variant === "pill" && <span>Dark</span>}
      </span>

      {/* Rendered in dark mode -> click switches to light */}
      <span className="dc-show-when-dark inline-flex items-center gap-1.5">
        <Sun className="h-4 w-4" aria-hidden="true" />
        {variant === "pill" && <span>Light</span>}
      </span>
    </button>
  );
}

export default ThemeToggle;
