"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import type { SupplierOption, WarehouseOption } from "@/components/common/types";
import type { ProductOption } from "@/components/orders/LineItemEditor";
import PurchaseOrderForm, { type PurchaseOrderInitial } from "@/components/purchaseOrders/PurchaseOrderForm";

type Props = {
  order: PurchaseOrderInitial;
  suppliers: SupplierOption[];
  warehouses: WarehouseOption[];
  products: ProductOption[];
};

// editing a draft purchase order, in a dialog on its detail page
export default function PurchaseOrderEditDialog({ order, suppliers, warehouses, products }: Props) {
  const [open, setOpen] = useState(false);
  // the form is mounted fresh each time so that cancelling discards what was typed
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Edit
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Edit Purchase Order">
        {open && (
          <PurchaseOrderForm
            order={order}
            suppliers={suppliers}
            warehouses={warehouses}
            products={products}
            onDone={() => setOpen(false)}
          />
        )}
      </Dialog>
    </>
  );
}
