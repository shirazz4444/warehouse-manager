import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Card from "@/components/ui/Card";
import DefinitionList from "@/components/ui/DefinitionList";
import StatusBadge from "@/components/ui/StatusBadge";
import ItemsTable from "@/components/orders/ItemsTable";
import TransferActions from "@/components/transfers/TransferActions";
import TransferEditDialog from "@/components/transfers/TransferEditDialog";
import { NotFoundError } from "@/lib/apiResponse";
import { formatDateTime } from "@/lib/format";
import { loadProductOptions, loadWarehouseOptions } from "@/lib/pageData";
import { requireRole } from "@/services/authService";
import { getTransfer } from "@/services/stockTransferService";

export default async function TransferDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole("ADMIN", "WAREHOUSE_MANAGER");
  const { id } = await params;

  const transfer = await getTransfer(id, session).catch((e) => {
    if (e instanceof NotFoundError) notFound();
    throw e;
  });

  // only a draft can be edited, so only then does the edit form need its lists
  let editDialog: React.ReactNode = null;
  if (transfer.status === "DRAFT") {
    const [sourceOptions, destinationOptions, products] = await Promise.all([
      loadWarehouseOptions(session, { actionOnly: true }),
      loadWarehouseOptions(session, { actionOnly: false }),
      loadProductOptions(session),
    ]);
    editDialog = (
      <TransferEditDialog
        transfer={{
          id: transfer.id,
          sourceWarehouseId: transfer.sourceWarehouseId,
          destinationWarehouseId: transfer.destinationWarehouseId,
          notes: transfer.notes ?? "",
          items: transfer.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        }}
        sourceOptions={sourceOptions}
        destinationOptions={destinationOptions}
        products={products}
      />
    );
  }

  const timeline = [
    { label: "Created", at: transfer.createdAt },
    { label: "Started", at: transfer.startedAt },
    { label: "Completed (stock moved)", at: transfer.completedAt },
    { label: "Cancelled", at: transfer.cancelledAt },
  ].filter((e) => e.at);

  return (
    <div className="content">
      <Link href="/transfers" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" />
        All Transfers
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{transfer.transferNumber}</h1>
          <StatusBadge status={transfer.status} />
        </div>
        <div className="flex flex-wrap items-start gap-3">
          {editDialog}
          <TransferActions transferId={transfer.id} status={transfer.status} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Details">
          <DefinitionList
            items={[
              {
                label: "From",
                value: (
                  <Link href={`/warehouses/${transfer.sourceWarehouseId}`} className="text-primary hover:underline">
                    {transfer.sourceWarehouseName}
                  </Link>
                ),
              },
              {
                label: "To",
                value: (
                  <Link href={`/warehouses/${transfer.destinationWarehouseId}`} className="text-primary hover:underline">
                    {transfer.destinationWarehouseName}
                  </Link>
                ),
              },
              { label: "Notes", value: transfer.notes ?? "–" },
            ]}
          />
        </Card>

        <Card title="Timeline">
          <ul className="flex flex-col gap-2">
            {timeline.map((e) => (
              <li key={e.label} className="flex justify-between gap-4">
                <span>{e.label}</span>
                <span className="text-muted-foreground">{formatDateTime(e.at!)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Items">
        <ItemsTable caption={`Items on ${transfer.transferNumber}`} items={transfer.items} showPrices={false} />
      </Card>
    </div>
  );
}
