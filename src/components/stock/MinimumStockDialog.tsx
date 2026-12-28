"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import type { WarehouseOption } from "@/components/common/types";
import type { StockProduct } from "@/components/stock/StockOperationDialog";
import { useApiSubmit } from "@/hooks/useApiSubmit";

type Props = {
  warehouses: WarehouseOption[];
  products: StockProduct[];
};

// the minimum is per product per warehouse: at or below it, the product shows up as low stock
export default function MinimumStockDialog({ warehouses, products }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, error, first, run, reset, fail } = useApiSubmit();

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const minimumStock = Number(form.get("minimumStock"));
    if (!Number.isInteger(minimumStock) || minimumStock < 0) {
      fail({ minimumStock: ["Enter a whole number of 0 or more."] });
      return;
    }

    const result = await run("/api/stock/minimum", "PUT", {
      warehouseId: form.get("warehouseId"),
      productId: form.get("productId"),
      minimumStock,
    });
    if (result.ok) {
      setOpen(false);
      router.refresh();
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        disabled={warehouses.length === 0}
        onClick={() => {
          reset();
          setOpen(true);
        }}
      >
        Set Minimum Stock
      </Button>

      <Dialog open={open} onClose={() => setOpen(false)} title="Set Minimum Stock">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            When a product&apos;s quantity in a warehouse falls to this number or below, it counts as low stock.
          </p>
          {error && <Alert>{error}</Alert>}

          <SelectField id="mWarehouseId" name="warehouseId" label="Warehouse" error={first("warehouseId")}>
            <option value="">Choose a warehouse</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </SelectField>

          <SelectField id="mProductId" name="productId" label="Product" error={first("productId")}>
            <option value="">Choose a product</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </SelectField>

          <TextField
            id="minimumStock"
            name="minimumStock"
            type="number"
            min={0}
            step={1}
            label="Minimum stock"
            error={first("minimumStock")}
          />

          <div className="flex gap-3">
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save"}
            </Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
