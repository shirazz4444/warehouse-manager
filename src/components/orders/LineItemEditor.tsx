"use client";

import { Plus, Trash2 } from "lucide-react";
import Button from "@/components/ui/Button";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import { centsToUSD } from "@/lib/format";

export type ProductOption = {
  id: string;
  name: string;
  sku: string;
  supplierId: string;
  costPrice: number;
  sellingPrice: number;
};

// quantities stay as text while someone is typing
export type LineValue = { productId: string; quantity: string };

export const emptyLine = (): LineValue => ({ productId: "", quantity: "1" });

export function linesToItems(lines: LineValue[]) {
  return lines.map((l) => ({ productId: l.productId, quantity: Number(l.quantity) }));
}

// the same kind of field errors the API sends back, keyed as items.0.productId, items.0.quantity, and items
export function validateLines(lines: LineValue[]): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  if (lines.length === 0) errors.items = ["Add at least one product."];
  lines.forEach((l, i) => {
    if (l.productId === "") errors[`items.${i}.productId`] = ["Choose a product."];
    const q = Number(l.quantity);
    if (!Number.isInteger(q) || q < 1) errors[`items.${i}.quantity`] = ["Enter a whole number of 1 or more."];
  });
  return errors;
}

type Props = {
  idPrefix: string;
  products: ProductOption[]; // everything that can be chosen
  value: LineValue[];
  onChange: (lines: LineValue[]) => void;
  price?: "costPrice" | "sellingPrice"; // which price to show next to each line; leave out for no prices
  errors?: Record<string, string[]>;
};

export default function LineItemEditor({ idPrefix, products, value, onChange, price, errors = {} }: Props) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const used = new Set(value.map((l) => l.productId));
  const canAdd = products.some((p) => !used.has(p.id));

  function update(index: number, patch: Partial<LineValue>) {
    onChange(value.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-medium">Products</legend>

      {value.map((line, i) => {
        const product = byId.get(line.productId);
        const quantity = Number(line.quantity);
        const lineTotal =
          price && product && Number.isInteger(quantity) && quantity > 0 ? product[price] * quantity : null;

        return (
          <div
            key={i}
            className="grid items-start gap-3 rounded-md border border-border p-3 sm:grid-cols-[1fr_7rem_8rem_auto]"
          >
            <SelectField
              id={`${idPrefix}-product-${i}`}
              label="Product"
              value={line.productId}
              onChange={(e) => update(i, { productId: e.target.value })}
              error={errors[`items.${i}.productId`]?.[0]}
            >
              <option value="">Choose a product</option>
              {products
                .filter((p) => p.id === line.productId || !used.has(p.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku}){price ? `, ${centsToUSD(p[price])}` : ""}
                  </option>
                ))}
            </SelectField>

            <TextField
              id={`${idPrefix}-quantity-${i}`}
              label="Quantity"
              type="number"
              min={1}
              step={1}
              value={line.quantity}
              onChange={(e) => update(i, { quantity: e.target.value })}
              error={errors[`items.${i}.quantity`]?.[0]}
            />

            {price && (
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium">Line total</span>
                <span className="py-2 tabular-nums">{lineTotal === null ? "–" : centsToUSD(lineTotal)}</span>
              </div>
            )}

            <div className="flex flex-col gap-1 sm:pt-6">
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Remove product ${i + 1}`}
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                <Trash2 size={16} aria-hidden="true" />
              </Button>
            </div>
          </div>
        );
      })}

      {errors.items?.[0] && <p className="text-sm text-destructive">{errors.items[0]}</p>}

      <Button
        variant="secondary"
        size="sm"
        className="self-start"
        disabled={!canAdd}
        onClick={() => onChange([...value, emptyLine()])}
      >
        <Plus size={16} aria-hidden="true" />
        Add product
      </Button>
    </fieldset>
  );
}
