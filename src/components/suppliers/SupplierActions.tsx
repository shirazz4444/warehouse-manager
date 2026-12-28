"use client";

import ActionButton from "@/components/ui/ActionButton";
import SupplierFormDialog, {
  type SupplierItem,
} from "@/components/suppliers/SupplierFormDialog";

// edit plus activate/deactivate (a supplier can only be deactivated once it has no open purchase orders)
export default function SupplierActions({
  supplier,
}: {
  supplier: SupplierItem;
}) {
  return (
    <div className="flex flex-col items-stretch gap-1">
      <SupplierFormDialog mode="edit" supplier={supplier} />
      <ActionButton
        fullWidth
        label={supplier.isActive ? "Deactivate" : "Activate"}
        url={`/api/suppliers/${encodeURIComponent(supplier.id)}`}
        method="PATCH"
        body={{ isActive: !supplier.isActive }}
        variant={supplier.isActive ? "destructive" : "constructive"}
        size="xs"
      />
    </div>
  );
}
