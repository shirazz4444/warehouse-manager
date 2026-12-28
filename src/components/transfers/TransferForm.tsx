"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import SelectField from "@/components/ui/fields/SelectField";
import TextareaField from "@/components/ui/fields/TextareaField";
import type { WarehouseOption } from "@/components/common/types";
import LineItemEditor, {
  emptyLine,
  linesToItems,
  validateLines,
  type LineValue,
  type ProductOption,
} from "@/components/orders/LineItemEditor";
import { useApiSubmit } from "@/hooks/useApiSubmit";

export type TransferInitial = {
  id: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  notes: string;
  items: { productId: string; quantity: number }[];
};

type Props = {
  sourceOptions: WarehouseOption[]; // warehouses the user can act in
  destinationOptions: WarehouseOption[]; // every active warehouse
  products: ProductOption[];
  transfer?: TransferInitial; // present when editing a draft
  onDone?: () => void;
};

// stock only moves when the transfer is completed, so a draft can be freely edited
export default function TransferForm({ sourceOptions, destinationOptions, products, transfer, onDone }: Props) {
  const router = useRouter();
  const { loading, error, fieldErrors, first, run, fail } = useApiSubmit();

  const [sourceId, setSourceId] = useState(transfer?.sourceWarehouseId ?? "");
  const [destinationId, setDestinationId] = useState(transfer?.destinationWarehouseId ?? "");
  const [lines, setLines] = useState<LineValue[]>(
    transfer && transfer.items.length > 0
      ? transfer.items.map((i) => ({ productId: i.productId, quantity: String(i.quantity) }))
      : [emptyLine()],
  );

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    const errors = validateLines(lines);
    if (sourceId === "") errors.sourceWarehouseId = ["Choose the warehouse the stock is coming from."];
    if (destinationId === "") errors.destinationWarehouseId = ["Choose the warehouse the stock is going to."];
    else if (destinationId === sourceId) errors.destinationWarehouseId = ["The destination must be a different warehouse."];
    if (Object.keys(errors).length > 0) {
      fail(errors);
      return;
    }

    const notes = String(form.get("notes") ?? "").trim() || null;
    const result = await run<{ id: string } | null>(
      transfer ? `/api/transfers/${encodeURIComponent(transfer.id)}` : "/api/transfers",
      transfer ? "PATCH" : "POST",
      transfer
        ? { destinationWarehouseId: destinationId, items: linesToItems(lines), notes }
        : { sourceWarehouseId: sourceId, destinationWarehouseId: destinationId, items: linesToItems(lines), notes },
    );
    if (!result.ok) return;

    if (transfer) {
      onDone?.();
      router.refresh();
    } else {
      router.push(`/transfers/${(result.data as { id: string }).id}`);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {error && <Alert>{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id="sourceWarehouseId"
          label="From warehouse"
          value={sourceId}
          onChange={(e) => setSourceId(e.target.value)}
          disabled={!!transfer}
          hint={transfer ? "The source can't be changed. Create a new transfer instead." : undefined}
          error={first("sourceWarehouseId")}
        >
          <option value="">Choose a warehouse</option>
          {sourceOptions.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </SelectField>

        <SelectField
          id="destinationWarehouseId"
          label="To warehouse"
          value={destinationId}
          onChange={(e) => setDestinationId(e.target.value)}
          error={first("destinationWarehouseId")}
        >
          <option value="">Choose a warehouse</option>
          {destinationOptions
            .filter((w) => w.id !== sourceId)
            .map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
        </SelectField>
      </div>

      <LineItemEditor idPrefix="transfer" products={products} value={lines} onChange={setLines} errors={fieldErrors} />

      <TextareaField
        id="notes"
        name="notes"
        label="Notes (optional)"
        defaultValue={transfer?.notes}
        error={first("notes")}
      />

      <div className="flex gap-3">
        <Button type="submit" disabled={loading}>
          {loading ? "Saving..." : transfer ? "Save Changes" : "Create Transfer"}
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
