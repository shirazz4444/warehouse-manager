"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import type { ProductOption } from "@/components/orders/LineItemEditor";
import SalesOrderForm, { type SalesOrderInitial } from "@/components/salesOrders/SalesOrderForm";

type Props = {
  order: SalesOrderInitial;
  products: ProductOption[];
};

export default function SalesOrderEditDialog({ order, products }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Edit
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Edit Order">
        {open && <SalesOrderForm order={order} products={products} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}
