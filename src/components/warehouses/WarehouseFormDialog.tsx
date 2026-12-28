"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import TextField from "@/components/ui/fields/TextField";
import { useApiSubmit } from "@/hooks/useApiSubmit";

export type WarehouseItem = {
  id: string;
  name: string;
  address: string;
  isActive: boolean;
};

type Props = {
  mode: "create" | "edit";
  warehouse?: WarehouseItem;
};

export default function WarehouseFormDialog({ mode, warehouse }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, error, first, run, reset } = useApiSubmit();
  const target = mode === "edit" ? warehouse : undefined;

  function openDialog() {
    reset();
    setOpen(true);
  }

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await run<{ id: string } | null>(
      target ? `/api/warehouses/${encodeURIComponent(target.id)}` : "/api/warehouses",
      target ? "PATCH" : "POST",
      { name: form.get("name"), address: form.get("address") },
    );
    if (!result.ok) return;

    setOpen(false);
    if (target) router.refresh();
    else router.push(`/warehouses/${(result.data as { id: string }).id}`);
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
          Add Warehouse
        </Button>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title={target ? `Edit ${target.name}` : "Add Warehouse"}>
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
          <TextField
            id="address"
            name="address"
            label="Address"
            autoComplete="off"
            defaultValue={target?.address}
            error={first("address")}
          />

          <div className="flex gap-3">
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : target ? "Save Changes" : "Create Warehouse"}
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
