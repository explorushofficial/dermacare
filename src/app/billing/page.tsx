import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";

export default function BillingPage() {
  return (
    <AppShell>
      <ModuleFoundationView
        title="Billing"
        stageLabel="Stage 7 — Billing & Payments"
        description="GST-compliant invoices, package tracking, partial payments, and receipts"
        requiredPermission="billing:read"
        plannedCapabilities={[
          "Integer paise arithmetic with CGST/SGST/IGST splits",
          "Free-of-cost line items preserving standard rates",
          "Partial payments, refunds & Razorpay webhook idempotency",
          "Linked package session balances",
        ]}
      />
    </AppShell>
  );
}
