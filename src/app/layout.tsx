import type { Metadata } from "next";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/700.css";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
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
      <head>
        <meta name="color-scheme" content="light dark" />
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{var m=document.querySelector(\'meta[name="color-scheme"]\');if(m)m.content=localStorage.getItem("color-scheme")??"light dark";}catch(e){}',
          }}
        />
      </head>
      <body
        className="min-h-full bg-background text-foreground flex flex-col"
        suppressHydrationWarning
      >
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
