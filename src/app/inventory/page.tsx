import { AppShell } from "@/components/layout/AppShell";
import { ModuleFoundationView } from "@/components/layout/ModuleFoundationView";

export default function InventoryPage() {
  return (
    <AppShell>
      <ModuleFoundationView
        title="Inventory"
        stageLabel="Stage 7 — Inventory"
        description="Skincare, medicines, and consumables with batch/expiry FEFO tracking"
        requiredPermission="inventory:read"
        plannedCapabilities={[
          "Batch & expiry date tracking with FEFO stock-out",
          "Low-stock & expiring-soon clinic alerts",
          "Supplier directory & GSTIN records",
          "Optional auto-deduction from treatment sessions",
        ]}
      />
    </AppShell>
  );
}
