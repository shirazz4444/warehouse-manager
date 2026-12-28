"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import ActionButton from "@/components/ui/ActionButton";
import Button from "@/components/ui/Button";
import Dialog from "@/components/ui/Dialog";
import SelectField from "@/components/ui/fields/SelectField";
import TextareaField from "@/components/ui/fields/TextareaField";
import { useApiSubmit } from "@/hooks/useApiSubmit";

type Props = {
  invoiceId: string;
  status: string;
};

const base = (id: string) => `/api/invoices/${encodeURIComponent(id)}`;

// the customer's payment is simulated: staff record it here when it happens
function MarkPaidDialog({ invoiceId }: { invoiceId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { loading, error, first, run, reset } = useApiSubmit();

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await run(`${base(invoiceId)}/pay`, "POST", {
      paymentMethod: form.get("paymentMethod"),
      notes: String(form.get("notes") ?? "").trim() || null,
    });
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
        Mark as Paid
      </Button>

      <Dialog open={open} onClose={() => setOpen(false)} title="Record payment">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Record that the customer paid this invoice in full. This can&apos;t be undone.
          </p>
          {error && <Alert>{error}</Alert>}

          <SelectField
            id="paymentMethod"
            name="paymentMethod"
            label="Payment method"
            defaultValue="CARD"
            error={first("paymentMethod")}
          >
            <option value="CARD">Card</option>
            <option value="CASH">Cash</option>
            <option value="BANK_TRANSFER">Bank transfer</option>
            <option value="OTHER">Other</option>
          </SelectField>

          <TextareaField id="notes" name="notes" label="Notes (optional)" error={first("notes")} />

          <div className="flex gap-3">
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Record Payment"}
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

export default function InvoiceActions({ invoiceId, status }: Props) {
  const voidButton = (
    <ActionButton
      key="void"
      label="Void Invoice"
      busyLabel="Voiding..."
      url={`${base(invoiceId)}/void`}
      variant="destructive"
      confirm={{
        title: "Void invoice",
        message: "Void this invoice? A voided invoice can't be paid or restored.",
        confirmLabel: "Yes, void it",
      }}
    />
  );

  if (status === "DRAFT") {
    return (
      <>
        <ActionButton
          label="Issue Invoice"
          busyLabel="Issuing..."
          url={`${base(invoiceId)}/issue`}
          confirm={{
            title: "Issue invoice",
            message: "Issue this invoice? It can then be marked as paid.",
            confirmLabel: "Yes, issue it",
          }}
        />
        {voidButton}
      </>
    );
  }

  if (status === "ISSUED") {
    return (
      <>
        <MarkPaidDialog invoiceId={invoiceId} />
        {voidButton}
      </>
    );
  }

  return null;
}
