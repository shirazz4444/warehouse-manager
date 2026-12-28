import ActionButton from "@/components/ui/ActionButton";

type Props = {
  transferId: string;
  status: string;
};

const base = (id: string) => `/api/transfers/${encodeURIComponent(id)}`;

// starting a transfer doesn't move any stock; completing it deducts from the source and adds to the destination in one step
export default function TransferActions({ transferId, status }: Props) {
  const cancel = (
    <ActionButton
      key="cancel"
      label="Cancel Transfer"
      busyLabel="Cancelling..."
      url={`${base(transferId)}/cancel`}
      variant="destructive"
      confirm={{
        title: "Cancel transfer",
        message: "Cancel this transfer? No stock has moved, and this can't be undone.",
        confirmLabel: "Yes, cancel it",
      }}
    />
  );

  switch (status) {
    case "DRAFT":
      return (
        <>
          <ActionButton label="Start Transfer" busyLabel="Starting..." url={`${base(transferId)}/start`} />
          {cancel}
        </>
      );
    case "IN_PROGRESS":
      return (
        <>
          <ActionButton
            label="Complete Transfer"
            busyLabel="Completing..."
            url={`${base(transferId)}/complete`}
            variant="constructive"
            confirm={{
              title: "Complete transfer",
              message:
                "Complete this transfer? Every item is deducted from the source warehouse and added to the destination at once. If the source doesn't have enough stock, nothing moves.",
              confirmLabel: "Yes, complete it",
            }}
          />
          {cancel}
        </>
      );
    default:
      return null;
  }
}
