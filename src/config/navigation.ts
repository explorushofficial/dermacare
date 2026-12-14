import type { Permission } from "./permissions";

export type NavIconKey =
  | "LayoutDashboard"
  | "Users"
  | "Calendar"
  | "Stethoscope"
  | "FileText"
  | "Layers"
  | "Camera"
  | "BellRing"
  | "MessageSquare"
  | "Receipt"
  | "Package"
  | "BarChart3"
  | "Settings";

export interface SidebarNavItem {
  id: string;
  label: string;
  href: string;
  icon: NavIconKey;
  permission?: Permission;
  description: string;
}

export const SIDEBAR_NAV_ITEMS: readonly SidebarNavItem[] = [
  {
    id: "overview",
    label: "Overview",
    href: "/overview",
    icon: "LayoutDashboard",
    description: "Daily clinic workspace, queue, and operational summary",
  },
  {
    id: "patients",
    label: "Patients",
    href: "/patients",
    icon: "Users",
    permission: "patient:read",
    description: "Patient directory, profiles, and dermatology history",
  },
  {
    id: "appointments",
    label: "Appointments",
    href: "/appointments",
    icon: "Calendar",
    permission: "appointment:read",
    description: "Reception desk, walk-in tokens, and live queue board",
  },
  {
    id: "doctor-appointments",
    label: "Doctor Schedule",
    href: "/doctor/appointments",
    icon: "Calendar",
    permission: "availability:view",
    description: "Doctor day/week/month calendar and consultation launch",
  },
  {
    id: "doctor-availability",
    label: "Doctor Availability",
    href: "/doctor/availability",
    icon: "Settings",
    permission: "availability:manage",
    description: "Configure shifts, breaks, buffers, and doctor leave",
  },
  {
    id: "consultations",
    label: "Consultations",
    href: "/consultations",
    icon: "Stethoscope",
    permission: "clinical:read",
    description: "Complaint-specific exam templates and face/body mapping",
  },
  {
    id: "prescriptions",
    label: "Prescriptions",
    href: "/prescriptions",
    icon: "FileText",
    permission: "clinical:read",
    description: "Protocols, allergy checks, and QR-coded Rx PDFs",
  },
  {
    id: "treatments",
    label: "Treatments",
    href: "/treatments",
    icon: "Layers",
    permission: "treatment:read",
    description: "Treatment plans, package sessions, and therapist flowsheets",
  },
  {
    id: "photos",
    label: "Clinical Photos",
    href: "/photos",
    icon: "Camera",
    permission: "photo:read",
    description: "Consented before/after gallery and multi-visit comparison",
  },
  {
    id: "follow-ups",
    label: "Follow-ups",
    href: "/follow-ups",
    icon: "BellRing",
    permission: "followup:read",
    description: "Due, overdue, and missed patient follow-up tracker",
  },
  {
    id: "messages",
    label: "Messages",
    href: "/messages",
    icon: "MessageSquare",
    permission: "message:read",
    description: "WhatsApp/SMS inbox, templates, and reminder rules",
  },
  {
    id: "billing",
    label: "Billing",
    href: "/billing",
    icon: "Receipt",
    permission: "billing:read",
    description: "GST invoices, package balances, and receipts",
  },
  {
    id: "inventory",
    label: "Inventory",
    href: "/inventory",
    icon: "Package",
    permission: "inventory:read",
    description: "Batch/expiry stock tracking and low-stock alerts",
  },
  {
    id: "reports",
    label: "Reports",
    href: "/reports",
    icon: "BarChart3",
    permission: "reports:read",
    description: "Clinic operational, clinical, and revenue analytics",
  },
  {
    id: "settings",
    label: "Settings",
    href: "/settings",
    icon: "Settings",
    permission: "clinic:manage",
    description: "Clinic onboarding, branches, staff roles, and integrations",
  },
];
