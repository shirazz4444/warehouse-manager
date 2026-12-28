type Tone =
  "success" | "warning" | "info" | "primary" | "destructive" | "neutral";

const toneClasses: Record<Tone, string> = {
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  info: "bg-info/10 text-info",
  primary: "bg-primary/10 text-primary",
  destructive: "bg-destructive/10 text-destructive",
  neutral: "bg-muted text-muted-foreground",
};

const statusTones: Record<string, Tone> = {
  // purchase orders: DRAFT, PENDING, APPROVED, RECEIVED, CANCELLED
  // sales orders: PENDING, CONFIRMED, FULFILLED, CANCELLED
  // transfers: DRAFT, IN_PROGRESS, COMPLETED, CANCELLED
  // invoices: DRAFT, ISSUED, PAID, VOID
  DRAFT: "neutral",
  PENDING: "warning",
  APPROVED: "info",
  CONFIRMED: "info",
  ISSUED: "info",
  IN_PROGRESS: "primary",
  RECEIVED: "success",
  FULFILLED: "success",
  COMPLETED: "success",
  PAID: "success",
  CANCELLED: "neutral",
  VOID: "neutral",
  // stock levels
  OK: "success",
  LOW: "warning",
  OUT: "destructive",
  // accounts, warehouses, suppliers, products
  ACTIVE: "success",
  INACTIVE: "neutral",
  // payment
  UNPAID: "warning",
};

const labelOverrides: Record<string, string> = {
  OK: "In stock",
  LOW: "Low stock",
  OUT: "Out of stock",
};

function labelOf(status: string): string {
  if (labelOverrides[status]) return labelOverrides[status];
  const text = status.toLowerCase().replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default function StatusBadge({ status }: { status: string }) {
  const tone = statusTones[status] ?? "neutral";

  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${toneClasses[tone]}`}
    >
      {labelOf(status)}
    </span>
  );
}
