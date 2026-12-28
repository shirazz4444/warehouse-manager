import ActionButton from "@/components/ui/ActionButton";

type Props = {
  orderId: string;
  status: string;
  isPaid: boolean;
};

const base = (id: string) => `/api/purchase-orders/${encodeURIComponent(id)}`;

// the buttons that move a purchase order along; each status allows different ones
// the supplier's approval is simulated by a button, since the supplier isn't a user of this system
export default function PurchaseOrderActions({ orderId, status, isPaid }: Props) {
  const cancel = (
    <ActionButton
      key="cancel"
      label="Cancel Order"
      busyLabel="Cancelling..."
      url={`${base(orderId)}/cancel`}
      variant="destructive"
      confirm={{
        title: "Cancel purchase order",
        message: "Cancel this purchase order? This can't be undone.",
        confirmLabel: "Yes, cancel it",
      }}
    />
  );

  switch (status) {
    case "DRAFT":
      return (
        <>
          <ActionButton
            label="Send to Supplier"
            busyLabel="Sending..."
            url={`${base(orderId)}/send`}
            confirm={{
              title: "Send to supplier",
              message: "Send this order to the supplier? You won't be able to edit it afterwards.",
              confirmLabel: "Yes, send it",
            }}
          />
          {cancel}
        </>
      );
    case "PENDING":
      return (
        <>
          <ActionButton
            label="Mark as Approved"
            busyLabel="Approving..."
            url={`${base(orderId)}/approve`}
            title="Records that the supplier approved the order"
          />
          {cancel}
        </>
      );
    case "APPROVED":
      return (
        <>
          <ActionButton
            label="Receive Stock"
            busyLabel="Receiving..."
            url={`${base(orderId)}/receive`}
            variant="constructive"
            confirm={{
              title: "Receive stock",
              message:
                "Mark this order as received? Every item is added to the warehouse's inventory, and this can only be done once.",
              confirmLabel: "Yes, receive it",
            }}
          />
          {cancel}
        </>
      );
    case "RECEIVED":
      return isPaid ? null : (
        <ActionButton
          label="Mark as Paid"
          busyLabel="Saving..."
          url={`${base(orderId)}/pay`}
          variant="constructive"
          confirm={{
            title: "Mark as paid",
            message: "Record that this order has been paid to the supplier? This can't be undone.",
            confirmLabel: "Yes, mark as paid",
          }}
        />
      );
    default:
      return null;
  }
}
