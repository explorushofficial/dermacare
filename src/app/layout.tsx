import type { Metadata } from "next";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "./globals.css";
import { SmoothScroll } from "@/components/ui/smooth-scroll";

export const metadata: Metadata = {
  title: "Dermacare — Dermatology Clinic EMR & Patient CRM",
  description:
    "Multi-tenant dermatology clinic management platform for appointments, clinical EMR, treatment plans, photos, and patient CRM.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body
        className="min-h-full bg-[#FAF8F4] text-[#1F2421] flex flex-col"
        suppressHydrationWarning
      >
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
