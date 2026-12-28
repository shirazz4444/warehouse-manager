"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import TextField from "@/components/ui/fields/TextField";
import TextareaField from "@/components/ui/fields/TextareaField";
import { useApiSubmit } from "@/hooks/useApiSubmit";

export type CategoryItem = {
  id: string;
  name: string;
  description: string | null;
  skuPrefix: string;
};

type Props = {
  mode: "create" | "edit";
  category?: CategoryItem;
};

export default function CategoryFormDialog({ mode, category }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, error, first, run, reset } = useApiSubmit();
  const target = mode === "edit" ? category : undefined;

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await run(
      target ? `/api/categories/${encodeURIComponent(target.id)}` : "/api/categories",
      target ? "PATCH" : "POST",
      {
        name: form.get("name"),
        skuPrefix: form.get("skuPrefix"),
        description: String(form.get("description") ?? "").trim() || null,
      },
    );
    if (result.ok) {
      setOpen(false);
      router.refresh();
    }
  }

  return (
    <>
      {target ? (
        <Button
          variant="secondary"
          size="xs"
          onClick={() => {
            reset();
            setOpen(true);
          }}
        >
          Edit
        </Button>
      ) : (
        <Button
          onClick={() => {
            reset();
            setOpen(true);
          }}
        >
          <Plus size={18} aria-hidden="true" />
          Add Category
        </Button>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title={target ? `Edit ${target.name}` : "Add Category"}>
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
            id="skuPrefix"
            name="skuPrefix"
            label="SKU Prefix"
            autoComplete="off"
            maxLength={5}
            defaultValue={target?.skuPrefix}
            hint="2 to 5 letters. New products in this category get SKUs that start with it; existing SKUs never change."
            error={first("skuPrefix")}
          />
          <TextareaField
            id="description"
            name="description"
            label="Description (optional)"
            defaultValue={target?.description ?? ""}
            error={first("description")}
          />

          <div className="flex gap-3">
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : target ? "Save Changes" : "Create Category"}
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
