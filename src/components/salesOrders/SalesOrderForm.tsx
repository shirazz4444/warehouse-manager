"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import TextField from "@/components/ui/fields/TextField";
import TextareaField from "@/components/ui/fields/TextareaField";
import TotalsTable from "@/components/ui/TotalsTable";
import LineItemEditor, {
  emptyLine,
  linesToItems,
  validateLines,
  type LineValue,
  type ProductOption,
} from "@/components/orders/LineItemEditor";
import CustomerPicker, { type PickedCustomer } from "@/components/salesOrders/CustomerPicker";
import { useApiSubmit } from "@/hooks/useApiSubmit";
import { calculateTotal } from "@/lib/calculateTotal";

// orders get the same tax rate as DEFAULT_TAX_RATE in salesOrderService; an existing order keeps the rate it was made with
export const NEW_ORDER_TAX_RATE = 0.1;

export type SalesOrderInitial = {
  id: string;
  taxRate: number;
  discountRate: number;
  notes: string;
  items: { productId: string; quantity: number }[];
};

type Props = {
  products: ProductOption[];
  order?: SalesOrderInitial; // present when editing a pending order
  onDone?: () => void;
};

const toRate = (text: string) => {
  const n = Number(text);
  return text.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 100 ? n / 100 : null;
};

export default function SalesOrderForm({ products, order, onDone }: Props) {
  const router = useRouter();
  const { loading, error, fieldErrors, first, run, fail } = useApiSubmit();

  const [customer, setCustomer] = useState<PickedCustomer | null>(null);
  const [discountPct, setDiscountPct] = useState(order ? String(Number((order.discountRate * 100).toFixed(2))) : "0");
  const [lines, setLines] = useState<LineValue[]>(
    order && order.items.length > 0
      ? order.items.map((i) => ({ productId: i.productId, quantity: String(i.quantity) }))
      : [emptyLine()],
  );

  const taxRate = order?.taxRate ?? NEW_ORDER_TAX_RATE;
  const discountRate = toRate(discountPct) ?? 0;

  // a live estimate of what the server will calculate
  const priced = lines.flatMap((l) => {
    const product = products.find((p) => p.id === l.productId);
    const quantity = Number(l.quantity);
    return product && Number.isInteger(quantity) && quantity > 0
      ? [{ unitPrice: product.sellingPrice, quantity }]
      : [];
  });
  const totals = calculateTotal({ items: priced, taxRate, discountRate });

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    const errors = validateLines(lines);
    if (!order && !customer) errors.customerId = ["Choose a customer."];
    if (toRate(discountPct) === null) errors.discountRate = ["Enter a percentage from 0 to 100."];
    if (Object.keys(errors).length > 0) {
      fail(errors);
      return;
    }

    const notes = String(form.get("notes") ?? "").trim() || null;
    const result = await run<{ id: string } | null>(
      order ? `/api/sales-orders/${encodeURIComponent(order.id)}` : "/api/sales-orders",
      order ? "PATCH" : "POST",
      order
        ? { items: linesToItems(lines), discountRate: toRate(discountPct), notes }
        : { customerId: customer!.id, items: linesToItems(lines), discountRate: toRate(discountPct), notes },
    );
    if (!result.ok) return;

    if (order) {
      onDone?.();
      router.refresh();
    } else {
      router.push(`/sales-orders/${(result.data as { id: string }).id}`);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {error && <Alert>{error}</Alert>}

      {!order && <CustomerPicker value={customer} onChange={setCustomer} error={first("customerId")} />}

      <LineItemEditor
        idPrefix="so"
        products={products}
        value={lines}
        onChange={setLines}
        price="sellingPrice"
        errors={fieldErrors}
      />

      <TextField
        id="discountRate"
        type="number"
        min={0}
        max={100}
        step="any"
        label="Discount (%)"
        value={discountPct}
        onChange={(e) => setDiscountPct(e.target.value)}
        error={first("discountRate")}
        className="max-w-40"
      />

      <TextareaField
        id="notes"
        name="notes"
        label="Notes (optional)"
        defaultValue={order?.notes}
        error={first("notes")}
      />

      <div className="flex flex-col gap-1">
        <p className="text-right text-sm text-muted-foreground">Estimated totals</p>
        <TotalsTable
          subtotal={totals.subtotal}
          discountRate={discountRate}
          discountAmount={totals.discountAmount}
          taxRate={taxRate}
          taxAmount={totals.taxAmount}
          total={totals.total}
        />
      </div>

      <div className="flex gap-3">
        <Button type="submit" disabled={loading}>
          {loading ? "Saving..." : order ? "Save Changes" : "Create Order"}
        </Button>
        {onDone && (
          <Button variant="secondary" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
