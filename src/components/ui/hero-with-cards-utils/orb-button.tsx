"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface OrbButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  size?: "sm" | "default" | "lg";
}

export const OrbButton = React.forwardRef<HTMLButtonElement, OrbButtonProps>(
  ({ className, size = "default", children, type = "button", ...props }, ref) => {
    const sizeClasses =
      size === "sm"
        ? "h-9 px-4 text-xs"
        : size === "lg"
          ? "h-13 px-8 text-base"
          : "h-11 px-6 text-sm";

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full bg-gradient-to-b from-[#1F4D3A] to-[#132F23] font-semibold text-white shadow-[0_10px_28px_-10px_rgba(31,77,58,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_-10px_rgba(31,77,58,0.8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] focus-visible:ring-offset-2",
          sizeClasses,
          className
        )}
        {...props}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -top-4 h-12 w-12 rounded-full bg-[#A9C3B0]/30 blur-md transition-transform duration-500 group-hover:scale-150"
        />
        <span className="relative z-10 inline-flex items-center gap-2">
          {children}
        </span>
      </button>
    );
  }
);

OrbButton.displayName = "OrbButton";

export default OrbButton;
