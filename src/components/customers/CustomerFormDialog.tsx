"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import TextField from "@/components/ui/fields/TextField";
import { useApiSubmit } from "@/hooks/useApiSubmit";

export type CustomerItem = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
};

type Props = {
  mode: "create" | "edit";
  customer?: CustomerItem;
};

export default function CustomerFormDialog({ mode, customer }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, error, first, run, reset } = useApiSubmit();
  const target = mode === "edit" ? customer : undefined;

  function openDialog() {
    reset();
    setOpen(true);
  }

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await run<{ id: string } | null>(
      target ? `/api/customers/${encodeURIComponent(target.id)}` : "/api/customers",
      target ? "PATCH" : "POST",
      {
        name: form.get("name"),
        email: form.get("email"),
        phone: String(form.get("phone") ?? "").trim() || null,
        address: String(form.get("address") ?? "").trim() || null,
      },
    );
    if (!result.ok) return;

    setOpen(false);
    if (target) router.refresh();
    else router.push(`/customers/${(result.data as { id: string }).id}`);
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
          Add Customer
        </Button>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title={target ? `Edit ${target.name}` : "Add Customer"}>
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
            id="email"
            name="email"
            type="email"
            label="Email"
            autoComplete="off"
            defaultValue={target?.email}
            error={first("email")}
          />
          <TextField
            id="phone"
            name="phone"
            type="tel"
            label="Phone (optional)"
            autoComplete="off"
            defaultValue={target?.phone ?? ""}
            error={first("phone")}
          />
          <TextField
            id="address"
            name="address"
            label="Address (optional)"
            autoComplete="off"
            defaultValue={target?.address ?? ""}
            error={first("address")}
          />

          <div className="flex gap-3">
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : target ? "Save Changes" : "Create Customer"}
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
