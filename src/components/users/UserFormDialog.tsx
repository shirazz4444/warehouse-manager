"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import SelectField from "@/components/ui/fields/SelectField";
import TextField from "@/components/ui/fields/TextField";
import CredentialsPanel from "@/components/users/CredentialsPanel";
import { useApiSubmit } from "@/hooks/useApiSubmit";
import { ROLES, ROLE_LABELS } from "@/lib/roleLabels";
import type { Role } from "@/types/user";

export type UserItem = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
};

type Created = { id: string; email: string; temporaryPassword: string };

type Props = {
  mode: "create" | "edit";
  user?: UserItem;
  viewerId: string;
};

export default function UserFormDialog({ mode, user, viewerId }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const { loading, error, first, run, reset } = useApiSubmit();

  const target = mode === "edit" ? user : undefined;
  const isSelf = !!target && target.id === viewerId;

  function openDialog() {
    reset();
    setCreated(null);
    setOpen(true);
  }

  function handleClose() {
    setOpen(false);
    if (created) router.refresh();
  }

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {
      fullName: form.get("fullName"),
      email: form.get("email"),
      phone: String(form.get("phone") ?? "").trim() || null,
    };
    if (!isSelf) payload.role = form.get("role");

    const result = await run<Created | null>(
      target ? `/api/users/${encodeURIComponent(target.id)}` : "/api/users",
      target ? "PATCH" : "POST",
      payload,
    );
    if (!result.ok) return;

    if (target) {
      setOpen(false);
      router.refresh();
    } else {
      setCreated(result.data as Created);
    }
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
          Add User
        </Button>
      )}

      <Dialog
        open={open}
        onClose={handleClose}
        title={created ? "User account created" : target ? "Edit User" : "Add User"}
      >
        {created ? (
          <div className="flex flex-col gap-4">
            <CredentialsPanel email={created.email} password={created.temporaryPassword} />
            <Button onClick={handleClose} className="self-start">
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            {error && <Alert>{error}</Alert>}

            <TextField
              id="fullName"
              name="fullName"
              label="Full Name"
              autoComplete="off"
              defaultValue={target?.fullName}
              error={first("fullName")}
            />
            <TextField
              id="email"
              name="email"
              type="email"
              label={target ? "Email (also their login)" : "Email"}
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
            <SelectField
              id="role"
              name="role"
              label="Role"
              defaultValue={target?.role ?? "INVENTORY_STAFF"}
              disabled={isSelf}
              hint={
                isSelf
                  ? "You can't change your own role."
                  : "Warehouse assignments are set from the warehouse's page. Changing someone to a role without assignments clears theirs."
              }
              error={first("role")}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </SelectField>

            <div className="flex gap-3">
              <Button type="submit" disabled={loading}>
                {loading ? (target ? "Saving..." : "Creating...") : target ? "Save Changes" : "Create User"}
              </Button>
              <Button variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
