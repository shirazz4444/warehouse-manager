"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import TextareaField from "@/components/ui/fields/TextareaField";
import type { CategoryOption, SupplierOption } from "@/components/common/types";
import { useApiSubmit } from "@/hooks/useApiSubmit";
import { USDToCents } from "@/lib/format";

export type ProductItem = {
  id: string;
  name: string;
  categoryId: string;
  supplierId: string;
  sku: string;
  barcode: string | null;
  costPrice: number;
  sellingPrice: number;
  description: string | null;
};

type Props = {
  mode: "create" | "edit";
  product?: ProductItem;
  categories: CategoryOption[];
  suppliers: SupplierOption[]; // active suppliers, plus the product's current one if it has since been deactivated
};

export default function ProductFormDialog({ mode, product, categories, suppliers }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [noBarcode, setNoBarcode] = useState(false);
  const { loading, error, first, run, reset, fail } = useApiSubmit();
  const target = mode === "edit" ? product : undefined;

  function openDialog() {
    reset();
    setNoBarcode(false);
    setOpen(true);
  }

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    const costPrice = USDToCents(String(form.get("costPrice") ?? ""));
    const sellingPrice = USDToCents(String(form.get("sellingPrice") ?? ""));
    const errors: Record<string, string[]> = {};
    if (costPrice === null) errors.costPrice = ["Enter a valid price."];
    if (sellingPrice === null) errors.sellingPrice = ["Enter a valid price."];
    if (Object.keys(errors).length > 0) {
      fail(errors);
      return;
    }

    const sku = String(form.get("sku") ?? "").trim();
    const barcode = String(form.get("barcode") ?? "").trim();
    const payload: Record<string, unknown> = {
      name: form.get("name"),
      categoryId: form.get("categoryId"),
      supplierId: form.get("supplierId"),
      costPrice,
      sellingPrice,
      description: String(form.get("description") ?? "").trim() || null,
    };
    // leaving the SKU or barcode empty when creating generates one; when editing, an empty barcode removes it
    if (sku) payload.sku = sku;
    if (target) payload.barcode = barcode || null;
    else if (noBarcode) payload.barcode = null;
    else if (barcode) payload.barcode = barcode;

    const result = await run<{ id: string } | null>(
      target ? `/api/products/${encodeURIComponent(target.id)}` : "/api/products",
      target ? "PATCH" : "POST",
      payload,
    );
    if (!result.ok) return;

    setOpen(false);
    if (target) router.refresh();
    else router.push(`/products/${(result.data as { id: string }).id}`);
  }

  return (
    <>
      {target ? (
        <Button variant="secondary" size="xs" onClick={openDialog}>
          Edit
        </Button>
      ) : (
        <Button onClick={openDialog}>
          <Plus size={18} aria-hidden="true" />
          Add Product
        </Button>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title={target ? `Edit ${target.name}` : "Add Product"}>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          {error && <Alert>{error}</Alert>}

          <TextField
            id="name"
            name="name"
            label="Name"
            autoComplete="off"
            defaultValue={target?.name}
            error={first("name")}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              id="categoryId"
              name="categoryId"
              label="Category"
              defaultValue={target?.categoryId ?? ""}
              error={first("categoryId")}
            >
              <option value="">Choose a category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectField>
            <SelectField
              id="supplierId"
              name="supplierId"
              label="Supplier"
              defaultValue={target?.supplierId ?? ""}
              error={first("supplierId")}
            >
              <option value="">Choose a supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </SelectField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="costPrice"
              name="costPrice"
              type="number"
              step="0.01"
              min={0}
              label="Cost Price ($)"
              defaultValue={target ? (target.costPrice / 100).toFixed(2) : undefined}
              error={first("costPrice")}
            />
            <TextField
              id="sellingPrice"
              name="sellingPrice"
              type="number"
              step="0.01"
              min={0}
              label="Selling Price ($)"
              defaultValue={target ? (target.sellingPrice / 100).toFixed(2) : undefined}
              error={first("sellingPrice")}
            />
          </div>

          <TextField
            id="sku"
            name="sku"
            label={target ? "SKU" : "SKU (optional)"}
            autoComplete="off"
            defaultValue={target?.sku}
            hint={
              target
                ? "Changing it doesn't affect existing orders."
                : "Leave empty to generate one from the category's SKU prefix."
            }
            error={first("sku")}
          />

          <div className="flex flex-col gap-2">
            <TextField
              id="barcode"
              name="barcode"
              label={target ? "Barcode (optional)" : "Barcode"}
              autoComplete="off"
              inputMode="numeric"
              disabled={noBarcode}
              defaultValue={target?.barcode ?? ""}
              hint={
                target
                  ? "8 to 14 digits. Leave empty to remove the barcode."
                  : "8 to 14 digits. Leave empty to generate one."
              }
              error={first("barcode")}
            />
            {!target && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={noBarcode}
                  onChange={(e) => setNoBarcode(e.target.checked)}
                  className="accent-primary"
                />
                This product has no barcode
              </label>
            )}
          </div>

          <TextareaField
            id="description"
            name="description"
            label="Description (optional)"
            defaultValue={target?.description ?? ""}
            error={first("description")}
          />

          <div className="flex gap-3">
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : target ? "Save Changes" : "Create Product"}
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
