"use client";

import ActionButton from "@/components/ui/ActionButton";
import WarehouseFormDialog, {
  type WarehouseItem,
} from "@/components/warehouses/WarehouseFormDialog";

// edit plus activate/deactivate (a warehouse can only be deactivated once it has no stock and no open orders or transfers)
export default function WarehouseActions({
  warehouse,
}: {
  warehouse: WarehouseItem;
}) {
  return (
    <div className="flex flex-col items-stretch gap-1">
      <WarehouseFormDialog mode="edit" warehouse={warehouse} />
      <ActionButton
        fullWidth
        label={warehouse.isActive ? "Deactivate" : "Activate"}
        url={`/api/warehouses/${encodeURIComponent(warehouse.id)}`}
        method="PATCH"
        body={{ isActive: !warehouse.isActive }}
        variant={warehouse.isActive ? "destructive" : "constructive"}
        size="xs"
        confirm={
          warehouse.isActive
            ? {
                title: `Deactivate ${warehouse.name}`,
                message:
                  "Deactivate this warehouse? It must have no stock and no open purchase orders, transfers, or confirmed sales orders.",
                confirmLabel: "Yes, deactivate",
              }
            : undefined
        }
      />
    </div>
  );
}
