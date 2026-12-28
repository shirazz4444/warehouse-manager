"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import TextField from "@/components/ui/fields/TextField";
import { useApiSubmit } from "@/hooks/useApiSubmit";

export type SupplierItem = {
  id: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  isActive: boolean;
};

type Props = {
  mode: "create" | "edit";
  supplier?: SupplierItem;
};

export default function SupplierFormDialog({ mode, supplier }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, error, first, run, reset } = useApiSubmit();
  const target = mode === "edit" ? supplier : undefined;

  function openDialog() {
    reset();
    setOpen(true);
  }

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await run<{ id: string } | null>(
      target ? `/api/suppliers/${encodeURIComponent(target.id)}` : "/api/suppliers",
      target ? "PATCH" : "POST",
      {
        companyName: form.get("companyName"),
        contactPerson: form.get("contactPerson"),
        email: form.get("email"),
        phone: form.get("phone"),
        address: form.get("address"),
      },
    );
    if (!result.ok) return;

    setOpen(false);
    if (target) router.refresh();
    else router.push(`/suppliers/${(result.data as { id: string }).id}`);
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
          Add Supplier
        </Button>
      )}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={target ? `Edit ${target.companyName}` : "Add Supplier"}
      >
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          {error && <Alert>{error}</Alert>}

          <TextField
            id="companyName"
            name="companyName"
            label="Company Name"
            autoComplete="off"
            defaultValue={target?.companyName}
            error={first("companyName")}
          />
          <TextField
            id="contactPerson"
            name="contactPerson"
            label="Contact Person"
            autoComplete="off"
            defaultValue={target?.contactPerson}
            error={first("contactPerson")}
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
            label="Phone"
            autoComplete="off"
            defaultValue={target?.phone}
            error={first("phone")}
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
              {loading ? "Saving..." : target ? "Save Changes" : "Create Supplier"}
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
