"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import ActionButton from "@/components/ui/ActionButton";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import SelectField from "@/components/ui/fields/SelectField";
import type { WarehouseOption } from "@/components/common/types";
import { useApiSubmit } from "@/hooks/useApiSubmit";
import type { Role } from "@/types/user";

type Props = {
  orderId: string;
  status: string;
  role: Role;
  warehouses: WarehouseOption[]; // the warehouses an order can be confirmed for
  invoicePaid: boolean;
};

const base = (id: string) => `/api/sales-orders/${encodeURIComponent(id)}`;

function ConfirmOrderDialog({ orderId, warehouses }: { orderId: string; warehouses: WarehouseOption[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, error, first, run, reset, fail } = useApiSubmit();

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const warehouseId = String(new FormData(event.currentTarget).get("warehouseId") ?? "");
    if (!warehouseId) {
      fail({ warehouseId: ["Choose a warehouse."] });
      return;
    }

    const result = await run(`${base(orderId)}/confirm`, "POST", { warehouseId });
    if (result.ok) {
      setOpen(false);
      router.refresh();
    }
  }

  return (
    <>
      <Button
        variant="constructive"
        onClick={() => {
          reset();
          setOpen(true);
        }}
      >
        Confirm Order
      </Button>

      <Dialog open={open} onClose={() => setOpen(false)} title="Confirm order">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Choose the warehouse that will fulfil this order. Confirming creates a draft invoice. Stock isn&apos;t
            deducted until the order is fulfilled.
          </p>
          {error && <Alert>{error}</Alert>}

          <SelectField id="warehouseId" name="warehouseId" label="Warehouse" error={first("warehouseId")}>
            <option value="">Choose a warehouse</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </SelectField>

          <div className="flex gap-3">
            <Button type="submit" disabled={loading}>
              {loading ? "Confirming..." : "Confirm Order"}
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

// sales staff and admins confirm and cancel; fulfilling is open to the warehouse roles too (the server checks their warehouse)
export default function SalesOrderActions({ orderId, status, role, warehouses, invoicePaid }: Props) {
  const canManage = role === "ADMIN" || role === "SALES_STAFF";

  const cancel =
    canManage && (status === "PENDING" || status === "CONFIRMED") ? (
      <ActionButton
        key="cancel"
        label="Cancel Order"
        busyLabel="Cancelling..."
        url={`${base(orderId)}/cancel`}
        variant="destructive"
        disabled={invoicePaid}
        title={invoicePaid ? "A paid order can't be cancelled" : undefined}
        confirm={{
          title: "Cancel order",
          message: "Cancel this order? Its invoice, if there is one, is voided. This can't be undone.",
          confirmLabel: "Yes, cancel it",
        }}
      />
    ) : null;

  if (status === "PENDING") {
    return canManage ? (
      <>
        <ConfirmOrderDialog orderId={orderId} warehouses={warehouses} />
        {cancel}
      </>
    ) : null;
  }

  if (status === "CONFIRMED") {
    return (
      <>
        <ActionButton
          label="Fulfil Order"
          busyLabel="Fulfilling..."
          url={`${base(orderId)}/fulfill`}
          variant="constructive"
          confirm={{
            title: "Fulfil order",
            message:
              "Fulfil this order? Every item is deducted from the warehouse's stock, which can only be done once. If there isn't enough stock, nothing changes.",
            confirmLabel: "Yes, fulfil it",
          }}
        />
        {cancel}
      </>
    );
  }

  return null;
}
