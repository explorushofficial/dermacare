import { cn } from "@/utils/cn";

export type BadgeStatus =
  | "Pending"
  | "Confirmed"
  | "Checked In"
  | "In Consultation"
  | "Completed"
  | "Cancelled"
  | "No Show"
  | "Affected by Doctor Unavailability"
  | "Rescheduling Pending"
  | "Rescheduled"
  | "Awaiting Patient Confirmation"
  | "pending"
  | "overdue"
  | "done"
  | "cancelled"
  | "verified"
  | "Connected"
  | "Not connected";

const STATUS_STYLE_MAP: Record<string, string> = {
  Pending: "bg-[#FBF3E2] text-[#9A670E] border-[#EED6A1]",
  pending: "bg-[#FBF3E2] text-[#9A670E] border-[#EED6A1]",
  Confirmed: "bg-[#E2F1F0] text-[#286865] border-[#BBDAD8]",
  "Checked In": "bg-[#E9F0EB] text-[#2B5842] border-[#C5D8CB]",
  "In Consultation": "bg-[#1F4D3A] text-white border-[#1F4D3A]",
  Completed: "bg-[#E5F3EC] text-[#236247] border-[#BBE0CD]",
  done: "bg-[#E5F3EC] text-[#236247] border-[#BBE0CD]",
  verified: "bg-[#E5F3EC] text-[#236247] border-[#BBE0CD]",
  Connected: "bg-[#E5F3EC] text-[#236247] border-[#BBE0CD]",
  Cancelled: "bg-[#F8EAEA] text-[#8F3737] border-[#E4BFBF]",
  cancelled: "bg-[#F8EAEA] text-[#8F3737] border-[#E4BFBF]",
  "No Show": "bg-[#F3ECEC] text-[#6B4A4A] border-[#D8C5C5]",
  "Affected by Doctor Unavailability":
    "bg-[#FBF3E2] text-[#9A670E] border-[#EED6A1]",
  "Rescheduling Pending": "bg-[#FBF3E2] text-[#9A670E] border-[#EED6A1]",
  "Awaiting Patient Confirmation":
    "bg-[#E3EEE8] text-[#1F4D3A] border-[#B8CFC3]",
  Rescheduled: "bg-[#E2F1F0] text-[#286865] border-[#BBDAD8]",
  overdue: "bg-[#F8EAEA] text-[#8F3737] border-[#E4BFBF]",
  "Not connected": "bg-[#F3F1EC] text-[#5E6661] border-[#E6E2D9]",
};

const LABEL_MAP: Record<string, string> = {
  pending: "Pending",
  overdue: "Overdue",
  done: "Done",
  cancelled: "Cancelled",
  verified: "Credentials verified",
};

interface StatusBadgeProps {
  status: BadgeStatus | string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const style =
    STATUS_STYLE_MAP[status] ??
    "bg-[#F3F1EC] text-[#5E6661] border-[#E6E2D9]";
  const display = LABEL_MAP[status] ?? status;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        style,
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {display}
    </span>
  );
}
