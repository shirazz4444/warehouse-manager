"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import TextareaField from "@/components/ui/fields/TextareaField";
import type { WarehouseOption } from "@/components/common/types";
import { useApiSubmit } from "@/hooks/useApiSubmit";

export type StockProduct = { id: string; name: string; sku: string };

type Mode = "in" | "out" | "adjust";

const COPY: Record<Mode, { button: string; title: string; hint: string; reasonHint: string }> = {
  in: {
    button: "Stock In",
    title: "Stock In",
    hint: "Add units to a warehouse outside of a purchase order, e.g. a customer return.",
    reasonHint: "Why is this stock being added?",
  },
  out: {
    button: "Stock Out",
    title: "Stock Out",
    hint: "Remove units for a reason other than a sale, e.g. damaged or expired goods.",
    reasonHint: "Why is this stock being removed?",
  },
  adjust: {
    button: "Adjust Stock",
    title: "Adjust Stock",
    hint: "Set the quantity to the number you actually counted. The difference is recorded as an adjustment.",
    reasonHint: "Why does the count differ, e.g. a cycle count?",
  },
};

type Props = {
  mode: Mode;
  warehouses: WarehouseOption[]; // only warehouses the user can act in
  products: StockProduct[];
};

type Outcome = { quantityBefore: number; quantityAfter: number };

export default function StockOperationDialog({ mode, warehouses, products }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const { loading, error, first, run, reset, fail } = useApiSubmit();
  const copy = COPY[mode];

  function openDialog() {
    reset();
    setOutcome(null);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    if (outcome) router.refresh();
  }

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get("amount"));

    const valid = mode === "adjust" ? Number.isInteger(amount) && amount >= 0 : Number.isInteger(amount) && amount >= 1;
    if (!valid) {
      fail({
        [mode === "adjust" ? "newQuantity" : "quantity"]: [
          mode === "adjust" ? "Enter the counted quantity (0 or more)." : "Enter a whole number of 1 or more.",
        ],
      });
      return;
    }

    const result = await run<Outcome>(`/api/stock/${mode === "adjust" ? "adjust" : mode}`, "POST", {
      warehouseId: form.get("warehouseId"),
      productId: form.get("productId"),
      ...(mode === "adjust" ? { newQuantity: amount } : { quantity: amount }),
      reason: form.get("reason"),
    });
    if (result.ok) setOutcome(result.data);
  }

  const amountField = mode === "adjust" ? "newQuantity" : "quantity";

  return (
    <>
      <Button variant={mode === "in" ? "primary" : "secondary"} onClick={openDialog} disabled={warehouses.length === 0}>
        {copy.button}
      </Button>

      <Dialog open={open} onClose={close} title={copy.title}>
        {outcome ? (
          <div className="flex flex-col gap-4">
            <Alert variant="info">
              Stock updated: {outcome.quantityBefore} → {outcome.quantityAfter} units.
            </Alert>
            <Button onClick={close} className="self-start">
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">{copy.hint}</p>
            {error && <Alert>{error}</Alert>}

            <SelectField id="warehouseId" name="warehouseId" label="Warehouse" error={first("warehouseId")}>
              <option value="">Choose a warehouse</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </SelectField>

            <SelectField id="productId" name="productId" label="Product" error={first("productId")}>
              <option value="">Choose a product</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </SelectField>

            <TextField
              id="amount"
              name="amount"
              type="number"
              min={mode === "adjust" ? 0 : 1}
              step={1}
              label={mode === "adjust" ? "Counted quantity" : "Quantity"}
              error={first(amountField)}
            />

            <TextareaField
              id="reason"
              name="reason"
              label="Reason"
              placeholder={copy.reasonHint}
              error={first("reason")}
            />

            <div className="flex gap-3">
              <Button type="submit" disabled={loading}>
                {loading ? "Saving..." : copy.button}
              </Button>
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
