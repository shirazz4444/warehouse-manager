"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import type { WarehouseOption } from "@/components/common/types";
import type { ProductOption } from "@/components/orders/LineItemEditor";
import TransferForm, { type TransferInitial } from "@/components/transfers/TransferForm";

type Props = {
  transfer: TransferInitial;
  sourceOptions: WarehouseOption[];
  destinationOptions: WarehouseOption[];
  products: ProductOption[];
};

export default function TransferEditDialog({ transfer, sourceOptions, destinationOptions, products }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Edit
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Edit Transfer">
        {open && (
          <TransferForm
            transfer={transfer}
            sourceOptions={sourceOptions}
            destinationOptions={destinationOptions}
            products={products}
            onDone={() => setOpen(false)}
          />
        )}
      </Dialog>
    </>
  );
}
