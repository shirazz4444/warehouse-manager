"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import TextareaField from "@/components/ui/fields/TextareaField";
import TotalsTable from "@/components/ui/TotalsTable";
import type { SupplierOption, WarehouseOption } from "@/components/common/types";
import LineItemEditor, {
  emptyLine,
  linesToItems,
  validateLines,
  type LineValue,
  type ProductOption,
} from "@/components/orders/LineItemEditor";
import { useApiSubmit } from "@/hooks/useApiSubmit";
import { calculateTotal } from "@/lib/calculateTotal";

export type PurchaseOrderInitial = {
  id: string;
  supplierId: string;
  warehouseId: string;
  taxRate: number;
  discountRate: number;
  expectedAt: string; // YYYY-MM-DD, or empty
  notes: string;
  items: { productId: string; quantity: number }[];
};

type Props = {
  suppliers: SupplierOption[];
  warehouses: WarehouseOption[];
  products: ProductOption[];
  order?: PurchaseOrderInitial; // present when editing a draft
  onDone?: () => void;
};

// converts what's typed into a percentage into a rate (10 -> 0.1), or null if it isn't a valid percentage
const toRate = (text: string) => {
  const n = Number(text);
  return text.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 100 ? n / 100 : null;
};

export default function PurchaseOrderForm({ suppliers, warehouses, products, order, onDone }: Props) {
  const router = useRouter();
  const { loading, error, fieldErrors, first, run, fail } = useApiSubmit();

  const [supplierId, setSupplierId] = useState(order?.supplierId ?? "");
  const [warehouseId, setWarehouseId] = useState(order?.warehouseId ?? "");
  const [taxPct, setTaxPct] = useState(order ? String(Number((order.taxRate * 100).toFixed(2))) : "0");
  const [discountPct, setDiscountPct] = useState(order ? String(Number((order.discountRate * 100).toFixed(2))) : "0");
  const [lines, setLines] = useState<LineValue[]>(
    order && order.items.length > 0
      ? order.items.map((i) => ({ productId: i.productId, quantity: String(i.quantity) }))
      : [emptyLine()],
  );

  // a purchase order can only contain products from its supplier
  const supplierProducts = products.filter((p) => p.supplierId === supplierId);

  function changeSupplier(id: string) {
    setSupplierId(id);
    const allowed = new Set(products.filter((p) => p.supplierId === id).map((p) => p.id));
    const kept = lines.filter((l) => allowed.has(l.productId));
    setLines(kept.length > 0 ? kept : [emptyLine()]);
  }

  // a live estimate of what the server will calculate
  const priced = lines.flatMap((l) => {
    const product = products.find((p) => p.id === l.productId);
    const quantity = Number(l.quantity);
    return product && Number.isInteger(quantity) && quantity > 0
      ? [{ unitPrice: product.costPrice, quantity }]
      : [];
  });
  const taxRate = toRate(taxPct) ?? 0;
  const discountRate = toRate(discountPct) ?? 0;
  const totals = calculateTotal({ items: priced, taxRate, discountRate });

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    const errors = validateLines(lines);
    if (supplierId === "") errors.supplierId = ["Choose a supplier."];
    if (warehouseId === "") errors.warehouseId = ["Choose a warehouse."];
    if (toRate(taxPct) === null) errors.taxRate = ["Enter a percentage from 0 to 100."];
    if (toRate(discountPct) === null) errors.discountRate = ["Enter a percentage from 0 to 100."];
    if (Object.keys(errors).length > 0) {
      fail(errors);
      return;
    }

    const result = await run<{ id: string } | null>(
      order ? `/api/purchase-orders/${encodeURIComponent(order.id)}` : "/api/purchase-orders",
      order ? "PATCH" : "POST",
      {
        supplierId,
        warehouseId,
        items: linesToItems(lines),
        taxRate: toRate(taxPct),
        discountRate: toRate(discountPct),
        notes: String(form.get("notes") ?? "").trim() || null,
        expectedAt: String(form.get("expectedAt") ?? "") || null,
      },
    );
    if (!result.ok) return;

    if (order) {
      onDone?.();
      router.refresh();
    } else {
      router.push(`/purchase-orders/${(result.data as { id: string }).id}`);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {error && <Alert>{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id="supplierId"
          label="Supplier"
          value={supplierId}
          onChange={(e) => changeSupplier(e.target.value)}
          error={first("supplierId")}
        >
          <option value="">Choose a supplier</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </SelectField>

        <SelectField
          id="warehouseId"
          label="Deliver to warehouse"
          value={warehouseId}
          onChange={(e) => setWarehouseId(e.target.value)}
          error={first("warehouseId")}
        >
          <option value="">Choose a warehouse</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </SelectField>
      </div>

      {supplierId === "" ? (
        <p className="text-muted-foreground">Choose a supplier to add products.</p>
      ) : supplierProducts.length === 0 ? (
        <Alert variant="warning">This supplier has no active products to order.</Alert>
      ) : (
        <LineItemEditor
          idPrefix="po"
          products={supplierProducts}
          value={lines}
          onChange={setLines}
          price="costPrice"
          errors={fieldErrors}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          id="taxRate"
          type="number"
          min={0}
          max={100}
          step="any"
          label="Tax rate (%)"
          value={taxPct}
          onChange={(e) => setTaxPct(e.target.value)}
          error={first("taxRate")}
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
        />
        <TextField
          id="expectedAt"
          name="expectedAt"
          type="date"
          label="Expected delivery (optional)"
          defaultValue={order?.expectedAt}
          error={first("expectedAt")}
        />
      </div>

      <TextareaField
        id="notes"
        name="notes"
        label="Notes for the supplier (optional)"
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
          {loading ? "Saving..." : order ? "Save Changes" : "Create Purchase Order"}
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
