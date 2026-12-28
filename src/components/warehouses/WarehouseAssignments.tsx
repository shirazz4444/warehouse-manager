"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import ActionButton from "@/components/ui/ActionButton";
import Button from "@/components/ui/Button";
import SelectField from "@/components/ui/fields/SelectField";
import { useApiSubmit } from "@/hooks/useApiSubmit";
import { ROLE_LABELS } from "@/lib/roleLabels";
import type { Role } from "@/types/user";

export type Candidate = { id: string; fullName: string; role: Role };

type Props = {
  warehouseId: string;
  candidates: Candidate[]; // active warehouse managers and inventory staff not assigned here yet
};

// adding a user to a warehouse (admins only); removing them is the ActionButton in the users table
export function AssignUserForm({ warehouseId, candidates }: Props) {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const { loading, error, first, run } = useApiSubmit();

  async function onSubmit(event: { preventDefault: () => void }) {
    event.preventDefault();
    const result = await run(`/api/warehouses/${encodeURIComponent(warehouseId)}/users`, "POST", { userId });
    if (result.ok) {
      setUserId("");
      router.refresh();
    }
  }

  if (candidates.length === 0) {
    return (
      <p className="text-muted-foreground">
        Every active warehouse manager and inventory staff member is already assigned here.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-wrap items-end gap-4">
      {error && (
        <div className="w-full">
          <Alert>{error}</Alert>
        </div>
      )}
      <SelectField
        id="assignUser"
        label="Assign a user"
        value={userId}
        onChange={(e) => setUserId(e.target.value)}
        error={first("userId")}
      >
        <option value="">Choose a user</option>
        {candidates.map((u) => (
          <option key={u.id} value={u.id}>
            {u.fullName} ({ROLE_LABELS[u.role]})
          </option>
        ))}
      </SelectField>
      <Button type="submit" disabled={loading || userId === ""}>
        {loading ? "Assigning..." : "Assign"}
      </Button>
    </form>
  );
}

export function UnassignButton({ warehouseId, userId, name }: { warehouseId: string; userId: string; name: string }) {
  return (
    <ActionButton
      label="Remove"
      busyLabel="Removing..."
      url={`/api/warehouses/${encodeURIComponent(warehouseId)}/users/${encodeURIComponent(userId)}`}
      method="DELETE"
      variant="destructive"
      size="xs"
      confirm={{
        title: "Remove from warehouse",
        message: `Remove ${name} from this warehouse? They will lose access to its stock operations.`,
        confirmLabel: "Yes, remove",
      }}
    />
  );
}
